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
 return {length,point}
}
function baseLeg(track,i,j){
 const a=track.gates[i],b=track.gates[j]
 const length=(b.s-a.s+track.length)%track.length
 return {a,b,from:i+1,to:j+1,length,point:t=>track.at(a.s+length*t)}
}
function directedRoutes(track,W,H,gap,diameter,mask){
 const {gates,open}=track,n=gates.length,ids=gates.map((_,i)=>i)
 const original=track.legacyLegs||ids.slice(0,open?n-1:n).map(i=>baseLeg(track,i,(i+1)%n))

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
  let best
  for(const r of new Set([track.radius,diameter/2])){
   for(const first of [-1,1])for(const last of [-1,1]){
    const leg=connector(a,b,r,first,last)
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
  if(best)links[i].push(best)
 }
 const winners=[]
 function visit(i,used,legs,cost,changed){
  if(winners.length===4&&cost>=winners[3].cost)return
  if(legs.length===n-1){
   if(!changed)return
   const signature=legs.map(l=>l.from+'-'+l.to).sort().join(',')
   if(!winners.some(w=>w.signature===signature)){
    winners.push({legs,cost,signature})
    winners.sort((a,b)=>a.cost-b.cost)
    winners.length=Math.min(4,winners.length)
   }
   return
  }
  for(const leg of links[i]){
   const j=leg.to-1
   if(!(used&(1<<j)))visit(j,used|(1<<j),[...legs,leg],cost+leg.length,changed||leg.newLink)
  }
 }
 for(const start of ids)visit(start,1<<start,[],0,false)
 const routes=winners.map(w=>w.legs)
 if(!mask)routes.unshift(original)
 if(mask===(1<<n)-1)routes.unshift(original.slice().reverse().map(l=>links[l.to-1].find(r=>r.to===l.from)))
 return routes
}
