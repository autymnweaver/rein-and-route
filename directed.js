// Connect two oriented gates using a tangent between two turning circles.
// Angles increase clockwise in the SVG coordinate system.
function connector(a,b,r,first,last){
 const half=Math.PI/2,tau=2*Math.PI
 const c=advance(a,a.angle+first*half,r),d=advance(b,b.angle+last*half,r)
 const span=distance(c,d)
 if(span<1e-6||span<Math.abs(first-last)*r)return
 const heading=bearing(c,d)+Math.asin((first-last)*r/span)
 const sweep=(x,y,sign)=>((sign*(y-x))%tau+tau)%tau
 const turn1=sweep(a.angle,heading,first),turn2=sweep(heading,b.angle,last)
 if(Math.max(turn1,turn2)>Math.PI*1.38||turn1+turn2>Math.PI*1.95)return
 const start=advance(c,heading-first*half,r),end=advance(d,heading-last*half,r)
 const straight=distance(start,end),length=straight+(turn1+turn2)*r
 const point=t=>{
  const s=t*length
  if(s<turn1*r)return advance(c,a.angle+first*s/r-first*half,r)
  if(s<=turn1*r+straight)return advance(start,heading,s-turn1*r)
  return advance(d,b.angle-last*(length-s)/r-last*half,r)
 }
 return {length,point,radius:r,bend:turn1+turn2}
}
function baseLeg(track,i,j){
 const a=track.gates[i],b=track.gates[j]
 const length=(b.s-a.s+track.length)%track.length
 return {a,b,from:i+1,to:j+1,length,point:t=>track.at(a.s+length*t)}
}
// Extend the tangent through each gate before starting any arc.
function straightRoom(gates,W,H,gap,run){
 return gates.every(g=>[-1,1].every(sign=>{
  const end=advance(g,g.angle,sign*run)
  if(Math.min(end.x,end.y,W-end.x,H-end.y)<gap*.85)return false
  return gates.every(other=>{
   if(g===other)return true
   const along=sign*((other.x-g.x)*Math.cos(g.angle)+(other.y-g.y)*Math.sin(g.angle))
   return distance(other,advance(g,g.angle,sign*Math.max(0,Math.min(run,along))))>=gap*1.15
  })
 }))
}
function withStraights(leg,a,b,run){
 if(!leg||!run)return leg
 const length=leg.length+2*run
 const point=t=>{
  const s=t*length
  if(s<=run)return advance(a,a.angle,s)
  if(s>=length-run)return advance(b,b.angle,s-length)
  return leg.point((s-run)/leg.length)
 }
 return {...leg,length,point}
}
// Measure continuous sweeps along the actual line, independent of gate IDs.
// Ignore small heading changes caused by sampling near a tangent.
const bendCache=new WeakMap()
function bendsOn(leg){
 if(bendCache.has(leg.point))return bendCache.get(leg.point)
 let prev=leg.point(0),heading,sweep=0,left=0,right=0
 for(let k=1;k<=96;k++){
  const p=leg.point(k/96),angle=bearing(prev,p)
  if(k>1){
   const delta=Math.atan2(Math.sin(angle-heading),Math.cos(angle-heading))
   if(Math.abs(delta)>1e-6){
    sweep=(delta*sweep<0?0:sweep)+delta
    left=Math.max(left,-sweep)
    right=Math.max(right,sweep)
   }
  }
  heading=angle
  prev=p
 }
 const result={left,right,cutback:Math.max(left,right)>=2*Math.PI/3}
 bendCache.set(leg.point,result)
 return result
}
function returnLeg(leg){return bendsOn(leg).cutback}
function directedRoutes(track,W,H,gap,diameter,mask,run=0,level=2,finish=false,quick=false){
 const {gates,open}=track,n=gates.length,ids=gates.map((_,i)=>i)
 if(run&&!straightRoom(gates,W,H,gap,run))return []
 const gentle=level===0
 const minRadius=gentle?Math.max(diameter/2,Math.min(W,H)*.22):diameter/2
 const original=(run||(gentle&&track.radius<minRadius))?[]:track.legacyLegs||ids.slice(0,open?n-1:n).map(i=>baseLeg(track,i,(i+1)%n))

 const links=ids.map(()=>[])
 for(const leg of original){
  const i=leg.from-1,j=leg.to-1
  if(!(mask&(1<<i))&&!(mask&(1<<j)))links[i].push(leg)
  if((mask&(1<<i))&&(mask&(1<<j)))links[j].push({a:gates[j],b:gates[i],from:j+1,to:i+1,length:leg.length,point:t=>leg.point(1-t)})
 }
 const margin=gap*.85
 // Search only unused gate-to-gate links. Reject arcs outside the field
 // and approaches through another gate, even if it was already visited.
 for(const i of ids)for(const j of ids){
  if(i===j||links[i].some(l=>l.to===j+1))continue
  const a=gates[i],b=gates[j]
  const start={...advance(a,a.angle,run),angle:a.angle}
  const end={...advance(b,b.angle,-run),angle:b.angle}
  let best
  for(const r of new Set([Math.max(track.radius,minRadius),minRadius])){
   for(const first of [-1,1])for(const last of [-1,1]){
    const leg=withStraights(connector(start,end,r,first,last),a,b,run)
    if(gentle&&leg&&(leg.bend>Math.PI*1.08||leg.length<minRadius*1.15))continue
    if(!leg||leg.length>track.length*.72||leg.length>=(best?.length??Infinity))continue
    const steps=Math.ceil(leg.length/(gap*.22))
    if(steps>3000)continue
    let ok=true
    for(let k=0;k<=steps&&ok;k++){
     const p=leg.point(k/steps)
     if(Math.min(p.x,p.y,W-p.x,H-p.y)<margin)ok=false
     for(const g of gates){
      if(g===a&&leg.length*k/steps<gap*1.4)continue
      if(g===b&&leg.length*(1-k/steps)<gap*1.4)continue
      if(distance(p,g)<gap*1.15){ok=false;break}
     }
    }
    if(ok)best={...leg,a,b,from:i+1,to:j+1,newLink:true}
   }
  }
  if(!best&&!gentle)best=withStraights(bypass(start,end,gates,W,H,gap,diameter/2,track.length*.72,a,b,run),a,b,run)
  if(best)links[i].push({...best,a,b,from:i+1,to:j+1,newLink:true})
 }
 const winners=[]
 const valid=legs=>{
  if(level<2){
   const turns=legs.map(bendsOn)
   const change=turns.some(t=>t.left>=Math.PI/5)&&turns.some(t=>t.right>=Math.PI/5)
   if(!change)return false
   const cuts=turns.filter(t=>t.cutback).length
   if(level===1)return cuts>=2&&cuts<=3
   return cuts<=2&&legs.every(l=>l.length>=minRadius*1.12&&!l.detour)
  }
  return true
 }
 function visit(start,i,used,legs,cost){
  if(quick&&winners.length>=2)return
  if(legs.length===n-1){
   if(finish){
    const close=links[i].find(l=>l.to===start+1)
    if(!close)return
    legs=[...legs,close]
    cost+=close.length
   }
   if(!valid(legs))return
   winners.push({legs,cost,detour:legs.some(l=>l.detour)})
   return
  }
  for(const leg of links[i]){
   const j=leg.to-1
   if(!(used&(1<<j)))visit(start,j,used|(1<<j),[...legs,leg],cost+leg.length)
  }
 }
 for(const start of ids)visit(start,start,1<<start,[],0)
 winners.sort((a,b)=>Number(a.detour)-Number(b.detour)||a.cost-b.cost)
 const routes=winners.map(w=>w.legs)
 // Prefer the designed sequence if it satisfies the chosen finish and level.
 const base=original.map(l=>l.from)
 if(mask===(1<<n)-1)base.reverse()
 if(base.length){
  const pos=routes.findIndex(ls=>ls.every((l,i)=>i>=base.length||l.from===base[i]))
  if(pos>0)routes.unshift(...routes.splice(pos,1))
 }
 return routes
}

