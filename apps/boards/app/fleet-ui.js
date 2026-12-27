'use strict'
const FleetUI=(()=>{
 const help='<p><b>Aufstellen</b> · Ziehe ein Schiff auf seinen Platz oder tippe erst das Schiff und dann einen hellen Punkt an. Drehen rückt es bei Bedarf auf den nächsten freien Platz. Auch diagonal muss zwischen zwei Schiffen ein Feld Wasser bleiben. „Bereit“ legt deine Flotte fest.</p>'+
 '<p><b>Feuern</b> · Tippe ein Feld auf dem Zielradar an und bestätige den Schuss. Ihr wechselt nach jedem Schuss. Ringe zeigen Wasser, Kreuze Treffer. Schraffierte Felder sind sicher leer. Wer zuerst alle vier Schiffe versenkt, gewinnt.</p>'+
 '<p><b>Sonar-Duell</b> · Beide Seiten dürfen einmal pro Partie ein Gebiet von 3 × 3 Feldern scannen und danach noch feuern. Am Rand rückt der Rahmen nach innen. Nur du siehst, wie viele ungetroffene Schiffsfelder in deinem Rahmen verbleiben. Der Bot hat dieselben Möglichkeiten.</p>'+
 '<p><b>Übersicht</b> · Tippe auf die kleine Karte, um sie zu vergrößern. Im Logbuch kannst du alle Schüsse der laufenden Partie nachspielen. Der Admin sieht die Schüsse, aber keine geheimen Positionen oder Sonarwerte.</p>'
 const paths={
  sonar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 20 4"/><circle cx="7" cy="15" r="1"/>',
  aim:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
  boat:'<path d="M6 11V6h12v5M10 6V3h4v3M5 18l-3-6 10-3 10 3-3 6M12 9v8M2 20q2.5 2 5 0 2.5 2 5 0 2.5 2 5 0 2.5 2 5 0"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3z"/><path class="loud" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="mute" d="m16 10 5 5m0-5-5 5"/>',
  shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3"/>',
  rotate:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
  undo:'<path d="M9 5 3 11l6 6M3 11h10q8 0 8 8"/>',
  book:'<path d="M6 3h13v18H6q-3-2 0-5h13M5 4v13m4-9h6m-6 4h4"/>',
  switch:'<path d="M3 8h17l-5-5M21 16H4l5 5"/>',
 }
 const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+paths[name]+'</svg>'
 const shipNames=['Kreuzer','Fregatte','Korvette','Schnellboot']
 const result=s=>s.sunk?'Versenkt!':s.hit?'Treffer':'Wasser'
 const caption=(s,who)=>esc(who)+' · '+Fleet.label(s.index)+' · '+result(s)
 const axis=(seq,focus)=>[...seq].map((v,n)=>'<span class="'+(n===focus?'focus':'')+'">'+v+'</span>').join('')
 const item=(id,text,extra='')=>'<button type="button" data-id="'+id+'" '+extra+'>'+text+'</button>'
 let key,draft,selected,target,own,hint,scanning,drag,history,lastMoves,lastEcho,replayTimer
 function init(){
  $('title').insertAdjacentHTML('afterbegin',icon('sonar'))
  $('help').insertAdjacentHTML('beforebegin','<button class="circle" id="sound">'+icon('sound')+'</button>')
  FleetEffects.init($('sound'))
  $('codeBox').insertAdjacentHTML('beforebegin','<label class="mode" id="mode">'+icon('sonar')+'<span>Sonar-Duell<small>Einmal 3 × 3 Felder scannen</small></span><input id="sonarMode" type="checkbox" checked></label>')
  document.querySelector('#enter > small').textContent='Der Admin sieht die Schüsse. Deine Aufstellung bleibt geheim.'
  $('sonarMode').onchange=()=>mode(false)
  $('history').insertAdjacentHTML('beforebegin','<button id="logbook">'+icon('book')+'Logbuch</button>')
  $('logbook').onclick=()=>replay(room)
  $('dialog').addEventListener('close',pauseReplay)
  const field=$('field')
  field.addEventListener('pointerdown',grab)
  field.addEventListener('pointermove',moveDrag)
  field.addEventListener('pointerup',drop)
  field.addEventListener('pointercancel',cancelDrag)
 }
 function mode(joining){
  $('mode').hidden=joining
  $('mode').querySelector('small').textContent=$('sonarMode').checked?'Einmal 3 × 3 Felder scannen':'Klassisch spielen, ohne Scan'
 }
 function reset(id,g){
  key=id
  draft=null
  selected=0
  target=null
  own=false
  scanning=false
  history=[]
  hint=''
  lastMoves=g.moves
  lastEcho=!!g.echo
 }
 function storeDraft(){
  try{
   if(draft)sessionStorage.setItem('fleet-'+key,JSON.stringify(draft))
   else sessionStorage.removeItem('fleet-'+key)
  }catch{}
 }
 function loadDraft(){
  try{
   const stored=JSON.parse(sessionStorage.getItem('fleet-'+key))
   if(Fleet.valid(stored))return stored
  }catch{}
  return Fleet.random()
 }
 function placement(i,rotate=false,n=selected){
  const line=draft[n],vertical=line[1]-line[0]===8
  const next=draft.slice()
  next[n]=Fleet.ship(i,line.length,rotate?!vertical:vertical)
  return Fleet.valid(next)?next:null
 }
 function rotated(){
  const start=draft[selected][0]
  const distance=i=>Math.abs(i%8-start%8)+Math.abs((i>>3)-(start>>3))
  const nearest=Fleet.cells.slice().sort((a,b)=>distance(a)-distance(b))
  for(const i of nearest){
   const next=placement(i,true)
   if(next)return next
  }
 }
 function update(next){
  if(!next){hint='Dort fehlt Platz. Lass auch diagonal ein Feld frei.';return}
  history.push(draft)
  if(history.length>30)history.shift()
  draft=next
  hint=''
 }
 function grab(e){
  const b=e.target.closest('[data-cell]')
  if(!draft||busy||drag||!b||!e.isPrimary||e.button!==0)return
  const i=Number(b.dataset.cell),n=draft.findIndex(line=>line.includes(i))
  if(n<0)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,n,i,b,grid:b.closest('.water')}
  b.setPointerCapture(e.pointerId)
 }
 function moveDrag(e){
  if(!drag||drag.id!==e.pointerId)return
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y
  if(!d.moved&&Math.hypot(dx,dy)<6)return
  d.moved=true
  const step=d.grid.getBoundingClientRect().width/8
  const x=Math.round(dx/step),y=Math.round(dy/step)
  const start=draft[d.n][0],col=start%8+x
  d.next=col<0||col>7?null:placement(start+x+8*y,false,d.n)
  const ship=d.grid.querySelectorAll('.vessels>g')[d.n]
  if(!d.transform)d.transform=ship.getAttribute('transform')
  ship.setAttribute('transform','translate('+x*40+' '+y*40+') '+d.transform)
  ship.setAttribute('class',d.next?'chosen':'invalid')
 }
 function drop(e){
  if(!drag||drag.id!==e.pointerId)return
  const d=drag
  drag=null
  if(!d.moved)return
  selected=d.n
  update(d.next)
  render(room)
 }
 function cancelDrag(){
  if(!drag)return
  drag=null
  if(room&&draft)render(room)
 }
 function vessels(ships,wrecks,edit){
  return '<svg class="vessels" viewBox="0 0 320 320" aria-hidden="true">'+ships.map((line,n)=>{
   const i=line[0],x=(i%8)*40+20,y=(i>>3)*40+20,len=40*(line.length-1)
   const cl=wrecks.includes(i)?'wreck':edit&&n===selected?'chosen':'boat'
   const hull='M-14 -9Q-14 -15 -8 -15H'+(len-13)+'Q'+(len+2)+' -14 '+(len+16)+' 0Q'+(len+2)+' 14 '+(len-13)+' 15H-8Q-14 15 -14 9Z'
   return '<g class="'+cl+'" transform="translate('+x+' '+y+') rotate('+(line[1]-i===8?90:0)+')">'+
    '<path class="keel" d="'+hull+'"/><path class="deck" d="'+hull+'"/>'+
    '<path class="rail" d="M-8 -11H'+(len-12)+'L'+(len+6)+' -3M-8 11H'+(len-12)+'"/>'+
    '<rect x="-9" y="-8" width="17" height="16" rx="4"/><path class="rail" d="M-5 -4v8m5-8v8"/>'+
    '<path class="stripe" d="M14 -13v26m6 -26v26"/>'+
    line.slice(1).map((_,k)=>'<circle cx="'+(k*40+36)+'" r="8"/><path class="gun" d="M'+(k*40+36)+' 0h11"/>').join('')+
    (len>40?'<rect x="51" y="-7" width="11" height="14" rx="3"/>':'')+'</g>'
  }).join('')+'</svg>'
 }
 function chart(g,seat,home,edit,canFire,animate,preview=false){
  const shots=g.shots[home?1-seat:seat]
  const wrecks=shots.flatMap(s=>s.sunk||[])
  const ships=edit?draft:home?g.own||[]:shots.filter(s=>s.sunk).map(s=>s.sunk)
  const aimed=canFire&&target!==null
  const focus=aimed?target:shots.at(-1)?.index
  const echo=home?null:g.echo
  const blocked=home?new Set():Fleet.water(shots,echo)
  const area=aimed&&scanning?Fleet.zone(target):echo?Fleet.zone(echo.index):[]
  const title=edit?'Werft':home?'Meine Flotte':'Zielradar'
  const scan=echo?Fleet.remaining(echo,shots):null
  const info=edit?shipNames[selected]+' · '+draft[selected].length:aimed&&scanning?'3 × 3':
   echo?'Sonar · '+scan+' übrig':shots.length+(shots.length===1?' Schuss':' Schüsse')
  const cells=Fleet.cells.map(i=>{
   const shot=shots.find(s=>s.index===i),piece=ships.find(line=>line.includes(i))
   const safe=blocked.has(i)&&!shot
   const aim=aimed&&i===target
   const state=shot?(wrecks.includes(i)?'versenkt':result(shot)):piece?'Schiff mit '+piece.length+' Feldern':safe?'sicheres Wasser':''
   const cl=[shot?shot.hit?'hit':'miss':safe?'clear':edit&&!piece&&placement(i)?'legal':'',
    piece&&edit?'movable':'',area.includes(i)?'zone':'',aim?'aim':'',
    aimed&&(i%8===focus%8||(i>>3)===(focus>>3))?'axis':'',
    shot&&shot===shots.at(-1)?'recent':'',shot&&animate&&shot===shots.at(-1)?'burst':''].join(' ')
   const inner='<i></i>'+(aim?icon('aim'):'')
   if(preview)return '<span class="'+cl+'">'+inner+'</span>'
   const enabled=edit||canFire&&(scanning||(!shot&&!safe))
   return '<button data-cell="'+i+'" class="'+cl+'" aria-label="'+Fleet.label(i)+' '+state+'"'+(enabled?'':' disabled')+'>'+inner+'</button>'
  }).join('')
  return '<div class="mapTitle">'+icon(home?'boat':'aim')+title+'<small>'+info+'</small>'+(!edit&&!preview?icon('switch'):'')+'</div>'+
   '<div class="chart"><div class="letters">'+axis('ABCDEFGH',focus%8)+'</div><div class="numbers">'+axis('12345678',focus==null?-1:focus>>3)+'</div><div class="water">'+cells+
   vessels(ships,wrecks,edit)+'</div></div>'
 }
 function players(g,seat){
  const ready=g.deployed.every(Boolean)
  const active=g.done?g.winner:ready?g.turn:null
  $('players').innerHTML=[seat,1-seat].map(i=>{
   const lost=g.shots[1-i].filter(s=>s.sunk).map(s=>s.sunk.length)
   const ships=Fleet.sizes.map(length=>{
    const n=lost.indexOf(length)
    if(n>=0)lost.splice(n,1)
    return '<i class="hull size'+length+(n>=0?' lost':'')+'"></i>'
   }).join('')
   const score=Duette.score(g,i)
   return '<div class="player p'+i+(i===active?' active':'')+'"><img alt="" src="/p'+i+'.svg"><div><b>'+esc(g.players[i].name)+(i===seat?' (du)':'')+'</b>'+
    (ready?'<div class="health" aria-label="'+(4-Duette.score(g,1-i))+' Schiffe übrig">'+ships+'</div>':'<small>'+(g.deployed[i]?'Bereit':'Aufstellung')+'</small>')+
    '</div>'+(ready?'<strong aria-label="'+score+' versenkt">'+score+'</strong>':'')+'</div>'
  }).join('')
 }
 function dock(){
  return '<div class="dock">'+draft.map((line,n)=>item('ship', '<i class="hull size'+line.length+'"></i>'+line.length,
   'data-n="'+n+'" aria-label="'+shipNames[n]+' mit '+line.length+' Feldern" aria-pressed="'+(selected===n)+'"')).join('')+'</div>'+
   '<div class="tools">'+item('undo',icon('undo'),'aria-label="Rückgängig"'+(history.length?'':' disabled'))+
   item('shuffle',icon('shuffle')+'<span>Mischen</span>','aria-label="Mischen" title="Mischen"')+item('rotate',icon('rotate')+'<span>Drehen</span>','aria-label="Drehen" title="Drehen"')+'</div>'+
   item('place',icon('boat')+'Bereit','class="primary"')
 }
 function weapons(g,mine){
  const sonar=g.sonar&&!g.echo
  return '<div class="weapons">'+(sonar?item('scan',icon('sonar')+(scanning?'Abbruch':'Sonar ×1'),'aria-pressed="'+scanning+'"'+(mine?'':' disabled')):'')+
   item('fire',icon(scanning?'sonar':'aim')+(scanning?'Scannen':target===null?'Feuern':'Feuer auf '+Fleet.label(target)),
    'class="primary"'+(!mine||target===null?' disabled':''))+'</div>'
 }
 function feed(g,seat){
  const last=i=>{
   const s=g.shots[i].at(-1)
   return '<div class="radio '+(s?.hit?'hot':'')+'"><b>'+esc(i===seat?'Du':g.players[i].name)+'</b><span>'+(s?Fleet.label(s.index):'–')+'</span><strong>'+(s?result(s):'Kein Schuss')+'</strong></div>'
  }
  return last(seat)+last(1-seat)
 }
 function render({code,game:g,seat}){
  drag=null
  const id=code+'-'+seat+'-'+g.starter
  if(id!==key)reset(id,g)
  const edit=!g.own,waiting=!g.deployed.every(Boolean),mine=!g.done&&g.turn===seat
  if(edit&&!draft)draft=loadDraft()
  if(!edit)draft=null
  storeDraft()
  const fresh=g.moves>lastMoves
  if(fresh)FleetEffects.impact(g.last)
  if(g.echo&&!lastEcho)FleetEffects.ping()
  if(!mine||g.echo&&!lastEcho||fresh){scanning=false;target=null}
  lastEcho=!!g.echo
  lastMoves=g.moves
  if(fresh&&g.done)own=g.winner!==seat
  const home=waiting||own,enemy=g.players[1-seat].name
  const surface=$('surface'),controls=$('controls')
  surface.className=waiting?'setup':g.done?'battle finished':'battle'
  if(fresh&&g.winner===seat&&!matchMedia('(prefers-reduced-motion: reduce)').matches)celebrate()
  players(g,seat)
  $('turn').textContent=edit?'Stell deine Flotte auf':waiting?'Warte auf '+enemy+' …':
   g.done?g.winner===seat?'Du hast gewonnen!':enemy+' gewinnt!':
   scanning?'Wähle ein Sonargebiet':mine?home?'Zum Schießen aufs Radar':'Du bist am Zug':enemy+' ist am Zug'
  const animate=defense=>fresh&&(defense===(g.last.seat!==seat))
  $('field').innerHTML='<div class="mainMap">'+chart(g,seat,home,edit,!home&&mine,animate(home))+'</div>'+
   (waiting?'':item(home?'radar':'home',chart(g,seat,!home,false,false,animate(!home),true),
    'class="sideMap" aria-label="'+(home?'Zielradar':'Meine Flotte')+' vergrößern"'))
  if(waiting){
   controls.innerHTML=edit?dock():''
   $('note').textContent=edit?hint||'Schiff ziehen oder antippen und einen hellen Punkt wählen. Auch diagonal ein Feld frei lassen.':'Deine Flotte ist gespeichert. Sobald ihr beide bereit seid, geht’s los.'
  }else{
   controls.innerHTML=g.done?'<div class="outcome">Punkte im Futterladen abholen</div>'+item('replay',icon('book')+'Partie nachspielen'):
    home?item('radar',icon('aim')+'Zum Zielradar','class="primary"'):weapons(g,mine)
   controls.insertAdjacentHTML('beforeend','<div class="feed" aria-live="polite">'+feed(g,seat)+'</div>')
   $('note').textContent=g.done?'Trefferquote · '+stats(g.shots[seat])+' gegen '+stats(g.shots[1-seat]):
    scanning?'Einmal pro Partie. Nach dem Scan darfst du noch feuern.':
    !home&&g.echo?'Sonar · Noch '+Fleet.remaining(g.echo,g.shots[seat])+' von 9 Feldern mit intaktem Schiffsteil.':
    !g.moves?home?'Das sind deine Schiffe. Tippe auf das Zielradar.':'Ziel antippen und Schuss bestätigen.': 'Schraffiert bedeutet sicheres Wasser. Die Zahl am Namen zählt versenkte Schiffe.'
  }
  $('logbook').disabled=!g.moves
 }
 function celebrate(){
  const layer=document.createElement('div')
  layer.className='confetti'
  layer.setAttribute('aria-hidden','true')
  document.body.append(layer)
  for(let n=0;n<56;n++){
   const bit=document.createElement('i')
   layer.append(bit)
   const x=Math.random()*100,dx=Math.random()*26-13
   bit.animate([
    {transform:'translate('+x+'vw,-3vh) rotate(0)'},
    {transform:'translate('+(x+dx)+'vw,105vh) rotate('+(360+Math.random()*800)+'deg)'}
   ],{duration:1200+Math.random()*1000,delay:Math.random()*500,easing:'ease-in',fill:'both'})
  }
  setTimeout(()=>layer.remove(),2800)
 }
 function stats(shots){
  return shots.length?Math.round(shots.filter(s=>s.hit).length*100/shots.length)+' %':'–'
 }
 function pauseReplay(){
  clearInterval(replayTimer)
  replayTimer=null
  if($('playback'))$('playback').textContent='Abspielen'
 }
 function replay({game:g,seat}){
  const list=Array.from({length:g.moves},(_,i)=>g.shots[(g.starter+i)%2][i>>1])
  modal('Logbuch','<div class="accuracy">'+[seat,1-seat].map(i=>'<b>'+esc(g.players[i].name)+' · '+stats(g.shots[i])+'</b>').join('')+'</div>'+
   '<div id="frame"></div><div id="shot" role="status"></div><div class="timeline"><button id="prev" aria-label="Zurück">‹</button>'+
   '<input aria-label="Schuss" type="range" min="1" max="'+list.length+'" value="'+list.length+'" id="scrub"><button id="next" aria-label="Weiter">›</button></div><button id="playback" class="soft">Abspielen</button>')
  const draw=n=>{
   const s=list[n-1]
   const shots=g.shots.map((_,i)=>list.slice(0,n).filter(v=>v.seat===i))
   $('frame').innerHTML=chart({...g,shots,echo:null},seat,s.seat!==seat,false,false,true,true)
   $('shot').innerHTML=n+' / '+list.length+' · '+caption(s,g.players[s.seat].name)
   $('scrub').value=n
   $('prev').disabled=n===1
   $('next').disabled=n===list.length
   if(n===list.length)pauseReplay()
  }
  $('scrub').oninput=e=>{pauseReplay();draw(+e.target.value)}
  $('prev').onclick=()=>{pauseReplay();draw(+$('scrub').value-1)}
  $('next').onclick=()=>{pauseReplay();draw(+$('scrub').value+1)}
  $('playback').hidden=list.length<2
  $('playback').onclick=()=>{
   if(replayTimer)return pauseReplay()
   if(+$('scrub').value===list.length)draw(1)
   $('playback').textContent='Pause'
   replayTimer=setInterval(()=>draw(+$('scrub').value+1),760)
  }
  draw(list.length)
 }
 function click(e,room){
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const id=b.dataset.id,i=Number(b.dataset.cell)
  hint=''
  if(draft){
   if(id==='place')return send({op:'place',fleet:draft})
   const n=draft.findIndex(line=>line.includes(i))
   if(id==='shuffle')update(Fleet.random())
   else if(id==='undo')draft=history.pop()
   else if(id==='ship')selected=Number(b.dataset.n)
   else if(n>=0)selected=n
   else update(id==='rotate'?rotated():placement(i))
  }else if(id==='replay')return replay(room)
  else if(id==='fire'&&target!==null)return send(scanning?{op:'scan',index:target}:{op:'move',action:{type:'fire',index:target}})
  else if(id==='scan'){scanning=!scanning;target=null}
  else if(id==='home'||id==='radar'){own=id==='home';scanning=false;target=null}
  else if(Number.isInteger(i))target=scanning?Fleet.center(i):i
  render(room)
 }
 return {help,init,mode,render,click}
})()
