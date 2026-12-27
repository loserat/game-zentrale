'use strict'
const Board=(()=>{
 const {width,height,field,flight,orbit,boost}=Duette
 function drops(g,mine){
  let html='<div class="reef" aria-label="Spielfeld">'
  for(let col=0;col<width;col++){
   html+='<button data-drop="'+col+'" aria-label="Spalte '+(col+1)+'" '+(!mine||g.board[col]?'disabled':'')+'><span class="arrow">⌄</span>'
   for(let row=0;row<height;row++){
    const cell=row*width+col,value=g.board[cell]
    const last=cell===g.last?.cell
    html+='<span class="slot '+(last?'latest ':'')+(g.win.includes(cell)?'won':'')+'">'+
      (value?'<img alt="'+(value===1?'Krake':'Fisch')+'" src="/p'+(value-1)+'.svg">':'')+'</span>'
   }
   html+='</button>'
  }
  return html+'</div>'
 }
 const colors=['#73ffde','#ffab73']
 function drawDie(n){
  if(!n)return '✦'
  const points=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n]
  return '<svg viewBox="0 0 90 90" aria-label="Würfel '+n+'"><rect width="90" height="90" rx="18" fill="white"/>'+points.map(p=>'<circle cx="'+(21+p%3*24)+'" cy="'+(21+Math.floor(p/3)*24)+'" r="8" fill="#362359"/>').join('')+'</svg>'
 }
 function orbitBoard(g,mine){
  const persons=new Map()
  g.pieces.forEach((fleet,seat)=>fleet.forEach((step,index)=>{
   if(step>=0&&step<orbit)persons.set(field(seat,step),{seat,index})
  }))
  let out='<div class="orbit"><svg viewBox="0 0 520 520" aria-label="Umlaufbahn">'+
  '<defs><linearGradient id="sphere" x2=".28" y2="1"><stop stop-color="#aa7ffb"/><stop offset="1" stop-color="#5038a2"/></linearGradient></defs>'+
  '<circle cx="260" cy="260" r="220" fill="none" stroke="#847bd6" stroke-dasharray="4 5" stroke-width="4"/>'+
  '<g transform="translate(260 260) rotate(-23)"><circle r="140" fill="url(#sphere)"/><path d="M-91 -105Q0 -53 91 -105M-107 83Q-8 118 107 83" fill="none" stroke="#d7a2ff" opacity=".32" stroke-width="19"/><path d="M-137 -22C-237 5 -155 42 0 42S237 5 137 -22" fill="none" stroke="#f4b8ff" stroke-width="15" stroke-linecap="round"/></g>'
  for(let i=0;i<orbit;i++){
   const a=Math.PI*2*i/orbit
   const x=260-Math.sin(a)*220,y=260+Math.cos(a)*220
   const who=persons.get(i)
   const able=mine&&who?.seat===g.turn&&flight(g,who.index)
   const start=i===0||i===12
   const border=able?'#fff':start?colors[i/12]:boost(i)?'#ffdc74':'#6d68b0'
   out+='<g transform="translate('+x+' '+y+')" '+(able?'data-fly="'+who.index+'" class="able"':'')+'>'+
    '<circle r="25" fill="'+(able?'#ffffff':'#252154')+'" stroke="'+border+'" stroke-width="'+(able?5:3)+'"/>'
   if(who){
    out+='<image x="-25" y="-25" width="50" height="50" href="/p'+who.seat+'.svg"/>'+
     '<circle cx="17" cy="16" r="11" fill="'+colors[who.seat]+'"/><text x="17" y="22" font-size="17" fill="#171438">'+(who.index+1)+'</text>'
   }else{
    out+='<text fill="'+border+'" y="8" font-size="23">'+(boost(i)?'★':start?i===0?'←':'→':'·')+'</text>'
   }
   out+='</g>'
  }
  const die=g.die||g.last?.die
  out+='</svg><div class="core"><span id="die">'+drawDie(die)+'</span>'
  if(mine&&!g.die)out+='<button id="roll">Würfeln</button>'
  else out+='<b>'+(g.done?'Ziel!':g.die?'Wurf '+g.die:'Orbit')+'</b>'
  return out+'</div></div>'
 }
 function choices(g,mine,seat){
  if(g.done)return ''
  return g.pieces[seat].map((step,i)=>{
   const trip=mine&&flight(g,i)
   let text=step<0?'Start':step===orbit?'Im Ziel':step+' / 24'
   if(trip)text=trip.to===orbit?'Ins Ziel':trip.hit>=0?'Fangen!':(trip.jump?'★ ':'')+'→ '+trip.to
   return '<button class="fly" data-fly="'+i+'" '+(!trip?'disabled':'')+'><img src="/p'+seat+'.svg" alt=""><span>Alien '+(i+1)+'<small>'+text+'</small></span></button>'
  }).join('')
 }
 function note(g,names){
  const a=g.last
  if(!a)return g.kind==='alien'?'Sterne geben zwei Felder extra.':'Tippe eine Spalte an. Vier in einer Reihe gewinnen.'
  if(g.kind==='quadro')return names[a.seat]+' · Spalte '+(a.index+1)+' · Zug '+g.moves
  return names[a.seat]+' · Alien '+(a.index+1)+' · '+a.die+' gewürfelt'+(a.to===orbit?' · Im Ziel!':a.hit>=0?' · Gefangen!':a.jump?' · Sternsprung!':'')+(a.die===6&&!g.done?' · Extra-Wurf':'')
 }
 return {drops,orbitBoard,choices,note,drawDie}
})()