// Try an intermediate tangent on either side of an obstructing gate.
// Both halves retain the turning radius and share the same heading.
function bypass(a,b,gates,W,H,gap,r,limit,origin,target,run){
 const heading=bearing(a,b),span=distance(a,b)
 if(span<2*r)return
 let best
 const samples=Math.min(1500,Math.ceil(limit/(gap*.15)))
 function clear(leg,ignoreStart,ignoreEnd){
  const steps=Math.max(12,Math.ceil(samples*leg.length/limit))
  for(let k=0;k<=steps;k++){
   const p=leg.point(k/steps)
   if(Math.min(p.x,p.y,W-p.x,H-p.y)<gap*.85)return false
   for(const g of gates){
    if(ignoreStart&&g===origin&&run+k/steps*leg.length<gap*1.4)continue
    if(ignoreEnd&&g===target&&run+(1-k/steps)*leg.length<gap*1.4)continue
    if(distance(p,g)<gap*1.15)return false
   }
  }
  return true
 }
 function half(from,to,start){
  let shortest
  for(const i of [-1,1])for(const j of [-1,1]){
   const leg=connector(from,to,r,i,j)
   if(!leg||leg.length>limit||leg.length>=(shortest?.length??Infinity))continue
   if(clear(leg,start,!start))shortest=leg
  }
  return shortest
 }
 for(const g of gates){
  if(g===origin||g===target||distance(a,g)+distance(g,b)>span+2*r)continue
  for(const offset of [1.8,-1.8,2.6,-2.6,3.5,-3.5]){
   const mid=advance(g,heading+Math.PI/2,offset*gap)
   if(Math.min(mid.x,mid.y,W-mid.x,H-mid.y)<gap*.85)continue
   for(const angle of [heading,heading+.32,heading-.32,heading+.62,heading-.62]){
    const via={...mid,angle}
    const first=half(a,via,true)
    if(!first)continue
    const second=half(via,b,false)
    if(!second)continue
    const length=first.length+second.length
    if(length>Math.min(limit,span+Math.PI*r*2)||length>=(best?.length??Infinity))continue
    const point=t=>t*length<first.length?first.point(t*length/first.length):second.point((t*length-first.length)/second.length)
    best={length,point,detour:true}
   }
  }
 }
 return best
}