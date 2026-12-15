const levels=['Beginner','Intermediate','Advanced']
let routeCount=0,showDistances=false,options=[]
$('distances').onclick=()=>{
 showDistances=!showDistances
 $('distances').setAttribute('aria-pressed',showDistances)
 $('distances').textContent=showDistances?'Hide distances':'Show distances'
 $('dimensions')?.setAttribute('visibility',showDistances?'visible':'hidden')
}
$('layout').onclick=()=>{
 layoutId=options[(options.findIndex(o=>o.id===layoutId)+1)%options.length].id
 flips=0
 variant=0
 $('notice').textContent='New layout selected. Check gate positions before setting up.'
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
 variant=0
 $('notice').textContent=''
 render()
 if(routeCount)persist()
}
$('all').onclick=()=>swap(flips^((1<<(+$('count').value/2))-1))
$('restore').onclick=()=>swap(0)
function draw(track,W,H,gap,unit,level,focus){
 const gates=track.gates.map((g,i)=>({...g,angle:g.angle+((flips&(1<<i))?Math.PI:0)}))
 const u=Math.min(W/760,H/380),count=gates.length
 const routes=directedRoutes({...track,gates},W,H,gap,+$('diameter').value,flips)
 routeCount=routes.length
 if(variant>=routeCount)variant=0
 const legs=routes[variant]||[]
 const order=legs.length?[legs[0].from-1,...legs.map(l=>l.to-1)]:[]
 const open=order[0]!==order.at(-1)
 $('next').disabled=routeCount<2
 $('directions').hidden=false
 $('switches').replaceChildren(...gates.map((g,i)=>{
  const button=document.createElement('button')
  button.textContent='Gate '+(i+1)
  button.setAttribute('aria-pressed',!!(flips&(1<<i)))
  button.onclick=()=>{swap(flips^(1<<i));$('switches').children[i].focus({preventScroll:true})}
  return button
 }))
 if(!routeCount){
  $('save').disabled=$('print').disabled=true
  $('warning').textContent='No complete route found for these gate directions. Swap another gate or reset directions.'
 }
 $('title').textContent=track.name
 $('number').textContent=levels[level]+(routeCount?' · Route '+(variant+1)+' of '+routeCount:' · Gate setup')
 $('order').innerHTML=order.map(i=>'<b>'+(i+1)+'</b>').join(' → ')
 $('cue').textContent=routeCount?'Start at '+(order[0]+1)+'. '+(open?'Finish at '+(order.at(-1)+1)+'. ':'Return to the starting gate. ')+'Follow the gate arrows. '+(routeCount>1?'Next route keeps every gate facing the same way.':'Only one route found with these directions.'):'The arrows show the current entry directions.'
 $('scale').textContent=W+' × '+H+' '+unit
 $('instructions').textContent='Measure from the bottom-left corner in '+unit+'. Gate centers are listed first. Use the cone coordinates below for angled gates.'
 $('pairs').hidden=false
 $('rows').innerHTML=$('edges').innerHTML=''
 const obstacles=[]
 let svg='<defs><pattern id="grass" width="'+W/10+'" height="'+H+'" patternUnits="userSpaceOnUse"><rect width="'+W/20+'" height="'+H+'" fill="#cfe1bf"/></pattern></defs>'
 svg+='<rect width="'+W+'" height="'+H+'" fill="url(#grass)" stroke="#809b75" stroke-dasharray="'+5*u+'"/>'
 const line=legs.flatMap(l=>Array.from({length:121},(_,i)=>l.point(i/120)))
 if(line.length)svg+='<polyline points="'+line.map(p=>p.x.toFixed(4)+','+p.y.toFixed(4)).join(' ')+'" fill="none" stroke="#18543f" stroke-width="'+3*u+'" stroke-linejoin="round"/>'
 for(const leg of legs){
  const p=leg.point(.45),angle=bearing(leg.point(.449),leg.point(.451))
  svg+='<path transform="translate('+p.x+' '+p.y+') rotate('+(angle*180/Math.PI)+') scale('+u+')" d="M-8 -7 L9 0 -8 7Z" fill="#124a39"/>'
  obstacles.push({x:p.x,y:p.y,w:8*u,h:8*u})
 }
 const pair=p=>fmt(p.x)+' / '+fmt(H-p.y)
 gates.forEach((g,i)=>{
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
  svg+='<circle cx="'+pos.x+'" cy="'+pos.y+'" r="'+14*u+'" fill="'+(start?'#995020':'#fffef5')+'"/><text x="'+pos.x+'" y="'+pos.y+'" dy=".35em" text-anchor="middle" font-weight="bold" font-size="'+18*u+'" fill="'+(start?'white':'#164536')+'">'+(i+1)+'</text>'
 })
 $('field').setAttribute('viewBox',[-35*u,-18*u,W+70*u,H+36*u].join(' '))
 $('field').innerHTML=svg
 if(legs.length)legLabels(legs,unit,u,obstacles)
 else $('legs').innerHTML=''
}