const levels=['Beginner','Intermediate','Advanced']
let routeCount=0,showDistances=false,options=[]
$('distances').onclick=()=>{
 showDistances=!showDistances
 $('distances').setAttribute('aria-pressed',showDistances)
 $('distances').textContent=showDistances?'Hide distances':'Show distances'
 $('dimensions')?.setAttribute('visibility',showDistances?'visible':'hidden')
}
// Keep stable gate IDs in route search and storage. Convert only for display.
let gateNumbers=[]
$('fixedNumbers').onchange=()=>render()
let layoutArgs=[],activeTrack,historyKey='',pastLayouts=[],recentGates=[]
let ranking=[],lastCalculated='',availableRoutes=[],routeKey='',seenRoutes=new Set()
$('layout').onclick=()=>{
 const recent=[activeTrack.gates,...recentGates].slice(0,15)
 const candidate=rollLayout(layoutArgs,activeTrack,recent)
 if(!candidate){
  $('notice').textContent='No different layout found this time. Try again or check your field dimensions.'
  return
 }
 recentGates=recent
 pastLayouts.push({layoutId,flips,variant,classicRoute})
 classicRoute=false
 if(pastLayouts.length>50)pastLayouts.shift()
 layoutId=candidate.id
 flips=0
 variant=-1
 $('notice').textContent='New gate positions. Save this layout to use it again.'
 render()
 persist()
}
$('previous').onclick=()=>{
 if(!pastLayouts.length)return
 const old=pastLayouts.pop()
 classicRoute=old.classicRoute
 layoutId=old.layoutId
 flips=old.flips
 variant=old.variant
 $('notice').textContent='Previous layout restored.'
 render()
 persist()
}
function legLabels(legs,unit,u,obstacles){
 let labels=''
 $('legs').innerHTML=''
 let total=0
 const measure=x=>Number(x.toFixed(1))+' '+unit
 for(const {a,b,from,to,length,point} of legs){
  total+=length
  $('legs').innerHTML+='<tr><td>'+from+' → '+to+'</td><td>'+measure(length)+'</td><td>'+measure(distance(a,b))+'</td></tr>'
  const label=measure(length),width=(label.length*10+18)*u
  let best=-Infinity,loc
  for(const t of [.5,.39,.62,.30,.72,.21,.8]){
   const p=point(t)
   const room=Math.min(...obstacles.map(q=>Math.max(Math.abs(q.x-p.x)-width/2-q.w,Math.abs(q.y-p.y)-14*u-q.h)))
   const score=Math.min(room,15*u)-Math.abs(t-.5)*u*24
   if(score>best){best=score;loc=p}
  }
  const {x,y}=loc
  labels+='<g transform="translate('+x+' '+y+')"><rect x="'+(-width/2)+'" y="'+(-14*u)+'" width="'+width+'" height="'+28*u+'" rx="'+6*u+'" fill="#fff9df" stroke="#a48245" stroke-width="'+u+'"/><text text-anchor="middle" dy=".34em" font-size="'+17*u+'" font-weight="600" fill="#44341a">'+label+'</text></g>'
  obstacles.push({x,y,w:width/2,h:14*u})
 }
 $('field').insertAdjacentHTML('beforeend','<g id="dimensions" visibility="'+(showDistances?'visible':'hidden')+'">'+labels+'</g>')
 $('scale').textContent+=' · Route ≈ '+measure(total)
}
function swap(mask){
 flips=mask
 variant=-1
 $('notice').textContent=''
 render()
 if(routeCount)persist()
}
$('all').onclick=()=>swap(flips^((1<<(+$('count').value/2))-1))
$('restore').onclick=()=>swap(0)
function draw(track,W,H,gap,unit,level,focus){
 activeTrack=track
 const key=JSON.stringify([layoutArgs,layoutId,flips,classicRoute])
 if(key!==routeKey){routeKey=key;seenRoutes.clear()}
 const gates=track.gates.map((g,i)=>({...g,angle:g.angle+((flips&(1<<i))?Math.PI:0)}))
 const u=Math.min(W/760,H/380),count=gates.length
 if(key!==lastCalculated){
  availableRoutes=directedRoutes({...track,gates},W,H,gap,layoutArgs[5],flips,layoutArgs[7],classicRoute?2:level,layoutArgs[8])
  ranking=availableRoutes.map((legs,index)=>({index,score:crossingScore(legs)})).sort((a,b)=>b.score-a.score)
  lastCalculated=key
 }
 const routes=availableRoutes
 routeCount=routes.length
 if(savedOrder){
  const same=routes.findIndex(legs=>orderOf(legs).join('')===savedOrder)
  if(same>=0)variant=same
  savedOrder=null
 }
 if(variant<0||variant>=routeCount){
  variant=-1
  variant=level===2&&routeCount>1?challengingRoute():0
 }
 const physical=routes[variant]||[]
 const fixed=$('fixedNumbers').checked
 const displayIds=physical.length&&!fixed?[...new Set(orderOf(physical))].map(id=>id-1):gates.map((_,i)=>i)
 gateNumbers=[]
 displayIds.forEach((id,i)=>gateNumbers[id]=i+1)
 const legs=physical.map(l=>({...l,from:gateNumbers[l.from-1],to:gateNumbers[l.to-1]}))
 const order=legs.length?[legs[0].from-1,...legs.map(l=>l.to-1)]:[]
 const open=order[0]!==order.at(-1)
 $('next').disabled=$('complex').disabled=$('choose').disabled=routeCount<2
 $('directions').hidden=false
 $('complex').hidden=level===0
 $('switches').replaceChildren(...displayIds.map((id,i)=>{
  const button=document.createElement('button')
  button.textContent='Gate '+(i+1)
  button.setAttribute('aria-pressed',!!(flips&(1<<id)))
  button.onclick=()=>{swap(flips^(1<<id));$('switches').children[gateNumbers[id]-1].focus({preventScroll:true})}
  return button
 }))
 if(!routeCount){
  $('save').disabled=$('print').disabled=true
  $('warning').textContent=layoutArgs[8]?'No return to the starting gate fits these settings. Try Random layout or swap gate directions.':layoutArgs[7]?'No complete route found with this turn diameter and straight distance. Try Random layout or a larger field.':'No full route fits this level and gate setup. Try Random layout or swap gate directions.'
 }
 $('title').textContent=track.name
 $('number').textContent=levels[level]+(routeCount?' · '+routeCount.toLocaleString()+(routeCount===1?' route':' routes'):' · Gate setup')
 $('order').innerHTML=order.map((g,i)=>i===order.length-1?'<b>'+(g+1)+'</b>':'<button type="button" aria-pressed="false" aria-label="Highlight '+(g+1)+' to '+(order[i+1]+1)+'">'+(g+1)+'</button>').join(' → ')
 $('order').querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{
  const active=btn.getAttribute('aria-pressed')!=='true'
  $('order').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===btn&&active))
  $('field').querySelectorAll('.leg').forEach((line,j)=>{
   line.style.opacity=active&&j!==i ? .16 : 1
   line.style.stroke=active&&i===j?'#124ebe':'#18543f'
  })
  $('field').querySelectorAll('.routeArrow').forEach(arrow=>{
   const selected=Number(arrow.dataset.leg)===i
   arrow.style.opacity=active&&!selected ? .16 : 1
   arrow.style.fill=active&&selected?'#124ebe':'#124a39'
  })
  $('highlight').textContent=active?'Gate '+legs[i].from+' → '+legs[i].to+' · '+fmt(legs[i].length)+' '+unit+' · Tap again for the full route.':'Tap a gate number to highlight its next leg.'
 })
 $('highlight').textContent=routeCount?'Tap a gate number to highlight its next leg.':''
 $('cue').textContent=routeCount?'Start at '+(order[0]+1)+'. '+(open?'Finish at '+(order.at(-1)+1)+'. ':'Return to the starting gate. ')+'Follow the gate arrows. '+(routeCount>1?'Next route keeps every gate facing the same way.':'Only one route found with these directions.'):'The arrows show the current entry directions.'
 if(level<2&&!classicRoute&&legs.some(returnLeg))$('cue').textContent+=' Cutback legs: '+legs.filter(returnLeg).map(l=>l.from+' → '+l.to).join(', ')+'.'
 $('scale').textContent=W+' × '+H+' '+unit
 $('instructions').textContent='Measure from the bottom-left corner in '+unit+'. Gate centers are listed first. Use the cone coordinates below for angled gates.'
 $('pairs').hidden=false
 $('rows').innerHTML=$('edges').innerHTML=''
 const obstacles=[]
 let svg='<defs><pattern id="grass" width="'+W/10+'" height="'+H+'" patternUnits="userSpaceOnUse"><rect width="'+W/20+'" height="'+H+'" fill="#cfe1bf"/></pattern></defs>'
 svg+='<rect width="'+W+'" height="'+H+'" fill="url(#grass)" stroke="#809b75" stroke-dasharray="'+5*u+'"/>'
 const line=legs.flatMap(l=>Array.from({length:121},(_,i)=>l.point(i/120)))
 for(let i=0;i<legs.length;i++)svg+='<polyline class="leg" points="'+line.slice(i*121,i*121+121).map(p=>p.x.toFixed(4)+','+p.y.toFixed(4)).join(' ')+'" fill="none" stroke="#18543f" stroke-width="'+3*u+'" stroke-linejoin="round"/>'
 const pair=p=>fmt(p.x)+' / '+fmt(H-p.y)
 displayIds.forEach((id,i)=>{
  const g=gates[id]
  svg+='<g class="gate" data-gate="'+(i+1)+'">'
  svg+='<path class="entry" transform="translate('+g.x+' '+g.y+') rotate('+(g.angle*180/Math.PI)+') scale('+u+')" d="M-10 -6 L10 0 -10 6Z" stroke="#fff" stroke-width="1" fill="#113d30"/>'
  obstacles.push({...g,w:11*u,h:11*u})
  const normal=g.angle+Math.PI/2
  const edges=[-1,1].map(sign=>advance(g,normal,sign*gap/2))
  $('rows').innerHTML+='<tr><td>'+(i+1)+'</td><td>'+fmt(g.x)+' '+unit+'</td><td>'+fmt(H-g.y)+' '+unit+'</td></tr>'
  $('edges').innerHTML+='<tr><td>'+(i+1)+'</td><td>'+pair(edges[0])+'</td><td>'+pair(edges[1])+'</td></tr>'
  for(const sign of [-1,1]){
   const p=advance(g,normal,sign*(gap/2+6*u))
   svg+='<circle cx="'+p.x+'" cy="'+p.y+'" r="'+6*u+'" fill="'+(sign>0?'#ce3026':'#ffffff')+'" stroke="#38493e" stroke-width="'+1.7*u+'"/>'
   obstacles.push({...p,w:7*u,h:7*u})
  }
  const candidates=[-1,1].map(sign=>advance(g,normal,sign*(gap/2+29*u)))
  const room=p=>Math.min(p.x,W-p.x,p.y,H-p.y,...line.map(q=>distance(p,q)),...obstacles.map(q=>distance(p,q)))
  const pos=room(candidates[0])>=room(candidates[1])?candidates[0]:candidates[1]
  obstacles.push({...pos,w:14*u,h:14*u})
  const start=i===order[0]
  svg+='<circle class="badge" cx="'+pos.x+'" cy="'+pos.y+'" r="'+14*u+'" fill="'+(start?'#995020':'#fffef5')+'"/><text x="'+pos.x+'" y="'+pos.y+'" dy=".35em" text-anchor="middle" font-weight="bold" font-size="'+18*u+'" fill="'+(start?'white':'#164536')+'">'+(i+1)+'</text><circle cx="'+pos.x+'" cy="'+pos.y+'" r="'+24*u+'" fill="transparent"/></g>'
 })
 svg+=routeArrows(legs,line,u,obstacles)
 $('field').setAttribute('viewBox',[-35*u,-18*u,W+70*u,H+36*u].join(' '))
 $('field').innerHTML=svg
 if(classicRoute)$('cue').textContent+=' Older saved route. Change the difficulty to apply the new level settings.'
 if(legs.length)legLabels(legs,unit,u,obstacles)
 else $('legs').innerHTML=''
}
const orderOf=legs=>[legs[0].from,...legs.map(l=>l.to)]
function showRoute(index){
 variant=index
 seenRoutes.add(index)
 $('notice').textContent=''
 render()
 persist()
}
function pickerMode(active){
 $('picker').hidden=$('pickHint').hidden=!active
 $('plan').closest('section').classList.toggle('picking',active)
}
$('choose').onclick=()=>{
 let prefix=[]
 const all=availableRoutes.map(legs=>orderOf(legs).map(id=>gateNumbers[id-1]))
 pickerMode(true)
 $('renumber').textContent=$('fixedNumbers').checked?'Your gate numbers will stay fixed.':'When you apply the route, gates will be numbered in driving order.'
 const gates=[...$('field').querySelectorAll('.gate')]
 const u=Math.min(layoutArgs[0]/760,layoutArgs[1]/380)
 const draft=document.createElementNS('http://www.w3.org/2000/svg','g')
 $('field').insertBefore(draft,gates[0])
 const buttons=gates.map((g,i)=>{
  const b=document.createElement('button')
  b.textContent=i+1
  b.onclick=()=>{prefix.push(i+1);refresh()}
  g.onclick=()=>b.click()
  g.querySelector('.badge').setAttribute('r',19*u)
  g.querySelector('text').setAttribute('font-size',24*u)
  return b
 })
 $('pickGates').replaceChildren(...buttons)
 function refresh(){
  const matches=[],allowed=new Set()
  all.forEach((order,index)=>{
   if(prefix.every((v,i)=>order[i]===v)){
    matches.push(index)
    allowed.add(order[prefix.length])
   }
  })
  const index=matches[0],complete=prefix.length===all[index].length
  $('pickOrder').textContent=prefix.join(' → ')||'Choose the first gate'
  $('undoGate').disabled=$('clearGates').disabled=$('applyOrder').disabled=!prefix.length
  $('applyOrder').textContent=matches.length===1?'Use route':'Complete route for me'
  $('matches').textContent=complete?'Route complete':matches.length===1?'Only remaining route: '+all[index].join(' → '):matches.length.toLocaleString()+' possible routes'
  buttons.forEach((b,i)=>{
   b.disabled=!allowed.has(i+1)
   gates[i].classList.toggle('allowed',!b.disabled)
   gates[i].classList.toggle('chosen',prefix.includes(i+1))
  })
  draft.innerHTML=availableRoutes[index].slice(0,Math.max(0,prefix.length-1)).map(leg=>{
   const points=Array.from({length:121},(_,i)=>leg.point(i/120)).map(p=>p.x+','+p.y).join(' ')
   return '<polyline points="'+points+'" stroke="#18543f" stroke-width="'+3*u+'" fill="none"/>'
  }).join('')
  $('applyOrder').onclick=()=>{showRoute(index);$('choose').focus({preventScroll:true})}
 }
 $('undoGate').onclick=()=>{prefix.pop();refresh()}
 $('clearGates').onclick=()=>{prefix=[];refresh()}
 $('cancelOrder').onclick=()=>{render();$('choose').focus({preventScroll:true})}
 refresh()
 $('pickHint').scrollIntoView({block:'start'})
 buttons.find(b=>!b.disabled)?.focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('picker').hidden)$('cancelOrder').click()
})
function crossingScore(legs){
 // Use intersections of non-adjacent gate-to-gate chords as a cheap
 // ranking heuristic. Reward changes of line and returns behind a gate.
 const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)
 let score=0
 for(let i=0;i<legs.length;i++){
  const {a,b}=legs[i]
  if(Math.cos(bearing(a,b)-a.angle)<0)score+=.65
  for(let j=0;j<i-1;j++){
   const {a:c,b:d}=legs[j]
   if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)score++
  }
 }
 return score
}
function challengingRoute(){
 const pool=ranking.filter(r=>!seenRoutes.has(r.index)&&r.index!==variant)
 if(!pool.length)return 0
 const best=pool.slice(0,Math.max(1,Math.ceil(pool.length*.12)))
 return best[Math.floor(Math.random()*best.length)].index
}
$('complex').onclick=()=>{
 if(routeCount<2)return
 if(seenRoutes.size>=routeCount)seenRoutes.clear()
 seenRoutes.add(variant)
 showRoute(challengingRoute())
}

