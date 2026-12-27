'use strict'
const theme = document.getElementById('theme')
function setTheme(dark) {
  document.documentElement.classList.toggle('dark',dark)
  theme.setAttribute('aria-pressed',String(dark))
  theme.title = dark ? 'Helles Design' : 'Dunkles Design'
}
let mode
try { mode=localStorage.getItem('farbschema') } catch {}
setTheme(mode ? mode==='dark' : matchMedia('(prefers-color-scheme: dark)').matches)
theme.onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark')
  setTheme(dark)
  try { localStorage.setItem('farbschema',dark?'dark':'light') } catch {}
}

const template = document.getElementById('card')
for(const game of spiele) {
  const link=template.content.firstElementChild.cloneNode(true)
  const url=new URL(game.pfad||'/',location.origin)
  url.port=game.port
  link.href=url.href
  if(game.bot){
    const tag=document.createElement('span')
    tag.className='bot-label'
    tag.textContent='Auch mit Bot'
    link.append(tag)
  }
  link.querySelector('.art').src=game.bild
  link.querySelector('h2').textContent=game.titel
  link.querySelector('.players').textContent=game.spieler+' Spieler'
  link.querySelector('.genre').textContent=game.genre
  if(game.spieler===1)link.querySelector('.duo').remove()
  document.getElementById('games').append(link)
}

// Only navigate on a tap. Each game keeps its own name and personal seat.
const lobby=document.getElementById('lobby')
const tables=document.getElementById('tables')
let checking=false,previous
async function refreshTables(){
  if(document.hidden||checking)return
  checking=true
  try{
    const response=await fetch('/open-tables',{signal:AbortSignal.timeout(3500)})
    if(!response.ok)throw Error()
    const rows=await response.json()
    const next=JSON.stringify(rows)
    if(next===previous)return
    const links=[]
    for(const {game,host,code} of rows){
      const entry=spiele.find(g=>g.bild===game+'.svg'&&g.bot)
      if(!entry)continue
      const url=new URL('/',location.origin)
      url.port=entry.port
      url.hash='tisch='+code
      const link=document.createElement('a')
      link.href=url.href
      link.innerHTML='<img alt=""><span><strong></strong><small></small></span><b>Beitreten ›</b>'
      link.querySelector('img').src=entry.bild
      link.querySelector('strong').textContent=entry.titel
      link.querySelector('small').textContent=host+' wartet'
      links.push(link)
    }
    tables.replaceChildren(...links)
    lobby.hidden=!links.length
    previous=next
  }catch{lobby.hidden=true;previous=undefined}
  finally{checking=false}
}
window.addEventListener('pageshow',refreshTables)
document.addEventListener('visibilitychange',refreshTables)
setInterval(refreshTables,3000)
refreshTables()
