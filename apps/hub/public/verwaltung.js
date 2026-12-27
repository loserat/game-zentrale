'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const stamp=t=>t?new Date(t).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'–'
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const gameNames={sudoku:'Sudoku Twist',knueppel:'Knüppel',blocksport:'Blocksport',ponygotchi:'Ponygotchi',kotzi:'KotZi',alien:'Alien ärgert sich',quadro:'quadro4quatschi'}
const moveCount=n=>n+(n===1?' Zug':' Züge')
const multiplayer=game=>['knueppel','alien','quadro'].includes(game)
const petGame=game=>['kotzi','ponygotchi'].includes(game)
const coats={tiger:'Tiger',silver:'Silber',tux:'Smoky',honig:'Honig',rose:'Rosa',nacht:'Flieder'}
const states={awake:'Wach',sleeping:'Schläft',playing:'Im Spiel',paused:'Pause',done:'Beendet',offline:'Offline',recent:'Gespeichert',waiting:'Wartet'}
const levels=['Leicht','Mittel','Schwer']
const cats=['Einser','Zweier','Dreier','Vierer','Fünfer','Sechser','Dreierpasch','Viererpasch','Full House','Kleine Straße','Große Straße','Fünferpasch','Chance']
const metrics=items=>'<div class="metrics">'+items.map(([n,s])=>'<div><b>'+esc(n)+'</b><small>'+esc(s)+'</small></div>').join('')+'</div>'
const row=(a,b)=>'<div class="row"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>'
const name=p=>p.name||'Gast '+p.id.slice(0,6)
const online=p=>['playing','paused','done'].includes(p.status)
const connected=t=>t.players.some(p=>p.online)
const gameKey='zentrale-session'
let token,tab='home',selected=null,version=0,loading=false,writing=false,timer
let data={},detail
try{
  token=sessionStorage.getItem(gameKey)
  document.documentElement.classList.toggle('dark',(localStorage.getItem('farbschema')|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark')
}catch{}
// Display times are based on the server clock. Polling, sleep and reload never restart a deadline.
let claims=[],clockDelta=0
function tickClaims(){
 const now=Date.now()+clockDelta
 for(const el of $('claims').querySelectorAll('[data-due]')){
  const left=Number(el.dataset.due)-now
  const seconds=Math.ceil(Math.abs(left)/1000)
  const time=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  el.textContent=(left>0?'Noch ':'Überfällig seit ')+time
  el.classList.toggle('late',left<=0)
 }
}
function showClaims(result){
 const box=$('claims')
 if(!result){
  claims=[]
  box.hidden=true
  box.replaceChildren()
  return
 }
 if(result.error||!Array.isArray(result.claims)){
  box.hidden=false
  box.textContent='Einlösungen können gerade nicht geladen werden.'
  claims=[]
  return
 }
 clockDelta=result.serverTime-Date.now()
 const next=result.claims
 const pending=next.filter(c=>!c.doneAt),finished=next.filter(c=>c.doneAt)
 box.hidden=!next.length&&!['sudoku','home'].includes(tab)
 if(box.querySelector('h2')&&JSON.stringify(next)===JSON.stringify(claims)){tickClaims();return}
 claims=next
 const expanded=box.querySelector('details[open]')
 const label=c=>'<strong>'+esc(c.reward)+'</strong> für '+esc(c.player)
 box.innerHTML='<h2>Belohnungen · '+(pending.length?pending.length+' offen':'Keine offen')+'</h2>'+
  pending.map(c=>'<div class="claim"><div>'+label(c)+'<small>Eingelöst am '+stamp(c.at)+' · Fällig bis '+stamp(c.due)+'</small></div>'+
  '<b data-due="'+c.due+'"></b><button data-complete="'+esc(c.id)+'">Erledigt</button></div>').join('')+
  (finished.length?'<details'+(expanded?' open':'')+'><summary>Zuletzt erledigt</summary>'+
   finished.map(c=>'<div class="claim"><div>'+label(c)+'<small>Erledigt am '+stamp(c.doneAt)+(c.doneAt>c.due?' · Nach Ablauf der Frist':' · Frist eingehalten')+'</small></div></div>').join('')+'</details>':'')
 tickClaims()
}
$('claims').onclick=e=>{
 const id=e.target.closest('button')?.dataset.complete
 const c=claims.find(entry=>entry.id===id&&!entry.doneAt)
 if(!c)return
 ask('Belohnung erledigt?', '<p>Hast du <strong>'+esc(c.reward)+'</strong> für '+esc(c.player)+' vom '+stamp(c.at)+' erfüllt?</p>', 'Als erledigt bestätigen',async()=>{
  await request('sudoku/players/'+c.playerId+'/complete',{id:c.id})
  return 'Belohnung als erledigt gespeichert.'
 })
}
setInterval(tickClaims,1000)
function message(text){
  $('notice').textContent=text
  clearTimeout(timer)
  timer=setTimeout(()=>$('notice').textContent='',4200)
}
async function request(path,input){
  const res=await fetch('/admin/api/'+path,{method:input?'POST':'GET',headers:{'Content-Type':'application/json',
    Authorization:'Bearer '+(token||'')},body:input?JSON.stringify(input):undefined,signal:AbortSignal.timeout(11000)})
  const result=await res.json()
  if(!res.ok)throw Object.assign(Error(result.error),{status:res.status})
  return result
}
const manager=createManager({$,esc,stamp,gameNames,request,ask,refresh:()=>refresh(true)})
function reset(reason=''){
  manager.reset()
  version++
  token=null
  try{sessionStorage.removeItem(gameKey)}catch{}
  data={}
  showClaims(null)
  detail=selected=null
  $('dialog').close()
  for(const key of ['list','detail','home','fields','stamp','notice'])$(key).replaceChildren()
  $('workspace').hidden=$('logout').hidden=true
  $('login').hidden=false
  $('error').textContent=reason
}
$('login').onsubmit=async e=>{
  e.preventDefault()
  const submit=e.target.querySelector('button')
  submit.disabled=true
  try{
    const result=await request('login',{password:$('password').value})
    token=result.token
    try{sessionStorage.setItem(gameKey,token)}catch{}
    switchTab('home')
  }catch(err){reset(err.status?err.message:'Zentrale nicht erreichbar.')}
  finally{submit.disabled=false;$('password').value=''}
}
$('logout').onclick=async()=>{
  const pending=request('logout',{})
  reset()
  try{await pending}catch{$('error').textContent='Lokal abgemeldet. Serverabmeldung nicht bestätigt.'}
}
function switchTab(next,key=null){
  message('')
  tab=next
  selected=key
  detail=null
  $('workspace').hidden=$('logout').hidden=false
  $('login').hidden=true
  $('home').hidden=next!=='home'
  $('game').hidden=next==='home'||next==='cleanup'
  $('cleanup').hidden=next!=='cleanup'
  if(next==='cleanup')manager.open(key)
  else manager.reset()
  for(const el of document.querySelectorAll('[data-tab]'))el.setAttribute('aria-pressed',String(el.dataset.tab===tab))
  $('list').replaceChildren()
  $('detail').textContent='Lädt …'
  $('search').value=''
  const sudoku=tab==='sudoku',solo=!multiplayer(tab)
  $('search').placeholder=solo?'Name oder Profil-ID':'Name oder Tischcode'
  $('rewards').hidden=!sudoku
  $('rewards').disabled=true
  const filters=petGame(tab)?{all:tab==='kotzi'?'Alle Katzen':'Alle Ponys',awake:'Wach',sleeping:'Schläft'}:
    sudoku?{all:'Alle Profile',live:'Spielfelder',online:'Online',rank:'Rangliste'}:
    solo?{all:'Alle Profile',playing:'Im Spiel',paused:'Pausiert',rank:'Rangliste'}:
    {all:'Alle Tische',online:'Online',playing:'Im Spiel',waiting:'Wartend',done:'Beendet'}
  $('filter').innerHTML=Object.entries(filters).map(([v,s])=>'<option value="'+v+'">'+s+'</option>').join('')
  if(next==='home')$('home').textContent='Übersicht wird geladen …'
  checkClaims()
  window.scrollTo(0,0)
  refresh(true)
}
function item(game,p,rank=''){
  const single=!multiplayer(game)
  const id=single?p.id:p.code
  const title=single?name(p):p.players.map(v=>v.name).join(' & ')
  const points=game==='quadro'?moveCount(p.moves):petGame(game)?'Stufe '+p.level:single?(rank&&game==='blocksport'?p.best:p.points)+' Pkt.':p.players.map(v=>v.total).join(' : ')
  const line=petGame(game)?[p.id.slice(0,6),states[p.status],coats[p.coat]]:game==='blocksport'?[p.id.slice(0,6),states[p.status],'Level '+p.level]:single?[p.id.slice(0,6),p.live?'Live':states[p.status],levels[p.level],p.mode]:[id,states[p.state],game==='knueppel'?'Runde '+p.round:moveCount(p.moves)]
  return '<button class="item" data-game="'+game+'" data-key="'+esc(id)+'" aria-pressed="'+(id===selected)+'"><span class="bar"><strong>'+
    esc(rank+title)+'</strong><b>'+esc(points)+'</b></span><small class="'+((single?online(p):connected(p))?'online':'')+'">'+esc(line.join(' · '))+'</small></button>'
}
function overview(game){
  const d=data[game],s=!multiplayer(game)
  const head='<article class="card"><div class="coverTitle"><img class="cover" alt="" src="/'+game+'.svg"><div><h2>'+gameNames[game]+'</h2>'+
    (d.error?'<small class="error">'+esc(d.error)+'</small>':'<small class="online">Erreichbar</small>')+'</div></div>'
  if(d.error)return head+'<button class="primary" data-retry>Erneut prüfen</button></article>'
  const list=s?d.players:d.tables
  const stats=petGame(game)?[[list.length,game==='kotzi'?'Katzen':'Ponys'],[list.filter(p=>p.status==='sleeping').length,'Schlafend'],[list.reduce((sum,p)=>sum+p.pets,0),'Gestreichelt']]:
    game==='blocksport'?[[list.filter(p=>p.status==='playing').length,'Im Spiel'],[list.length,'Profile'],[Math.max(0,...list.map(p=>p.best)),'Rekord']]:s?[[list.filter(online).length,'Online'],[list.length,'Profile'],[list.reduce((sum,p)=>sum+p.solved,0),'Gelöst']]:
    [[list.flatMap(t=>t.players).filter(p=>p.online).length,'Online'],[list.length,'Tische'],[list.filter(t=>t.state==='done').length,'Beendet']]
  return head+metrics(stats)+'<h3>'+(petGame(game)?'Zuletzt gepflegt':s?'Aktuelle Profile':'Letzte WLAN-Tische')+'</h3>'+
    (list.slice(0,3).map(p=>item(game,p)).join('')||'<p>Noch keine Einträge.</p>')+
    '<button class="primary" data-game="'+game+'">'+(game==='kotzi'?'Katzen ansehen':petGame(game)?'Stall ansehen':game==='blocksport'?'Partien ansehen':s?'Profile verwalten':'Tische ansehen')+'</button></article>'
}
function renderList(){
  const s=!multiplayer(tab),search=$('search').value.trim().toLowerCase(),f=$('filter').value
  const items=s?data[tab].players:data[tab].tables
  const list=items.filter(p=>{
    const text=s?name(p)+' '+p.id.slice(0,6):p.code+' '+p.players.map(v=>v.name).join(' ')
    if(!text.toLowerCase().includes(search))return false
    if(f==='live')return p.live||p.hasSavedBoard
    if(f==='online')return s?online(p):connected(p)
    return f==='all'||f==='rank'||(s?p.status:p.state)===f
  })
  if(f==='rank')list.sort((a,b)=>tab==='blocksport'?b.best-a.best:b.points-a.points)
  const key=p=>s?p.id:p.code
  const current=list.find(p=>key(p)===selected)||list[0]
  selected=current?key(current):null
  $('list').innerHTML=list.map((p,i)=>item(tab,p,f==='rank'?(i+1)+'. ':'')).join('')||'<p>Keine passenden Einträge.</p>'
  if(!current)$('detail').textContent='Kein Eintrag ausgewählt.'
  return current
}
function petProfile(p){
  const actions={adopt:'Eingezogen',edit:'Profil geändert',nap:'Nickerchen',wake:'Geweckt',pet:'Gestreichelt',play:'Gespielt',apple:'Apfel',carrot:'Karotte',cucumber:'Gurke',hay:'Heu',meal:'Menü',kibble:'Knusper',treat:'Leckerli',fish:'Fisch'}
  return '<h2>'+esc(p.name)+'</h2><small>'+esc(coats[p.coat])+' · '+esc(states[p.status])+' · '+esc(p.id.slice(0,6))+'</small>'+
    metrics([[p.food+' %','Sättigung'],[p.joy+' %','Freude'],[p.energy+' %','Energie']])+
    row('Freundschaft','Stufe '+p.level+' · '+p.bond+' Herzen')+
    (p.stock?row('Futterkorb',tab==='kotzi'?p.stock.treat+' × Leckerli · '+p.stock.fish+' × Fisch':p.stock.carrot+' × Karotte · '+p.stock.cucumber+' × Gurke'):'')+
    row('Gefüttert',p.feeds)+row('Gestreichelt',p.pets)+row('Gespielt',p.games)+
    row('Einzug',stamp(p.created))+row('Letzte Aktion',actions[p.last]+' · '+stamp(p.at))
}
function sportProfile(p){
  const live=p.status==='playing'
  return '<h2>'+esc(p.name)+'</h2><small>'+esc([p.id.slice(0,6),states[p.status],stamp(p.seen)].join(' · '))+'</small>'+
    metrics([[p.points,'Punkte'],[p.best,'Rekord'],[p.level,'Level']])+
    '<h3>'+(live?'Live-Spielfeld':'Letzter Spielstand')+'</h3>'+
    '<div class="sportBoard" role="img" aria-label="Blocksport-Spielfeld">'+p.grid.map(v=>'<i class="tile'+Number(v)+'"></i>').join('')+'</div>'+
    row('Steine',p.turns)+row('Reihen',p.lines)+row('Gruppen',p.groups)+row('Beste Kombo',p.chain?p.chain+'×':'–')
}
function board(p){
  const b=p.board||p.savedBoard
  if(!b)return p.status==='playing'?'<p>Für die automatische Live-Ansicht Sudoku auf dem Spielgerät einmal neu laden.</p>':'<p>Die Live-Ansicht startet automatisch, sobald gespielt wird.</p>'
  const heading=p.live?'Live-Spielfeld':'Letzter Spielstand'
  const mark=n=>p.mode==='Farben'?'<i class="c'+n+'"></i>':esc(n)
  return '<h3>'+heading+'</h3><div class="board">'+b.grid.map((_,j)=>{
    let i=j
    for(let n=0;n<b.orientation;n++)i=(8-i%9)*9+Math.floor(i/9)
    const v=b.grid[i]
    const notes=!v && b.notes?.[i]?'<em>'+Array.from({length:9},(_,j)=>
      '<b>'+(b.notes[i]&(1<<(j+1))?mark(j+1):'')+'</b>').join('')+'</em>':''
    return '<span class="'+(b.start[i]?'fixed ':'')+(b.selected===i?'picked':'')+'">'+
      (v?mark(v):notes)+'</span>'
  }).join('')+'</div>'
}
function profile(p){
  return '<h2>'+esc(name(p))+'</h2><small>'+esc([p.id.slice(0,6),states[p.status],levels[p.level],p.mode].join(' · '))+'</small>'+
    metrics([[p.points,'Punkte'],[clock(p.seconds),'Spielzeit'],[p.solved,'Gelöst']])+
    row('Ausgefüllt',(p.filled-p.clues)+' / '+(81-p.clues))+row('Gespeichert',new Date(p.saved).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'medium'}))+board(p)+
    '<div class="actions"><button data-act="bonus">+ Bonus</button><button data-act="backup">Jetzt sichern</button></div>'+
    row('Bonuspunkte',p.bonus)+row('Tipps / Fehler',p.hints+' / '+(p.errors??'–'))+
    '<h3>Statistik</h3>'+p.stats.map((r,i)=>row(levels[i]+' · '+r.solved+' gelöst',r.best===null?'–':clock(r.best)+' · '+r.high+' Pkt.')).join('')+
    '<h3>Belohnungen</h3><small>Verfügbar / eingelöst</small>'+p.rewards.map(r=>row(r.name,r.available+' / '+r.used)).join('')+
    '<h3>Sicherungen</h3>'+(p.backups.map(b=>'<div class="row"><span>'+stamp(b.at)+' · '+esc(b.reason)+'<small>'+esc(b.points)+' Punkte</small></span><button data-restore="'+esc(b.id)+'">Laden</button></div>').join('')||'<p>Keine Sicherungen vorhanden.</p>')
}
function miniBoard(g){
  if(g.kind==='quadro'){
    return '<div class="miniReef" aria-label="Riff">'+g.board.map((v,i)=>'<i class="q'+v+(g.win.includes(i)?' highlight':'')+'"></i>').join('')+'</div>'
  }
  const pos=new Map()
  g.pieces.forEach((fleet,seat)=>fleet.forEach((step,i)=>{
    if(step>=0&&step<24)pos.set((step+seat*12)%24,{seat,i})
  }))
  const colors=['#73ffde','#ffab73']
  let svg='<svg class="miniOrbit" viewBox="0 0 300 300"><circle cx="150" cy="150" r="149" fill="#23194f"/>'
  for(let n=0;n<24;n++){
    const a=n*Math.PI/12,x=150-127*Math.sin(a),y=150+127*Math.cos(a),p=pos.get(n)
    const color=p?colors[p.seat]:n===0||n===12?colors[n/12]:n%12===5?'#ffdf88':'#554d8e'
    svg+='<circle cx="'+x+'" cy="'+y+'" r="13" fill="'+color+'"/><text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#1e153e">'+(p?p.i+1:n%12===5?'★':n===0?'←':n===12?'→':'')+'</text>'
  }
  return svg+'<text x="150" y="156" font-size="21" fill="white" text-anchor="middle">'+(g.die?'Wurf '+g.die:moveCount(g.moves))+'</text></svg>'
}
function duelTable(t,d){
  const g=d.game,alien=g.kind==='alien'
  const result=r=>r.winner===null?'Unentschieden':g.players[r.winner].name+' gewinnt'
  const event=e=>alien?'Alien '+(e.index+1)+' · Wurf '+e.die+(e.hit>=0?' · Gefangen':e.to===24?' · Im Ziel':e.jump?' · Sternsprung':''):'Spalte '+(e.index+1)
  const teams=alien?['Türkis','Orange']:['Rosa','Gelb']
  return '<h2>Tisch '+esc(t.code)+'</h2><small>'+esc(states[t.state])+' · '+stamp(t.updated)+'</small>'+
   t.players.map((p,i)=>row(teams[i]+' · '+p.name+(p.bot?'':p.online?' · Online':' · Offline'),p.total+(alien?' / 3 im Ziel':p.total===1?' Stein':' Steine'))).join('')+
   '<h3>'+esc(g.done?result(g):t.state==='waiting'?'Wartet auf zweiten Platz':g.players[g.turn].name+' ist dran')+'</h3>'+miniBoard(g)+
   '<details><summary>Letzte Züge</summary>'+(d.events.map(e=>row(stamp(e.at)+' · '+g.players[e.seat].name,event(e))).join('')||'<p>Noch keine Züge.</p>')+'</details>'+
   '<h3>Frühere Ergebnisse</h3>'+(d.results.map(r=>row(stamp(r.at),result(r))).join('')||'<p>Noch keine früheren Ergebnisse.</p>')
}

