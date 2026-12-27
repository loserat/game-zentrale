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
