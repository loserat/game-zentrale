'use strict'
const MillUI=(()=>{
 const help='<p><b>Setzen</b> · Ihr setzt abwechselnd je neun Steine auf die Punkte. Drei eigene Steine auf einer geraden, durchgehenden Linie bilden eine Mühle.</p>'+
  '<p><b>Wegnehmen</b> · Schließt du eine oder zwei Mühlen auf einmal, nimm genau einen fremden Stein weg. Steine in Mühlen sind geschützt, solange es noch andere gibt.</p>'+
  '<p><b>Ziehen</b> · Tippe deinen Stein und dann ein freies Nachbarfeld an. Mit genau drei Steinen darfst du auf jeden freien Punkt springen. Du darfst Mühlen öffnen und erneut schließen.</p>'+
  '<p><b>Ende</b> · Wer nur zwei Steine übrig hat oder nicht mehr ziehen kann, verliert. Die dritte identische Stellung mit gleichem Zugrecht oder 50 einzelne Züge ohne Schlag nach dem Setzen ergeben ein Remis.</p>'+
  '<p><b>Zurück</b> · Frage vor dem nächsten Zug nach einer Rücknahme. Bei Zustimmung geht es zum Beginn deines Zuges zurück. Gegen Milla wird auch ihre Antwort zurückgenommen.</p>'
 const levels=['Locker','Normal','Clever']
 const team=['Grün, Stern','Rot, Raute']
 let level=1,selected=null,position='',theme='Holz'
 function init(){
  try{
   const saved=localStorage.getItem('muehle-bot')
   if(saved&&levels[+saved])level=+saved
   if(localStorage.getItem('muehle-theme')==='Nacht')theme='Nacht'
  }catch{}
  $('bot').insertAdjacentHTML('beforebegin','<fieldset id="skill"><legend>Bot-Stärke · Milla</legend>'+levels.map((s,i)=>'<button type="button" aria-pressed="'+(level===i)+'">'+s+'</button>').join('')+'</fieldset>')
  for(const [i,b] of [...$('skill').children].slice(1).entries())b.onclick=()=>{
   level=i
   for(const option of $('skill').querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===b))
   try{localStorage.setItem('muehle-bot',level)}catch{}
  }
  $('bot').lastChild.textContent='Gegen Milla spielen'
  $('field').setAttribute('role','group')
  $('field').setAttribute('aria-label','Mühlebrett')
 }
 function mode(join){$('skill').hidden=join}
 function turnText(g,mine,name,seat){
  if(g.done)return g.winner===null?'Unentschieden!':g.winner===seat?'Du gewinnst!':g.players[g.winner].name+' gewinnt!'
  if(!mine)return name+(g.take?' nimmt einen Stein':' ist dran')
  if(g.take)return 'Mühle! Entferne einen Stein'
  if(g.stock[seat])return 'Setze einen Stein'
  if(selected!==null)return 'Wähle das Ziel'
  return Mill.phase(g)==='fly'?'Springe mit einem Stein':'Wähle deinen Stein'
 }
 function hint(g){
  if(g.done)return g.winner===null?(g.quiet>=50?'50 Züge ohne Schlag':'Dreimal dieselbe Stellung'):Mill.stones(g,1-g.winner).length<3?'Nur noch zwei Steine übrig':'Kein Zug mehr möglich'
  const a=g.last
  if(!a)return 'Drei auf einer Linie bilden eine Mühle.'
  return g.players[a.seat].name+' · '+(a.type==='take'?'Stein von '+Mill.labels[a.index]+' entfernt':(a.type==='place'?'Gesetzt auf ':Mill.labels[a.from]+' → ')+Mill.labels[a.index])+(g.take?' · Mühle!':'')
 }
 function board(g,mine){
  const legal=mine?Mill.actions(g):[]
  const line=indices=>indices.map(i=>Mill.points[i].map(n=>n*100+50).join(',')).join(' ')
  let svg='<svg aria-hidden="true" viewBox="0 0 700 700">'+Mill.lines.map(row=>
   '<polyline class="'+(g.board[row[0]]&&row.every(i=>g.board[i]===g.board[row[0]])?'formed':'track')+'" points="'+line(row)+'"/>').join('')
  svg+='<path d="M350 350l-45 -30 16 -14z M350 350l30 -45 14 16z M350 350l45 30 -16 14z M350 350l-30 45 -14 -16z" opacity=".34" fill="currentColor"/><circle cx="350" cy="350" r="8" fill="currentColor" opacity=".5"/></svg>'
  const pins=Mill.points.map(([x,y],i)=>{
   const v=g.board[i],pick=legal.some(a=>a.from===i)
   const target=legal.some(a=>a.index===i&&(a.type!=='move'||a.from===selected))
   const classes=['spot','x'+x,'y'+y,v?'stone p'+(v-1):'empty']
   if(target)classes.push(g.take?'capture':'target')
   if(pick)classes.push('movable')
   if(selected===i)classes.push('selected')
   if(g.last?.index===i)classes.push('recent')
   const description=(v?team[v-1]:'frei')+(target?(g.take?' entfernen':' Ziel'):pick?' beweglich':'')
   return '<button data-spot="'+i+'" class="'+classes.join(' ')+'" aria-label="'+Mill.labels[i]+' · '+description+'" '+(target||pick?'':'disabled')+'><span></span></button>'
  })
  $('field').classList.toggle('night',theme==='Nacht')
  $('field').innerHTML=svg+pins.join('')
 }
 function render(r){
  const {game:g,seat,code,rev,undo,bot}=r
  if(position!==code+rev)selected=null
  position=code+rev
  const mine=!g.done&&g.turn===seat
  $('players').innerHTML=g.players.map((p,i)=>{
   const count=Mill.stones(g,i).length
   return '<div class="player p'+i+(i===(g.done?g.winner:g.turn)?' active':'')+'"><img src="/p'+i+'.svg" alt="'+team[i]+'"><div><b>'+esc(p.name)+(i===seat?' (du)':'')+'</b><small>'+count+' aktiv · '+g.stock[i]+' übrig</small></div></div>'
  }).join('')
  $('turn').textContent=turnText(g,mine,g.players[g.turn].name,seat)
  board(g,mine)
  const badge=g.done?'Ende':g.take?'Mühle':g.stock[g.turn]?'Setzen':Mill.phase(g)==='fly'?'Springen':'Ziehen'
  const request=undo?.asked&&undo.seat!==seat
  $('controls').innerHTML=request?'<b>Zug zurücknehmen?</b><button data-undo="accept">Ja</button><button data-undo="decline">Nein</button>':
    '<b>'+badge+' · '+g.moves+'</b><button id="theme">'+(theme==='Holz'?'Nachtbrett':'Holzbrett')+'</button>'+
    (!g.done?'<button data-undo="request" '+(!undo||undo.seat!==seat||undo.asked?'disabled':'')+'>'+(undo?.asked?'Angefragt':'↶ Zurück')+'</button>':'')
  $('note').textContent=hint(g)+(bot?' · '+levels[g.rules.level]:'')
 }
 function click(e,r){
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  if(b.id==='theme'){
   theme=theme==='Holz'?'Nacht':'Holz'
   try{localStorage.setItem('muehle-theme',theme)}catch{}
   return render(r)
  }
  if(b.dataset.undo)return send({op:'undo',choice:b.dataset.undo})
  if(!b.hasAttribute('data-spot'))return
  const index=Number(b.dataset.spot),g=r.game
  if(g.board[index]===r.seat+1){
   selected=index===selected?null:index
   return render(r)
  }
  const action=g.take?{type:'take',index}:g.stock[r.seat]?{type:'place',index}:{type:'move',from:selected,index}
  send({op:'move',action})
 }
 return {init,mode,help,render,click,rules:()=>({level})}
})()