function table(t,d){
  if(tab==='alien'||tab==='quadro')return duelTable(t,d)
  const players=t.players
  const cells=(label,fn)=>'<tr><td>'+esc(label)+'</td>'+players.map((p,i)=>'<td>'+esc(fn(p,i))+'</td>').join('')+'</tr>'
  const held=i=>d.held[i]&&d.rolls<3&&t.state==='playing'
  const events=[...d.events].reverse().map(e=>row(stamp(e.at)+' · '+players[e.seat].name,
    e.type==='score'?cats[e.index]+' · '+e.points+' Pkt.':(e.type==='star'?'★ ':'W'+e.roll+' · ')+e.dice.join(' '))).join('')
  return '<h2>Tisch '+esc(t.code)+'</h2><small>'+esc(states[t.state])+' · '+stamp(t.updated)+'</small>'+
    players.map(p=>row(p.name+(p.bot?'':p.online?' · Online':' · Offline'),p.total+' Pkt.'+(p.star?' ★':''))).join('')+
    (t.state==='playing'?'<h3>'+esc(players[t.turn].name)+' ist dran</h3>':'')+
    '<p>Runde '+t.round+' von 13 · Wurf '+d.rolls+' von 3</p><div class="dice">'+d.dice.map((n,i)=>'<span class="'+(held(i)?'kept':'')+'">'+esc(n)+'</span>').join('')+'</div>'+
    (d.dice.some((_,i)=>held(i))?'<small>Gold = behalten</small>':'')+
    '<details><summary>Verlauf · '+d.events.length+' Aktionen</summary>'+(events||'<p>Noch keine Aktionen.</p>')+'</details>'+
    '<table><thead>'+cells('Wertungsblock',p=>p.name)+'</thead><tbody>'+cats.map((cat,i)=>cells(cat,(_,j)=>d.cards[j][i]??'–')+(i===5?cells('Bonus',p=>p.bonus):'')).join('')+cells('Gesamt',p=>p.total)+'</tbody></table>'+
    '<h3>Frühere Ergebnisse</h3>'+(d.results.map(r=>row(stamp(r.at),r.scores.join(' : '))).join('')||'<p>Noch keine früheren Ergebnisse.</p>')
}
async function refresh(force=false,scroll=false){
  if(!token||writing||$('dialog').open||document.hidden||(!force&&loading))return
  const id=++version,view=tab
  loading=true
  try{
    if(view==='cleanup'){
      await manager.load(()=>id===version,force)
      if(id===version)$('stamp').textContent='Stand '+new Date().toLocaleTimeString('de-DE')
      return
    }
    await Promise.all((view==='home'?Object.keys(gameNames):[view]).map(async game=>{
      const path=!multiplayer(game)?game+'/players':game+'/tables'+(selected?'?code='+selected:'')
      try{
        const result=await request(path)
        if(id!==version)return
        if(game==='sudoku')result.players.sort((a,b)=>Number(b.live)-Number(a.live)||Number(online(b))-Number(online(a))||b.seen-a.seen)
        data[game]=result
      }catch(err){
        if(err.status===401)throw err
        if(id===version)data[game]={error:err.status?err.message:'Keine Verbindung.'}
      }
    }))
    if(id!==version)return
    if(view==='home'||view==='sudoku')showClaims(data.sudoku)
    if(view==='home'){
      $('home').innerHTML=Object.keys(gameNames).map(overview).join('')
    }else{
      const info=data[view]
      if(info.error)throw Error(info.error)
      const current=renderList()
      $('rewards').disabled=false
      if(current){
        const key=selected
        const same=detail && (detail.id||detail.code)===key
        const open=same&&$('detail').querySelector('details[open]')
        if(!same)$('detail').textContent='Lädt …'
        const next=['blocksport','ponygotchi','kotzi'].includes(view)?current:view==='sudoku'?await request('sudoku/players/'+key):
          info.detail?.code===key?info.detail:(await request(view+'/tables?code='+key)).detail
        if(id!==version)return
        if(!next)throw Error('Eintrag nicht mehr verfügbar.')
        detail=next
        $('detail').innerHTML=petGame(view)?petProfile(detail):view==='blocksport'?sportProfile(detail):view==='sudoku'?profile(detail):table(current,detail)
        $('detail').insertAdjacentHTML('beforeend','<button id="manageEntry">Im Aufräumbereich prüfen</button>')
        if(open)$('detail').querySelector('details').open=true
        if(scroll && matchMedia('(max-width:740px)').matches)$('detail').scrollIntoView()
      }else detail=null
    }
    $('stamp').textContent='Stand '+new Date().toLocaleTimeString('de-DE')
  }catch(err){
    if(id!==version)return
    if(err.status===401)return reset('Bitte erneut anmelden.')
    $('stamp').textContent='Keine Verbindung'
    $('rewards').disabled=true
    $('list').replaceChildren()
    $('detail').textContent=err.message||'Verbindung unterbrochen.'
  }finally{if(id===version)loading=false}
}
$('workspace').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {tab:next,game,key,act,restore}=b.dataset
  if(b.id==='manageEntry')return switchTab('cleanup',{game:tab,id:selected})
  if(next)return switchTab(next)
  if(game && game!==tab)return switchTab(game,key)
  if(key){selected=key;return refresh(true,true)}
  if(b.hasAttribute('data-retry'))return refresh(true)
  if(b.id==='rewards')return catalog()
  if(act||restore)playerAction(act,restore)
}
$('filter').onchange=$('search').oninput=()=>refresh(true)
let submitAction
function ask(title,html,label,handler){
  ++version
  loading=false
  $('submit').classList.remove('danger')
  $('title').textContent=title
  $('fields').innerHTML=html
  $('problem').textContent=''
  $('submit').hidden=!handler
  $('submit').textContent=label||''
  submitAction=handler
  if(!$('dialog').open)$('dialog').showModal()
}
$('close').onclick=()=>$('dialog').close()
$('dialog').oncancel=e=>{if(writing)e.preventDefault()}
$('dialog').onclose=()=>{submitAction=null;if(!writing)refresh(true)}
$('action').onsubmit=async e=>{
  e.preventDefault()
  if(!submitAction||writing||$('submit').hidden)return
  writing=$('submit').disabled=$('close').disabled=true
  try{
    const success=await submitAction()
    if(!token||!success)return
    $('dialog').close()
    message(success)
  }catch(err){
    if(err.status===401)reset('Bitte erneut anmelden.')
    else $('problem').textContent=err.status?err.message:'Verbindung unterbrochen. Bitte vor einem neuen Versuch den Stand prüfen.'
  }finally{writing=$('submit').disabled=$('close').disabled=false;if(!$('dialog').open)refresh(true)}
}
const amount=(label,max,value='')=>'<label for="amount">'+label+'</label><input id="amount" type="number" inputmode="numeric" min="1" max="'+max+'" required value="'+esc(value)+'">'
function playerAction(act,restore){
  const p=detail
  if(!p||tab!=='sudoku'||p.id!==selected)return
  const path='sudoku/players/'+p.id+'/'
  const who=name(p)+' · '+p.id.slice(0,6)
  if(act==='bonus')ask('Bonus für '+who,'<p>Die Punkte zählen für Belohnungen. Vorher wird der Spielstand gesichert.</p>'+amount('Punkte',1000000),'Punkte gutschreiben',async()=>{
    await request(path+'bonus',{points:Number($('amount').value),previous:p.bonus})
    return 'Bonuspunkte gutgeschrieben.'
  })
  if(act==='backup')ask('Spielstand sichern?','<p>'+esc(who)+' · '+p.points+' Punkte</p>','Sichern',async()=>{
    await request(path+'backup',{})
    return 'Spielstand gesichert.'
  })
  const copy=p.backups.find(b=>b.id===restore)
  if(copy)ask('Sicherung laden?','<p>Der Spielstand von '+esc(who)+' wird durch die Sicherung vom '+stamp(copy.at)+' mit '+copy.points+' Punkten ersetzt. Der aktuelle Stand wird vorher gesichert. Offene Fristen und Erledigungen bleiben erhalten.</p>','Spielstand ersetzen',async()=>{
    await request(path+'restore',{id:copy.id})
    return 'Spielstand wiederhergestellt.'
  })
}
function catalog(){
  ask('Belohnungen',data.sudoku.catalog.map((r,i)=>'<div class="row"><span>'+esc(r.name)+'<small>Alle '+esc(r.step)+' Punkte</small></span><button type="button" data-edit="'+i+'">Bearbeiten</button></div>').join('')+'<button type="button" class="primary" data-edit="new">Neue Belohnung</button>')
}
$('fields').onclick=e=>{
  const index=e.target.dataset.edit
  if(index===undefined)return
  const reward=data.sudoku.catalog[index]
  ask(reward?'Belohnung bearbeiten':'Neue Belohnung','<p>Gilt für alle Sudoku-Profile und bereits gesammelte Punkte.</p><label for="reward">Name</label><input id="reward" maxlength="60" required>'+amount('Punkte pro Belohnung',1000000000,reward?.step),'Speichern',async()=>{
    await request('sudoku/rewards',{id:reward?.id,name:$('reward').value,step:Number($('amount').value)})
    return 'Belohnung gespeichert.'
  })
  $('reward').value=reward?.name||''
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){++version;loading=false;$('detail').querySelector('.board')?.remove()}
  else {refresh(true);checkClaims()}
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
// The other game views keep working even if Sudoku is temporarily unreachable.
let checkingClaims=false
async function checkClaims(){
  if(!token||checkingClaims||document.hidden||['home','sudoku'].includes(tab))return
  const session=token
  checkingClaims=true
  const current=()=>session===token&&!['home','sudoku'].includes(tab)
  try{
    const result=await request('sudoku/players')
    if(current())showClaims(result)
  }catch(err){
    if(current()&&err.status===401)reset('Bitte erneut anmelden.')
    else if(current())showClaims({error:true})
  }finally{checkingClaims=false}
}
setInterval(checkClaims,5000)
function poll(){
  refresh()
  setTimeout(poll,['sudoku','blocksport','ponygotchi','kotzi','alien','quadro'].includes(tab)?2000:5000)
}
setTimeout(poll,2000)
if(token)switchTab('home')
else reset()
