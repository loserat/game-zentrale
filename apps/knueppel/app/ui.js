'use strict'
const $ = id => document.getElementById(id)
const paths = {
  bot:'<rect x="4" y="7" width="16" height="14" rx="5"/><path d="M12 7V3M10 3h4M4 13H2m18 0h2M9 12v1m6-1v1m-5 4q2 1.5 4 0"/>',
  people:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8m2 2q4 1 4 6"/>',
  moon:'<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  refresh:'<path d="M4 10a8.4 8.4 0 1 1 2 8M4 4v6h6"/>',
  star:'<path d="m12 2 3.2 6.4 7 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7-1Z"/>',
  x:'<path d="M6 6l12 12M6 18 18 6"/>',
  house:'<path d="M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7"/>',
  small:'<path d="M2 19h6v-6h7V7h7"/>',
  large:'<path d="M2 21h5v-6h5V9h5V3h5"/>',
  cup:'<path d="M6 3h12v5a6 7 0 1 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/>',
  chance:'<path d="M3 6h2q3 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 4-2.5m6-7q2-2.5 4-2.5h2m-3-3 3 3-3 3"/>',
  triple:'<circle cx="6" cy="15" r="3.5"/><circle cx="18" cy="15" r="3.5"/><circle cx="12" cy="6" r="3.5"/>',
  quad:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  down:'<path d="M12 4v16m-7-7 7 7 7-7"/>',
  wifi:'<path d="M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0m-4 4h.01"/>'
}
const pips = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
function icon(name,cls='') {
  const shape = paths[name] || '<rect x="2.5" y="2.5" width="19" height="19" rx="4"/>'+
    pips[name].map(j=>'<circle fill="currentColor" stroke="none" cx="'+(7+j%3*5)+'" cy="'+(7+Math.floor(j/3)*5)+'" r="1.55"/>').join('')
  return '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true">'+shape+'</svg>'
}
function avatar(i) {
  const fox = '<circle cx="32" cy="32" r="32" fill="#e1d6ff"/><path fill="#ed722e" d="M9 36 8 8q12 2 18 10h12q7-8 18-10l-1 28Z"/><path fill="#713747" d="M13 16 15 31l9-8Zm38 0-2 15-9-8Z"/><path fill="#ff973e" d="M5 39Q13 17 32 17t27 22L39 53H25Z"/><path fill="#fff3db" d="M5 39q19-7 27 9 8-16 27-9-12 16-27 16T5 39"/><path fill="#402440" d="M27 44Q32 41 37 44Q32 53 27 44"/>'
  const bunny = '<circle cx="32" cy="32" r="32" fill="#ffd7e8"/><path stroke="#fff9f9" stroke-width="12" d="m24 30-7-21m23 21 7-21"/><path stroke="#ffa6b9" stroke-width="5" d="m24 30-7-19m23 19 7-19"/><ellipse fill="#fff9f9" cx="32" cy="39" rx="23" ry="18"/><path stroke="#663653" stroke-width="1.8" d="M28 46q3 2 4-2 1 4 4 2"/><path fill="#e5809f" d="M29 42q3-2 6 0-3 6-6 0"/>'
  return '<svg class="avatar" viewBox="0 0 64 64" aria-hidden="true">'+(i?bunny:fox)+'<g fill="#38203d"><ellipse cx="22" cy="36" rx="2.5" ry="3.3"/><ellipse cx="42" cy="36" rx="2.5" ry="3.3"/></g><g fill="#ff95a8"><ellipse cx="17" cy="42" rx="4" ry="2"/><ellipse cx="47" cy="42" rx="4" ry="2"/></g></svg>'
}
function read(key) {
  try {return JSON.parse(localStorage.getItem('duell-'+key))} catch {return null}
}
function save(key,value) {
  try {localStorage.setItem('duell-'+key,JSON.stringify(value));return true}
  catch {notice('Der Browser kann den Spielstand nicht speichern.');return false}
}
function notice(text='') {
  $('notice').textContent = text
  $('notice').hidden = !text
}
let myName=read('name')
const emptyGame=()=>Duel.fresh([myName||'Spieler 1','Spieler 2'])
let game = read('local') || emptyGame()
let room = read('room')
let busy=false, syncing=false, animation=false, chooseStar=false, offline=!!room
const dialog = $('dialog')
const canPlay = () => !!myName && !game.done && !busy && !animation && (!room || (!offline && room.ready && room.seat===game.turn))
function toggleTheme(dark) {
  document.documentElement.classList.toggle('dark',dark)
  document.querySelector('meta[name="theme-color"]').content=dark?'#191627':'#f6f3ff'
  $('theme').innerHTML=icon(dark?'sun':'moon')
}
toggleTheme(read('dark')??false)
$('theme').onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark')
  save('dark',dark)
  toggleTheme(dark)
}
if(location.protocol==='http:'||location.protocol==='https:') {
  const home=new URL('/',location.origin)
  home.port=8100
  $('hub').innerHTML=icon('house')
  $('hub').hidden=false
  $('hub').onclick=()=>location.assign(home.href)
}
$('help').innerHTML=icon('help')
$('close').innerHTML=icon('x')
$('players').innerHTML=[0,1].map(i=>
  '<div class="playerBox p'+i+'"><button class="player">'+avatar(i)+'<span><b></b><strong></strong></span>'+icon('star','spark')+'</button>'+
  '<button class="rollToggle" role="switch" aria-checked="false" aria-controls="throws'+i+'">Letzte Würfe<span></span></button>'+
  '<div class="recent" hidden id="throws'+i+'"></div></div>').join('')
