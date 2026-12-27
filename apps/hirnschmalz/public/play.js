'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const games={
 missing:['Blitzmerker','Was fehlt jetzt?','🍓'],place:['Wo war was?','Wo saß dieses Tier?','🦊'],
 math:['Rechenrakete','Wie lautet das Ergebnis?','🚀'],scale:['Zahlenwaage','Welche Seite ist größer?','⚖️'],
 odd:['Aus der Reihe','Was passt nicht dazu?','🔎'],ink:['Farbenchaos','Welche Farbe hat die Schrift?','🎨'],
 train:['Zahlenzug','Welche Zahl kommt als Nächstes?','🚂'],pattern:['Musterwerk','Was setzt das Muster fort?','🧩'],
 arrow:['Pfeilwechsel','Beachte die Richtung!','🧭'],flash:['Blitzfang','Tippe auf den Blitz!','⚡']
}
const ids=Object.keys(games),categories=['Gedächtnis','Rechnen','Wahrnehmung','Logik','Reaktion']
const modes={
 free:['Training','Übe allein. Wähle ein Spiel oder stelle deinen Mix zusammen.','Training starten'],
 daily:['Tagesmix','Fünf Aufgaben aus fünf Kategorien. Jeden Tag um Mitternacht gibt’s einen neuen Mix.','Tagesmix starten'],
 marathon:['Marathon','Wie weit kommst du mit deinen Leben? Alle fünf Aufgaben steigt die Schwierigkeit, bis du Profi bist. Ziel sind 100.','Marathon starten'],
 bot:['Gegen Pip','Fordere Pip heraus. Mit jeder Stufe wird Pip schneller und treffsicherer.','Pip herausfordern'],
 duel:['Duell','Zwei Handys, dieselben Aufgaben. Die höhere Punktzahl gewinnt.','Tisch eröffnen'],
 five:['Best of 5','Fünf Disziplinen im Duell. Wer mehr Aufgaben für sich entscheidet, gewinnt.','Tisch eröffnen'],
 team:['Team','Gemeinsam gegen die Zeit. Schafft ihr zusammen mindestens 70 % richtige Antworten?','Team gründen']
}
const levelNames=['Locker','Normal','Profi']
const store=(key,data)=>{try{localStorage.setItem('hirn-'+key,JSON.stringify(data))}catch{$('error').textContent='Browser kann Fortschritt nicht speichern.'}}
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('hirn-'+key))??fallback}catch{return fallback}}
const home=new URL('/',location.origin)
home.port='8100'
$('home').href=home
let prefs=read('prefs',{mode:'free',types:[ids[0]],level:1,length:10,preview:4,limit:15,lives:3,adaptive:false})
let room,busy=false,polling=false,epoch=0,last='',until=0
const records=()=>read('tables',{})
const statsFor=name=>read('log-'+name.trim().toLowerCase(),[])
const today=()=>Date.parse(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(Date.now()))/86400000
function streak(log){
 const dates=new Set(log.map(e=>e.day))
 let d=today(),n=0
 if(!dates.has(d))d--
 while(dates.has(d--))n++
 return n
}
function remember(){
 const {game:g,seat,code,token,updated}=room
 const name=g.players[seat].name
 const data=records()
 data[code]={code,name,token,updated,mode:g.rules.mode,done:g.done}
 store('tables',data);store('name',name)
 try{sessionStorage.setItem('hirn-active',code)}catch{}
 if(!g.done)return
 const log=statsFor(name)
 if(log.some(e=>e.run===g.run))return
 const hits=categories.map(()=>[0,0])
 for(const q of g.history){
  const pair=hits[Math.floor(ids.indexOf(q.type)/2)]
  pair[1]++;pair[0]+=Number(q.answers[seat].right)
 }
 log.unshift({run:g.run,hits,score:g.scores[seat],count:g.moves,day:g.day,win:g.winner===seat,mode:g.rules.mode})
 store('log-'+name.trim().toLowerCase(),log.slice(0,1000))
}
function modal(title,html){
 $('heading').textContent=title
 $('content').innerHTML=html
 $('dialog').scrollTop=0
 if(!$('dialog').open)$('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
function profile(period=30){
 const name=room?room.game.players[room.seat].name:$('name').value.trim()
 const log=statsFor(name),recent=log.filter(e=>e.day>today()-period)
 const data=categories.map((s,i)=>recent.reduce(([a,b],e)=>[a+e.hits[i][0],b+e.hits[i][1]],[0,0]))
 const shape=values=>values.map((v,i)=>[100+v*84*Math.sin(i*Math.PI*2/5),96-v*84*Math.cos(i*Math.PI*2/5)].join(',')).join(' ')
 const best=Math.max(0,...recent.map(r=>Math.round(r.score/r.count)))
 const rates=data.map(([n,d])=>d?n/d:0)
 modal('Mein Profil','<p>'+esc(name||'Gib zuerst deinen Namen ein.')+' · Auf diesem Gerät</p><div class="picks">'+[7,30,90].map(n=>'<button data-days="'+n+'" aria-pressed="'+(period===n)+'">'+n+' Tage</button>').join('')+'</div>'+
  '<div class="row summary"><b>'+recent.length+(recent.length===1?' Runde':' Runden')+'</b><b>🔥 '+streak(log)+(streak(log)===1?' Tag':' Tage')+'</b></div>'+
  '<svg class="radar" viewBox="0 0 200 178" aria-label="Trefferquoten der fünf Kategorien">'+[1,.75,.5,.25].map(n=>'<polygon points="'+shape(rates.map(()=>n))+'"/>').join('')+
  '<polygon class="plot" points="'+shape(rates)+'"/></svg>'+
  categories.map((v,i)=>'<div class="row metric"><span>'+v+'</span><b>'+(data[i][1]?data[i][0]+'/'+data[i][1]+' · '+Math.round(rates[i]*100)+' %':'–')+'</b></div>').join('')+
  '<p>Bester Schnitt · '+best+' Punkte pro Aufgabe</p><small>Trefferquote im Uhrzeigersinn ab oben. Die Serie zählt aufeinanderfolgende Spieltage. Das Profil gehört zum Namen in diesem Browser.</small>')
 for(const b of $('content').querySelectorAll('[data-days]'))b.onclick=()=>profile(+b.dataset.days)
}
$('stats').onclick=()=>profile()
$('help').onclick=()=>modal('So geht’s','<p>Wähle unter „Ein Spiel“ eine Kachel. Unter „Mein Mix“ kannst du mehrere Spiele an- und abwählen. Die Zeile über dem Startknopf öffnet „Spielregeln & Tempo“. Beim Tagesmix und bei Best of 5 ist die Auswahl vorgegeben.</p><p>Richtige Antworten bringen 100, 125 oder 150 Punkte. Mit Zeitlimit gibt es bis zu 50 Punkte für Tempo. Eine falsche Antwort gibt 0 Punkte.</p><p>Für zwei Handys öffnet ihr einen Tisch. Auf dem zweiten Gerät über „Offene Tische“ beitreten. Nach jeder Aufgabe ist Zeit für eine Pause. Der Timer einer laufenden Aufgabe läuft weiter.</p><p>Futterpunkte gibt es für abgeschlossene Runden mit mindestens einer Antwort. Die aktuellen Werte findet ihr im Futterladen.</p>')
const hints={
 missing:'Was fehlt?',place:'Orte merken',math:'Kopfrechnen',scale:'Vergleichen',
 odd:'Fehler finden',ink:'Farbe erkennen',train:'Zahl ergänzen',pattern:'Muster ergänzen',
 arrow:'Pfeile drehen',flash:'Blitz antippen'
}
const modeTips={
 free:'Ein Spiel oder dein eigener Mix',daily:'Jeden Tag fünf neue Aufgaben',marathon:'Mit Leben bis Aufgabe 100',
 bot:'Fordere Pip heraus',duel:'Die meisten Punkte gewinnen',five:'Wer gewinnt mehr Aufgaben?',team:'Zusammen 70 % richtig lösen'
}
const instructions={
 missing:'Merke dir die Symbole und finde das fehlende.',place:'Merke dir, wo die Tiere sitzen.',
 math:'Löse die Rechnung im Kopf.',scale:'Vergleiche die Ergebnisse beider Seiten.',
 odd:'Finde das abweichende Bild.',ink:'Tippe auf die Farbe der Schrift.',
 train:'Setze die Zahlenfolge fort.',pattern:'Finde das nächste Symbol im Muster.',
 arrow:'Drehe den Pfeil in Gedanken.',flash:'Tippe auf den Blitz, sobald er erscheint.'
}
const modeIcons={free:'🎯',daily:'☀️',marathon:'🏃',bot:'🤖',duel:'⚔️',five:'🏆',team:'🤝'}
const fixedMix=()=>['daily','five'].includes(prefs.mode)
const multiplayer=()=>['duel','five','team'].includes(prefs.mode)
// Import the previous selection on the first visit after the update.
let {multi,single,mix}=read('selection',{
 multi:prefs.types.length>1,single:prefs.types[0],mix:prefs.types.length>1?prefs.types:[]
})
function choose(){
 const fixed=fixedMix(),daily=prefs.mode==='daily'
 const [name,description]=modes[prefs.mode]
 $('modeName').textContent=name
 $('modes').innerHTML=Object.entries(modes).map(([k,[label]])=>'<button data-mode="'+k+'" aria-pressed="'+(prefs.mode===k)+'">'+label+'</button>').join('')
 $('description').textContent=description
 $('control').classList.toggle('shared',multiplayer())
 $('settings').hidden=daily
 $('fixedRules').hidden=!daily
 const count=prefs.mode==='marathon'?prefs.lives+' Leben':(fixed?5:prefs.length)+' Aufgaben'
 const summary=count+' · '+levelNames[prefs.level]+(prefs.adaptive&&prefs.mode!=='marathon'?' ↕':'')+' · '+(prefs.limit?prefs.limit+' s':'Ohne Zeitlimit')
 $('settings').querySelector('span').textContent=summary
 $('settings').setAttribute('aria-label','Spielregeln und Tempo ändern · '+summary)
 $('selectionBar').hidden=fixed
 $('custom').classList.toggle('multi',multi)
 $('single').setAttribute('aria-pressed',String(!multi))
 $('mix').setAttribute('aria-pressed',String(multi))
 $('all').hidden=!multi
 $('choices').classList.toggle('fixed',fixed)
 $('choices').innerHTML=categories.map((label,i)=>{
  const pair=ids.slice(i*2,i*2+2)
  const cards=pair.map(k=>fixed?'<span>'+games[k][2]+' '+games[k][0]+'</span>':'<button data-type="'+k+'"><i aria-hidden="true">'+games[k][2]+'</i><span>'+games[k][0]+'<small>'+hints[k]+'</small></span></button>')
  return '<section class="cat c'+i+'"><h3>'+label+'</h3><div>'+cards.join('')+'</div></section>'
 }).join('')
 updateSelection()
}
function updateSelection(){
 const fixed=fixedMix(),types=multi?mix:[single],empty=!fixed&&!types.length
 $('selection').textContent=fixed?'Pro Kategorie wird ein Spiel ausgelost.':multi?types.length+' von 10 gewählt · Zum Ändern antippen':instructions[single]
 $('all').textContent=mix.length===ids.length?'Leeren':'Alle wählen'
 for(const b of $('choices').querySelectorAll('button'))b.setAttribute('aria-pressed',String(types.includes(b.dataset.type)))
 $('start').disabled=empty
 const action=prefs.mode==='free'&&types.length===1?games[types[0]][0]+' starten':modes[prefs.mode][2]
 $('start').textContent=empty?'Wähle ein Spiel':action+' →'
 // Keep a valid set for older clients even while the draft mix is empty.
 prefs.types=types.length?types:[single]
 store('prefs',prefs);store('selection',{multi,single,mix})
}
function setMode(mode){
 prefs.mode=mode
 if(mode==='team'&&!prefs.limit)prefs.limit=15
 choose()
}
$('modes').onclick=e=>{
 const mode=e.target.closest('button')?.dataset.mode
 if(mode)setMode(mode)
}
$('modePicker').onclick=()=>{
 const rows=Object.entries(modes).map(([k,[label]])=>
  (k==='free'?'<h3>Allein</h3>':k==='duel'?'<h3>Zu zweit</h3>':'')+
  '<button class="modeOption" data-pick="'+k+'" aria-pressed="'+(prefs.mode===k)+'"><i aria-hidden="true">'+modeIcons[k]+'</i><span>'+label+'<small>'+modeTips[k]+'</small></span></button>')
 modal('Spielmodus',rows.join(''))
 for(const b of $('content').querySelectorAll('[data-pick]'))b.onclick=()=>{
  setMode(b.dataset.pick)
  $('dialog').close()
 }
}
$('choices').onclick=e=>{
 const id=e.target.closest('button')?.dataset.type
 if(!id)return
 if(multi)mix=mix.includes(id)?mix.filter(i=>i!==id):[...mix,id]
 else single=id
 updateSelection()
}
$('single').onclick=()=>{multi=false;choose()}
$('mix').onclick=()=>{multi=true;choose()}
$('all').onclick=()=>{mix=mix.length===ids.length?[]:ids;updateSelection()}
$('settings').onclick=()=>{
 const r={...prefs}
 const group=(key,label,values,labels=values)=>'<h3>'+label+'</h3><div class="picks" role="group" aria-label="'+label+'">'+values.map((v,i)=>'<button data-key="'+key+'" data-value="'+v+'" aria-pressed="'+(Number(r[key])===v)+'">'+labels[i]+'</button>').join('')+'</div>'
 modal('Spielregeln & Tempo',
  group('level','Schwierigkeit',[0,1,2],levelNames)+
  (r.mode==='marathon'?group('lives','Leben',[1,3,5]):group('adaptive','Stufe automatisch anpassen',[0,1],['Aus','An']))+
  (['five','marathon'].includes(r.mode)?'':group('length','Aufgaben pro Runde',[5,10,15,20]))+
  group('limit','Zeit pro Aufgabe',r.mode==='team'?[5,10,15,30]:[0,5,10,15,30],r.mode==='team'?['5 s','10 s','15 s','30 s']:['Ohne','5 s','10 s','15 s','30 s'])+
  group('preview','Merkzeit bei Gedächtnisspielen',[2,4,6,10],['2 s','4 s','6 s','10 s'])+
  '<button id="apply" class="primary">Übernehmen</button>')
 const buttons=$('content').querySelectorAll('[data-key]')
 for(const b of buttons){
  const {key,value}=b.dataset
  b.onclick=()=>{
   r[key]=key==='adaptive'?!!Number(value):Number(value)
   for(const v of b.parentNode.children)v.setAttribute('aria-pressed',String(b===v))
  }
 }
 $('apply').onclick=()=>{prefs=r;choose();$('dialog').close()}
}
function lobby(code=null){
 epoch++;room=null;last='';until=0
 $('lobby').hidden=false;$('room').hidden=true
 $('error').textContent=''
 $('custom').hidden=$('control').hidden=$('dock').hidden=code!==null
 $('inviteBox').hidden=code===null
 $('code').value=code||''
 if(code==='')$('inviteBox').prepend($('openTables'))
 else $('control').insertBefore($('openTables'),$('modes'))
 $('name').value=$('name').value||read('name','')
 $('name').oninput=()=>{
  if($('error').textContent==='Wie heißt du?')$('error').textContent=''
  const n=streak(statsFor($('name').value))
  $('streak').textContent=n?'🔥 '+n+' '+(n===1?'Tag':'Tage')+' in Folge':'Mit Pip durchs Training'
 }
 $('name').oninput()
 choose()
 $('saved').hidden=code!==null||!Object.keys(records()).length
 window.scrollTo(0,0)
 OpenTables.watch($('openTables'),id=>records()[id],id=>{lobby(id);if(!$('name').value)$('name').focus()})
}
function leave(){
 if(busy)return
 try{sessionStorage.removeItem('hirn-active')}catch{}
 lobby()
}
$('title').onclick=$('leave').onclick=$('cancel').onclick=leave
$('enter').onclick=()=>{lobby('');$('code').focus()}
$('saved').onclick=()=>{
 const list=Object.values(records()).sort((a,b)=>Number(a.done)-Number(b.done)||b.updated-a.updated)
 modal('Meine Spiele',list.map(r=>'<button class="saved" data-code="'+esc(r.code)+'"><span>'+esc(r.name)+' · '+esc(modes[r.mode][0])+'<small>'+new Date(r.updated).toLocaleString('de-DE')+'</small></span><b>'+(r.done?'Ergebnis':'Fortsetzen')+' ›</b></button>').join(''))
 for(const b of $('content').querySelectorAll('[data-code]'))b.onclick=()=>{
  $('dialog').close()
  resume(b.dataset.code)
 }
}
$('name').onkeydown=e=>{if(e.key==='Enter')$('name').blur()}
$('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()}
function resume(code){send({op:'sync',code,token:records()[code].token})}
$('join').onclick=$('start').onclick=async e=>{
 const name=$('name').value.trim()
 if(!name){$('name').focus();$('error').textContent='Wie heißt du?';window.scrollTo(0,0);return}
 $('name').blur();$('code').blur()
 const code=$('code').value.trim().toUpperCase()
 if(e.currentTarget.id==='join'){
  if(records()[code])return resume(code)
  send({op:'join',name,code})
  return
 }
 const created=await send({op:'create',name,rules:prefs})
 if(created&&(created.game.solo||created.bot)&&!document.hidden){
  const {run,moves}=created.game
  send({op:'move',action:{run,step:moves,type:'ready'}})
 }
}
$('share').onclick=()=>{modal('Tisch '+room.code,'<div id="invite"></div>');Invitation.show($('invite'),room.code)}
const mascot='<img class="pip" src="/mascot.svg" alt="Pip">'
function players(g){
 return g.players.slice(0,g.solo?1:2).map((p,i)=>'<div class="player p'+i+'"><span>'+esc(p.name)+(room.seat===i?' (du)':'')+'</span><b>'+g.scores[i]+' P.</b></div>').join('')
}
function outcome(g,seat){
 if(g.solo)return g.correct[0]===g.moves?'Fehlerfrei!':'Training geschafft!'
 if(g.rules.mode==='team')return g.correct[0]+g.correct[1]>=Math.ceil(g.moves*1.4)?'Teamziel erreicht!':'Knapp daneben!'
 return g.winner===null?'Unentschieden!':g.winner===seat?'Du hast gewonnen!':esc(g.players[g.winner].name)+' gewinnt!'
}
function render(){
 const {game:g,ready,seat,code,again}=room
 const r=g.rules
 $('lobby').hidden=true;$('room').hidden=false
 $('share').hidden=g.solo||room.bot
 $('share').textContent=code+' · Teilen'
 const signature=[code,room.rev,g.phase].join('/')
 if(signature===last)return
 if(!last||g.phase!==$('stage').dataset.phase)window.scrollTo(0,0)
 $('stage').dataset.phase=g.phase
 last=signature
 until=g.left?performance.now()+g.left:0
 $('players').innerHTML=ready?players(g):''
 let html=''
 const next='<button class="primary" data-op="ready" '+(g.ready.includes(seat)?'disabled':'')+'>'+(g.ready.includes(seat)?'Warte auf den zweiten Spieler …':g.moves?'Nächste Aufgabe →':'Ich bin bereit!')+'</button>'
 const team=r.mode==='team'?'Teamziel · '+(g.correct[0]+g.correct[1])+' / '+Math.ceil(r.length*1.4)+' richtig':r.mode==='five'?'Gewonnene Aufgaben · '+g.victories.join(' : '):''
 if(!ready){
  html='<h2>Wer spielt mit?</h2><p>Auf dem zweiten Handy über die Game-Zentrale beitreten oder diesen Code teilen.</p><strong class="big">'+code+'</strong><div id="inviteLobby"></div>'
 }else if(g.phase==='ready'){
  html=mascot+'<h1>'+modes[r.mode][0]+'</h1><p>'+modes[r.mode][1]+'</p><p>'+r.length+' Aufgaben · '+levelNames[r.level]+' · '+(r.limit?r.limit+' s pro Aufgabe':'Ohne Zeitlimit')+'</p>'+next
 }else if(g.phase==='review'){
  const recent=g.history.at(-1),a=recent.answers[seat]
  const help=g.explain||(['odd','place','flash'].includes(g.type)?'Feld '+(g.solution+1):g.question.options[g.solution])
  const result='<p class="'+(a.right?'good':'oops')+'">'+(a.right?'Richtig! +'+a.points+' Punkte':(a.index<0?'Zeit vorbei':'Leider falsch')+' · Lösung '+esc(help))+'</p>'
  html=g.done?mascot+'<h1>'+outcome(g,seat)+'</h1>'+result+
   '<h2>'+g.correct[seat]+' von '+g.moves+' richtig</h2><p>'+Math.round(g.scores[seat]/g.moves)+' Punkte pro Aufgabe</p>'+
   '<button class="primary" data-op="again" '+(again.includes(seat)?'disabled':'')+'>'+(again.includes(seat)?'Warte auf Revanche …':g.solo?'Noch eine Runde':'Revanche')+'</button><button class="sub" data-op="profile">Mein Profil</button><button class="sub" data-op="leave">Zur Auswahl</button>':
   '<small>AUFGABE '+g.moves+' VON '+r.length+'</small>'+mascot+result+'<h2>'+(a.right?'Stark gemacht!':'Weiter geht’s!')+'</h2>'+
   (!g.solo?'<p>'+esc(g.players[1-seat].name)+' · +'+recent.answers[1-seat].points+' Punkte</p>':'')+next
 }else{
  const [name,instruction]=games[g.type]
  const q=g.question
  html='<div class="row"><b>'+name+'</b><small>'+(g.moves+1)+' / '+r.length+' · '+levelNames[g.level]+'</small></div><div class="progress"><progress id="time" max="1" value="1"></progress><b id="seconds"></b></div>'
  if(g.phase==='count')html+=mascot+'<h2>Gleich geht’s los …</h2>'
  else if(g.phase==='preview')html+='<h2>'+(g.type==='place'?'Merke dir die Plätze der Tiere!':'Merke dir die Symbole!')+'</h2><div class="grid cols'+(g.cols||4)+'">'+g.preview.map(x=>'<span>'+x+'</span>').join('')+'</div>'
  else if(g.phase==='wait')html+='<div class="big">☁️</div><h2>Warte auf den Blitz …</h2>'
  else if(g.answered[seat])html+=mascot+'<h2>Antwort gespeichert</h2><p>Warte auf '+esc(g.players[1-seat].name)+' …</p>'
  else{
   html+='<h2>'+(q.instruction||instruction)+'</h2>'
   if(q.target!==undefined)html+='<div class="big '+g.type+(q.ink!==undefined?' ink'+q.ink:'')+'">'+q.target+'</div>'
   if(q.tiles)html+='<div class="tiles '+g.type+'">'+q.tiles.map(x=>'<span>'+x+'</span>').join('')+(['train','pattern'].includes(g.type)?'<span>?</span>':'')+'</div>'
   html+='<div class="answers grid cols'+(q.cols||(q.options.length===3?3:2))+' '+g.type+'">'+q.options.map((x,i)=>'<button data-answer="'+i+'" aria-label="'+(q.cols?'Feld '+(i+1)+' · ':'')+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>'
  }
 }
 if(team&&ready)html+='<p class="team">'+team+'</p>'
 if(r.mode==='marathon'&&!g.done)html+='<p>❤️ '+g.lives+' Leben</p>'
 $('stage').innerHTML=html
 if(!ready)Invitation.show($('inviteLobby'),code)
 tick()
}
function tick(){
 if(!$('seconds')||!room)return
 const g=room.game,left=Math.max(0,until-performance.now())
 $('seconds').textContent=until?Math.ceil(left/1000)+' s':'∞'
 $('time').value=until?Math.min(1,left/Math.max(1,(g.phase==='preview'?g.rules.preview:g.phase==='count'?1:g.rules.limit)*1000)):1
}
$('stage').onclick=e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 const {op,answer}=b.dataset,g=room.game
 if(op==='profile')return profile()
 if(op==='leave')return leave()
 if(op==='again')return send({op,run:g.run})
 if(answer===undefined&&op!=='ready')return
 b.classList.add('pending')
 send({op:'move',action:{run:g.run,step:g.moves,type:op||'answer',index:Number(answer)}})
  .finally(()=>b.classList.remove('pending'))
}
async function send(input,poll=false){
 if(busy||poll&&polling)return
 if(poll)polling=true
 else busy=true
 const id=poll?epoch:++epoch
 try{
  const res=await fetch('/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:room?.code,token:room?.token,...input}),signal:AbortSignal.timeout(6000)})
  const data=await res.json()
  if(id!==epoch)return
  if(!res.ok)throw Error(data.error)
  const changed=!room||room.code!==data.code||room.rev!==data.rev
  room=data
  if(changed)remember()
  $('error').textContent=''
  render()
  return data
 }catch(err){
  if(id===epoch){
   $('error').textContent=err.name==='Error'?err.message:'Keine Verbindung. Bitte erneut versuchen.'
   if(!poll)window.scrollTo(0,0)
  }
 }finally{if(poll)polling=false;else busy=false}
}
function route(){
 const invitation=Invitation.parse(location.hash)
 if(location.hash)history.replaceState(null,'','/')
 lobby(invitation||null)
 let code=invitation
 try{code||=sessionStorage.getItem('hirn-active')}catch{}
 if(records()[code])resume(code)
}
window.addEventListener('hashchange',route)
let check=0
setInterval(()=>{
 if(!room||document.hidden)return
 tick()
 const now=performance.now(),g=room.game
 const fast=['wait','count','preview'].includes(g.phase)||until&&now>=until&&g.phase==='play'
 if(now>=check||fast){
  check=now+(g.phase==='play'?380:950)
  send({op:'sync'},true)
 }
},110)
route()
