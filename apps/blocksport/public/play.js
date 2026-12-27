'use strict'
const $=id=>document.getElementById(id)
const paths={
 home:'M3 11 12 3 21 11M5 10v11h5v-7h4v7h5V10',
 cup:'M7 3h10v6a5 6 0 0 1-10 0ZM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 3v5m-4 1h8',
 pause:'M8 5v14M16 5v14',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01',
 close:'M6 6l12 12M6 18 18 6',go:'M6 3l15 9-15 9z',left:'M20 12H4m7-7-7 7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
 down:'M12 4v16m-7-7 7 7 7-7',drop:'M5 4l7 6 7-6M5 11l7 6 7-6M4 21h16',
 rotate:'M20 11a8 8 0 1 0-2 7m2-13v6h-6',line:'M3 8h18v8H3ZM9 8v8m6-8v8',
 group:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',bolt:'M13 2 4 14h7l-1 8 10-13h-8Z'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const hub=new URL('/',location.origin)
hub.port=8100
$('home').href=hub.href
const {W,H}=Arena,canvas=$('board'),ctx=canvas.getContext('2d'),preview=$('next').getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const palette=[null,['#ff9078','#ff5060','#bd2951'],['#69efff','#17c5ef','#117dbb'],['#ffeb79','#ffb627','#de7622'],['#bc9aff','#9464ff','#6138cb']]
const glyphs=['','M0 -13 13 0 0 13 -13 0Z','M-12 0a12 12 0 1 0 24 0 12 12 0 1 0 -24 0','M-1 -15 -12 3 -2 3 -5 16 13 -4 3 -4 8 -15Z','M0 -15 5 -5 15 0 5 5 0 15 -5 5 -15 0 -5 -5Z'].map(d=>new Path2D(d))
function rect(c,x,y,w,h,r,fill){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function block(c,x,y,color,size=80,ghost=false){
 const [light,mid,shadow]=palette[color]
 c.save()
 c.translate(x,y);c.scale(size/80,size/80)
 if(ghost){
   c.strokeStyle=light;c.lineWidth=3;c.setLineDash([9,7])
   rect(c,6,6,68,68,14,mid+'25');c.stroke()
 }else{
   rect(c,2,3,76,76,15,shadow)
   const g=c.createLinearGradient(0,0,45,68)
   g.addColorStop(0,light);g.addColorStop(1,mid)
   rect(c,2,1,76,69,15,g)
   rect(c,10,5,50,5,3,'#ffffff50')
   c.translate(40,36)
   c.fillStyle=shadow;c.globalAlpha=.6;c.fill(glyphs[color])
 }
 c.restore()
}
const field=document.createElement('canvas')
field.width=canvas.width;field.height=canvas.height
const bg=field.getContext('2d')
const tint=bg.createLinearGradient(0,0,0,field.height)
tint.addColorStop(0,'#1d3265');tint.addColorStop(1,'#0e1b3c')
bg.fillStyle=tint;bg.fillRect(0,0,640,1040)
for(let i=0;i<W*H;i++){
 const x=i%W*80,y=Math.floor(i/W)*80
 rect(bg,x+2,y+2,76,76,10,'#b2ccff09')
 rect(bg,x+37,y+37,6,6,3,'#c4ddff24')
}
bg.strokeStyle='#e2f2ff13';bg.lineWidth=6
bg.beginPath();bg.arc(320,520,148,0,2*Math.PI);bg.stroke()
bg.beginPath();bg.moveTo(0,520);bg.lineTo(640,520);bg.stroke()
bg.save();bg.translate(320,520);bg.scale(4,4);bg.fillStyle='#b9daff12';bg.fill(glyphs[3]);bg.restore()
const intro=[1,4,0,0,0,0,0,2, 1,4,4,0,0,3,2,2, 3,1,1,0,2,3,3,4, 3,3,2,2,1,4,4,4]
const fmt=n=>n.toLocaleString('de-DE')
const buttons=[...document.querySelectorAll('[data-key]')]
let game=Arena.start(),player='',best=0,key='',seq=0,mode='start',online=false,conflict=false
let lastTime=0,elapsed=0,locked=0,stages=[],stageAt=0,request=0,holdTimer,holdInterval,gesture
const storage='blocksport-v1'
let stored=true,removed=false
function restore(){
 try{
   const saved=JSON.parse(localStorage.getItem(storage))
   if(saved&&Arena.valid(saved.game)&&/^[a-f0-9]{48}$/.test(saved.key)){
     game=saved.game;player=saved.player;key=saved.key;seq=saved.seq;best=saved.best
     mode=game.done?'done':'paused'
   }
 }catch{}
 if(!key)key=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('')
}
function save(send=false){
 if(!player||conflict)return
 try{
   const prev=JSON.parse(localStorage.getItem(storage))
   if(prev?.key===key&&prev.seq>seq)return stale()
   if(send)seq++
   localStorage.setItem(storage,JSON.stringify({game,player,best,key,seq}))
 }catch{stored=false}
 if(!send)return
 const id=++request
 fetch('/round',{method:'POST',headers:{'Content-Type':'application/json','X-Player':key},keepalive:true,
   signal:AbortSignal.timeout(6000),body:JSON.stringify({game,name:player,status:mode,seq})})
 .then(async r=>{
   if(id!==request)return
   if(r.status===410){
     removed=true
     stale()
     $('subtitle').textContent='Profil im Adminbereich entfernt. Nach Wiederherstellung neu laden oder lokal neu anfangen.'
     $('go').textContent='Neues Profil anlegen'
     $('sync').textContent='Nur lokal'
     return
   }
   if(r.status===409)return stale()
   if(!r.ok)throw Error()
   const result=await r.json()
   best=Math.max(best,result.best)
   online=true
   sync()
 }).catch(()=>{if(id===request){online=false;sync()}})
}
function sync(){
 if(!conflict)$('sync').textContent=!stored?'Browserspeicher prüfen':online?'Gesichert':'Lokal gespeichert'
}
function stale(){
 conflict=true
 if(mode==='playing')pause()
 $('subtitle').textContent='Diese Partie ist in einem anderen Tab weitergelaufen.'
 $('go').textContent='Neu laden'
 $('restart').hidden=true
}
function showStats(){
 for(const id of ['points','lines','groups'])$(id).textContent=fmt(game[id])
 $('chain').textContent=game.topChain?game.topChain+'×':'–'
 $('level').textContent=Arena.level(game)
 $('progress').value=Arena.level(game)===15?10:game.turns%10
 $('best').textContent=fmt(best)
 $('who').textContent=player
 preview.clearRect(0,0,200,144)
 const piece=game.next
 const w=Math.max(...piece.map(c=>c[0]))+1,h=Math.max(...piece.map(c=>c[1]))+1
 const s=Math.min(62,140/h)
 for(const [x,y,c] of piece)block(preview,100-w*s/2+x*s,72-h*s/2+y*s,c,s)
}
function draw(time=performance.now()){
 ctx.drawImage(field,0,0)
 if(mode==='start'){
   intro.forEach((v,i)=>{if(v)block(ctx,i%W*80,(9+Math.floor(i/W))*80,v)})
   for(const [x,y,c] of [[1,0,2],[1,1,2],[2,1,3],[6,0,1],[7,0,4]])block(ctx,x*80,y*80-14,c)
   return
 }
 const stage=stages[0],grid=stage?stage.before:game.grid
 const t=Math.max(0,Math.min(1,(time-stageAt)/320))
 grid.forEach((v,i)=>{
   if(!v)return
   const x=i%W*80,y=Math.floor(i/W)*80
   if(stage?.removed.includes(i)){
     const size=80*(1-t*t)
     if(size>0)block(ctx,x+(80-size)/2,y+(80-size)/2,v,size)
     for(let k=0;k<6;k++){
       const angle=k*1.047+i
       rect(ctx,x+40+Math.cos(angle)*60*t,y+40+Math.sin(angle)*60*t+20*t*t,10*(1-t),10*(1-t),2,palette[v][0])
     }
   }else block(ctx,x,y,v)
 })
 if(!stage&&!game.done){
   const landing=Arena.landing(game)
   for(const [x,y,c] of game.active)block(ctx,(game.x+x)*80,(landing+y)*80,c,80,true)
   for(const [x,y,c] of game.active)block(ctx,(game.x+x)*80,(game.y+y)*80,c)
 }
}
function panel(){
 const run=mode==='playing',fresh=mode==='start',done=mode==='done'
 $('start').hidden=run
 $('pause').disabled=!run
 for(const b of buttons)b.disabled=!run
 $('title').textContent=fresh?'Bereit?':done?'Runde vorbei':'Pause'
 $('subtitle').textContent=fresh?'Bilde volle Reihen oder verbinde fünf Blöcke derselben Farbe.':
   fmt(game.points)+' Punkte · '+game.lines+' Reihen · '+game.groups+' Gruppen'
 $('go').innerHTML=icon('go')+(fresh?'Losspielen':done?'Neue Runde':'Weiterspielen')
 $('name').hidden=$('shared').hidden=!fresh
 $('name').required=fresh
 $('restart').hidden=mode!=='paused'
 $('burst').hidden=true
 showStats();draw()
}
function play(){
 if(removed){
   if(!confirm('Das ersetzt die lokale Partie durch ein leeres Profil. Fortfahren?'))return
   const prev=JSON.parse(localStorage.getItem(storage))
   if(prev?.key===key&&prev.seq<=seq)localStorage.removeItem(storage)
   return location.reload()
 }
 if(conflict)return location.reload()
 if(mode==='start'){
   const name=$('name').value.trim()
   if(!name||/[<>]/.test(name)){
     $('name').setCustomValidity('Bitte einen Namen ohne spitze Klammern angeben.')
     $('name').reportValidity();return
   }
   player=name
 }
 if(game.done)game=Arena.start()
 mode='playing';lastTime=performance.now();elapsed=locked=0
 panel();save(true)
}
$('name').oninput=()=>$('name').setCustomValidity('')
$('start').onsubmit=e=>{e.preventDefault();play()}
function stopHold(){clearTimeout(holdTimer);clearInterval(holdInterval)}
function pause(){
 if(mode!=='playing')return
 stopHold();gesture=null;stages=[]
 mode=game.done?'done':'paused'
 panel();save(true)
}
function land(){
 stopHold();gesture=null
 stages=Arena.drop(game)
 best=Math.max(best,game.points)
 elapsed=locked=0
 showStats()
 if(reduced.matches)stages=[]
 if(stages.length){
   stageAt=performance.now()
   $('burst').hidden=false
   $('burst').textContent=(game.chain>1?game.chain+'× Kombo  ':'')+'+'+fmt(stages.reduce((a,s)=>a+s.gain,0))
 }
 if(game.done&&!stages.length)return pause()
 save(true);draw()
}
function action(key){
 if(mode!=='playing'||stages.length||game.done)return
 if(key==='drop')return land()
 if(key==='rotate')Arena.rotate(game)
 else if(key==='down'){
   if(!Arena.move(game,0,1))return land()
   elapsed=0
 }else Arena.move(game,key==='left'?-1:1,0)
 if(Arena.landing(game)>game.y)locked=0
 draw()
}
function tick(time){
 const dt=Math.max(0,Math.min(100,time-lastTime))
 lastTime=time
 if(mode==='playing'){
   if(stages.length){
     if(time-stageAt>=320){
       stages.shift();stageAt=time
       if(!stages.length){$('burst').hidden=true;if(game.done)pause()}
     }
     draw(time)
   }else if(Arena.landing(game)===game.y){
     locked+=dt
     if(locked>=440)land()
   }else{
     elapsed+=dt
     if(elapsed>=Arena.interval(game)){
       elapsed-=Arena.interval(game)
       Arena.move(game,0,1);draw()
     }
   }
 }
 requestAnimationFrame(tick)
}
for(const button of buttons){
 const key=button.dataset.key
 button.onpointerdown=e=>{
   if(e.button!==0||mode!=='playing')return
   e.preventDefault();stopHold()
   button.setPointerCapture(e.pointerId)
   action(key)
   if(mode==='playing'&&['left','right','down'].includes(key))holdTimer=setTimeout(()=>{holdInterval=setInterval(()=>action(key),85)},240)
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=stopHold
 button.onclick=e=>{if(e.detail===0)action(key)}
}
canvas.onpointerdown=e=>{
 if(mode!=='playing'||stages.length||!e.isPrimary||e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 gesture={x:e.clientX,y:e.clientY,moved:false}
}
canvas.onpointermove=e=>{
 if(!gesture||!e.isPrimary||!canvas.clientWidth)return
 const unit=canvas.clientWidth/W
 while(Math.abs(e.clientX-gesture.x)>unit*.75){
   const step=Math.sign(e.clientX-gesture.x)
   action(step>0?'right':'left');gesture.x+=step*unit;gesture.moved=true
 }
}
canvas.onpointerup=e=>{
 if(!gesture||!e.isPrimary)return
 if(e.clientY-gesture.y>canvas.clientWidth*.19)action('drop')
 else if(!gesture.moved)action('rotate')
 gesture=null
}
canvas.onpointercancel=()=>{gesture=null}
const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'rotate',ArrowDown:'down',' ':'drop'}
window.onkeydown=e=>{
 if($('modal').open||e.target.tagName==='INPUT'||e.altKey||e.ctrlKey||e.metaKey)return
 if(['p','P','Escape'].includes(e.key)&&!e.repeat){
   if(mode==='paused')play()
   else pause()
 }else if(mode==='playing'&&Object.hasOwn(keys,e.key)){
   e.preventDefault()
   if(!e.repeat||!['rotate','drop'].includes(keys[e.key]))action(keys[e.key])
 }
}
function modal(title){
 pause()
 $('heading').textContent=title
 $('content').replaceChildren()
 $('modal').showModal()
}
$('pause').onclick=pause
$('close').onclick=()=>$('modal').close()
$('restart').onclick=()=>{
 modal('Neu starten?')
 $('content').innerHTML='<p>Die laufende Runde endet. Dein Rekord bleibt erhalten.</p><button class="primary">Neue Runde starten</button>'
 $('content').querySelector('button').onclick=()=>{$('modal').close();game=Arena.start();play()}
}
$('help').onclick=()=>{
 modal('So geht Blocksport')
 $('content').innerHTML='<p><b>Ziel</b> · Räume volle Reihen oder Gruppen aus mindestens fünf gleichfarbigen Blöcken ab. Sie müssen über eine Seite verbunden sein.</p>'+
 '<p><b>Handy</b> · Ziehe nach links oder rechts. Tippen dreht den Stein. Wische nach unten, um ihn sofort abzusetzen. Die Umrisse zeigen die Landung.</p>'+
 '<p><b>Tastatur</b> · ← und → bewegen, ↑ dreht, ↓ beschleunigt. Die Leertaste setzt ab, P pausiert.</p>'+
 '<p><b>Wertung</b> · 10 Punkte je Block, 80 extra pro Reihe und 30 pro Gruppe. Bei Kettenreaktionen zählt die zweite Welle doppelt, die dritte dreifach und so weiter.</p>'+
 '<p>Alle zehn Steine steigt das Tempo bis Level 15. Die Runde endet, wenn der neue Stein keinen Platz hat. Beim Verlassen pausiert die Partie.</p>'
}
$('rank').onclick=async()=>{
 modal('WLAN-Bestenliste')
 const box=document.createElement('p')
 box.textContent='Lädt …';$('content').append(box)
 try{
   const r=await fetch('/best',{signal:AbortSignal.timeout(4500)})
   if(!r.ok)throw Error()
   const list=await r.json()
   if(!list.length){box.textContent='Noch keine Punkte. Wer schafft den ersten Rekord?';return}
   const ol=document.createElement('ol')
   for(const entry of list){
     const li=document.createElement('li'),b=document.createElement('b')
     b.textContent=fmt(entry.best)
     li.append(b,entry.name);ol.append(li)
   }
   box.replaceWith(ol)
 }catch{box.textContent='Bestenliste gerade nicht erreichbar.'}
}
document.onvisibilitychange=()=>{if(document.hidden)pause()}
window.addEventListener('pagehide',pause)
window.addEventListener('storage',e=>{if(e.key===storage&&e.newValue){const data=JSON.parse(e.newValue);if(data.key!==key||data.seq>seq)stale()}})
setInterval(()=>{if(mode==='playing')save(true)},4000)
restore();panel()
if(player)sync()
requestAnimationFrame(tick)
