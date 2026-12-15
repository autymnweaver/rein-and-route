const $=id=>document.getElementById(id), form=$('settings')
const key='rein-route-stable-v2', controls=['animal','cart','focus','count','length','width','units','track','spacing','opening','diameter','difficulty','gait','turnSpace','run']
const fmt=n=>+n.toFixed(2)
function initial(old={}){
 const metric=old.units==='Meters / cm'
 const horses=['Horse','Pony'].map(id=>({id,name:old[id]?.name||id,type:id,level:'Beginner',goals:'',d:Number(old[id]?.d??(metric?12.19:40))}))
 const carts=['Two-wheel','Four-wheel'].map(id=>{
  const c=old[id]||{},w=Number(c.w??(metric?152.4:60))
  return {id,name:id,type:id,w,spacing:c.spacing??(c.e!=null?'custom':'35'),opening:c.opening||(c.e!=null?w+Number(c.e):''),notes:''}
 })
 return {horses,carts,courses:[],setup:{animal:old.animal||'Horse',cart:old.cart||'Two-wheel',units:old.units||'Feet / inches',focus:old.focus||'Balanced turns',count:old.count||'8',length:old.length||240,width:old.width||140}}
}
function guest(){
 try{return JSON.parse(localStorage.getItem(key))||initial(JSON.parse(localStorage.getItem('rein-route-v1'))||{})}
 catch{return initial()}
}
let savedOrder=null,classicRoute=false
let data=guest(),flips=0,variant=0,layoutId=""
const horse=()=>data.horses.find(h=>h.id===$('animal').value)
const carriage=()=>data.carts.find(c=>c.id===$('cart').value)
function selectProfiles(){
 for(const [id,list] of [['animal',data.horses],['cart',data.carts]]){
  const value=$(id).value
  $(id).replaceChildren(...list.map(item=>new Option(item.name,item.id)))
  if(list.some(x=>x.id===value))$(id).value=value
 }
}
function useCart(){
 const c=carriage()
 $('track').value=c.w
 $('spacing').value=c.spacing
 $('opening').value=c.opening
}
function loadSetup(setup,saved=false){
 savedOrder=setup.order||null
 classicRoute=!!(setup.classicRoute||saved&&setup.routeVersion!==2)
 layoutId=setup.layoutId??(saved?'legacy':'')
 $('difficulty').value=setup.difficulty??0
 $('finish').checked=setup.finish??(classicRoute&&!setup.flips&&!(shapes[layoutId]?.[2])&&!setup.variant)
 $('gait').selectedIndex=0
 $('turnSpace').value=$('run').value=''
 selectProfiles()
 $('animal').value=setup.animal
 $('cart').value=setup.cart
 useCart()
 $('diameter').value=horse().d
 for(const id of controls)if(setup[id]!=null)$(id).value=setup[id]
 const oldReverse=!setup.routeVersion&&setup.variant&&setup.focus==='Balanced turns'
 flips=oldReverse?(1<<(Number(setup.count)/2))-1:setup.flips||0
 variant=setup.routeVersion?setup.variant||0:0
 if(!saved&&setup.routeVersion!==2&&+setup.difficulty===2&&variant===0)variant=-1
 $('notice').textContent=''
 render()
}
function snapshot(){
 return {...Object.fromEntries(controls.map(id=>[id,$(id).value])),variant,layoutId,flips,classicRoute,order:availableRoutes[variant]?orderOf(availableRoutes[variant]).join(''):null,finish:$('finish').checked,routeVersion:2}
}
function persist(){
 if(!routeCount||!form.checkValidity()||($('spacing').value==='custom'&&+$('opening').value<=+$('track').value)){
  $('status').textContent='Check measurements to save changes.'
  return false
 }
 data.setup=snapshot()
 return storeData()
}
function storeData(){
 try{localStorage.setItem(key,JSON.stringify(data));$('status').textContent='Guest · Saved in this browser.';return true}
 catch{$('status').textContent='Browser storage unavailable. Changes are temporary.';return false}
}
function convert(metric){
 const L=metric ? 0.3048 : 1/0.3048,S=metric?2.54:1/2.54
 const scale=(obj,id,factor)=>{if(obj[id])obj[id]=fmt(obj[id]*factor)}
 for(const id of ['length','width','diameter','turnSpace','run'])scale($(id),'value',L)
 for(const id of ['track','opening'])scale($(id),'value',S)
 for(const h of data.horses)scale(h,'d',L)
 for(const c of data.carts)for(const id of ['w','opening','overall','shafts','wheelbase','bodyWidth'])scale(c,id,S)
}
form.oninput=e=>{
 const id=e.target.id
 if(['focus','difficulty','count','finish','gait'].includes(id))classicRoute=false
 if(id==='spacing'&&$('spacing').value==='custom'&&!$('opening').value){
  $('opening').value=fmt(+$('track').value+Number(carriage().spacing==='30'?30:35)/($('units').selectedIndex?1:2.54))
 }
 if(['gait','animal','cart'].includes(id)){
  $('turnSpace').value=$('run').value=''
 }
 if(['gait','turnSpace','run','finish'].includes(id))variant=-1
 if(id==='units')convert($('units').selectedIndex)
 if(id==='animal')$('diameter').value=horse().d
 if(id==='cart')useCart()
 if(['count','difficulty','focus'].includes(id)){variant=-1;flips=0;layoutId=''}
 if(['track','spacing','opening'].includes(id)&&$('track').validity.valid&&
    ($('spacing').value!=='custom'||+$('opening').value>+$('track').value)){
  Object.assign(carriage(),{w:+$('track').value,spacing:$('spacing').value,opening:$('opening').value})
 }
 $('notice').textContent=''
 render()
 persist()
}
function panel(title,html,action,save){
 $('heading').textContent=title
 $('fields').innerHTML=html
 $('problem').textContent=''
 $('submit').hidden=!action
 $('submit').textContent=action||''
 $('editor').onsubmit=async e=>{
  e.preventDefault()
  if(!save)return
  $('submit').disabled=true
  try{await save()}catch(err){$('problem').textContent=err.message}
  finally{$('submit').disabled=false}
 }
 if(!$('panel').open)$('panel').showModal()
}
$('close').onclick=()=>$('panel').close()
const nameField='<label>Name<input id="itemName" required maxlength="64" autocomplete="off"></label>'
function nameOf(list,except){
 const value=$('itemName').value.trim()
 if(!value)throw Error('Enter a name.')
 if(list.some(x=>x!==except&&x.name.toLowerCase()===value.toLowerCase()))throw Error('That name is already in use. Choose another.')
 return value
}
function edit(isHorse,add){
 const list=isHorse?data.horses:data.carts
 const existing=add?null:isHorse?horse():carriage()
 const metric=$('units').selectedIndex
 const dimension=(id,label,required=false)=>'<label>'+label+' ('+(id==='d'?(metric?'m':'ft'):(metric?'cm':'in'))+')<input type="number" min="0.01" step="any" id="'+id+'" '+(required?'required':'')+'></label>'
 const measurements=isHorse?['d']:['w','bodyWidth','overall','wheelbase','shafts']
 const fields=isHorse?['type','level','goals']:['type','notes']
 panel((add?'Add ':'Edit ')+(isHorse?'horse or pony':'carriage'),nameField+(isHorse?
  '<label>Type<select id="type"><option>Horse</option><option>Pony</option></select></label><label>Experience<select id="level"><option>Beginner</option><option>Developing</option><option>Intermediate</option><option>Advanced</option></select></label>'+dimension('d','Comfortable turning diameter',true)+'<label>What are you working on?<textarea id="goals" maxlength="1200" placeholder="Gentle right turns, steady rhythm…"></textarea></label>':
  '<label>Type<select id="type"><option>Two-wheel</option><option>Four-wheel</option></select></label>'+dimension('w','Wheel track width',true)+dimension('bodyWidth','Overall width')+dimension('overall','Overall length')+dimension('wheelbase','Wheelbase')+dimension('shafts','Shaft length')+'<label>Carriage notes<textarea id="notes" maxlength="1200"></textarea></label>'),'Save profile',()=>{
  const item=existing||{id:crypto.randomUUID(),spacing:'35',opening:''}
  item.name=nameOf(list,existing)
  for(const id of fields)item[id]=$(id).value.trim()
  for(const id of measurements)item[id]=$(id).value?+$(id).value:''
  if(add)list.push(item)
  selectProfiles()
  if(isHorse){$('animal').value=item.id;$('diameter').value=item.d}
  else{$('cart').value=item.id;useCart()}
  $('panel').close()
  $('notice').textContent=''
  render()
  if(!persist())storeData()
 })
 if(existing){
  $('itemName').value=existing.name
  for(const id of [...fields,...measurements])if(existing[id]!=null)$(id).value=existing[id]
 }else if(isHorse)$('d').value=metric?12.19:40
 $('itemName').focus()
}
$('newHorse').onclick=()=>edit(true,true)
$('newCart').onclick=()=>edit(false,true)
$('editHorse').onclick=()=>edit(true,false)
$('editCart').onclick=()=>edit(false,false)
$('save').onclick=()=>{
 panel('Save course',nameField+'<p>Includes your pairing, field, cone spacing and route direction.</p>','Save course',()=>{
  const name=nameOf(data.courses)
  data.courses.unshift({id:crypto.randomUUID(),name,setup:snapshot()})
  $('panel').close()
  $('notice').textContent=persist()?'Saved “'+name+'” to My courses.':'Course is only available in this tab.'
 })
 $('itemName').focus()
}
function library(){
 panel('My courses','<div id="library"></div>')
 if(!data.courses.length)$('library').textContent='Use Save course to keep your first route here.'
 for(const course of data.courses){
  const s=course.setup,entry=document.createElement('article')
  const title=document.createElement('strong'),detail=document.createElement('p')
  title.textContent=course.name
  detail.textContent=[data.horses.find(x=>x.id===s.animal).name,data.carts.find(x=>x.id===s.cart).name,s.focus,levels[s.difficulty||0],s.count+' cones'].join(' · ')
  entry.append(title,detail)
  function button(text,fn){
   const b=document.createElement('button')
   b.type='button';b.textContent=text;b.onclick=fn;entry.append(b)
  }
  button('Open',()=>{
   if(s.units!==$('units').value)convert(s.units==='Meters / cm')
   loadSetup(s,true)
   $('notice').textContent='Opened “'+course.name+'” with its saved measurements.'
   persist()
   $('panel').close()
  })
  button('Rename',()=>{
   panel('Rename course',nameField,'Rename',()=>{
    course.name=nameOf(data.courses,course)
    storeData()
    library()
   })
   $('itemName').value=course.name
  })
  button('Delete',()=>{
   if(confirm('Delete “'+course.name+'”?')){
    data.courses=data.courses.filter(x=>x!==course)
    storeData()
    library()
   }
  })
  $('library').append(entry)
 }
}
$('browse').onclick=library