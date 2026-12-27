'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const stamp=t=>t?new Date(t).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'–'
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const gameNames={sudoku:'Sudoku Twist',knueppel:'Knüppel',blocksport:'Blocksport',ponygotchi:'Ponygotchi',kotzi:'KotZi',alien:'Alien ärgert sich',quadro:'quadro4quatschi',flotte:'Flottenfunk',bruno:'Bruno',paare:'Paaradies',muehle:'MühlenMischmasch'}
const moveCount=n=>n+(n===1?' Zug':' Züge')
const multiplayer=game=>['knueppel','alien','quadro','flotte','bruno','paare','muehle'].includes(game)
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
 const label=c=>'<strong>'+esc(c.reward)+'</strong> für '+esc(c.player)+(c.cost?' · '+esc(c.cost)+' Pkt.':'')
 box.innerHTML='<h2>Belohnungen · '+(pending.length?pending.length+' offen':'Keine offen')+'</h2>'+
  pending.map(c=>'<div class="claim"><div>'+label(c)+'<small>Eingelöst am '+stamp(c.at)+' · Fällig bis '+stamp(c.due)+'</small>'+
   (c.reportedAt?'<small>Als erfüllt gemeldet am '+stamp(c.reportedAt)+'</small><strong>Wartet auf Bestätigung von '+esc(c.player)+'</strong></div>':
    (c.declinedAt?'<strong>Noch nicht erhalten · '+stamp(c.declinedAt)+'</strong>':'')+'</div>'+
    '<b data-due="'+c.due+'"></b><button data-complete="'+esc(c.id)+'">Als erfüllt melden</button>')+'</div>').join('')+
  (finished.length?'<details'+(expanded?' open':'')+'><summary>Zuletzt erledigt</summary>'+
   finished.map(c=>'<div class="claim"><div>'+label(c)+'<small>'+
    (c.reportedAt?'Als erfüllt gemeldet am '+stamp(c.reportedAt)+' · Bestätigt am ':'Erledigt am ')+stamp(c.doneAt)+
    ((c.reportedAt||c.doneAt)>c.due?' · Nach Ablauf der Frist':' · Frist eingehalten')+'</small></div></div>').join('')+'</details>':'')
 tickClaims()
}
$('claims').onclick=e=>{
 const id=e.target.closest('button')?.dataset.complete
 const c=claims.find(entry=>entry.id===id&&!entry.doneAt&&!entry.reportedAt)
 if(!c)return
 ask('Belohnung erfüllt?', '<p>Hast du <strong>'+esc(c.reward)+'</strong> für '+esc(c.player)+' vom '+stamp(c.at)+' erfüllt?</p><p>Die Einlösung bleibt offen, bis '+esc(c.player)+' den Erhalt in Sudoku bestätigt.</p>', 'Bestätigung anfragen',async()=>{
  await request('sudoku/players/'+c.playerId+'/complete',{id:c.id,report:c.report??0})
  return 'Bestätigung angefragt.'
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
  for(const key of ['list','detail','home','rateCards','fields','stamp','notice'])$(key).replaceChildren()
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
  $('game').hidden=['home','cleanup','points'].includes(next)
  $('points').hidden=next!=='points'
  $('cleanup').hidden=next!=='cleanup'
  if(next==='cleanup')manager.open(key)
  else manager.reset()
  for(const el of document.querySelectorAll('[data-tab]'))el.setAttribute('aria-pressed',String(el.dataset.tab===tab))
  $('list').replaceChildren()
  $('detail').textContent='Lädt …'
  $('search').value=''
  const sudoku=tab==='sudoku',solo=!multiplayer(tab)
  $('search').placeholder=solo?'Name oder Profil-ID':'Name oder Tischcode'
  $('turnBonus').hidden=!sudoku
  showTurnBonus(null)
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
  const points=rank&&game==='sudoku'?(p.earned??p.points)+' gesamt':game==='quadro'?moveCount(p.moves):petGame(game)?'Stufe '+p.level:single?(rank&&game==='blocksport'?p.best:p.points)+' Pkt.':p.players.map(v=>v.total).join(' : ')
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
  if(f==='rank')list.sort((a,b)=>tab==='blocksport'?b.best-a.best:(b.earned??b.points)-(a.earned??a.points))
  const key=p=>s?p.id:p.code
  const current=list.find(p=>key(p)===selected)||list[0]
  selected=current?key(current):null
  $('list').innerHTML=list.map((p,i)=>item(tab,p,f==='rank'?(i+1)+'. ':'')).join('')||'<p>Keine passenden Einträge.</p>'
  if(!current)$('detail').textContent='Kein Eintrag ausgewählt.'
  return current
}
function petProfile(p){
  const skills=Object.values(p.lessons||{}).filter(n=>n===3).length
  const actions={adopt:'Eingezogen',edit:'Profil geändert',nap:'Nickerchen',wake:'Geweckt',pet:'Gestreichelt',play:'Gespielt',apple:'Apfel',carrot:'Karotte',cucumber:'Gurke',hay:'Heu',meal:'Menü',kibble:'Knusper',treat:'Leckerli',fish:'Fisch'}
  return '<h2>'+esc(p.name)+'</h2><small>'+esc(coats[p.coat])+' · '+esc(states[p.status])+' · '+esc(p.id.slice(0,6))+'</small>'+
    metrics([[p.food+' %','Sättigung'],[p.joy+' %','Freude'],[p.energy+' %','Energie']])+
    row('Freundschaft','Stufe '+p.level+' · '+p.bond+' Herzen')+
    (p.daily?row('Pflege heute',p.daily.tasks.length+'/3 Aufgaben · '+p.daily.hearts+'/12 Herzen')+
      row('Pflegeserie',p.daily.streak+' / '+p.daily.best+' Tage (Rekord)')+row('Tricks gelernt',skills+' / 3'):'')+
    (p.stock?row('Futterkorb',tab==='kotzi'?p.stock.treat+' × Leckerli · '+p.stock.fish+' × Fisch':p.stock.carrot+' × Karotte · '+p.stock.cucumber+' × Gurke'):'')+
    row('Gefüttert',p.feeds)+row('Gestreichelt',p.pets)+row('Gespielt',p.games)+
    row('Einzug',stamp(p.created))+row('Letzte Aktion',({train:'Trick geübt',show:'Trick gezeigt'}[p.last]||actions[p.last])+' · '+stamp(p.at))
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
    metrics([[p.points,'Guthaben'],[clock(p.seconds),'Spielzeit'],[p.solved,'Gelöst']])+
    row('Ausgefüllt',(p.filled-p.clues)+' / '+(81-p.clues))+row('Gespeichert',new Date(p.saved).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'medium'}))+board(p)+
    '<div class="actions"><button data-act="bonus">+ Bonus</button><button data-act="backup">Jetzt sichern</button></div>'+
    row('Drehbonus im Rätsel',(p.spinBonus||0)+' Pkt.')+row('Adminbonus gesamt',p.bonus)+row('Tipps / Fehler',p.hints+' / '+(p.errors??'–'))+
    '<h3>Statistik</h3>'+p.stats.map((r,i)=>row(levels[i]+' · '+r.solved+' gelöst',r.best===null?'–':clock(r.best)+' · '+r.high+' Pkt.')).join('')+
    '<h3>Belohnungen</h3>'+row('Gesammelt',(p.earned??p.points)+' Pkt.')+row('Eingelöst',(p.spent??0)+' Pkt.')+'<small>Jetzt möglich / bisher eingelöst</small>'+p.rewards.map(r=>row(r.name,r.available+' / '+r.used)).join('')+
    '<h3>Sicherungen</h3>'+(p.backups.map(b=>'<div class="row"><span>'+stamp(b.at)+' · '+esc(b.reason)+'<small>'+esc(b.points)+' Punkte</small></span><button data-restore="'+esc(b.id)+'">Laden</button></div>').join('')||'<p>Keine Sicherungen vorhanden.</p>')
}
function miniBoard(g){
  if(g.kind==='muehle'){
    const dots=g.board.map((v,i)=>{
      const r=120-40*Math.floor(i/8)
      const x=150+r*[-1,0,1,1,1,0,-1,-1][i%8],y=150+r*[-1,-1,-1,0,1,1,1,0][i%8]
      return '<circle cx="'+x+'" cy="'+y+'" r="'+(v?14:5)+'" fill="'+['#855332','#077665','#ba3755'][v]+'" stroke="'+(g.last?.index===i?'white':'none')+'" stroke-width="4"/>'
    })
    return '<svg class="miniOrbit" aria-label="Mühlebrett" viewBox="0 0 300 300"><rect width="300" height="300" rx="20" fill="#ffdfa1"/><path d="M30 30H270V270H30ZM70 70H230V230H70ZM110 110H190V190H110ZM30 150H110M190 150H270M150 30V110M150 190V270" fill="none" stroke="#855332" stroke-width="3"/>'+dots.join('')+'</svg>'
  }
  if(g.kind==='flotte'){
    const maps=g.shots.map((shots,i)=>{
      const sunk=shots.flatMap(s=>s.sunk||[])
      const map=Array.from({length:64},(_,n)=>{
        const shot=shots.find(s=>s.index===n)
        return '<i class="'+(sunk.includes(n)?'q2':shot?.hit?'q1':shot?'splash':'')+'"></i>'
      }).join('')
      return '<div><small>'+esc(g.players[i].name)+'</small><div class="miniReef">'+map+'</div></div>'
    })
    return '<div class="radars">'+maps.join('')+'</div><small>Schüsse · Weiß für Wasser, Rosa für Treffer, Gelb für versenkte Schiffe</small>'
  }
  if(g.kind==='quadro'){
    return '<div class="miniReef" aria-label="Riff">'+g.board.map((v,i)=>'<i class="q'+v+(g.win.includes(i)?' highlight':'')+'"></i>').join('')+'</div>'
  }
  if(g.rules){
    const {length:n,map,count}=g.rules,teams=['#73ffde','#ffab73']
    const pos=new Map()
    g.pieces.forEach((fleet,seat)=>fleet.forEach((step,i)=>{
      if(step>=0&&step<n)pos.set((step+seat*n/2)%n,{seat,i})
    }))
    let svg='<svg class="miniOrbit" viewBox="0 0 300 300" text-anchor="middle" font-weight="700"><rect width="300" height="300" rx="26" fill="#211840"/>'
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,p=pos.get(i)
      const r=map==='sol'?119+12*Math.cos(6*a):map==='nova'?125+13*(1-Math.cos(4*a)):127
      const x=150-Math.sin(a)*r,y=150+Math.cos(a)*r
      const c=p?teams[p.seat]:i===0||i===n/2?teams[i===0?0:1]:'#655da5'
      svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(n===40?7:10)+'" fill="'+c+'"/><text x="'+x+'" y="'+(y+4)+'" font-size="12" fill="#171438">'+(p?p.i+1:i===0?'←':i===n/2?'→':'')+'</text>'
    }
    for(const seat of [0,1]){
      const fleet=g.pieces[seat]
      for(let j=0;j<count;j++){
        const i=fleet.indexOf(n+j),y=150+(seat?-1:1)*(105-j*19)
        svg+='<circle cx="150" cy="'+y+'" r="8" fill="'+(i<0?'none':teams[seat])+'" stroke="'+teams[seat]+'"/><text x="150" y="'+(y+4)+'" fill="'+(i<0?teams[seat]:'#171438')+'" font-size="11">'+(i<0?'·':i+1)+'</text>'
      }
      svg+='<text x="'+(seat?216:84)+'" y="155" fill="'+teams[seat]+'" font-size="12">Basis · '+fleet.filter(v=>v<0).length+'</text>'
    }
    const card={luna:'Mondring',nova:'Novabucht',sol:'Sonnenwind'}[map]
    return svg+'</svg>'+row(card,n+' Felder')+row('Wurf',g.die||g.last?.die||'–')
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
  const sea=g.kind==='flotte'
  const mill=g.kind==='muehle'
  const point=i=>['A7','D7','G7','G4','G1','D1','A1','A4','B6','D6','F6','F4','F2','D2','B2','B4','C5','D5','E5','E4','E3','D3','C3','C4'][i]
  const event=e=>mill?(e.type==='move'?point(e.from)+' → ':e.type==='take'?'Entfernt · ':'Gesetzt · ')+point(e.index):sea?'ABCDEFGH'[e.index%8]+(1+(e.index>>3))+' · '+(e.sunk?'Versenkt':e.hit?'Treffer':'Wasser'):alien?'Alien '+(e.index+1)+' · Wurf '+e.die+(e.hit>=0?' · Gefangen':e.to>=(g.rules?.length??24)?' · Im Ziel':e.jump?' · Sternsprung':''):'Spalte '+(e.index+1)
  const teams=mill?['Grün','Rot']:sea?['Türkis','Koralle']:alien?['Türkis','Orange']:['Rosa','Gelb']
  return '<h2>Tisch '+esc(t.code)+'</h2><small>'+esc(states[t.state])+' · '+stamp(t.updated)+'</small>'+
   t.players.map((p,i)=>row(teams[i]+' · '+p.name+(p.bot?'':p.online?' · Online':' · Offline'),mill?p.total+' auf dem Brett · '+g.stock[i]+' im Vorrat':sea?g.deployed.every(Boolean)?p.total+' / 4 versenkt':g.deployed[i]?'Bereit':'Aufstellung':p.total+(alien?' / '+g.pieces[i].length+' im Ziel':p.total===1?' Stein':' Steine'))).join('')+
   '<h3>'+esc(g.done?result(g):t.state==='waiting'?'Wartet auf zweiten Platz':sea&&!g.deployed.every(Boolean)?'Flotten aufstellen':g.players[g.turn].name+(mill&&g.take?' entfernt einen Stein':' ist dran'))+'</h3>'+miniBoard(g)+
   '<details><summary>Letzte Züge</summary>'+(d.events.map(e=>row(stamp(e.at)+' · '+g.players[e.seat].name,event(e))).join('')||'<p>Noch keine Züge.</p>')+'</details>'+
   '<h3>Frühere Ergebnisse</h3>'+(d.results.map(r=>row(stamp(r.at),result(r))).join('')||'<p>Noch keine früheren Ergebnisse.</p>')
}

