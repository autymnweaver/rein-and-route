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
 const level=+$('difficulty').value
 $('difficulty').setAttribute('aria-valuetext',levels[level])
 Array.from($('levels').children).forEach((el,i)=>el.classList.toggle('active',i===level))
 const legacy=layoutId==='legacy'
 const problem=legacy?error:(!form.checkValidity()||W<=0||H<=0?'Check the field and profile measurements.':'')
 options=problem||issue?[]:layouts(W,H,2*n,level,f,+$('diameter').value,gap)
 const invalid=issue||problem||(!legacy&&!options.length?'No layout fits these measurements and turning diameter. Check the field size and cone opening.':'')
 $('layout').disabled=!!invalid||options.length<(legacy?1:2)
 $('layout').textContent=options.length===1&&!legacy?'One layout fits':'New layout'
 const preview=invalid&&$('field').childElementCount>0
 $('warning').textContent=invalid+(preview?' Showing the last valid plan.':'')
 $('plan').hidden=!!invalid&&!preview
 $('measure').hidden=!!invalid
 $('summary').textContent=[horse().level,horse().goals].filter(Boolean).join(' · ')
 $('save').disabled=$('print').disabled=$('next').disabled=!!invalid
 if(invalid)return
 $('number').textContent='Route '+(variant+1)+' of 2'
 $('title').textContent=['Figure eight','Right-hand oval','Left-hand oval'][f]
 $('info').textContent=[horse().name,carriage().name,2*n+' gates',issue?'':fmt(gate)+' '+small+' opening'].filter(Boolean).join(' · ')

 if(!legacy){
  const selected=options.find(o=>o.id===layoutId)||options[0]
  layoutId=selected.id
  draw(selected,W,H,gap,unit,level,f)
  return
 }
 $('pairs').hidden=true
 const oldLegs=[]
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
 const offset=path.length
 const arc=Math.abs(X-x)<.00001&&y!==Y
 const dir=arc?(x<W/2?-1:1):Math.sign(X-x)
 if(arc)path+=' A'+r+' '+r+' 0 0 '+((Y-y)*dir>0?1:0)+' '+X+' '+Y
 else if(y===Y)path+=' L'+X+' '+Y
 else path+=' C'+(x+(X-x)*.43)+' '+y+' '+(X-(X-x)*.43)+' '+Y+' '+X+' '+Y
 const segment=document.createElementNS('http://www.w3.org/2000/svg','path')
 segment.setAttribute('d','M'+x+','+y+path.slice(offset))
 const length=segment.getTotalLength()
 oldLegs.push({a:{x,y},b:{x:X,y:Y},from:id+1,to:seq[(i+1)%seq.length]+1,length,point:t=>segment.getPointAtLength(t*length)})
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
 legLabels(oldLegs,unit,u,points.map(([x,y])=>({x,y,w:15*u,h:gap/2+30*u})))
 const start=seq[0]
 $('cue').textContent='Start at gate '+(start+1)+' heading '+((start<n)!==(f===2||(!f&&variant))?'right':'left')+'. '+(f?'Next route changes the starting side.':'Next route reverses the figure eight.')+' All gates stay put.'
 $('instructions').textContent='Measure each gate center from the bottom-left corner of the diagram. Place one cone above and one below the center, each with its inside edge '+fmt(gate/2)+' '+small+' from the center.'
}

$('next').onclick=()=>{variant=1-variant;render();persist()}
window.onbeforeprint=()=>{$('measure').open=true}
loadSetup(data.setup)
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('sw.js')
