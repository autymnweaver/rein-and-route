function render(){
 pickerMode(false)
 const metric=$('units').selectedIndex, unit=metric?'m':'ft',small=metric?'cm':'in'
 document.querySelectorAll('.large').forEach(x=>x.textContent=unit)
 document.querySelectorAll('.small').forEach(x=>x.textContent=small)
 const track=+$('track').value, custom=$('spacing').value==='custom'
 $('customRow').hidden=$('opening').disabled=!custom
 const gate=custom?+$('opening').value:track+Number($('spacing').value)/(metric?1:2.54)
 const W=+$('length').value,H=+$('width').value
 const paced=$('gait').selectedIndex>0
 $('pace').hidden=$('turnSpace').disabled=$('run').disabled=!paced
 const run=paced?+$('run').value:0
 const diameter=Math.max(+$('diameter').value,paced?+$('turnSpace').value:0)
 $('paceHint').textContent='Use measurements for this turnout at the planned gait. The horse profile sets a minimum diameter of '+$('diameter').value+' '+unit+'.'
 const issue=paced&&(!run||!+$('turnSpace').value)?'Enter turn diameter and straight distance for this gait.':
 !$('track').validity.valid?'Enter your wheel track width.':
 custom&&!$('opening').validity.valid?'Enter the full distance between cones.':
 gate<=track?'The opening must be wider than your wheel track.':''
 $('gapNote').textContent=issue||('Inside edge to inside edge: '+fmt(gate)+' '+small+'. '+(custom?'Total clearance: '+fmt(gate-track)+' '+small+'.':'Preset adds '+$('spacing').value+' cm in total.'))
 const n=+$('count').value/4,f=$('focus').selectedIndex
 const r=Math.min(W*.215,H*.26), mid=H/2, gap=gate/(metric?100:12)
 const left=r+W*.085,right=W-left,step=Math.min(W*.052,(right-left)*.18)
 const error=!form.checkValidity()||![W,H,r,gate].every(Number.isFinite)?'Check the field and profile measurements.':2*r<diameter?'The end turns are smaller than the selected turning diameter. Increase the field size.':gap>=Math.min(H-2*r,2*r,step*2)?'The gates are too wide for this layout. Check your measurements.':''
 const level=+$('difficulty').value
 $('difficultyHint').textContent=['Wide arcs, left and right bends, and room for cutbacks.','Two or three cutbacks with changes of direction.','Multiple changes of line, crossings and angled returns.'][level]
 $('difficulty').setAttribute('aria-valuetext',levels[level])
 Array.from($('levels').children).forEach((el,i)=>el.classList.toggle('active',i===level))
 const legacy=layoutId==='legacy'
 const problem=legacy?error:(!form.checkValidity()||W<=0||H<=0?'Check the field and profile measurements.':'')
 layoutArgs=[W,H,2*n,level,f,diameter,gap,run,$('finish').checked]
 if(historyKey!==layoutArgs.join('|')){
  historyKey=layoutArgs.join('|')
  pastLayouts=[]
  recentGates=[]
 }
 options=problem||issue?[]:layouts(...layoutArgs.slice(0,7),layoutId)
 const invalid=issue||problem||(!legacy&&!options.length?'No layout fits these measurements and turning diameter. Check the field size and cone opening.':'')
 $('reroute').hidden=!!invalid
 $('layout').disabled=!!invalid
 $('previous').disabled=!!invalid||!pastLayouts.length

 const preview=!paced&&invalid&&$('field').childElementCount>0
 $('warning').textContent=invalid+(preview?' Showing the last valid plan.':'')
 $('plan').hidden=!!invalid&&!preview
 $('directions').hidden=$('measure').hidden=!!invalid
 $('summary').textContent=[horse().level,horse().goals].filter(Boolean).join(' · ')
 $('save').disabled=$('print').disabled=$('next').disabled=!!invalid
 if(invalid){routeCount=0;return}
 $('number').textContent='Route '+(variant+1)+' of 2'
 $('title').textContent=['Figure eight','Right-hand oval','Left-hand oval'][f]
 $('info').textContent=[horse().name,carriage().name,2*n+' gates',issue?'':fmt(gate)+' '+small+' opening'].filter(Boolean).join(' · ')

 if(paced)$('info').textContent+=' · '+$('gait').value+' · Turns Ø ≥ '+fmt(diameter)+' '+unit+' · Straight '+fmt(run)+' '+unit+' each side'
 if(!legacy){
  let selected=options.find(o=>o.id===layoutId)||options[0]
  if(!layoutId&&!directedRoutes(selected,W,H,gap,diameter,0,run,level,$('finish').checked,true).length){
   selected=rollLayout(layoutArgs,null,[])||selected
  }
  if(layoutId&&layoutId!==selected.id){flips=0;variant=-1}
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
 if(f===2)seq.reverse()


 const gates=points.map(([x,y])=>({x,y}))
 seq.forEach((id,i)=>{
  const [x,y]=points[id],[X,Y]=points[seq[(i+1)%seq.length]]
  let path='M'+x+','+y
 const arc=Math.abs(X-x)<.00001&&y!==Y
 const dir=arc?(x<W/2?-1:1):Math.sign(X-x)
 gates[id].angle=dir>0?0:Math.PI
 if(arc)path+=' A'+r+' '+r+' 0 0 '+((Y-y)*dir>0?1:0)+' '+X+' '+Y
 else if(y===Y)path+=' L'+X+' '+Y
 else path+=' C'+(x+(X-x)*.43)+' '+y+' '+(X-(X-x)*.43)+' '+Y+' '+X+' '+Y
 const segment=document.createElementNS('http://www.w3.org/2000/svg','path')
 segment.setAttribute('d',path)
 const length=segment.getTotalLength()
 oldLegs.push({a:{x,y},b:{x:X,y:Y},from:id+1,to:seq[(i+1)%seq.length]+1,length,point:t=>segment.getPointAtLength(t*length)})
 })
 const name=$('title').textContent
 draw({name,gates,legacyLegs:oldLegs,length:oldLegs.reduce((v,l)=>v+l.length,0),radius:r},W,H,gap,unit,level,f)
}

$('next').onclick=()=>{
 if(routeCount<2)return
 if(seenRoutes.size>=routeCount)seenRoutes.clear()
 seenRoutes.add(variant)
 if(+$('difficulty').value===2){showRoute(challengingRoute());return}
 const remaining=Array.from({length:routeCount},(_,i)=>i).filter(i=>!seenRoutes.has(i))
 showRoute(remaining[Math.floor(Math.random()*remaining.length)])
}
window.onbeforeprint=()=>{$('measure').open=true}
const example=new URLSearchParams(location.search).get('example')
if(['blue','orange'].includes(example)){
 const setup=initial().setup
 loadSetup({...setup,difficulty:2,count:'16',focus:'Left turns',layoutId:'bends',diameter:40,track:60,spacing:'35'})
 const requested=example==='blue'?'12637845':'16724358'
 const index=availableRoutes.findIndex(legs=>orderOf(legs).join('')===requested)
 if(index>=0){
  variant=index
  render()
  $('notice').textContent='Advanced example · Sample measurements. Save course to keep this route.'
 }
 history.replaceState(null,'',location.pathname)
}else loadSetup(data.setup)
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('sw.js')