function throwKey(i) {
  return 'show-throws-'+game.players[i].name.trim().toLowerCase()
}
function renderThrows(i) {
  const box=$('players').children[i]
  const toggle=box.querySelector('.rollToggle')
  const panel=$('throws'+i)
  const name=game.players[i].name
  const on=read(throwKey(i))===true
  toggle.disabled=!!room && !room.ready && i===1
  toggle.setAttribute('aria-label','Letzte Würfe von '+name)
  toggle.setAttribute('aria-checked',String(on&&!toggle.disabled))
  panel.hidden=!on||toggle.disabled
  if(panel.hidden)return
  const list=game.recentRolls?.[i]||[]
  let marked=false,missing=false
  panel.innerHTML=list.map(({round,roll,star,index,dice,held})=>{
    if(!held && star && index!=null)held=dice.map((_,j)=>j!==index)
    const unknown=roll>1 && !held
    const kept=held?.some(Boolean)
    marked ||= kept
    missing ||= unknown
    const details=dice.map((n,j)=>n+(held?.[j]?' gehalten':'')).join(', ')
    const label='Runde '+round+', '+(star?'Glücksstern':'Wurf '+roll)+', '+details+
      (unknown?', gehaltene Würfel unbekannt':'')
    return '<div class="throw" role="img" title="'+label+'" aria-label="'+label+'">'+
      '<span>R'+round+'·'+(star?'★':'W'+roll)+(unknown?'?':'')+'</span>'+
      dice.map((n,j)=>icon(n,held?.[j]?'keptDie':star&&index===j?'starDie':'')).join('')+'</div>'
  }).join('')||'<span>Noch kein Wurf</span>'
  if(marked)panel.insertAdjacentHTML('beforeend','<small class="heldKey">'+icon('lock')+'Gold = behalten</small>')
  if(missing)panel.insertAdjacentHTML('beforeend','<small class="unknownKey">? Auswahl unbekannt</small>')
}
for(const i of [0,1]) {
  const toggle=$('players').children[i].querySelector('.rollToggle')
  toggle.onclick=()=>{
    save(throwKey(i),toggle.getAttribute('aria-checked')!=='true')
    renderThrows(i)
  }
}
const marks=[1,2,3,4,5,6,'triple','quad','house','small','large','cup','chance']
$('rows').innerHTML=Duel.categories.map((name,i)=>
  (i===6?'<div class="line bonus"><span>'+icon('star','spark')+'Bonus <small>+35</small></span><b></b><b></b></div>':'')+
  '<button class="line" data-index="'+i+'"><span>'+icon(marks[i])+name+'</span><b></b><b></b></button>').join('')
