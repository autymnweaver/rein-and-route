const $=id=>document.getElementById(id), form=$('settings')
const key='rein-route-v1', controls=['animal','cart','focus','count','length','width','units']
let data={},variant=0
try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
for(const id of controls)if(data[id]!=null)$(id).value=data[id]
function equine(){
 const a=data[$('animal').value]||{}
 $('nickname').value=a.name||''
 $('diameter').value=a.d??40
}
function profiles(){
 equine()
 const c=data[$('cart').value]||{}
 $('track').value=c.w??60
 $('spacing').value=c.spacing??(c.e!=null?'custom':'35')
 $('opening').value=c.opening??(c.e!=null?Number(c.w)+Number(c.e):'')
}
profiles()
const fmt=n=>+n.toFixed(2)
function render(){
 const metric=$('units').selectedIndex, unit=metric?'m':'ft',small=metric?'cm':'in'
 document.querySelectorAll('.large').forEach(x=>x.textContent=unit)
 document.querySelectorAll('.small').forEach(x=>x.textContent=small)
 const track=+$('track').value, custom=$('spacing').value==='custom'
 $('customRow').hidden=$('opening').disabled=!custom
 const gate=custom?+$('opening').value:track+Number($('spacing').value)/(metric?1:2.54)
 const W=+$('length').value,H=+$('width').value
 const issue=!$('track').validity.valid?'Enter your wheel track width.':
 custom&&!$('opening').validity.valid?'Enter the full distance between cones.':
 gate<=track?'The opening must be wider than your wheel track.':''
 $('gapNote').textContent=issue||('Inside edge to inside edge: '+fmt(gate)+' '+small+'. '+(custom?'Total clearance: '+fmt(gate-track)+' '+small+'.':'Preset adds '+$('spacing').value+' cm in total.'))
 const n=+$('count').value/4,f=$('focus').selectedIndex
 const r=Math.min(W*.215,H*.26), mid=H/2, gap=gate/(metric?100:12)
 const left=r+W*.085,right=W-left,step=Math.min(W*.052,(right-left)*.18)
 const error=!form.checkValidity()||![W,H,r,gate].every(Number.isFinite)?'Check the field and profile measurements.':2*r<+$('diameter').value?'The end turns are smaller than the selected turning diameter. Increase the field size.':gap>=Math.min(H-2*r,2*r,step*2)?'The gates are too wide for this layout. Check your measurements.':''
 $('warning').textContent=issue||error
 $('plan').hidden=!!(issue||error)
 $('next').disabled=!!(issue||error)
 $('number').textContent='Route '+(variant+1)+' of 2'
 $('title').textContent=['Figure eight','Right-hand oval','Left-hand oval'][f]
 $('info').textContent=[$('nickname').value||$('animal').value,$('cart').value,2*n+' gates',issue?'':fmt(gate)+' '+small+' opening'].filter(Boolean).join(' · ')
 if(issue||error)return
 const points=[]
 for(let i=0;i<n;i++)points.push([left+i*step,mid-r])
 for(let i=0;i<n;i++)points.push([right-i*step,mid+r])
 // Each row is traversed as two groups, leaving the middle free for a crossing.
 const k=Math.floor(n/2)
 for(let i=k;i<n;i++){
 points[i][0]=right-(n-1-i)*step
 points[n+i][0]=left+(n-1-i)*step
 }
 const group=(start,end)=>Array.from({length:end-start},(_,i)=>i+start)
 const A=group(0,k),B=group(k,n),C=group(n,n+k),D=group(n+k,2*n)
 let seq=f?[...A,...B,...C,...D]:[...A,...C.slice().reverse(),...B.slice().reverse(),...D]
 if(f===2||(!f&&variant))seq.reverse()
 if(f&&variant)seq.push(...seq.splice(0,n))
 const u=Math.min(W/760,H/380,step/34)
 let svg='<defs><pattern id="grass" width="'+W/10+'" height="'+H+'" patternUnits="userSpaceOnUse"><rect width="'+W/20+'" height="'+H+'" fill="#cfe1bf"/></pattern></defs>'
 svg+='<rect width="'+W+'" height="'+H+'" fill="url(#grass)" stroke="#809b75" stroke-dasharray="'+5*u+'"/>'
 let path='M'+points[seq[0]], arrows=''
 seq.forEach((id,i)=>{
 const [x,y]=points[id],[X,Y]=points[seq[(i+1)%seq.length]]
 const arc=Math.abs(X-x)<.00001&&y!==Y
 const dir=arc?(x<W/2?-1:1):Math.sign(X-x)
 if(arc)path+=' A'+r+' '+r+' 0 0 '+((Y-y)*dir>0?1:0)+' '+X+' '+Y
 else if(y===Y)path+=' L'+X+' '+Y
 else path+=' C'+(x+(X-x)*.43)+' '+y+' '+(X-(X-x)*.43)+' '+Y+' '+X+' '+Y
 let ax=arc?x+dir*r:x+(X-x)*.5,ay=arc?mid:y,angle=arc?90*Math.sign(Y-y):dir>0?0:180
 if(!arc&&y!==Y){ax=x;ay=y}
 arrows+='<path transform="translate('+ax+' '+ay+') rotate('+angle+') scale('+u+')" d="M-8 -7 L9 0 -8 7Z" fill="#124a39"/>'
 })
 svg+='<path d="'+path+'" stroke="#18543f" stroke-width="'+3*u+'" fill="none"/>'+arrows
 $('rows').innerHTML=''
 points.forEach(([x,y],i)=>{
 const side=y<mid?-1:1
 for(const sign of [-1,1])svg+='<circle cx="'+x+'" cy="'+(y+sign*(gap/2+6*u))+'" r="'+6*u+'" fill="#f66b1d" stroke="white" stroke-width="'+1.7*u+'"/>'
 const cy=y+side*(gap/2+29*u)
 svg+='<circle cx="'+x+'" cy="'+cy+'" r="'+14*u+'" fill="'+(i===seq[0]?'#995020':'#fffef5')+'"/><text x="'+x+'" y="'+cy+'" dy=".35em" text-anchor="middle" font-family="system-ui" font-weight="bold" font-size="'+17*u+'" fill="'+(i===seq[0]?'white':'#164536')+'">'+(i+1)+'</text>'
 $('rows').innerHTML+='<tr><td>'+(i+1)+'</td><td>'+fmt(x)+' '+unit+'</td><td>'+fmt(H-y)+' '+unit+'</td></tr>'
 })
 $('field').setAttribute('viewBox',[-18*u,-38*u,W+36*u,H+76*u].join(' '))
 $('field').innerHTML=svg
 $('scale').textContent=W+' × '+H+' '+unit+' · End turns Ø '+fmt(2*r)+' '+unit
 $('order').innerHTML=[...seq,seq[0]].map(i=>'<b>'+(i+1)+'</b>').join(' → ')
 const start=seq[0]
 $('cue').textContent='Start at gate '+(start+1)+' heading '+((start<n)!==(f===2||(!f&&variant))?'right':'left')+'. '+(f?'Next route changes the starting side.':'Next route reverses the figure eight.')+' All gates stay put.'
 $('instructions').textContent='Measure each gate center from the bottom-left corner of the diagram. Place one cone above and one below the center, each with its inside edge '+fmt(gate/2)+' '+small+' from the center.'
}
form.oninput=event=>{
 const id=event.target.id
 if(id==='units'){
 data[$('cart').value]={w:$('track').value,spacing:$('spacing').value,opening:$('opening').value}
 const m=$('units').selectedIndex,L=m?.3048:1/.3048,S=m?2.54:1/2.54
 for(const key of ['length','width'])$(key).value=fmt($(key).value*L)
 for(const name of ['Horse','Pony']){let a=data[name]??={};a.d=fmt((a.d??40)*L)}
 for(const name of ['Two-wheel','Four-wheel']){
  const c=data[name]??={}
  c.w=fmt((c.w??60)*S)
  if(c.e!=null)c.e=fmt(c.e*S)
  if(c.opening)c.opening=fmt(c.opening*S)
 }
 }
 if(id==='units'||id==='cart')profiles()
 if(id==='animal')equine()
 if(id==='focus')variant=0
 render()
 if(!form.checkValidity()||($('spacing').value==='custom'&&+$('opening').value<=+$('track').value)){$('status').textContent='Check measurements to save changes.';return}
 for(const k of controls)data[k]=$(k).value
 data[data.animal]={name:$('nickname').value,d:$('diameter').value}
 data[data.cart]={w:$('track').value,spacing:$('spacing').value,opening:$('opening').value}
 try{localStorage.setItem(key,JSON.stringify(data));$('status').textContent='Saved in this browser.'}catch{$('status').textContent='Storage unavailable.'}
}
$('next').onclick=()=>{variant=1-variant;render()}
$('reset').onclick=()=>{if(confirm('Clear saved profiles and restore sample measurements?')){localStorage.removeItem(key);location.reload()}}
window.onbeforeprint=()=>{$('measure').open=true}
render()
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('sw.js')
