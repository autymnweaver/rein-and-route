// Waypoints describe the corners of the track before inserting tangent arcs.
// Coordinates are fractions of the usable field. The sequence is clockwise
// for one-rein exercises, mirrored for the other rein.
const shapes={
 eight:['Open eight',[[0,0],[.21,0],[.79,1],[1,1],[1,0],[.79,0],[.21,1],[0,1]]],
 slant:['Slanted eight',[[0,.18],[.23,0],[.78,.87],[1,1],[1,.09],[.79,.09],[.23,1],[0,1]]],
 weave:['Three passes',[[0,0],[1,0],[1,.5],[0,.5],[0,1],[1,1]],true],
 ripple:['Rolling S',[[0,0],[1,0],[1,.44],[0,.56],[0,1],[1,1]],true],
 wave:['Wave & return',[[0,.2],[.25,0],[.55,.38],[.82,0],[1,0],[1,1],[0,1]]],
 bends:['Double wave',[[0,0],[.25,.32],[.5,0],[.75,.32],[1,0],[1,1],[.75,.68],[.5,1],[.25,.68],[0,1]]],
 waist:['Hourglass',[[0,0],[.5,.32],[1,0],[1,1],[.5,.68],[0,1]]],
 diagonal:['Diagonal return',[[0,0],[.69,0],[1,.58],[1,1],[.31,1],[0,.42]]],
 pear:['Teardrop',[[0,.5],[.68,0],[1,.1],[1,.9],[.68,1]]],
 kite:['Kite',[[0,.5],[.58,0],[1,.5],[.58,1]]],
 corners:['Four corners',[[0,0],[1,0],[1,1],[0,1]]],
 dogleg:['Offset loop',[[0,0],[.52,0],[.52,.38],[1,.38],[1,1],[0,1]]],
 pocket:['Inward bend',[[0,0],[.5,.52],[1,0],[1,1],[0,1]]],
 cross:['Cross & return',[[0,1],[.72,0],[1,0],[1,.68],[0,.68],[0,0],[.28,0],[1,1]],true],
 hook:['Hook & return',[[0,.08],[.35,.08],[.64,.46],[.8,0],[1,0],[1,1],[0,1]]],
 rail:['Long diagonal',[[0,0],[1,0],[1,.44],[.33,1],[0,1]]]
}
const choices=[
 [['eight','waist','wave'],['wave','weave','eight'],['slant','diagonal','bends','weave']],
 [['wave','slant','eight'],['ripple','waist','slant'],['slant','bends','weave']],
 [['slant','bends','ripple'],['bends','cross','slant'],['cross','ripple','hook']]
]
const oneRein=[
 [['corners','diagonal','rail'],['rail','pear','waist'],['diagonal','wave','corners']],
 [['pear','waist','rail'],['waist','wave','diagonal'],['wave','dogleg','pear']],
 [['kite','pocket','diagonal'],['pocket','hook','waist'],['hook','bends','dogleg']]
]
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const advance=(p,a,d)=>({x:p.x+d*Math.cos(a),y:p.y+d*Math.sin(a)})
const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
function roundTrack(vertices,open,preferred){
 const n=vertices.length
 const corners=vertices.map((p,i)=>{
  const a=bearing(vertices[(i+n-1)%n],p),b=bearing(p,vertices[(i+1)%n])
  const delta=open&&(i===0||i===n-1)?0:Math.atan2(Math.sin(b-a),Math.cos(b-a))
  return {p,a,b,delta,t:Math.tan(Math.abs(delta)/2)}
 })
 let radius=preferred
 for(let i=0;i<n-Number(open);i++){
  const c=corners[i],d=corners[(i+1)%n]
  radius=Math.min(radius,.995*distance(c.p,d.p)/(c.t+d.t))
 }
 const parts=[]
 let length=0
 function add(len,sample){
  if(len>1e-7){parts.push({start:length,end:length+len,sample});length+=len}
 }
 for(let i=0;i<n;i++){
  const c=corners[i],d=corners[(i+1)%n],sign=Math.sign(c.delta)
  const entry=advance(c.p,c.a,-radius*c.t)
  const center=advance(entry,c.a+sign*Math.PI/2,radius)
  add(radius*Math.abs(c.delta),s=>{
   const angle=c.a+sign*s/radius
   return {...advance(center,angle-sign*Math.PI/2,radius),angle}
  })
  if(open&&i===n-1)break
  const exit=advance(c.p,c.b,radius*c.t)
  add(distance(exit,advance(d.p,d.a,-radius*d.t)),s=>({...advance(exit,c.b,s),angle:c.b}))
 }
 function at(s){
  s=open?Math.max(0,Math.min(length,s)):((s%length)+length)%length
  const part=parts.find(p=>p.end>=s)||parts.at(-1)
  return {...part.sample(s-part.start),s}
 }
 const line=Array.from({length:501},(_,i)=>at(length*i/500))
 return {at,line,radius,length,open}
}
// Test evenly spaced placements against other gates and remote stretches
// of the track. Keep the best phase so crossings stay free of cones.
function placeGates(track,count,gap,level,returns=false,rand=null){
 const {at,line,length,open}=track,interval=length/count
 let best=null,score=-Infinity
 for(let j=0;j<(open?21:48);j++){
  const gates=Array.from({length:count},(_,i)=>at(interval*(i+(rand?(rand()-.5)*[.18,.29,.36][level]:0)+(open ? .24+.026*j : (j+.5)/48)+[.08,.15,.23][level]*Math.sin((i+.25)*Math.PI*2*(count/2-1)/count))))
  let nearest=Infinity,other=Infinity
  for(const [i,g] of gates.entries()){
   for(let k=0;k<i;k++)nearest=Math.min(nearest,distance(g,gates[k]))
   for(const q of line){
    const delta=Math.abs(g.s-q.s)
    if((open?delta:Math.min(delta,length-delta))>interval*.48)
     other=Math.min(other,distance(g,q))
   }
  }
  if(returns){
   const behind=gates.some((a,i)=>{
    const b=gates[i+1]
    if(!b)return false
    const projection=(b.x-a.x)*Math.cos(a.angle)+(b.y-a.y)*Math.sin(a.angle)
    return projection < -gap && Math.abs(Math.sin(b.angle-a.angle))>.24
   })
   if(!behind)continue
  }
  const quality=Math.min(nearest,other*2)+other*.1
  if(nearest>gap*2&&other>gap&&quality>score){best=gates;score=quality}
 }
 return best
}
function layouts(W,H,count,level,focus,diameter,gap,preferred=''){
 if(preferred.startsWith('~')){
  const generated=randomLayout(preferred,W,H,count,level,focus,diameter,gap)
  if(generated)return [generated]
 }
 const size=Math.min(W,H),pad=Math.max(size*.105,gap*1.05)
 if(size<=pad*2)return []
 const pool=(focus?oneRein:choices)[level][count/2-2]
 const names=new Set([...pool,...(focus?['rail','diagonal','corners','wave','waist']:['eight','weave','wave','waist','bends','diagonal'])])
 if(focus===3){
  names.clear()
  for(const id of [['ripple','eight','wave'],['slant','cross','bends'],['cross','bends','slant']][level].concat(['ripple','eight','wave','weave','waist','hook','slant','cross','bends','dogleg','kite']))names.add(id)
 }
 const results=[]
 for(const id of new Set([preferred,...names])){
  if(!names.has(id))continue
  const [name,coords,open=false]=shapes[id]
  const points=coords.map(([x,y])=>{
   if(focus===2)y=1-y
   if(H>W)[x,y]=[1-y,x]
   return {x:pad+x*(W-2*pad),y:pad+y*(H-2*pad)}
  })
  const track=roundTrack(points,open,Math.max(diameter/2,size*[.265,.206,.155][level]))
  if(track.radius+1e-6<diameter/2)continue
  const gates=placeGates(track,count,gap,level,focus===3)
  if(gates)results.push({...track,gates,name,id})
  if(gates)break
 }
 return results
}
// Each roll has its own seed. Replaying it never depends on earlier rolls.
function randomLayout(id,W,H,count,level,focus,diameter,gap){
 let seed=Number(id.slice(1))
 function rand(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  return seed/4294967296
 }
 const between=(a,b)=>a+(b-a)*rand()
 const pick=items=>items[Math.floor(rand()*items.length)]
 const size=Math.min(W,H),pad=Math.max(size*.105,gap*1.05)
 if(size<=2*pad)return
 const sided=focus===1||focus===2
 const group=level===0&&focus!==3?pick(['switch','sweep','scallop','crossing','turn','combined']):pick(sided?['loop','scallop','turn','turn']:focus===3?
  ['switch','crossing','switch','combined','scallop']:['switch','crossing','scallop','combined','loop'])
 const depth=[.28,.39,.50][level]
 let coords,name,open=false
 if(group==='sweep'){
  const peak=between(.22,.4)
  coords=[[0,.06],[between(.35,.65),peak],[1,.03],[1,1],[between(.35,.65),1-peak*.45],[0,.98]]
  name='Shallow bends'
 }else if(group==='loop'){
  // Walk around a ring of unevenly spaced points, stretching it across the field.
  const n=pick([5,6,7,8]),offset=rand()*Math.PI
  coords=Array.from({length:n},(_,i)=>{
   const a=offset+2*Math.PI*(i+between(-.18,.18))/n
   const r=between(.68,1)
   return [Math.cos(a)*r,Math.sin(a)*r]
  })
  for(const axis of [0,1]){
   const values=coords.map(p=>p[axis]),min=Math.min(...values),range=Math.max(...values)-min
   for(const p of coords)p[axis]=(p[axis]-min)/range
  }
  name=pick(['Sweep','Bending loop','Perimeter turns'])
 }else if(group==='scallop'){
  const edge=n=>Array.from({length:n+1},(_,i)=>[
   (i===0||i===n?i:i+between(-.25,.25))/n,
   i%2?between(.16,depth):between(0,.09)])
  const top=edge(pick([2,3,4])),bottom=edge(pick([1,2,3,4]))
  coords=[...top,...bottom.map(([x,y])=>[1-x,1-y*.82])]
  name='Offset bends'
 }else if(group==='switch'){
  const middle=between(.4,.6),tilt=between(-.11,.11)
  coords=[[0,between(0,.15)],[1,0],[1,middle-tilt],[0,middle+tilt],[0,1],[1,between(.82,1)]]
  if(level&&rand()<.6)coords.splice(1,0,[between(.28,.7),between(.12,.28)])
  open=true
  name='Switchbacks'
 }else if(group==='crossing'){
  const a=between(.14,.31),b=between(.14,.31)
  coords=[[0,between(0,.2)],[a,0],[1-b,between(.78,1)],[1,1],[1,between(0,.18)],[1-a,0],[b,1],[0,between(.8,1)]]
  name='Crossing diagonals'
 }else{
  const pool=group==='turn'?['pear','kite','corners','dogleg','diagonal','pocket','hook','rail','waist','wave']:
    ['eight','slant','cross','ripple','wave','bends','waist','hook','dogleg','weave']
  const template=shapes[pick(pool)]
  name=template[0]
  open=!!template[2]
  coords=template[1].map(([x,y])=>[x+between(-.09,.09),y+between(-.13,.13)].map(v=>Math.max(0,Math.min(1,v))))
 }
 const mirror=sided?focus===2:rand()<.5,rotate=rand()<.5
 const points=coords.map(([x,y])=>{
  if(mirror)y=1-y
  if(rotate){x=1-x;y=1-y}
  if(H>W)[x,y]=[1-y,x]
  return {x:pad+x*(W-2*pad),y:pad+y*(H-2*pad)}
 })
 if(points.some((p,i)=>distance(p,points[(i+1)%points.length])<size*.04))return
 const track=roundTrack(points,open,Math.max(diameter/2,size*[.265,.206,.155][level]*between(.92,1.15)))
 if(!Number.isFinite(track.length)||track.radius<diameter/2||track.length<count*gap*2)return
 const gates=placeGates(track,count,gap,level,focus===3,rand)
 if(!gates)return
 return {...track,gates,name,id,group}
}
function rollLayout(args,current,recent){
 let fallback
 const attempts=args[3]===0&&args[4]===3?360:120
 for(let attempt=0;attempt<attempts;attempt++){
  const id='~'+crypto.getRandomValues(new Uint32Array(1))[0]
  const candidate=randomLayout(id,...args)
  if(!candidate||candidate.id===current?.id)continue
  // Compare actual gate positions irrespective of their driving order.
  const similar=recent.some(previous=>candidate.gates.every(g=>
   previous.some(p=>distance(g,p)<Math.min(args[0],args[1])*.075)))
  if(similar)continue
  if(attempt<18&&(candidate.name===current?.name||candidate.group===current?.group))continue
  const [W,H,,level,,diameter,gap,run,finish]=args
  const total=directedRoutes(candidate,W,H,gap,diameter,0,run,level,finish,true).length
  if(total>1)return candidate
  if(total)fallback??=candidate
 }
 return fallback
}