function brunoTable(t,d){
  const g=d.game,colors=['Koralle','Honig','Minze','Flieder']
  const result=r=>r.winner===null?'Unentschieden':g.players[r.winner].name+' gewinnt'
  const card=c=>c.rank==='wild'?'Wunschfarbe':colors[c.color]+' · '+({paw:'Tatze',snack:'+2'}[c.rank]||c.rank)
  const event=e=>e.type==='draw'?(e.count?e.count===1?'Eine Karte gezogen':e.count+' Karten gezogen':'Gepasst'):e.played.map(card).join(' + ')+(e.played[0].rank==='wild'?' · '+colors[e.color]:'')
  return '<h2>Tisch '+esc(t.code)+'</h2><small>'+esc(states[t.state])+' · '+stamp(t.updated)+'</small>'+
   t.players.map(p=>row(p.name+(p.bot?'':p.online?' · Online':' · Offline'),p.total===1?'Bruno! · 1 Karte':p.total+' Karten')).join('')+
   '<h3>'+esc(g.done?result(g):t.state==='waiting'?'Wartet auf zweiten Platz':g.players[g.turn].name+' ist dran')+'</h3>'+
   row('Ablage',card(g.top))+row('Aktive Farbe',colors[g.color])+row('Nachziehstapel',g.stock)+
   (g.debt?row('Offene +2-Kette',g.debt+' Karten'):'')+
   (g.rules?row('Startkarten',g.rules.size)+row('Bären-Doppel',g.rules.doubles?'An':'Aus')+
    row('Nachziehen',({single:'Eine ziehen',pass:'Zug endet',until:'Bis es passt'})[g.rules.draw])+
    row('Naschpause',({play:'Weiterspielen',skip:'Aussetzen',stack:'Stapeln'})[g.rules.snack]):'')+
   '<details><summary>Letzte Züge</summary>'+(d.events.map(e=>row(stamp(e.at)+' · '+g.players[e.seat].name,event(e))).join('')||'<p>Noch keine Züge.</p>')+'</details>'+
   '<h3>Frühere Ergebnisse</h3>'+(d.results.map(r=>row(stamp(r.at),result(r))).join('')||'<p>Noch keine früheren Ergebnisse.</p>')
}
function table(t,d){
  if(tab==='paare'){
    const g=d.game,r=g.rules,found=g.scores[0]+g.scores[1]
    const state=g.done?g.winner===null?'Unentschieden':g.solo?'Geschafft':g.players[g.winner].name+' gewinnt':
      t.state==='waiting'?'Freier Platz':g.players[g.turn].name+' ist dran'
    return '<h2>Paaradies · '+esc(t.code)+'</h2><p>'+esc(state)+'</p>'+
      metrics([[r.size,'Felder'],[found+' / '+r.size/2,'Paare'],[g.moves,'Versuche']])+
      t.players.map(p=>row(p.name+(p.bot?'':p.online?' · Online':' · Offline'),p.total+(p.total===1?' Paar':' Paare'))).join('')+
      row('Vorschau',r.preview?r.preview+' s':'Aus')+row('Fehlpaar sichtbar',r.delay/1000+' s')+
      row('Modus',g.solo?'Solo':t.players[1]?.bot?'Gegen Pico':'WLAN')+
      row('Extrazug bei Treffer',r.extra?'Ja':'Nein')+row('Letzte Änderung',stamp(t.updated))+
      '<h3>Frühere Runden</h3>'+(d.results.map(r=>row(stamp(r.at),r.moves+' Versuche')).join('')||'<p>Noch keine abgeschlossene Runde.</p>')
  }
  if(tab==='bruno')return brunoTable(t,d)
  if(tab==='muehle'||tab==='alien'||tab==='quadro'||tab==='flotte')return duelTable(t,d)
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
const rateLabels={
 unit:'Je so viele Spielpunkte',points:'FP dafür',round:'FP pro Abschluss zusätzlich',
 win:'FP für einen Sieg',loss:'FP für eine Niederlage',draw:'FP bei Gleichstand',pair:'FP je Paar im Solo',
 first:'FP pro Tag ab Tag 1',third:'FP pro Tag ab Tag 3',seventh:'FP pro Tag ab Tag 7',bonus:'Zusätzliche FP'
}
function rateSummary(game,r){
 if(petGame(game))return 'Pro Pflegetag '+r.first+' FP · ab Tag 3 '+r.third+' FP · ab Tag 7 '+r.seventh+' FP'
 const extra=r.round?' · Abschluss +'+r.round+' FP':''
 if(r.unit)return r.points+' FP je '+r.unit+' Spielpunkte'+extra
 return 'Sieg '+r.win+' FP · Niederlage '+r.loss+' FP'+('draw' in r?' · Remis '+r.draw+' FP':'')+('pair' in r?' · Solo '+r.pair+' FP/Paar':'')+extra
}
function showRates(info){
 data.rates=info
 $('rateCards').innerHTML=Object.keys(gameNames).map(game=>{
  const r=info.rates[game]
  const milestone=petGame(game)?'Jeder '+r.every+'. Pflegetag in Folge':'Jede '+r.every+'. Partie'
  return '<article class="card"><div class="coverTitle"><img alt="" class="cover" src="/'+game+'.svg"><h3>'+gameNames[game]+'</h3></div>'+
   '<p>'+esc(rateSummary(game,r))+'</p><div class="bar"><strong>'+(r.bonus?milestone+' · +'+r.bonus+' FP':'Serienbonus aus')+
   '</strong><button data-rate="'+game+'" aria-label="'+gameNames[game]+' bearbeiten">Bearbeiten</button></div></article>'
 }).join('')
}
function editRates(game){
 const {rates,versions,defaults}=data.rates,prev=rates[game],keys=Object.keys(prev),pet=petGame(game)
 const input=k=>'<label class="rateInput">'+(k==='every'?(pet?'Alle X Tage in Folge':'Alle X Partien'):rateLabels[k])+
  '<input required type="number" inputmode="numeric" id="rate-'+k+'" min="'+(['unit','every'].includes(k)?1:0)+'" max="10000" step="1" value="'+prev[k]+'"></label>'
 const values=()=>Object.fromEntries(keys.map(k=>[k,$('rate-'+k).valueAsNumber]))
 ask(gameNames[game]+' · Punkte','<small>Futterpunkte (FP) · 0 FP schaltet die jeweilige Auszahlung aus.</small>'+
  '<div id="rateForm">'+keys.filter(k=>!['every','bonus'].includes(k)).map(input).join('')+
  '<h3>'+(pet?'Pflegeserie':'Rundenbonus')+'</h3>'+input('every')+input('bonus')+
  '<p id="ratePreview" aria-live="polite"></p><button type="button" id="rateDefault">Standardwerte einsetzen</button></div>',
  'Punkte speichern',async()=>{
   const result=await request('ponygotchi/points',{game,rule:values(),version:versions[game]})
   if(token)showRates(result)
   return gameNames[game]+' gespeichert.'
  })
 function preview(){
  const r=values()
  if(keys.some(k=>!$('rate-'+k).validity.valid)){
   $('ratePreview').textContent='Ganze Zahlen bis 10.000 eingeben. Abstände und Punkteschritte beginnen bei 1.'
   return
  }
  const base=pet?(r.every>=7?r.seventh:r.every>=3?r.third:r.first):r.round+(r.unit?r.points:r.win)
  const example=pet?'Pflegetag '+r.every:r.every+'. Partie '+(r.unit?'mit '+r.unit+' Spielpunkten':'mit Sieg')
  $('ratePreview').textContent=example+' · '+base+' FP + '+r.bonus+' FP Bonus = '+(base+r.bonus)+' FP'
 }
 $('rateForm').oninput=preview
 $('rateDefault').onclick=()=>{
  for(const k of keys)$('rate-'+k).value=defaults[game][k]
  preview()
 }
 preview()
}
async function refresh(force=false,scroll=false){
  if(!token||writing||$('dialog').open||document.hidden||(!force&&loading))return
  const id=++version,view=tab
  loading=true
  try{
    if(view==='points'){
      if(!force)return
      const info=await request('ponygotchi/points')
      if(id===version){
        showRates(info)
        $('stamp').textContent='Stand '+new Date().toLocaleTimeString('de-DE')
      }
      return
    }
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
      if(view==='sudoku')showTurnBonus(info.turnBonus)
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
    if(view==='points')$('rateCards').textContent=err.message
    $('turnBonus').disabled=true
    $('rewards').disabled=true
    $('list').replaceChildren()
    $('detail').textContent=err.message||'Verbindung unterbrochen.'
  }finally{if(id===version)loading=false}
}
$('workspace').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {tab:next,game,key,act,restore}=b.dataset
  if(b.id==='reloadRates')return refresh(true)
  if(b.dataset.rate)return editRates(b.dataset.rate)
  if(b.id==='manageEntry')return switchTab('cleanup',{game:tab,id:selected})
  if(next)return switchTab(next)
  if(game && game!==tab)return switchTab(game,key)
  if(key){selected=key;return refresh(true,true)}
  if(b.hasAttribute('data-retry'))return refresh(true)
  if(b.id==='turnBonus')return editTurnBonus(data.sudoku.turnBonus)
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
function showTurnBonus(rule){
 const button=$('turnBonus')
 button.disabled=!rule
 button.textContent='Drehbonus'+(rule?' · '+(rule.points?'+'+rule.points:'Aus'):'')
}
function editTurnBonus(previous){
 if(!previous)return
 ask('Drehbonus','<p>Für alle Sudoku-Profile. Der Bonus gilt für das erste neue, selbst gelöste Feld in den 10 Sekunden nach einer Drehung.</p>'+
  '<label for="turnPoints">Punkte je Treffer · 0 schaltet den Bonus aus</label>'+
  '<input type="number" id="turnPoints" inputmode="numeric" min="0" max="1000" required value="'+previous.points+'">'+
  '<div class="prizes">'+[0,10,25,50,100].map(n=>'<button type="button" data-prize="'+n+'">'+(n||'Aus')+'</button>').join('')+'</div>'+
  '<label for="turnLimit">Höchstens pro Rätsel · 0 für unbegrenzt</label>'+
  '<input type="number" id="turnLimit" inputmode="numeric" min="0" max="100000" required value="'+previous.limit+'">'+
  '<p id="turnPreview" role="status"></p><small>Bisherige Punkte bleiben erhalten. Sie zählen im laufenden Rätsel bereits zum Limit.</small>',
  'Speichern',async()=>{
   const points=$('turnPoints').valueAsNumber,limit=$('turnLimit').valueAsNumber
   await request('sudoku/turn-bonus',{points,limit,previous})
   return points?'Drehbonus gespeichert':'Drehbonus ausgeschaltet'
  })
 const points=$('turnPoints'),limit=$('turnLimit')
 const buttons=document.querySelectorAll('[data-prize]')
 function preview(){
  const n=points.valueAsNumber,max=limit.valueAsNumber
  for(const b of buttons)b.setAttribute('aria-pressed',String(n===Number(b.dataset.prize)))
  $('turnPreview').textContent=!points.validity.valid||!limit.validity.valid?'Bitte ganze Werte im erlaubten Bereich eintragen.':
   n?'Bei 10 Treffern in einem neuen Rätsel gibt es '+Math.min(10*n,max||Infinity).toLocaleString('de-DE')+' Punkte.':'Der Drehmodus bleibt spielbar, ohne Zusatzpunkte.'
 }
 for(const b of buttons)b.onclick=()=>{points.value=b.dataset.prize;preview()}
 points.oninput=limit.oninput=preview
 preview()
}
function limitsSummary({max,hours,waitMinutes,open}){
 const pause=waitMinutes%60?waitMinutes+' Min.':waitMinutes/60+' Std.'
 return [max&&max+' in '+hours+' Std.',waitMinutes&&pause+' Abstand',open&&open+' gleichzeitig offen'].filter(Boolean).join(' · ')||'Keine Begrenzung'
}
function editLimits(previous){
 if(!previous)return
 const field=(id,label,value,min,max)=>'<label for="'+id+'">'+label+'</label>'+
  '<input type="number" inputmode="numeric" id="'+id+'" min="'+min+'" max="'+max+'" required value="'+value+'">'
 ask('Einlöselimits','<p>Pro Spieler zählen alle Sudoku-Belohnungen zusammen. Mit 0 schaltest du die jeweilige Grenze aus.</p>'+
  field('limitMax','Maximale Einlösungen',previous.max,0,1000)+
  field('limitHours','Zeitraum in Stunden',previous.hours,1,8760)+
  field('limitWait','Mindestabstand in Minuten',previous.waitMinutes,0,525600)+
  '<div class="prizes">'+[0,30,60,360,1440].map((n,i)=>'<button type="button" data-wait="'+n+'">'+['Aus','30 min','1 h','6 h','24 h'][i]+'</button>').join('')+'</div>'+
  field('limitOpen','Maximal gleichzeitig offen',previous.open,0,1000)+
  '<p id="limitsPreview" role="status"></p><small>Es zählen jeweils die letzten Stunden, auch über Mitternacht. Erledigte Wünsche zählen weiter, stornierte fallen weg. Die Frist zum Erfüllen bleibt bei 24 Stunden.</small>',
  'Speichern',async()=>{
   await request('sudoku/rewards',{action:'limits',limits:values(),previous})
   return 'Einlöselimits gespeichert.'
  })
 const inputs=[$('limitMax'),$('limitHours'),$('limitWait'),$('limitOpen')]
 const buttons=document.querySelectorAll('[data-wait]')
 function values(){
  const [max,hours,waitMinutes,open]=inputs.map(i=>i.valueAsNumber)
  return {max,hours,waitMinutes,open}
 }
 function preview(){
  const rule=values()
  for(const b of buttons)b.setAttribute('aria-pressed',String(rule.waitMinutes===Number(b.dataset.wait)))
  $('limitsPreview').textContent=inputs.every(i=>i.validity.valid)?limitsSummary(rule):'Bitte ganze Werte innerhalb der Grenzen eintragen.'
 }
 for(const b of buttons)b.onclick=()=>{$('limitWait').value=b.dataset.wait;preview()}
 for(const input of inputs)input.oninput=preview
 preview()
}
function catalog(){
  ask('Belohnungen','<button type="button" id="rewardLimits">Einlöselimits</button> <button type="button" id="yearly">Jahresrückblick</button><p>'+limitsSummary(data.sudoku.limits)+'</p>'+
   data.sudoku.catalog.map((r,i)=>'<div class="row"><span>'+esc(r.name)+'<small>Preis · '+esc(r.step)+' Punkte</small></span><button type="button" data-edit="'+i+'">Bearbeiten</button></div>').join('')+'<button type="button" class="primary" data-edit="new">Neue Belohnung</button>')
}
$('fields').onclick=e=>{
  if(e.target.id==='yearly'){
    ask('Jahresrückblick','<div id="rewardYears"></div>')
    return showRewardYears($('rewardYears'),()=>request('sudoku/rewards',{action:'yearly'}))
  }
  if(e.target.id==='rewardLimits')return editLimits(data.sudoku.limits)
  const index=e.target.dataset.edit
  if(index===undefined)return
  const reward=data.sudoku.catalog[index]
  ask(reward?'Belohnung bearbeiten':'Neue Belohnung','<p>Neue Preise gelten für künftige Einlösungen aller Sudoku-Profile.</p><label for="reward">Name</label><input id="reward" maxlength="60" required>'+amount('Punkte pro Belohnung',1000000000,reward?.step),'Speichern',async()=>{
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
  setTimeout(poll,['sudoku','blocksport','ponygotchi','kotzi','alien','quadro','flotte','bruno','paare','muehle'].includes(tab)?2000:5000)
}
setTimeout(poll,2000)
if(token)switchTab('home')
else reset()