// Check the actual rendered segments, including distant parts of the same
// leg. Ignore only the short stretch of line directly under the arrow.
function routeArrows(legs,line,u,obstacles){
 let svg=''
 for(const [i,leg] of legs.entries()){
  let best=null
  for(let k=8;k<=112;k+=2){
   const p=line[i*121+k]
   let room=50*u
   for(const q of obstacles){
    room=Math.min(room,Math.max(Math.abs(q.x-p.x)-q.w,Math.abs(q.y-p.y)-q.h))
   }
   for(let j=0;j<line.length-1&&room>10*u;j++){
    const step=j%121
    if(step===120)continue
    if(Math.floor(j/121)===i&&Math.abs(step+.5-k)*leg.length/120<54*u)continue
    const a=line[j],b=line[j+1]
    const dx=b.x-a.x,dy=b.y-a.y
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)))
    room=Math.min(room,Math.sqrt((p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2))
   }
   if(room<14*u)continue
   const t=k/120
   const angle=bearing(leg.point(t-.001),leg.point(t+.001))
   const span=Math.min(.06,16*u/leg.length)
   const bend=1-Math.cos(bearing(leg.point(t-span),p)-bearing(p,leg.point(t+span)))
   const score=room/u-30*Math.abs(t-.5)-90*bend
   if(!best||score>best.score)best={p,angle,room,score}
  }
  // A crowded leg still has its entry arrows at the gates.
  if(!best)continue
  const {p,angle,room}=best
  const scale=Math.min(u,room/20)
  svg+='<path class="routeArrow" data-leg="'+i+'" transform="translate('+p.x+' '+p.y+') rotate('+(angle*180/Math.PI)+') scale('+scale+')" d="M-10 -8 L11 0 -10 8Z" fill="#124a39" stroke="#fffef5" stroke-width="2" stroke-linejoin="round"/>'
  obstacles.push({x:p.x,y:p.y,w:14*scale,h:14*scale})
 }
 return svg
}
