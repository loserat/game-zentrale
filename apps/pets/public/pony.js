'use strict'
const $=id=>document.getElementById(id)
const scene=$('scene'), dialog=$('dialog'),content=$('content')
const home=new URL('/',location.origin)
home.port='8100'
$('back').href=home
const icon=id=>'<svg class="art" aria-hidden="true"><use href="#'+id+'"/></svg>'
const cat=document.documentElement.dataset.pet==='cat'
const species=cat?'cat':'pony'
const appPath=cat?'/kotzi/':'/'
const storage=cat?'kotzi-katzen-v1':'ponygotchi-stall-v1'
const singular=cat?'Katze':'Pony'
const collection=cat?'Meine Katzen':'Mein Stall'
const plural=cat?'Katzen':'Ponys'
const thisPet=cat?'diese Katze':'dieses Pony'
const yourPet=cat?'Deine Katze':'Dein Pony'
const valid=k=>/^[a-f0-9]{48}$/.test(k)
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('')
let wallet=null
function basket(){
 try{
  let id=localStorage.getItem('pony-futterkonto-v1')
  if(!valid(id)){
   id=newKey()
   localStorage.setItem('pony-futterkonto-v1',id)
  }
  return id
 }catch{return null}
}
function stable(){
 try{
  const data=JSON.parse(localStorage.getItem(storage))
  if(Array.isArray(data?.ponies))return {...data,ponies:data.ponies.filter(item=>valid(item.key))}
 }catch{}
 return {ponies:[]}
}
let stall=stable(),key,pony,busy=false,editing=false,animation,wakeAt,loading=false
function remember(){
 const data=stable()
 const ponies=[{key,name:pony.name},...stall.ponies,...data.ponies]
 stall={current:key,ponies:ponies.filter((v,i)=>ponies.findIndex(t=>t.key===v.key)===i)}
 try{localStorage.setItem(storage,JSON.stringify(stall))}
 catch{$('error').textContent='Der Browser merkt sich den Zugang nicht. Sichere deinen Link unter „Teilen“.'}
}
const voiceKey=cat?'kotzi-stimme-v1':'ponygotchi-stimme-v1'
const synth=window.speechSynthesis
const canSpeak=!!(synth&&window.SpeechSynthesisUtterance)
const tones={soft:[1.12,.91],bright:[1.21,.98],calm:[1.02,.86]}
const nickname=value=>typeof value==='string'?value.trim().replace(/[^\p{L}\p{M} ’'-]/gu,'').trim().slice(0,16):''
let prefs={name:'',tone:'soft',speaker:'',enabled:false}
try{
 const saved=JSON.parse(localStorage.getItem(voiceKey))
 if(saved)prefs={name:nickname(saved.name),tone:Object.hasOwn(tones,saved.tone)?saved.tone:'soft',speaker:saved.speaker,enabled:saved.enabled===true}
}catch{}
function speakers(){
 if(!canSpeak)return []
 const score=v=>(v.localService?10:0)+(/anna|petra|helena|katja|vicki|sandra|amala|marlene/i.test(v.name)?4:0)+(/de.de/i.test(v.lang)?2:0)
 return synth.getVoices().filter(v=>/^de([-_]|$)/i.test(v.lang)).sort((a,b)=>score(b)-score(a))
}
function speak(text,config){
 if(!canSpeak)return
 const voices=speakers()
 const msg=new SpeechSynthesisUtterance(text)
 const chosen=voices.find(v=>v.voiceURI===config.speaker)||voices[0]
 if(chosen)msg.voice=chosen
 msg.lang=chosen?.lang||'de-DE'
 const [pitch,rate]=tones[config.tone]
 msg.pitch=pitch
 msg.rate=rate
 msg.onerror=e=>{
  if(!['interrupted','canceled'].includes(e.error)&&dialog.open&&$('voiceNote'))$('voiceNote').textContent='Stimme nicht verfügbar. Probiere eine andere deutsche Stimme.'
 }
 synth.cancel()
 synth.speak(msg)
}
function address(text,who=prefs.name){
 return text.replace('{du}',who?', '+who:'')
}
function say(text,read=false){
 text=address(text)
 $('speech').textContent=text
 if(read&&prefs.enabled&&!document.hidden)speak(text,prefs)
}
function voiceIcon(){
 const active=prefs.enabled&&canSpeak
 $('voice').setAttribute('aria-pressed',active)
 $('voice').querySelector('use').setAttribute('href',active?'#sound':'#mute')
}
function fillVoices(){
 const select=$('speaker')
 if(!select||!dialog.open)return
 const chosen=select.value||prefs.speaker
 select.replaceChildren(new Option('Automatisch · Deutsch',''))
 for(const v of speakers())select.add(new Option(v.name+' · '+v.lang,v.voiceURI))
 select.value=chosen
 if(select.selectedIndex<0)select.selectedIndex=0
}
voiceIcon()
if(canSpeak){
 speakers()
 synth.addEventListener?.('voiceschanged',fillVoices)
}
$('voice').onclick=()=>{
 modal(cat?'Deine Katzenstimme':'Deine Pony-Stimme',
  '<label for="friendName">Wie darf ich dich nennen?</label><input id="friendName" maxlength="16" placeholder="z. B. Kim" autocomplete="off">'+
  '<div id="audioPrefs"><label for="tone">Klang</label><select id="tone"><option value="soft">Sanft und herzlich</option><option value="bright">Fröhlich und verspielt</option><option value="calm">Ruhig und kuschelig</option></select>'+
  '<label for="speaker">Stimme auf diesem Gerät</label><select id="speaker"></select>'+
  '<button class="option" id="listen">„Danke!“ anhören</button></div>'+
  '<small id="voiceNote" role="status"></small><button class="primary" id="voiceOn">Mit Stimme speichern</button><button class="option" id="voiceOff">Nur Sprechblasen</button>')
 $('friendName').value=prefs.name
 $('tone').value=prefs.tone
 $('audioPrefs').hidden=$('voiceOn').hidden=!canSpeak
 $('voiceNote').textContent=canSpeak?'Der Rufname gilt nur in diesem Browser. Leer lassen für eine Ansprache ohne Namen.':'Hier sind nur Sprechblasen verfügbar.'
 fillVoices()
 const read=()=>({name:nickname($('friendName').value),tone:$('tone').value,speaker:$('speaker').value})
 const sample='Danke{du}! Ich hab dich lieb!'
 $('listen').onclick=()=>{
  const config=read()
  const text=address(sample,config.name)
  $('voiceNote').textContent=text
  speak(text,config)
 }
 function saveVoice(enabled){
  prefs={...read(),enabled}
  try{localStorage.setItem(voiceKey,JSON.stringify(prefs))}catch{$('error').textContent='Diese Einstellung gilt nur bis zum Neuladen.'}
  if(canSpeak)synth.cancel()
  voiceIcon()
  dialog.close()
  say(sample,true)
  heart()
 }
 $('voiceOn').onclick=()=>saveVoice(true)
 $('voiceOff').onclick=()=>saveVoice(false)
}
const lines=cat?{
 adopt:['Miau! Hier bleibe ich{du}!'],edit:['Miau! Das steht mir gut!'],
 kibble:['Danke{du}! Das knuspert so schön!','Mmmh! Die Schüssel ist gleich leer!'],
 meal:['Danke{du}! Mein Lieblingsmenü!','Das war lecker{du}!'],
 treat:['Danke{du}! Noch ein Leckerli?','Schnurr … das war fein{du}!'],
 fish:['Danke{du}! Ich liebe Fisch!','Miau! Das war köstlich{du}!'],
 pet:['Danke{du}! Ich schnurre schon!','Kraul mich hinterm Ohr{du}!','Miau! Ich hab dich lieb{du}!','Schnurr … bitte weiterkraulen!'],
 play:['Die Wolle gehört mir{du}!','Hui! Ich hab’s gefangen!'],
 nap:['Ich träume von Mäusen …'],wake:['Miau! Ausgeschlafen{du}!']
}:{
 adopt:['Bei dir fühl ich mich zu Hause{du}!'],edit:['Danke{du}! Das gefällt mir!'],
 apple:['Danke{du}! So ein süßer Apfel!','Knusper, knusper. Danke{du}!'],
 carrot:['Danke{du}! So eine knackige Karotte!','Mmmh! Danke{du}! Meine Lieblingskarotte!'],
 cucumber:['Danke{du}! Die Gurke ist so schön frisch!','Knusper, knusper! Danke für die Gurke{du}!'],
 hay:['Danke{du}! Das duftet nach Sommer.','So leckeres Heu! Danke{du}!'],
 pet:['Danke{du}! Das tut gut!','Hihi, das kitzelt{du}!','Noch ein bisschen hinterm Ohr?','Danke{du}! Ich hab dich lieb!'],
 play:['Hui! Fang den Ball{du}!','Mit dir macht das so viel Spaß!'],
 nap:['Kuschelzeit! Bis gleich{du}.'],wake:['Guten Morgen{du}!']
}
function greeting(){
 if(pony.remaining)return 'Pssst … Ich träume gerade.'
 if(pony.food<30)return cat?'Miau, ist mein Napf schon voll?':'Hast du eine Möhre für mich?'
 if(pony.energy<25)return 'Ich könnte ein Nickerchen brauchen.'
 if(pony.joy<45)return 'Magst du mich kraulen?'
 return cat?'Miau! Schön, dass du da bist{du}!':'Schön, dass du da bist{du}!'
}
function resetScene(){
 clearTimeout(animation)
 scene.classList.remove('happy','eating','playing','wave','bow','dance')
 $('prop').replaceChildren()
}
function heart(x=.45,y=.42){
 const i=document.createElement('i')
 i.innerHTML=icon('heart')
 i.style.left=x*100+'%'
 i.style.top=y*100+'%'
 $('effects').append(i)
 setTimeout(()=>i.remove(),1500)
}
const snacks=cat?{kibble:['Knusper',20],meal:['Menü',32],treat:['Leckerli',15],fish:['Fisch',25]}:{apple:['Apfel',20],carrot:['Karotte',15],cucumber:['Gurke',25],hay:['Heu',32]}
const tricks={
 wave:[cat?'Pfötchen':'Hufgruß','heart','+4 Freude beim Streicheln',cat?'Gib mir fünf{du}!':'Huf drauf{du}!'],
 bow:[cat?'Katzenknicks':'Verbeugung',cat?'fish':'apple','+4 Sättigung pro Futter','Tadaa! Nur für dich{du}!'],
 dance:[cat?'Pfotentanz':'Wiesentanz','ball','Spielen kostet nur 10 Energie','Tanz mit mir{du}!']
}
function react(act,local=true){
 resetScene()
 if(pony.remaining&&act!=='nap'){say(greeting());return}
 if(act==='train'||act==='show'){
  const id=pony.lastSkill,n=pony.lessons[id]
  const line=act==='show'?tricks[id][3]:n===3?'Ich kann’s! Danke{du}!':n===2?'Fast geschafft{du}!':'Übst du noch mal mit mir{du}?'
  say(local?line:address(line,''),local)
  void scene.offsetWidth
  scene.classList.add(id)
  if(n===3){heart(.29,.5);heart(.63,.39);heart(.73,.58)}
  if(local&&n<3){
   $('practice').hidden=false
   $('practice').textContent='Weiter üben · '+n+'/3'
   $('practice').onclick=()=>lesson(id)
  }
  animation=setTimeout(resetScene,1750)
  return
 }
 const options=lines[act]
 const count=act==='pet'?pony.pets:act==='play'?pony.games:pony.feeds
 const line=options[Math.max(0,count-1)%options.length]
 say(local?line:address(line,''),local)
 void scene.offsetWidth
 if(Object.hasOwn(snacks,act)||act==='play'){
  $('prop').innerHTML=icon(act==='play'?'ball':act)
  scene.classList.add(act==='play'?'playing':'eating')
 }else if(act!=='nap'){
  scene.classList.add('happy')
  heart(.32,.43);heart(.55,.35)
 }
 animation=setTimeout(resetScene,1650)
}
const meters={food:'Sättigung',joy:'Freude',energy:'Energie'}
for(const [id,title] of Object.entries(meters)){
 $('meters').insertAdjacentHTML('beforeend','<div class="meter '+id+'"><div>'+title+'<span></span></div><progress aria-label="'+title+'" max="100"></progress></div>')
}
function countdown(){
 const seconds=Math.max(0,Math.ceil((wakeAt-Date.now())/1000))
 $('sleep').querySelector('span').textContent=seconds?'Wecken '+seconds+'s':'Schlafen'
 if(!seconds&&pony.remaining){
  pony.remaining=0
  scene.classList.remove('sleeping')
  $('sleep').querySelector('use').setAttribute('href','#moon')
  say('Ich bin wieder wach!')
  sync()
 }
}
function draw(){
 refreshMarket()
 $('adopt').hidden=true
 $('care').hidden=false
 scene.dataset.coat=pony.coat
 scene.classList.toggle('sleeping',!!pony.remaining)
 $('ponyName').textContent=pony.name
 $('level').textContent='Freundschaft · Stufe '+pony.level
 $('bond').textContent=pony.bond%12+' / 12'
 drawFriendship()
 for(const id of Object.keys(meters)){
  const box=document.querySelector('.meter.'+id)
  box.querySelector('span').textContent=pony[id]+' %'
  box.querySelector('progress').value=pony[id]
 }
 $('sleep').querySelector('use').setAttribute('href',pony.remaining?'#sun':'#moon')
 wakeAt=Date.now()+pony.remaining*1000
 countdown()
 $('saved').textContent='Gespeichert · '+pony.pets+'× gestreichelt'
}
function coat(value){
 scene.dataset.coat=value
 for(const b of $('coats').children)b.setAttribute('aria-pressed',value===b.dataset.coat)
}
for(const b of $('coats').children)b.onclick=()=>coat(b.dataset.coat)
function form(edit=false){
 if(busy)return
 $('practice').hidden=true
 resetScene()
 editing=edit
 $('error').textContent=''
 $('care').hidden=true
 $('adopt').hidden=false
 $('adopt').querySelector('h2').textContent=edit?'Name und Fell ändern':cat?'Dein kleines Kätzchen':'Dein kleines Pony'
 $('nickname').value=edit?pony.name:''
 $('confirm').textContent=edit?'Speichern':'Einziehen lassen'
 $('cancel').hidden=!pony
 scene.classList.remove('sleeping')
 coat(edit?pony.coat:cat?'tiger':'honig')
 say(edit?'Wie sehe ich aus?':'Wie soll ich heißen?')
}
$('rename').onclick=()=>form(true)
$('cancel').onclick=()=>{if(!busy){$('error').textContent='';draw();say(greeting());sync()}}
const names=cat?['Mochi','Minka','Simba','Keks','Schnurri','Nala','Fips','Pepper','Lotti','Momo']:['Flöckchen','Muffin','Zimtstern','Pünktchen','Peaches','Rosalie','Toffee','Flocke','Luna','Keks']
$('idea').onclick=()=>{
 const picks=names.filter(name=>name!==$('nickname').value)
 $('nickname').value=picks[Math.floor(Math.random()*picks.length)]
}
async function request(id,input){
 const opts={headers:{[cat?'X-Cat':'X-Pony']:id},signal:AbortSignal.timeout(9000)}
 const owner=basket()
 if(owner)opts.headers['X-Basket']=owner
 if(input){
  opts.method='POST'
  opts.headers['Content-Type']='application/json'
  opts.body=JSON.stringify(input)
 }
 const response=await fetch(cat?'/pony/kotzi':'/pony',opts)
 const data=await response.json()
 if(!response.ok)throw Object.assign(Error(data.error),{status:response.status})
 return data
}
async function apply(id,input){
 if(busy)return
 busy=true
 const previous=id===key?pony:null
 $('practice').hidden=true
 $('error').textContent=''
 $('confirm').disabled=true
 $('saved').textContent='Speichere …'
 try{
  const data=await request(id,input)
  key=id;pony=data[species];wallet=data.wallet
  remember();draw()
  if(data.text)say(data.text.replace('Danke, ich','Danke{du}! Ich'),true)
  else if(input?.action==='claim')say(pony.reward==='mine'?'Danke für die tolle Pflege{du}!':'Schau in unsere Freundschaft.',true)
  else if(input){
   react(input.action)
   if(previous&&pony.reward==='mine'&&(previous.reward!=='mine'||previous.daily.day!==pony.daily.day)){
    say('Danke{du}! Heute gibt’s '+pony.bonus+' Futterpunkte!',true)
    heart(.65,.46)
   }else if(previous&&pony.level>previous.level)say('Juhu, Stufe '+pony.level+'! Danke{du}!',true)
  }
  else say(greeting())
 }catch(e){
  $('error').textContent=e.name==='Error'?e.message:'Keine Verbindung. Bitte erneut versuchen.'
  $('saved').textContent='Vorgang fehlgeschlagen'
 }finally{busy=false;$('confirm').disabled=false}
}
async function sync(){
 if(document.hidden||busy||loading||!pony||$('care').hidden)return
 loading=true
 const before=pony
 try{
  const data=await request(key)
  if(busy||before!==pony||$('care').hidden)return
  pony=data[species];wallet=data.wallet
  draw()
  if(before.name!==pony.name)remember()
  if(before.version<pony.version){$('practice').hidden=true;react(pony.last,false)}
  else if(before.remaining&&!pony.remaining)say('Ich bin wieder wach!')
 }catch(err){
  if(err.status===410&&!busy&&before===pony){
   pony=null;key=null;form();$('error').textContent=err.message
   return
  }
  if(!busy&&before===pony)$('saved').textContent='Keine Verbindung · Versuche es erneut …'
 }finally{loading=false}
}
$('adopt').onsubmit=e=>{
 e.preventDefault()
 const id=editing?key:newKey()
 apply(id,{action:editing?'edit':'adopt',name:$('nickname').value,coat:scene.dataset.coat})
}
function act(action){
 if(!$('care').hidden)apply(key,{action})
 else {heart();say('Erst brauche ich einen Namen!')}
}
$('pet').onclick=()=>act('pet')
$('play').onclick=()=>act('play')
$('sleep').onclick=()=>act(pony.remaining?'wake':'nap')
let stroke
$('pony').onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 $('pony').setPointerCapture(e.pointerId)
 stroke={x:e.clientX,y:e.clientY,time:0,id:e.pointerId}
}
$('pony').onpointermove=e=>{
 if(stroke?.id!==e.pointerId||e.timeStamp-stroke.time<95)return
 if(Math.hypot(e.clientX-stroke.x,e.clientY-stroke.y)<9)return
 const box=scene.getBoundingClientRect()
 stroke.time=e.timeStamp
 if(!scene.classList.contains('sleeping'))heart((e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height)
 if(!stroke.done){stroke.done=true;act('pet')}
}
$('pony').onpointerup=e=>{
 if(stroke?.id!==e.pointerId)return
 if(!stroke.done)act('pet')
 stroke=null
}
$('pony').onpointercancel=()=>{stroke=null}
$('pony').onclick=e=>{if(!e.detail)act('pet')}
function modal(title,html=''){
 $('heading').textContent=title
 content.innerHTML=html
 dialog.showModal()
}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const days=n=>n+(n===1?' Tag':' Tage')
const taskLabels={feed:'Füttern',pet:'Streicheln',play:'Spielen'}
function lesson(skill){
 if(busy||!pony||$('care').hidden)return
 dialog.close()
 apply(key,{action:pony.lessons[skill]===3?'show':'train',skill})
}
function drawFriendship(){
 const {daily:d,level,lessons,bonus,reward}=pony
 const learned=Object.values(lessons).filter(n=>n===3).length
 const state={mine:'+'+bonus+' FP',pending:'Bonus abholen',limit:'Tageslimit',shared:'Bonus vergeben',offline:'Konto fehlt'}
 $('series').textContent='🔥 '+days(d.streak)+' · '+(state[reward]||d.tasks.length+'/3 heute')
 $('tricks').textContent='Tricks '+learned+'/3'
 if(!dialog.open||!$('journal'))return
 const title=['Neugierig','Gute Freunde','Bestes Team','Unzertrennlich'][Math.min(3,level-1)]
 const extra=Math.min(level-1,5)+(lessons.wave===3?4:0)
 const status={
  mine:'✓ '+bonus+' FP auf deinem Futterkonto',
  shared:'✓ Der Bonus ging an die andere Person.',
  limit:'Du hast den Bonus für '+plural+' heute schon.',
  offline:'Aktiviere den Browserspeicher für den Bonus.',
  pending:'Dein Bonus wartet auf dich.'
 }
 $('rank').textContent=title+' · Stufe '+level
 $('heartCount').textContent=pony.bond%12+' / 12'
 $('heartBar').value=pony.bond%12
 $('benefit').textContent='Streicheln +'+(12+extra)+' Freude · Heute '+d.hearts+'/12 Herzen'
 $('streak').textContent=days(d.streak)+' in Folge'
 $('record').textContent='Rekord '+days(d.best)
 $('dailyStatus').textContent=status[reward]||'Alle drei erledigen für +'+bonus+' Futterpunkte'
 $('careRate').textContent=careRate(pony.rate)
 $('claim').hidden=reward!=='pending'
 for(const [id,label] of Object.entries(taskLabels)){
  const b=$('task-'+id),done=d.tasks.includes(id)
  b.disabled=done
  b.textContent=(done?'✓ ':'')+label
 }
 $('cost').textContent=pony.remaining?'Erst aufwachen, dann üben.':'3 Übungen pro Trick · je 5 Energie'
 for(const [id,[name,,effect]] of Object.entries(tricks)){
  const b=$('lesson-'+id),n=lessons[id]||0,required=pony.skills[id]
  const learned=n===3,locked=!learned&&level<required
  b.disabled=locked||!!pony.remaining
  b.textContent=locked?'Stufe '+required:learned?'Zeigen':'Üben'
  b.setAttribute('aria-label',name+' · '+b.textContent)
  b.parentElement.classList.toggle('learned',learned)
  $('count-'+id).textContent=learned?'✓':n+'/3'
  $('effect-'+id).textContent=effect
 }
}
$('friendship').onclick=()=>{
 if(!pony||busy)return
 modal('Freundschaft','<div id="journal">'+
  '<div class="rankCard"><div class="row"><b id="rank"></b><span id="heartCount"></span></div>'+
  '<progress id="heartBar" max="12" aria-label="Herzen bis zur nächsten Stufe"></progress><small id="benefit"></small></div>'+
  '<div class="row seriesRow"><b>🔥 <span id="streak"></span></b><small id="record"></small></div>'+
  '<div class="dailyTasks">'+Object.keys(taskLabels).map(id=>'<button id="task-'+id+'"></button>').join('')+'</div>'+
  '<small id="dailyStatus"></small><button class="option" id="claim" hidden>Bonus abholen</button>'+
  '<h3>Trickschule</h3><small id="cost"></small>'+
  Object.entries(tricks).map(([id,[name,art]])=>'<div class="lesson">'+icon(art)+'<div><b>'+name+' <span id="count-'+id+'"></span></b><small id="effect-'+id+'"></small></div><button id="lesson-'+id+'"></button></div>').join('')+
  '<details><summary>Wie funktioniert das?</summary>'+
  '<p>Jeden Tag füttern, streicheln und spielen. <span id="careRate"></span>. Ein verpasster Tag beendet die Serie. Ein neuer Tag beginnt um Mitternacht in Berlin.</p>'+
  '<p>Der Bonus geht an die Person, die die letzte Aufgabe erledigt. Er zählt einmal pro Tier und höchstens einmal je Tierart und Futterkonto am Tag.</p>'+
  '<p>Streicheln gibt 1 Herz, Füttern 2 und Spielen 3. Pro Tag sind 12 Herzen möglich. Je 12 Herzen steigt eure Stufe. Streicheln bringt mit jeder Stufe 1 Freude mehr, bis zu 5 extra.</p>'+
  '<p>Ein ganzer Tag ohne Pflege ist für die Herzen frei. Jeder weitere ausgelassene Tag kostet 2 Herzen. Gelernte Tricks und ihre Vorteile bleiben für immer. Zeigen ist kostenlos.</p></details></div>')
 for(const id of Object.keys(tricks))$('lesson-'+id).onclick=()=>lesson(id)
 for(const id of Object.keys(taskLabels))$('task-'+id).onclick=()=>{
  dialog.close()
  if(id==='feed')openShop()
  else act(id)
 }
 $('claim').onclick=()=>{dialog.close();apply(key,{action:'claim'})}
 drawFriendship()
}
const offers=cat?{treat:'Leckerli',fish:'Fisch'}:{carrot:'Karotte',cucumber:'Gurke'}
const sources={pflege:'Pflegeserie',hirn:'Hirnschmalz',sudoku:'Sudoku Twist',blocksport:'Blocksport',knueppel:'Knüppel',alien:'Alien ärgert sich',quadro:'quadro4quatschi',flotte:'Flottenfunk',paare:'Paaradies',bruno:'Bruno'}
function careRate(r){
 return r.first+' FP · ab Tag 3 je '+r.third+' FP · ab Tag 7 je '+r.seventh+' FP'+(r.bonus?' · Jeder '+r.every+'. Tag in Folge +'+r.bonus+' FP':'')
}
function rateText(id){
 if(id==='pflege')return ['ponygotchi','kotzi'].map(k=>(k==='kotzi'?'Katze · ':'Pony · ')+careRate(wallet.rates[k])).join(' / ')
 const r=wallet.rates[id],{rounds=0,extra=0}=wallet.played[id]||{}
 if(id==='hirn')return r.round+' FP je Runde · Sieg +'+r.win+' · Rekord +'+r.record+' · Tagesmix +'+r.daily+' · 7/30 Tage +'+r.week+'/'+r.month+' · Limit '+r.cap+' FP/Tag'+(r.bonus?' · '+(rounds%r.every)+'/'+r.every+' bis +'+r.bonus+' FP':'')
 const base=r.unit?r.points+' FP je '+r.unit+' Spielpunkte':'Sieg '+r.win+' FP · Niederlage '+r.loss+' FP'+('draw' in r?' · Remis '+r.draw+' FP':'')+('pair' in r?' · Solo '+r.pair+' FP je Paar':'')
 return base+(r.round?' · Abschluss +'+r.round+' FP':'')+(r.bonus?' · '+(rounds%r.every)+'/'+r.every+' bis +'+r.bonus+' FP':'')+
  (rounds?' · '+rounds+' abgeschlossen':'')+(extra?' · davon '+extra+' FP Bonus':'')
}
let buying=false
function refreshMarket(){
 $('balance').textContent=wallet?wallet.balance.toLocaleString('de-DE')+' FP':'–'
 if(!dialog.open||!$('shopBalance'))return
 $('shopBalance').textContent=wallet?wallet.balance.toLocaleString('de-DE')+' FP':'–'
 $('shopPony').textContent=pony.name
 for(const [id,title] of Object.entries(offers)){
  const amount=pony.stock[id]
  $('count-'+id).textContent=amount+' im Korb'
  $('feed-'+id).disabled=buying||!amount
  const buy=$('buy-'+id)
  const price=wallet?.prices[id]
  buy.textContent=price?'Kaufen · '+price+' FP':'Kein Zugriff'
  buy.disabled=buying||!wallet||wallet.balance<price
 }
 $('earned').textContent=Object.values(wallet?.byGame||{}).reduce((a,b)=>a+b,0)+' FP gesammelt · '+(wallet?.used||0)+' ausgegeben'
 for(const id of Object.keys(sources)){
  $('gain-'+id).textContent=(wallet?.byGame[id]||0)+' FP'
  $('rate-'+id).textContent=wallet?rateText(id):'Futterkonto nicht verfügbar'
 }
}
async function purchase(food){
 if(buying||busy||!wallet)return
 buying=true
 busy=true
 const label=offers[food]
 const status=$('shopStatus')
 status.textContent='Einkauf läuft …'
 refreshMarket()
 try{
  const data=await request(key,{action:'buy',food,order:newKey()})
  pony=data[species];wallet=data.wallet
  draw()
  status.textContent=label+' gekauft! Tippe auf „Geben“, um zu füttern.'
 }catch(err){
  status.textContent=err.name==='Error'?err.message:'Verbindung unterbrochen. Bitte prüfe den Korb.'
 }finally{busy=false;buying=false;refreshMarket();sync()}
}
function openShop(){
 if(busy||!pony)return
 modal('Futterladen',
  '<div class="purse"><span>Deine Futterpunkte</span><strong id="shopBalance"></strong></div>'+
  '<h3>Futterkorb für <span id="shopPony"></span></h3>'+
  Object.entries(offers).map(([id,title])=>'<div class="produce '+id+'">'+icon(id)+
    '<div><b>'+title+'</b><small id="count-'+id+'"></small></div><button id="feed-'+id+'">Geben</button>'+
    '<button id="buy-'+id+'"></button></div>').join('')+
  '<small role="status" id="shopStatus"></small><h3>Immer kostenlos</h3>'+
  '<div class="foodlist">'+(cat?['kibble','meal']:['apple','hay']).map(id=>'<button id="feed-'+id+'">'+icon(id)+snacks[id][0]+'</button>').join('')+'</div>'+
  '<details id="rates"><summary>Wie sammle ich Punkte?</summary><p id="earned"></p>'+
  Object.entries(sources).map(([id,title])=>'<div class="rate"><div>'+title+'<small id="rate-'+id+'"></small></div><b id="gain-'+id+'"></b></div>').join('')+
  '<p>Spiele im selben Browser über dieselbe Adresse. Öffne vorhandene Spielstände oder Tische, damit die Punkte ankommen. Deine Spielstände und Belohnungen bleiben erhalten.</p><p>Ponygotchi und KotZi nutzen dein persönliches Futterkonto. Das Futter teilen alle, die sich um '+thisPet+' kümmern.</p><a id="toGames">Zur Game-Zentrale</a></details>')
 $('toGames').href=home
 for(const id of Object.keys(offers))$('buy-'+id).onclick=()=>purchase(id)
 for(const id of Object.keys(snacks))$('feed-'+id).onclick=()=>{
  if(!buying){dialog.close();act(id)}
 }
 const plus=pony.lessons.bow===3?4:0
 $('shopStatus').textContent=!wallet?'Erlaube Browserspeicher für deine Punkte.':pony.remaining?yourPet+' schläft. Du kannst schon einkaufen.':pony.food>96?yourPet+' ist satt. Das Futter bleibt im Korb.':(cat?'Leckerli':'Karotte')+' +'+(15+plus)+' · '+(cat?'Fisch':'Gurke')+' +'+(25+plus)+' Sättigung'
 refreshMarket()
 sync()
}
$('feed').onclick=$('shop').onclick=openShop
function option(label,fn,primary=false){
 const b=document.createElement('button')
 b.textContent=label;b.className=primary?'primary':'option'
 b.onclick=()=>{dialog.close();fn()}
 content.append(b)
 return b
}
$('barn').onclick=()=>{
 modal(collection,'<p>Hier findest du deine '+plural+' in diesem Browser.</p>')
 for(const animal of stall.ponies){
  option(animal.name,()=>apply(animal.key)).setAttribute('aria-pressed',animal.key===key)
 }
 option(cat?'+ Neue Katze':'+ Neues Pony',()=>form(),true)
}
$('help').onclick=()=>modal(cat?'Dein Katzenzimmer':'Deine Ponywiese',
 '<p><b>Stimme</b> · Über den Lautsprecher wählst du deinen Rufnamen und kannst die Stimme probehören.</p>'+
 '<p><b>Streicheln</b> · Fahre mit dem Finger über '+(cat?'deine Katze oder tippe sie':'dein Pony oder tippe es')+' an.</p>'+
 '<p><b>Futterladen</b> · Tausche Futterpunkte aus euren anderen Spielen gegen '+(cat?'Fisch und Leckerlis':'Karotten und Gurken')+' ein. Tippe danach auf „Geben“. '+(cat?'Knusper und Menü':'Apfel und Heu')+' gibt es immer gratis.</p>'+
 '<p><b>Füttern und Spielen</b> · '+(cat?'Deine Katze jagt gern dem Wollknäuel hinterher.':'Gib ihm einen Snack oder lass es den Ball kicken.')+' Spielen kostet Energie und macht hungrig.</p>'+
 '<p><b>Freundschaft</b> · Tippe auf die Herzleiste, um Tricks zu üben und deine Pflegeserie zu sehen. Streicheln bringt 1 Herz, Füttern 2 und Spielen 3. Bis zu 12 Herzen sind pro Tag möglich. Je 12 Herzen steigt eure Stufe.</p>'+
 '<p><b>Schlafen</b> · Ein Nickerchen dauert eine Minute. Auch wenn du lange weg bist, bleibt '+(cat?'deine Katze':'dein Pony')+' gesund.</p>'+
 '<p><b>'+collection+'</b> · Über das '+(cat?'Katzen':'Stall')+'-Symbol kannst du weitere '+plural+' aufnehmen. Tippe auf den Namen, um ihn oder die Fellfarbe zu ändern.</p>'+
 '<p><b>Speichern</b> · Der Spielstand liegt auf dem Spielserver. Sichere dir den Link unter „Teilen“, bevor du Browserdaten löschst oder das Gerät wechselst.</p>')
function qr(canvas,url){
 const grid=inviteMatrix(url)
 canvas.width=canvas.height=(grid.length+8)*8
 const c=canvas.getContext('2d')
 c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height)
 c.fillStyle='#372034'
 grid.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)c.fillRect((x+4)*8,(y+4)*8,8,8)}))
}
$('share').onclick=()=>{
 const url=new URL(appPath,location.origin)
 if(['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(url.hostname)){
  const host=document.querySelector('meta[name="lan-host"]')?.content
  if(!host)return modal(singular+' teilen','<p>Öffne das Spiel über die WLAN-Adresse des Rechners. Dann funktioniert der Einladungslink auch auf dem zweiten Gerät.</p>')
  url.hostname=host
 }
 url.hash=species+'='+key
 modal(singular+' teilen','<p>Scanne den Code mit einem zweiten Handy im selben WLAN. Alle mit dem Link können '+thisPet+' versorgen und umbenennen.</p>'+
 '<canvas aria-label="QR-Code zum Teilen"></canvas><input id="url" aria-label="Einladungslink" readonly><button class="primary" id="copy">Link kopieren</button>')
 $('url').value=url.href
 $('url').onclick=()=>$('url').select()
 $('copy').onclick=async()=>{
  let copied=false
  try{await navigator.clipboard.writeText(url.href);copied=true}catch{
   $('url').focus();$('url').select()
   try{copied=document.execCommand('copy')}catch{}
  }
  $('copy').textContent=copied?'Link kopiert!':'Markierten Link kopieren'
 }
 qr(content.querySelector('canvas'),url.href)
}
function invite(){
 const match=(cat?/^#cat=([a-f0-9]{48})$/:/^#pony=([a-f0-9]{48})$/).exec(location.hash)
 if(!match)return
 history.replaceState(null,'',appPath)
 modal('Gemeinsam pflegen','<p>Möchtest du '+(cat?'die geteilte Katze':'das geteilte Pony')+' aufnehmen? Deine bisherigen '+plural+' bleiben erhalten.</p><p>Alle mit dem Link können '+thisPet+' versorgen und umbenennen. Im Adminbereich sind Name und Werte sichtbar.</p>')
 option(singular+' aufnehmen',()=>apply(match[1]),true)
}
async function init(){
 form()
 if(valid(stall.current))await apply(stall.current)
 invite()
}
window.addEventListener('hashchange',invite)
document.addEventListener('visibilitychange',sync)
setInterval(sync,4000)
setInterval(()=>{if(pony?.remaining&&!$('care').hidden)countdown()},500)
init()
