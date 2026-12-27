'use strict'
const $=id=>document.getElementById(id)
const nav=document.querySelector('nav')
const states={waiting:'Wartet',playing:'Im Spiel',done:'Beendet'}
const time=n=>new Date(n).toLocaleTimeString('de-DE')
const stamp=n=>n?new Date(n).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'–'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const status=(yes,text)=>'<span class="status '+(yes?'online':'')+'">'+text+'</span>'
const empty=text=>'<p class="empty">'+text+'</p>'
let token=sessionStorage.getItem('knueppel-admin'),data=null,selected=null,tab='scores',revision=0
async function api(route,body) {
  const res=await fetch('/admin/api/'+route,{method:body?'POST':'GET',signal:AbortSignal.timeout(6000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},body:body?JSON.stringify(body):undefined})
  const result=await res.json()
  if(!res.ok)throw Object.assign(Error(result.error),{status:res.status})
  return result
}
function reset(message='') {
  ++revision
  token=selected=data=null
  sessionStorage.removeItem('knueppel-admin')
  $('board').hidden=$('logout').hidden=true
  $('login').hidden=false
  $('error').textContent=message
  $('live').className=''
  $('live').textContent=$('search').value=''
  $('filter').value='all'
  tab='scores'
  for(const id of ['stats','summary','view','list'])$(id).replaceChildren()
}
$('login').onsubmit=async e=>{
  e.preventDefault()
  const submit=$('login').querySelector('button')
  submit.disabled=true
  try {
    const result=await api('login',{password:$('password').value})
    token=result.token
    sessionStorage.setItem('knueppel-admin',token)
    await refresh()
  } catch(err) {reset(err.status?err.message:'Anmeldung fehlgeschlagen. Prüfe die Verbindung.')}
  finally {submit.disabled=false;$('password').value=''}
}
$('logout').onclick=async()=>{
  const request=api('logout',{})
  reset()
  try {await request} catch {$('error').textContent='Lokal abgemeldet. Der Server konnte die Abmeldung nicht bestätigen.'}
}
function filtered() {
  const q=$('search').value.trim().toLowerCase(),f=$('filter').value
  return data.tables.filter(t=>(t.code.toLowerCase().includes(q)||t.players.some(p=>p.name.toLowerCase().includes(q))) &&
    (f==='all'||t.state===f||(f==='online'&&t.players.some(p=>p.online))))
}
function render() {
  const tables=data.tables
  const metrics=[[tables.flatMap(t=>t.players).filter(p=>p.online).length,'Plätze online'],
    [tables.length,'Tische insgesamt'],[tables.filter(t=>t.state==='waiting').length,'Warten auf Beitritt'],
    [tables.filter(t=>t.state==='done').length,'Beendete Partien']]
  $('stats').innerHTML=metrics.map(([n,s])=>'<div><b>'+n+'</b>'+s+'</div>').join('')
  const list=filtered()
  let current=list.find(t=>t.code===selected)||list[0]
  selected=current?.code??null
  const focus=document.activeElement?.dataset.code
  $('list').innerHTML=list.map(t=>{
    const connected=t.players.filter(p=>p.online).length
    return '<button data-code="'+t.code+'" aria-pressed="'+(t.code===selected)+'"><span class="split"><strong>'+
      t.players.map(p=>esc(p.name)).join(' &amp; ')+'</strong>'+status(connected,connected+(t.players[1]?.bot?'/1':'/2'))+
      '</span><small class="split"><span>'+t.code+' · '+states[t.state]+'</span><span>'+stamp(t.updated)+'</span></small></button>'
  }).join('')||empty(tables.length?'Keine passenden Tische.':'Noch keine WLAN-Tische.')
  if(focus)$('list').querySelector('[data-code="'+focus+'"]')?.focus({preventScroll:true})
  const d=data.detail
  const valid=current&&d?.code===current.code
  nav.hidden=!valid
  if(!valid) {
    $('summary').innerHTML=empty(current?'Lade Tisch …':tables.length?'Passe die Suche oder den Filter an.':'Sobald jemand einen Tisch eröffnet, siehst du hier den Spielstand.')
    $('view').replaceChildren()
    if(current)refresh()
    return
  }
  const {players,state,turn}=current
  const title=state==='waiting'?'Zweiter Platz frei':state==='playing'?esc(players[turn].name)+' ist dran':
    players[0].total===players[1].total?'Unentschieden':esc(players[Number(players[1].total>players[0].total)].name)+' gewinnt'
  const info=state==='waiting'?'Wartet auf den Beitritt':state==='done'?
    (d.again.length?esc(players[d.again[0]].name)+' möchte eine Revanche':'Partie beendet'):
    'Runde '+current.round+' von 13 · '+(d.rolls?'Wurf '+d.rolls+' von 3':'Noch kein Wurf')
  $('summary').innerHTML='<div class="split"><h2>Tisch '+current.code+'</h2><span class="tag">'+states[state]+'</span></div>'+
    '<div class="players">'+players.map(p=>'<article><strong>'+esc(p.name)+'</strong><b>'+p.total+' Pkt.</b>'+
      status(p.online,p.bot?'Bot':p.online?'Online':p.last?'Offline':'Kein Kontakt')+
      '<small>Zuletzt '+(p.last?time(p.last):'–')+'</small><small>★ '+(p.star?'Verfügbar':'Genutzt')+'</small></article>').join('')+
    (players.length===1?'<article><strong>Platz frei</strong><p>Beitritt mit dem Tischcode</p></article>':'')+'</div>'+
    '<div class="tray"><div><h3>'+title+'</h3><span>'+info+'</span></div>'+dice(d)+'</div>'+
    '<small class="meta">Letzte Aktion '+stamp(current.updated)+(d.started?' · Start '+stamp(d.started):'')+
    ' · '+current.moves+'/26 Züge'+(d.rolls&&d.rolls<3&&!d.finished&&d.held.some(Boolean)?' · Gold = gehalten':'')+'</small>'
  for(const btn of nav.children) {
    btn.classList.toggle('active',btn.dataset.tab===tab)
    btn.setAttribute('aria-pressed',String(btn.dataset.tab===tab))
  }
  $('view').innerHTML=tab==='scores'?scores(players,d):tab==='log'?log(players,d):results(players,d,state)
}
function dice(d) {
  const faces=['','4','08','048','0268','02468','023568']
  return '<div class="dice">'+d.dice.map((n,i)=>{
    const held=d.held[i]&&d.rolls<3&&!d.finished
    return '<div role="img" aria-label="'+n+(held?' gehalten':'')+'" class="die '+(held?'held':'')+'">'+
      Array.from({length:9},(_,j)=>faces[n].includes(String(j))?'<i></i>':'<span></span>').join('')+'</div>'
  }).join('')+'</div>'
}
function scores(players,d) {
  const row=(label,cell,cls='')=>'<tr class="'+cls+'"><td>'+label+'</td>'+players.map((p,i)=>'<td>'+cell(p,i)+'</td>').join('')+'</tr>'
  return '<table><tr><th>Wertungsblock</th>'+players.map(p=>'<th>'+esc(p.name)+'</th>').join('')+'</tr>'+
    Duel.categories.map((cat,i)=>row(cat,(_,j)=>d.cards[j][i]??'–')+
      (i===5?row('Oben',p=>p.upper+' / 63','sum')+row('Bonus',p=>p.bonus?' +35':'–'):'')).join('')+
    row('Gesamt',p=>p.total,'sum')+'</table>'
}
function log(players,d) {
  return '<small>Aktuelle Partie · Neueste Aktion zuerst</small>'+([...d.events].reverse().map(e=>{
    const text=e.type==='score'?Duel.categories[e.index]+' · '+e.points+' Pkt.':e.type==='star'?'Stern für Würfel '+(e.index+1):'Wurf '+e.roll
    return '<div class="event"><time>'+time(e.at)+'</time><span>'+esc(players[e.seat].name)+' · R'+e.round+'<br>'+text+
      '</span><b>'+e.dice.join(' ')+'</b></div>'
  }).join('')||empty('Noch keine Würfe seit dem Update erfasst.'))
}
function results(players,d,state) {
  const games=[...d.results]
  if(state==='done')games.unshift({at:d.finished,scores:players.map(p=>p.total)})
  if(!games.length)return empty('An diesem Tisch wurde noch keine Partie abgeschlossen.')
  return '<table><tr><th>Spielende</th>'+players.map(p=>'<th>'+esc(p.name)+'</th>').join('')+'</tr>'+
    games.map(g=>'<tr><td>'+stamp(g.at)+'</td>'+g.scores.map(n=>'<td>'+n+(n>Math.min(...g.scores)?' ★':'')+'</td>').join('')+'</tr>').join('')+
    '</table><small>★ Sieg · Bis zu zehn frühere Endstände und aktuelles Ergebnis</small>'
}
async function refresh() {
  if(!token)return
  const id=++revision
  try {
    const result=await api('tables'+(selected?'?code='+encodeURIComponent(selected):''))
    if(revision!==id)return
    data=result
    $('login').hidden=true
    $('board').hidden=$('logout').hidden=false
    $('live').textContent='Aktuell · '+time(data.now)
    $('live').className='online'
    render()
  } catch(err) {
    if(revision!==id)return
    if(err.status===401)return reset(err.message)
    $('live').textContent='Keine Aktualisierung · letzter Stand '+(data?time(data.now):'–')
    $('live').className=''
  }
}
$('list').onclick=e=>{
  const code=e.target.closest('button')?.dataset.code
  if(!code)return
  selected=code
  render()
  if(matchMedia('(max-width:820px)').matches)$('detail').scrollIntoView()
}
$('search').oninput=$('filter').onchange=()=>{if(data)render()}
nav.onclick=e=>{if(e.target.dataset.tab){tab=e.target.dataset.tab;render()}}
async function tick() {
  if(!document.hidden)await refresh()
  setTimeout(tick,2000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
tick()
