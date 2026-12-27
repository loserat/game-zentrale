'use strict'
const $=id=>document.getElementById(id)
const kind=document.documentElement.dataset.game,mill=kind==='muehle',alien=kind==='alien',sea=kind==='flotte',cards=kind==='bruno',pairs=kind==='paare'
const slotKey='tische-'+kind
const back=new URL('/',location.origin)
back.port='8100'
$('home').href=back
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const day=t=>new Date(t).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})
const short=(g,seat)=>Duette.score(g,seat)+(alien?' / '+g.pieces[seat].length+' im Ziel':Duette.score(g,seat)===1?' Stein':' Steine')
let room=null,waiting=false,busy=false,polling=false,epoch=0,joining=false
function records(){
 try{return JSON.parse(localStorage.getItem(slotKey))||{}}catch{return {}}
}
function save(){
 const {code,token,game,ready,seat,updated}=room
 const data=records()
 data[code]={code,token,name:game.players[seat].name,updated,other:game.solo?'Solotraining':ready?game.players[1-seat].name:'',done:game.done}
 try{localStorage.setItem(slotKey,JSON.stringify(data))}
 catch{error('Dein Browser kann den Platz nicht speichern. Lass diesen Tab geöffnet.')}
}
function error(text){$('error').textContent=text}
function modal(title,html){
 $('heading').textContent=title
 $('content').innerHTML=html
 $('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
$('help').onclick=()=>modal('So spielt ihr',(mill?MillUI.help:pairs?PairsUI.help:cards?BrunoUI.help:sea?FleetUI.help:alien&&(!room||room.game.rules)?AlienUI.help:alien?
 '<p><b>Ziel</b> · Bring deine drei Aliens einmal im Uhrzeigersinn um den Planeten. Der türkise Start liegt unten, der orange oben.</p><p><b>Fliegen</b> · Würfle und tippe ein Alien an. Schon der erste Schritt setzt es auf das Startfeld. Bei einer Sechs darfst du nach dem Zug erneut würfeln.</p><p><b>Fangen</b> · Landest du auf einem anderen Team, muss dessen Alien zurück. Eigene Aliens dürfen sich kein Feld teilen.</p><p><b>Sterne</b> · Ein Stern trägt dich zwei Felder weiter. Nach 24 Feldern bist du im Ziel. Du darfst darüber hinaus würfeln.</p>':
 '<p><b>Ziel</b> · Verbinde vier deiner Meerestiere. Eine Reihe zählt waagerecht, senkrecht oder diagonal.</p><p><b>Setzen</b> · Tippe auf eine der acht Spalten. Dein Tier sinkt auf den tiefsten freien Platz. Ist das Riff voll und keine Reihe geschafft, endet die Partie unentschieden.</p>')+
 '<p><b>Alleine spielen</b> · Gib deinen Namen ein und wähle „Gegen '+(mill?'Milla':'Bot')+' spielen“. Du beginnst, bei der Revanche wechselt der Start.</p><p><b>Zusammen spielen</b> · Eröffnet einen Tisch. Auf dem zweiten Handy im selben WLAN tippt ihr in der Game-Zentrale oder im Spiel auf „Beitreten“. Auf jedem Gerät einen eigenen Namen eingeben.</p><p><b>Weiterspielen</b> · Euer Platz ist in diesem Browser gespeichert. Kehrt über „Meine Tische“ zurück. Ein leerer Gastplatz verfällt nach 24 Stunden. Sobald ihr zu zweit seid, bleibt der Tisch gespeichert.</p>')
function lobby(code=''){
 epoch++
 room=null;waiting=false
 $('dialog').close()
 $('lobby').hidden=false;$('room').hidden=true
 $('code').value=code
 const list=Object.values(records()).sort((a,b)=>b.updated-a.updated)
 $('name').value=list[0]?.name||''
 $('saved').innerHTML=list.length?'<h2>Meine Tische</h2>'+list.map(r=>'<button class="saved" data-open="'+esc(r.code)+'"><span>'+esc(r.other==='Solotraining'?r.other:r.other?'Mit '+r.other:'Wartet auf Gast')+'<small>'+esc(r.code)+' · '+day(r.updated)+'</small></span><b>'+(r.done?'Ergebnis':'Öffnen')+' ›</b></button>').join(''):''
 joinMode(!!code,!!code)
 OpenTables.watch($('openTables'),id=>records()[id],id=>{
  if(busy)return
  if(records()[id])return resume(id)
  if(!$('name').value.trim()){
   $('code').value=id
   joinMode(true,true)
   $('name').focus()
   return
  }
  send({op:'join',name:$('name').value,code:id})
 })
 error('')
}
function joinMode(value,invited=false){
 joining=value
 if(alien)AlienUI.mode(joining)
 if(mill)MillUI.mode(joining)
 if(sea)FleetUI.mode(joining)
 if(cards)BrunoUI.mode(joining)
 if(pairs)PairsUI.mode(joining)
 $('welcome').textContent=joining?'Setz dich dazu!':mill?'Drei in einer Reihe!':pairs?'Finde die Paare!':cards?'Bärenstark ablegen!':alien?'Auf in den Orbit!':sea?'Schiffe versenken':'Ab ins Riff!'
 $('openTables').hidden=joining
 $('subtitle').textContent=invited?'Dein Tisch ist ausgewählt. Bestätige deinen Namen.':joining?'Gib deinen Namen und den Tischcode ein.':mill?'Setze neun Steine. Mit jeder Mühle darfst du einen fremden Stein entfernen.':pairs?'Wähle deine Motive und die Größe des Spielfelds.':cards?'Lege passende Farben oder Zahlen ab und leere deine Hand.':alien?'Würfle eine Sechs und bring dein Team ins Ziel.':sea?'Vier Schiffe pro Flotte. Ein Schuss pro Zug.':'Schaffst du vier Meerestiere in einer Reihe?'
 if(invited){
  const code=$('code').value
  OpenTables.host(code,host=>{
   if(joining&&$('codeBox').hidden&&$('code').value===code)$('subtitle').textContent=host+' wartet auf dich. Bestätige deinen Namen.'
  })
 }
 $('bot').hidden=joining
 $('codeBox').hidden=!joining||invited;$('code').required=joining
 $('start').textContent=joining?'Tisch beitreten':'Tisch eröffnen'
 $('switch').textContent=joining?'Lieber eigenen Tisch eröffnen':'Mit Code beitreten'
}
$('switch').onclick=()=>{joinMode(!joining);error('')}
$('code').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z2-9]/g,'')}
$('enter').onsubmit=e=>{
 e.preventDefault()
 const code=$('code').value.trim().toUpperCase()
 if(joining&&code.length!==6)return error('Der Code hat sechs Zeichen.')
 if(joining&&records()[code])return resume(code)
 send({op:joining?'join':'create',bot:!joining&&e.submitter===$('bot'),name:$('name').value,code,...(alien&&!joining?{rules:AlienUI.rules()}:{}),...(mill&&!joining?{rules:MillUI.rules()}:{}),...(pairs&&!joining?{rules:PairsUI.rules(),solo:e.submitter===$('solo')}:{}),...(cards&&!joining?{rules:BrunoUI.rules()}:{}),...(sea&&!joining?{sonar:$('sonarMode').checked}:{})})
}
$('saved').onclick=e=>{
 const code=e.target.closest('button')?.dataset.open
 if(code)resume(code)
}
function resume(code){
 const r=records()[code]
 if(r)send({op:'sync',code,token:r.token})
}
function route(){
 if(busy)return
 const code=Invitation.parse(location.hash)
 if(location.hash)history.replaceState(null,'','/')
 lobby(code||'')
 if(code&&records()[code])resume(code)
 else if(!code){
  try{const last=sessionStorage.getItem(slotKey);if(last)resume(last)}catch{}
 }
}
$('title').onclick=$('leave').onclick=()=>{
 if(busy)return
 try{sessionStorage.removeItem(slotKey)}catch{}
 lobby()
}
function render(){
 const {game:g,ready,seat,code,again}=room
 $('lobby').hidden=true;$('room').hidden=false
 $('share').hidden=room.bot||!!g.solo
 $('share').querySelector('span').textContent=ready?'Tisch '+code:code+' · Teilen'
 $('wait').hidden=ready;$('arena').hidden=!ready
 if(alien&&g.rules){
  $('wait').querySelector('h2').textContent=Duette.maps[g.rules.map].name+' · '+g.rules.count+(g.rules.count===1?' Alien':' Aliens')+' pro Person'
 }else if(alien)$('wait').querySelector('h2').textContent='Wer spielt mit?'
 if(!ready){
  $('tableCode').textContent=code
  if(!waiting)Invitation.show($('invite'),code)
  waiting=true
  return
 }
 waiting=false
 const mine=!g.done&&g.turn===seat
 const names=g.players.map(p=>p.name)
 if(mill)MillUI.render(room)
 else if(pairs)PairsUI.render(room)
 else if(cards)BrunoUI.render(room)
 else if(sea)FleetUI.render(room)
 else{
  const active=g.done?g.winner:g.turn
  $('players').innerHTML=names.map((n,i)=>'<div class="player p'+i+(i===active?' active':'')+'"><img alt="" src="/p'+i+'.svg"><div><b>'+esc(n)+(seat===i?' (du)':'')+'</b><small>'+short(g,i)+'</small></div></div>').join('')
  $('arena').classList.toggle('race',alien&&!!g.rules)
  if(alien&&g.rules)AlienUI.render(g,mine,seat,names)
  else{
   $('turn').textContent=g.done?(g.winner===null?'Unentschieden!':g.winner===seat?'Du hast gewonnen!':names[g.winner]+' gewinnt!'):mine?(alien?(g.die?'Wähle dein Alien':'Du bist dran'):'Du bist dran · Spalte wählen'):names[g.turn]+' ist dran'
   $('field').innerHTML=alien?Board.orbitBoard(g,mine):Board.drops(g,mine)
   $('controls').innerHTML=alien?Board.choices(g,mine,seat):''
   $('note').textContent=Board.note(g,names)
  }
 }
 $('again').hidden=!g.done
 $('again').disabled=again.includes(seat)
 $('again').textContent=g.solo?'Neue Runde':room.bot?'Revanche starten':again.includes(seat)?'Warte auf Zusage …':again.length?'Revanche annehmen':'Revanche anbieten'
}
async function request(input){
 const response=await fetch('/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:AbortSignal.timeout(7000)})
 const data=await response.json()
 if(!response.ok)throw Object.assign(Error(data.error),{status:response.status})
 return data
}
async function send(input){
 if(busy)return
 busy=true;epoch++
 error('');$('start').disabled=$('bot').disabled=true
 const auth=room?{code:room.code,token:room.token,rev:room.rev}:{}
 try{
  room=await request({...auth,...input})
  try{sessionStorage.setItem(slotKey,room.code)}catch{}
  save();render()
 }catch(e){
  if(input.op==='join'&&(e.status===404||e.status===409||e.status===410)){
   joinMode(false)
  }
  if(e.status===404&&input.op==='sync'){
   const data=records();delete data[input.code]
   try{localStorage.setItem(slotKey,JSON.stringify(data));sessionStorage.removeItem(slotKey)}catch{}
   lobby()
  }
  error(e.status?e.message:'Keine Verbindung. Bitte erneut versuchen.')
 }finally{busy=false;$('start').disabled=$('bot').disabled=false}
}
async function sync(){
 if(!room||busy||polling||document.hidden)return
 polling=true
 const id=epoch
 try{
  const fresh=await request({op:'sync',code:room.code,token:room.token})
  if(id!==epoch)return
  if(fresh.rev!==room.rev){
   room=fresh;error('');save();render()
   if(room.ready&&$('invitePopup'))$('dialog').close()
  }else if($('error').textContent.startsWith('Verbinde'))error('')
 }catch(e){
  if(id===epoch)error(e.status?e.message:'Verbinde erneut …')
 }finally{polling=false}
}
$('surface').onclick=e=>{
 if(mill)return room&&!busy&&MillUI.click(e,room)
 if(pairs)return room&&!busy&&PairsUI.click(e)
 if(cards)return room&&!busy&&BrunoUI.click(e,room)
 if(sea)return room&&!busy&&FleetUI.click(e,room)
 const button=e.target.closest('[data-drop],[data-fly],#roll')
 if(!button||button.disabled||!room||busy)return
 const type=button.id==='roll'?'roll':button.dataset.drop!==undefined?'drop':'fly'
 send({op:'move',action:{type,index:Number(button.dataset.drop??button.dataset.fly)}})
}
$('again').onclick=()=>send({op:'again'})
$('rename').onclick=()=>{
 modal('Dein Name','<form id="change"><label for="newName">Name am Tisch</label><input id="newName" required maxlength="15"><button class="primary">Speichern</button></form>')
 $('newName').value=room.game.players[room.seat].name
 $('change').onsubmit=e=>{e.preventDefault();$('dialog').close();send({op:'rename',name:$('newName').value})}
}
$('share').onclick=()=>{
 modal('Tisch '+room.code,room.ready?'<p>Beide Plätze sind belegt. Zum Weiterspielen im selben Browser „Meine Tische“ öffnen.</p>':'<div id="invitePopup" class="invite"></div>')
 if(!room.ready)Invitation.show($('invitePopup'),room.code)
}
$('history').onclick=()=>modal('Ergebnisse',([...(room.game.done?[{winner:room.game.winner,moves:room.game.moves}]:[]),...room.results].map(r=>'<p><b>'+esc(r.winner===null?'Unentschieden':room.game.players[r.winner].name+' gewinnt')+'</b><br>'+r.moves+' Züge'+(r.at?' · '+day(r.at):'')+'</p>').join('')||'<p>Noch keine abgeschlossene Partie.</p>'))
window.addEventListener('hashchange',route)
document.addEventListener('visibilitychange',sync)
window.addEventListener('pageshow',sync)
if(mill)MillUI.init()
if(alien)AlienUI.init()
if(pairs)PairsUI.init()
if(cards)BrunoUI.init()
if(sea)FleetUI.init()
setInterval(sync,alien?650:pairs?420:mill?600:1150)
route()
