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
 [['eight','waist','wave'],['weave','wave','eight'],['bends','weave','slant']],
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
function placeGates(track,count,gap,level,returns=false){
 const {at,line,length,open}=track,interval=length/count
 let best=null,score=-Infinity
 for(let j=0;j<(open?21:48);j++){
  const gates=Array.from({length:count},(_,i)=>at(interval*(i+(open ? .24+.026*j : (j+.5)/48)+[.08,.15,.23][level]*Math.sin((i+.25)*Math.PI*2*(count/2-1)/count))))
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
function layouts(W,H,count,level,focus,diameter,gap){
 const size=Math.min(W,H),pad=Math.max(size*.105,gap*1.05)
 if(size<=pad*2)return []
 const pool=(focus?oneRein:choices)[level][count/2-2]
 const names=new Set([...pool,...(focus?['rail','diagonal','corners','wave','waist']:['eight','weave','wave','waist','bends','diagonal'])])
 if(focus===3){
  names.clear()
  for(const id of [['ripple','eight','wave'],['slant','cross','bends'],['cross','bends','slant']][level].concat(['ripple','eight','wave','weave','waist','hook','slant','cross','bends','dogleg','kite']))names.add(id)
 }
 const results=[]
 for(const id of names){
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
  if(results.length===3)break
 }
 return results
}