const rows=[...$('rows').querySelectorAll('button')]
rows.forEach((row,i)=>row.onclick=()=>score(i))
const backToDice=document.createElement('button')
backToDice.id='backToDice'
backToDice.setAttribute('aria-label','Zurück zu den Würfeln')
backToDice.innerHTML=icon('down')
backToDice.onclick=topOfGame
document.querySelector('.heading h2').append(backToDice)
const dice=Array.from({length:5},(_,i)=>{
  const el=document.createElement('button')
  el.onclick=()=>chooseStar?useStar(i):act({type:'hold',index:i})
  $('dice').append(el)
  return el
})
const bestRoll=document.createElement('button')
bestRoll.id='bestRoll'
bestRoll.setAttribute('aria-live','polite')
bestRoll.setAttribute('aria-haspopup','dialog')
$('dice').after(bestRoll)
function showBestRoll(points,fields,mine) {
  bestRoll.hidden=!game.rolls || game.done
  bestRoll.disabled=!mine || !fields.length || chooseStar
  if(bestRoll.hidden)return
  const value=points+(points===1?' Punkt':' Punkte')
  const label=fields.length===1?Duel.categories[fields[0]]:fields.length+' Felder'
  const text=points?value+' · '+label:'Aktuell 0 Punkte'
  if(bestRoll.textContent!==text)bestRoll.textContent=text
  bestRoll.classList.toggle('empty',!points)
  bestRoll.onclick=()=>{
    if(!canPlay() || chooseStar || !fields.length)return
    if(fields.length===1)return score(fields[0])
    modal(value+' möglich','<p>In welches Feld möchtest du die Punkte eintragen?</p>')
    for(const i of fields)button(Duel.categories[i],()=>score(i),'')
    button('Zurück',()=>dialog.close(),'manage')
  }
}
const chanceIndex=Duel.categories.indexOf('Chance')
function recommendations(values) {
  const card=game.players[game.turn].card
  const free=values.map((n,i)=>card[i]===null ? n : 0)
  const highest=Math.max(0,...free.filter((_,i)=>i!==chanceIndex))
  if(!highest)return free[chanceIndex] ? [chanceIndex] : []
  return free.flatMap((n,i)=>i!==chanceIndex && n===highest ? [i] : [])
}
function noPoints(fields=recommendations(Duel.scores(game.dice))) {
  return game.rolls===3 && !game.done && !fields.length
}
function starCanScore() {
  const card=game.players[game.turn].card
  return game.dice.some((_,i)=>{
    const dice=[...game.dice]
    for(let n=1;n<=6;n++) {
      dice[i]=n
      if(Duel.scores(dice).some((points,j)=>card[j]===null&&points>0))return true
    }
    return false
  })
}
function strikeMenu() {
  const p=game.players[game.turn]
  const help=!p.star?'':starCanScore()?' Mit dem Glücksstern ist noch eine Wertung möglich.':' Auch der Glücksstern kann diesmal keine Punkte bringen. Du kannst ihn behalten.'
  modal('Feld streichen','<p>Kein freies Feld bringt Punkte. Wähle ein Feld, das du mit 0 Punkten abschließen möchtest.'+help+'</p>')
  p.card.forEach((value,i)=>{
    if(value===null)button(Duel.categories[i]+' · 0 Punkte',()=>score(i),'')
  })
  if(p.star&&starCanScore())button('Glücksstern nutzen',()=>{dialog.close();chooseStar=true;draw()})
  button('Zurück',()=>dialog.close(),'manage')
}
function draw(toss=[]) {
  const {players,turn,rolls,held,done}=game
  const p=players[turn]
  const mine=canPlay()
  const waiting=room && !room.ready
  const stats=players.map(Duel.totals)
  const left=3-rolls
  $('mode').innerHTML=icon(room?.bot?'bot':room?'wifi':'people')+'<span>'+(room?.bot?'Gegen Bot':room?room.code:'Spielmodus')+'</span>'
  $('new').innerHTML=room?icon('people')+'Tisch verwalten':icon('refresh')+'Neues Spiel'
  $('mode').classList.toggle('connected',!!room)
  players.forEach(({name,star},i)=>{
    const card=$('players').children[i]
    card.classList.toggle('active',!done && turn===i)
    renderThrows(i)
    card.querySelector('b').textContent=name+(room?.seat===i?' (du)':'')
    card.querySelector('strong').innerHTML=stats[i].total+' <small>Punkte</small>'
    card.querySelector('.spark').classList.toggle('used',!star)
    const col=document.querySelectorAll('.heading b')[i]
    col.textContent=name
    col.className='p'+i
    document.querySelectorAll('.total b')[i].textContent=stats[i].total
    const bonus=document.querySelectorAll('.bonus b')[i]
    bonus.textContent=stats[i].bonus?'✓ +35':stats[i].upper+' / 63'
    bonus.className=stats[i].bonus?'won':''
  })
  $('round').textContent=done?'Endstand':'Runde '+(1+Math.floor(game.moves/2))+' von 13'
  $('turn').textContent=done?result():waiting?'Code '+room.code:room?.seat===turn?'Du bist dran':p.name+' ist dran'
  $('turn').classList.toggle('long',$('turn').textContent.length>19)
  dice.forEach((button,i)=>{
    const n=game.dice[i]
    const lock=held[i] && !chooseStar && rolls<3 && !done
    button.disabled=!mine || !rolls || (rolls===3&&!chooseStar)
    button.className='die'+(lock?' held':'')+(toss.includes(i)?' rolling':'')
    button.setAttribute('aria-pressed',String(lock))
    button.setAttribute('aria-label','Würfel '+(i+1)+', '+n+(chooseStar?', neu würfeln':lock?', freigeben':', behalten'))
    button.innerHTML='<span class="face '+(n===1?'one':'')+'">'+Array.from({length:9},(_,j)=>pips[n].includes(j)?'<i></i>':'<span></span>').join('')+'</span>'+(lock?icon('lock'):'')
  })
  const all=held.every(Boolean)
  const watch=room && room.seat!==turn
  const chooseScore=rolls===3||all
  const possible=Duel.scores(game.dice)
  const bestFields=rolls && !done ? recommendations(possible) : []
  const strike=noPoints(bestFields)
  $('hint').textContent=done?stats[0].total+' zu '+stats[1].total+' Punkte':waiting?'Dein Tisch ist in der Game-Zentrale sichtbar.':
    watch?'Du siehst die Würfe live.':chooseStar?'Wähle einen Würfel für den Glücksstern.':
    strike?(p.star&&starCanScore()?'Feld streichen oder Stern nutzen.':'Keine Punkte möglich. Wähle ein Feld zum Streichen.'):
    !rolls?'Würfle, um deinen Zug zu starten.':chooseScore?'Wähle ein freies Feld im Wertungsblock.':'Tippe Würfel an, um sie zu behalten.'
  $('roll').disabled=done?room?.again.includes(room.seat)||busy||offline:waiting?false:!mine
  $('roll').innerHTML=done?(room?.again.includes(room.seat)?'Warte auf Zusage …':icon('refresh')+'Revanche'):
    waiting?icon('people')+'Tisch teilen':watch?'Bitte warten …':chooseStar?'Zur Wertung':
    strike?icon('x')+'Feld streichen':chooseScore?icon('down')+'Eintragen':icon(5)+(rolls?'Nochmal würfeln':'Würfeln')
  $('tries').innerHTML=done?'13 Runden gespielt':waiting?'Warte auf den Beitritt …':
    [1,2,3].map(n=>'<i class="'+(n<=left?'left':'')+'"></i>').join('')+'<span>'+(left===0?'Alle Würfe genutzt':left===1?'Noch 1 Wurf':'Noch '+left+' Würfe')+'</span>'
  $('star').classList.toggle('ready',mine && rolls===3 && p.star)
  $('star').innerHTML=icon('star','spark'+(p.star?'':' used'))+(chooseStar?'Abbrechen':rolls===3 && mine && p.star?'Stern nutzen':'Glücksstern')
  rows.forEach((row,i)=>{
    row.disabled=!mine||!rolls||p.card[i]!==null
    const best=bestFields.includes(i)
    if(best)row.setAttribute('aria-description','Empfehlung für diesen Wurf')
    else row.removeAttribute('aria-description')
    players.forEach((player,j)=>{
      const b=row.children[j+1]
      const n=player.card[i]
      const option=n===null && j===turn && rolls && !done
      b.textContent=n??(option?(!possible[i]&&mine&&rolls===3?'Streichen':possible[i]):'–')
      b.className=n!==null?(n===0?'miss':'scored'):option?(possible[i]?'option p'+j:mine&&rolls===3?'strike':'zero'):'open'
      if(best && j===turn)b.classList.add('best')
    })
  })
  showBestRoll(possible[bestFields[0]]??0,bestFields,mine)
}
function result() {
  const [a,b]=game.players.map(p=>Duel.totals(p).total)
  return a===b?'Unentschieden!':game.players[Number(b>a)].name+' gewinnt!'
}
function topOfGame() {window.scrollTo({top:0,behavior:'instant'})}
function update(next,action) {
  const prev=game
  game=next
  chooseStar=false
  const moved=prev.moves!==game.moves
  const thrown=!moved && game.rolls>prev.rolls
  const toss=action?.type==='star'?[action.index]:thrown?dice.map((_,i)=>i).filter(i=>!game.held[i]):[]
  animation=toss.length>0 && !matchMedia('(prefers-reduced-motion: reduce)').matches
  if(animation) setTimeout(()=>{if(game===next){animation=false;draw()}},460)
  draw(toss)
  if(moved) {
    topOfGame()
    if(game.done) finished()
  }
}
function act(action) {
  if(!canPlay()) return
  dialog.close()
  if(room) return online('move',{action})
  Duel.observeThrows(game)
  const next=Duel.move(game,action,()=>1+Math.floor(Math.random()*6))
  keepLocal(next)
  update(next,action)
}
$('roll').onclick=()=>{
  if(game.done) return rematch()
  if(room && !room.ready) return shareTable()
  if(!canPlay()) return
  if(chooseStar) {chooseStar=false;draw();return}
  if(noPoints())return strikeMenu()
  if(game.rolls===3||game.held.every(Boolean)) {
    const sheet=document.querySelector('.sheet')
    const suggested=sheet.querySelector('.best')?.closest('button')
    if(suggested && backToDice.offsetWidth && sheet.getBoundingClientRect().top<innerHeight/2) {
      return suggested.scrollIntoView({block:'center'})
    }
    return sheet.scrollIntoView({block:'start'})
  }
  act({type:'roll'})
}
function modal(title,html) {
  $('title').textContent=title
  $('content').innerHTML=html
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
}
function button(label,fn,cls='primary') {
  const el=document.createElement('button')
  el.textContent=label
  el.className=cls
  el.onclick=fn
  $('content').append(el)
  return el
}
$('close').onclick=()=>dialog.close()
function score(index) {
  if(!canPlay())return
  if(chooseStar){chooseStar=false;draw()}
  const n=Duel.scores(game.dice)[index]
  modal(Duel.categories[index],'<p>'+Duel.rules[index]+'</p><p class="big">'+n+(n===1?' Punkt':' Punkte')+'</p>'+
    (n?'':'<p>Du streichst dieses Feld für den Rest der Partie.</p>'))
  button(n?'Eintragen und Zug beenden':'Mit 0 Punkten streichen',()=>act({type:'score',index}),n?'primary':'danger')
  button('Zurück',()=>dialog.close(),'')
}
function useStar(index) {
  modal('Glücksstern einsetzen?','<p>Würfel '+(index+1)+' zeigt eine '+game.dice[index]+'. Das neue Ergebnis zählt auch dann, wenn es niedriger ist.</p>')
  button('Diesen Würfel neu werfen',()=>act({type:'star',index}))
  button('Zurück',()=>dialog.close(),'')
}
$('star').onclick=()=>{
  if(canPlay() && game.rolls===3 && game.players[game.turn].star) {
    if(!chooseStar && noPoints() && !starCanScore()) {
      modal('Stern aufheben?','<p>Selbst mit einem neu geworfenen Würfel ist keine Wertung über 0 möglich. Du kannst ein Feld streichen, ohne deinen Stern zu verbrauchen.</p>')
      button('Feld streichen',strikeMenu)
      button('Trotzdem Stern nutzen',()=>{dialog.close();chooseStar=true;draw()},'')
      return
    }
    chooseStar=!chooseStar
    draw()
    return
  }
  modal('Glücksstern','<p>Nach dem dritten Wurf darf jeder von euch einmal pro Partie genau einen Würfel neu werfen. Tippe dazu auf „Stern nutzen“ und wähle den Würfel aus.</p>')
  game.players.forEach(p=>{
    const line=document.createElement('p')
    line.textContent=p.name+' · '+(p.star?'verfügbar':'bereits genutzt')
    $('content').append(line)
  })
}
function finished() {
  modal(result(),'<p class="big">'+game.players.map(p=>Duel.totals(p).total).join(' : ')+'</p><p>Bei der Revanche wechselt der Startspieler.</p>')
  button('Revanche',rematch)
  button('Wertungsblock ansehen',()=>dialog.close(),'')
}
function rematch() {
  dialog.close()
  if(room) return online('again')
  startLocal(game.players.map(p=>p.name),1-game.starter)
}
function startLocal(names,starter=0) {
  game=Duel.fresh(names,starter)
  chooseStar=false
  keepLocal(game)
  dialog.close()
  topOfGame()
  draw()
}
$('help').onclick=()=>{
  modal('So spielt ihr','<p><b>Alleine</b> · Wähle „Gegen Bot spielen“. Du beginnst, der Bot würfelt selbst und kann ebenfalls einen Glücksstern einsetzen.</p><p><b>Zu zweit</b> · Spielt abwechselnd an einem Gerät oder tippt auf das Personen-Symbol, um im WLAN einen Tisch zu eröffnen.</p>'+
    '<p><b>Würfeln</b> · Pro Zug hast du bis zu drei Würfe. Tippe auf die Würfel, die du behalten möchtest. Nochmal tippen gibt sie frei.</p>'+
    '<p><b>Letzte Würfe</b> · Unter jedem Namen kannst du die Anzeige für dieses Gerät einschalten. R steht für Runde, W für Wurf. Oben steht der neueste Wurf. Gold gefüllte Würfel wurden aus dem vorigen Wurf übernommen. Beim Glücksstern (★) wird nur der violett umrandete Würfel neu geworfen. Ein Fragezeichen bedeutet, dass die Auswahl nicht bekannt ist.</p>'+
    '<p><b>Eintragen</b> · Nach jedem Wurf kannst du eine freie Zeile wählen. Grün zeigt den höchsten freien Wert ohne Chance. Die Chance empfehlen wir nur, wenn sonst kein Feld Punkte bringt. Du kannst sie im Wertungsblock jederzeit wählen, solange sie frei ist. Tippe auf die grüne Anzeige unter den Würfeln, um den Eintrag zu prüfen und zu bestätigen. Bei Gleichstand kannst du zuerst das Feld wählen. Auch eine Null ist endgültig.</p>'+
    '<p><b>Glücksstern</b> · Einmal pro Person und Partie darf nach dem dritten Wurf ein Würfel neu geworfen werden.</p>'+
    '<p><b>Bonus</b> · Bei 63 oder mehr Punkten mit Einsern bis Sechsern bekommst du 35 Punkte extra. Nach 13 Runden gewinnt die höhere Summe.</p>'+
    Duel.rules.slice(6).map((text,i)=>'<p><b>'+Duel.categories[i+6]+'</b> · '+text+'</p>').join(''))
}
function field(id,label,max=15) {
  return '<label>'+label+'<input autocomplete="off" id="'+id+'" maxlength="'+max+'"></label>'
}
function error(text) {
  let el=$('problem')
  if(!el) {
    el=document.createElement('p')
    el.id='problem'
    el.className='error'
    el.role='alert'
    $('content').append(el)
  }
  el.textContent=text
}
// Keep a separate entry per local game and per personal WLAN seat. The server
// remains authoritative: a cached game is a preview, never sent back on resume.
function keepSeat(table) {
  if(!table)return true
  const key='seat-'+table.code+'-'+table.seat
  const cached=read(key)
  if(cached?.rev===table.rev && cached.token===table.token && (cached.game.recentRolls || !table.game.recentRolls))return true
  return save(key,{...table,updated:table.updated||Date.now()})
}
function localId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(16)).join('-')
}
function keepLocal(snapshot) {
  snapshot.localId??=localId()
  snapshot.updated=Date.now()
  if(!save('game-'+snapshot.localId,snapshot))return false
  return save('local',snapshot)
}
function entries() {
  try {
    const list=[]
    for(const key of Object.keys(localStorage)) {
      if(!/^duell-(game|seat)-/.test(key))continue
      const value=read(key.slice(6))
      if(value?.game?.players || value?.players)list.push(value)
    }
    return list.sort((a,b)=>b.updated-a.updated)
  }catch{return []}
}
function selectLocal(snapshot) {
  if(busy || !keepSeat(room))return
  if(!save('local',snapshot)||!save('room',null))return
  room=null
  chooseStar=offline=animation=false
  game=snapshot
  Duel.observeThrows(game)
  if(invited)clearInvitation()
  remember(myName||game.players[0].name)
  dialog.close()
  notice()
  draw()
  topOfGame()
}
function savedDate(at) {
  return new Date(at).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})
}
function describe(g) {
  return (g.done?'Endstand':'Runde '+(1+Math.floor(g.moves/2))+'/13 · Wurf '+g.rolls+'/3')+
    ' · '+g.players.map(p=>Duel.totals(p).total).join(' : ')
}
function library() {
  if(busy)return
  const saved=entries()
  modal('Gespeicherte Partien','<p>'+(saved.length?'Wähle eine Partie. Bei WLAN-Tischen wird der aktuelle Stand vom Server geladen.':'Auf diesem Gerät ist noch keine Partie gespeichert.')+'</p>')
  for(const entry of saved) {
    const g=entry.game||entry
    const selected=entry.game?room?.token===entry.token:!room&&game.localId===g.localId
    const item=button('',()=>entry.game?seatMenu(entry):selectLocal(entry),'saveItem'+(selected?' selected':''))
    const text=entry.game?'Tisch '+entry.code+' · Du spielst als '+g.players[entry.seat].name:'An einem Gerät'
    const names=entry.ready===false?g.players[0].name+' · wartet':g.players.map(p=>p.name).join(' & ')
    for(const line of [names,text,describe(g),savedDate(entry.updated)+(selected?' · Geöffnet':'')]) {
      const row=document.createElement('span')
      row.textContent=line
      item.append(row)
    }
  }
  if(location.protocol!=='file:')button('Zugangsdatei öffnen',importSeat,'')
  if($('close').hidden)button('Zurück',welcome,'manage')
}
function seatMenu(table) {
  modal('Tisch '+table.code,'<p id="seatInfo"></p>')
  $('seatInfo').textContent='Dein Platz · '+table.game.players[table.seat].name
  button(table.game.done?'Endstand öffnen':'Weiterspielen',()=>online('load',table))
  button('Persönlichen Zugang sichern',()=>exportSeat(table),'')
  button('Zurück',library,'manage')
  if(!table.ready)return
  const block=document.createElement('div')
  $('content').append(block)
  pastResults(table,block)
}
async function requestTable(payload) {
  const response=await fetch('/table',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)})
  return {response,data:await response.json()}
}
async function pastResults({code,token},block) {
  try {
    const {response,data}=await requestTable({op:'history',code,token})
    if(!response.ok||!data.games.length)return
    block.innerHTML='<small>Frühere Endstände an diesem Tisch</small>'
    for(const {at,game:g} of data.games) {
      const item=document.createElement('button')
      item.textContent=savedDate(at)+' · '+g.players.map(p=>Duel.totals(p).total).join(' : ')
      item.onclick=()=>resultCard(g)
      block.append(item)
    }
  }catch{block.textContent='Frühere Endstände sind gerade nicht erreichbar.'}
}
function resultCard(g) {
  modal('Endstand','<table class="past"></table>')
  const card=$('content').querySelector('table')
  function line(label,values) {
    const row=card.insertRow()
    for(const value of [label,...values])row.insertCell().textContent=value
  }
  line('Feld',g.players.map(p=>p.name))
  Duel.categories.forEach((name,i)=>line(name,g.players.map(p=>p.card[i])))
  line('Bonus',g.players.map(p=>Duel.totals(p).bonus))
  line('Gesamt',g.players.map(p=>Duel.totals(p).total))
  button('Zurück',library,'')
}
function exportSeat({code,token}) {
  modal('Zugang sichern','<p>Diese Datei öffnet deinen Platz auf einem anderen Gerät. Wer sie besitzt, kann als du spielen. Bewahre sie privat auf.</p><p>Auf dem neuen Handy unter „Gespeicherte Partien“ die Zugangsdatei öffnen.</p>')
  button('Datei herunterladen',()=>{
    const blob=new Blob([JSON.stringify({knueppel:1,code,token})],{type:'application/json'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob)
    link.download='Knueppel-'+code+'-privat.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  })
  button('Zurück',library,'')
}
function importSeat() {
  const input=document.createElement('input')
  input.type='file'
  input.accept='.json,application/json'
  input.onchange=async()=>{
    try {
      const file=input.files[0]
      if(!file||file.size>1024)throw Error()
      const {knueppel,code,token}=JSON.parse(await file.text())
      if(knueppel!==1||typeof code!=='string'||!/^[A-HJ-NP-Z2-9]{6}$/.test(code)||
        typeof token!=='string'||!/^[a-f0-9]{48}$/.test(token))throw Error()
      await online('load',{code,token})
    }catch{error('Bitte eine gültige Knüppel-Zugangsdatei auswählen.')}
  }
  input.click()
}
function pauseTable() {
  if(busy||!keepSeat(room)||!save('room',null))return error('Speichern fehlgeschlagen. Dein Platz bleibt geöffnet.')
  room=null
  offline=chooseStar=animation=false
  game=read('local')||emptyGame()
  notice()
  draw()
  welcome()
}

function botButton(start) {
  const b=button('Gegen Bot spielen',start,'')
  b.id='bot'
  b.insertAdjacentHTML('afterbegin',icon('bot'))
}
function listOpenTables(){
  const box=document.createElement('div')
  box.setAttribute('aria-live','polite')
  $('content').append(box)
  OpenTables.watch(box,code=>read('seat-'+code+'-0')||read('seat-'+code+'-1'),code=>{
    const name=$('name').value.trim()
    if(!name){
      location.hash='tisch='+code
      return
    }
    if(/[<>]/.test(name))return error('Gib bitte deinen Namen ohne spitze Klammern ein.')
    online('join',{code,name})
  })
}
function welcome() {
  const local=read('local')
  const active=room || local
  dialog.setAttribute('closedby','none')
  $('close').hidden=true
  modal('Wer bist du?', '<div class="welcome"><img src="icon.svg" width="48" height="48" alt="">Knüppel</div>'+
    field('name','Dein Name')+'<p>Dein Name wird in diesem Browser gespeichert.</p>')
  $('name').value=myName||''
  $('name').placeholder='Name eingeben'
  function name() {
    $('problem')?.remove()
    const value=$('name').value.trim()
    if(!value||/[<>]/.test(value)) {error('Gib bitte deinen Namen ohne spitze Klammern ein.');return}
    return value
  }
  if(room) {
    button('An meinen Tisch zurück',()=>{
      const value=name()
      if(value)online('rename',{name:value})
    })
    button('Anderen Tisch wählen',()=>{
      if(!keepSeat(room))return error('Bitte zuerst den Zugang sichern.')
      room=null
      offline=false
      save('room',null)
      notice()
      game=local||emptyGame()
      welcome()
    },'')
  } else {
    if(location.protocol!=='file:') {
      listOpenTables()
      button('Tisch eröffnen',()=>{
        const value=name()
        if(value)online('create',{name:value})
      })
      botButton(()=>{
        const value=name()
        if(value)online('create',{name:value,bot:true})
      })
      const joinButton=button('Mit Code beitreten',()=>{
        const value=name()
        if(!value)return
        if(!$('code')) {
          $('name').parentElement.insertAdjacentHTML('afterend',field('code','Tischcode',6))
          $('code').focus()
          $('code').onkeydown=e=>{if(e.key==='Enter')join()}
          joinButton.textContent='Mit Code beitreten'
          joinButton.onclick=join
          return
        }
        join()
      },'')
    }
    function join() {
      const value=name()
      const code=$('code').value.trim().toUpperCase()
      if(!value)return
      if(code.length!==6)return error('Gib den sechsstelligen Tischcode ein.')
      online('join',{name:value,code})
    }
    button(active?'Lokale Partie fortsetzen':'An einem Gerät spielen',()=>{
      const value=name()
      if(!value)return
      if(local) {
        remember(value)
        dialog.close()
        draw()
        return
      }
      localSetup(false,value)
    },'')
  }
  button('Gespeicherte Partien',library,'')
  if(!$('hub').hidden)button('Zur Game-Zentrale',$('hub').onclick,'')
  $('content').insertAdjacentHTML('beforeend','<small>Offene Tische sind mit deinem Namen im WLAN sichtbar. Bei Bot- und WLAN-Partien sieht der Admin eure Namen, Verbindungen, Würfe und Punkte. Lokale Partien bleiben auf diesem Gerät.</small>')
}
function remember(name) {
  myName=name
  save('name',name)
  dialog.removeAttribute('closedby')
  $('close').hidden=false
}
dialog.addEventListener('cancel',e=>{if($('close').hidden)e.preventDefault()})
dialog.addEventListener('close',()=>{if(!dialog.open && $('close').hidden)welcome()})
function localSetup(reset,firstName) {
  const active=!game.done && (game.moves||game.rolls)
  modal(reset?'Neues Spiel':'Eure Namen',field('first','Spieler 1')+field('second','Spieler 2')+
    (reset&&active?'<p>Die bisherige Partie bleibt unter „Gespeicherte Partien“ verfügbar.</p>':''))
  $('first').value=firstName||game.players[0].name
  $('second').value=firstName?'':game.players[1].name
  button(reset?'Neue Partie starten':'Namen übernehmen',()=>{
    const names=[$('first').value.trim(),$('second').value.trim()]
    if(!names.every(Boolean)||names[0].toLowerCase()===names[1].toLowerCase()) return error('Bitte gebt zwei unterschiedliche Namen ein.')
    if(firstName)remember(names[0])
    if(reset) return startLocal(names)
    game.players.forEach((p,i)=>p.name=names[i])
    keepLocal(game)
    dialog.close()
    draw()
  })
  if(firstName)button('Zurück',welcome,'')
}
function shareTable() {
  if(!room || room.ready || busy)return
  modal('Tisch teilen','<p>Auf dem zweiten Handy in der Game-Zentrale unter „Offene Tische“ beitreten.</p><div id="invitation"></div><p class="alternate">Oder mit Code <b class="big"></b></p>')
  $('content').querySelector('.big').textContent=room.code
  Invitation.show($('invitation'),room.code)
  button('Tisch verwalten',lobby,'manage')
}

// A link never claims a seat on its own. Only replace a saved table after a successful join.
let invited=null
function clearInvitation() {
  invited=null
  history.replaceState(null,'',location.pathname+location.search)
}
function openInvitation() {
  const code=Invitation.parse(location.hash)
  if(!code || location.protocol==='file:')return false
  if(room?.code===code) {
    clearInvitation()
    return false
  }
  const saved=read('seat-'+code+'-0')||read('seat-'+code+'-1')
  if(saved){
    clearInvitation()
    online('load',{code,token:saved.token})
    return true
  }
  invited=code
  dialog.setAttribute('closedby','none')
  $('close').hidden=true
  modal('Deine Einladung','<p class="ticket">Knüppel · Tisch '+code+'</p>'+field('name','Dein Name')+
    (room?'<p>Du bist noch an Tisch '+room.code+'. Dein bisheriger Platz bleibt gespeichert.</p>':'')+
    '<small>Im Adminbereich sind eure Namen, Verbindungen, Würfe und Punkte sichtbar.</small>')
  $('name').value=myName||''
  $('name').placeholder='Name eingeben'
  function join() {
    const name=$('name').value.trim()
    if(!name||/[<>]/.test(name))return error('Gib bitte deinen Namen ohne spitze Klammern ein.')
    online('join',{code,name})
  }
  const ticket=dialog.querySelector('.ticket')
  OpenTables.host(code,host=>{ticket.textContent=host+' wartet auf dich'})
  if(!room)$('name').onkeydown=e=>{if(e.key==='Enter')join()}
  button(room?'Tisch wechseln und beitreten':'Tisch beitreten',join)
  button(room?'Am bisherigen Tisch bleiben':'Zurück',()=>{
    if(busy)return
    clearInvitation()
    if(!myName||(!room&&!read('local')))return welcome()
    dialog.removeAttribute('closedby')
    $('close').hidden=false
    dialog.close()
    if(room)online('sync')
  },'')
  return true
}
function lobby() {
  if(busy)return
  if(room) {
    if(room.bot)modal('Gegen Bot','<p>Du spielst alleine gegen Pip. Unter „Gespeicherte Partien“ kannst du später weiterspielen.</p>')
    else modal('WLAN-Tisch','<p class="big">'+room.code+'</p><p>'+(room.ready?'Ihr spielt zu zweit an diesem Tisch.':'Ein Platz ist frei. Dein Tisch ist in der Game-Zentrale sichtbar.')+'</p>'+
      '<p>Du kannst deinen Platz später unter „Gespeicherte Partien“ wieder öffnen.</p>')
    if(!room.ready)button('Tisch teilen',shareTable)
    else button('Zurück zum Tisch',()=>dialog.close())
    button('Meinen Namen ändern',()=>{
      modal('Wer bist du?',field('name','Dein Name'))
      $('name').value=room.game.players[room.seat].name
      button('Speichern',()=>online('rename',{name:$('name').value.trim()}))
    },'')
    button('Gespeicherte Partien',library,'')
    button('Persönlichen Zugang sichern',()=>exportSeat(room),'')
    if(!room.bot)botButton(()=>connect(false,true))
    button('Speichern und pausieren',pauseTable,'')
    return
  }
  modal('Spielmodus','<p>Ihr teilt euch ein Gerät? Tippt auf eure Namen und würfelt abwechselnd.</p>')
  button('Namen ändern',()=>localSetup(false),'')
  button('Gespeicherte Partien',library,'')
  if(location.protocol==='file:') return
  $('content').insertAdjacentHTML('beforeend','<p><b>Zwei Geräte</b> · Öffnet die App im selben WLAN. Eröffnet einen Tisch und tippt auf dem zweiten Gerät in der Game-Zentrale auf „Beitreten“. Eure lokale Partie bleibt gespeichert.</p>')
  botButton(()=>connect(false,true))
  button('Tisch eröffnen',()=>connect(false))
  button('Tisch beitreten',()=>connect(true),'')
}
function connect(join,bot=false) {
  modal(bot?'Gegen Bot spielen':join?'Tisch beitreten':'Tisch eröffnen',field('name','Dein Name')+(join?field('code','Tischcode',6):''))
  $('name').value=myName||''
  if(join)listOpenTables()
  $('content').insertAdjacentHTML('beforeend','<p>Im Adminbereich sind eure Namen, Verbindungen, Würfe und Punkte sichtbar.</p>')
  if(bot&&room)$('content').insertAdjacentHTML('beforeend','<p>Dein bisheriger Tisch bleibt unter „Gespeicherte Partien“ erhalten.</p>')
  button(bot?'Partie starten':join?'Beitreten':'Code erstellen',()=>{
    const code=$('code')?.value.trim().toUpperCase()
    const name=$('name').value.trim()
    if(!name||join&&code.length!==6)return error('Prüfe deinen Namen und den sechsstelligen Code.')
    online(join?'join':'create',{name,code,bot})
  })
}
$('players').onclick=e=>{if(e.target.closest('.player'))room?lobby():localSetup(false)}
$('new').onclick=()=>room?lobby():localSetup(true)
$('mode').onclick=lobby
async function online(op,fields={}) {
  const poll=op==='sync',loading=op==='load'
  if(busy||poll&&(syncing||invited))return
  if((loading||op==='join'||op==='create')&&!keepSeat(room))return error('Dein Platz konnte nicht gespeichert werden.')
  if(poll) syncing=true
  else busy=true
  const prev=room
  try {
    const payload=loading?{op:'sync',code:fields.code,token:fields.token}:
      op==='join'?{op,...fields}:{op,code:prev?.code,token:prev?.token,rev:prev?.rev,...fields}
    const {response,data}=await requestTable(payload)
    if(room!==prev || (poll && (busy||invited)))return
    if(!response.ok) {
      if(loading)return error(response.status===403?'Der Zugang gehört nicht zu diesem Tisch.':data.error)
      if(!prev || op==='rename' || op==='join' || op==='create') return error(data.error)
      offline=true
      notice(data.error)
      draw()
      return
    }
    const joining=op==='join'||op==='create'||loading
    const changed=joining||!prev||data.rev!==prev.rev||offline
    offline=false
    if(!changed)return
    notice()
    const known=prev?.token===data.token?prev:read('seat-'+data.code+'-'+data.seat)
    Duel.observeThrows(data.game,known?.token===data.token?known.game:null,fields.action,data.rev-known?.rev)
    room=data
    keepSeat(room)
    if(joining && invited)clearInvitation()
    if(joining || !prev || op==='rename')remember(data.game.players[data.seat].name)
    save('room',room)
    busy=false
    if(joining || !prev || op==='rename' || (!prev.ready && room.ready) || game.moves!==data.game.moves) dialog.close()
    if(loading||op==='create') {
      game=room.game
      animation=chooseStar=false
      draw()
      topOfGame()
    }else update(room.game,fields.action)
    if(!room.ready && (op==='create'||op==='rename'))shareTable()
    if(room.again.length && !room.again.includes(room.seat))notice('Revanche angefragt. Tippe auf „Revanche“, um zu starten.')
  } catch {
    if(room!==prev)return
    if(loading||!prev||op==='rename'||op==='join'||op==='create')return error('Der Tisch ist nicht erreichbar. Prüfe die WLAN-Verbindung.')
    offline=true
    notice('Verbindung unterbrochen. Versuche erneut zu verbinden …')
    draw()
  } finally {
    if(poll)syncing=false
    else busy=false
  }
}
const priorLocal=read('local')
if(priorLocal){Duel.observeThrows(priorLocal);game=priorLocal}
if(priorLocal&&!priorLocal.localId) {
  keepLocal(priorLocal)
  game=priorLocal
}
if(room) {
  Duel.observeThrows(room.game)
  keepSeat(room)
  game=room.game
}
if($('saved'))$('saved').onclick=library
draw()
if(!openInvitation()) {
  if(!myName || (!room && !read('local')))welcome()
  else if(room)online('sync')
}
window.addEventListener('hashchange',()=>{if(!busy && !invited)openInvitation()})
setInterval(()=>{if(room&&myName&&!document.hidden)online('sync')},1050)
document.addEventListener('visibilitychange',()=>{if(room&&myName&&!document.hidden)online('sync')})
