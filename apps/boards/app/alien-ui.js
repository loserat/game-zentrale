'use strict'
const AlienUI=(()=>{
 const {maps,flight,attempts}=Duette
 const teams=['#77ffde','#ffab78']
 const themes={
  luna:['#22235f','#9595ff','#b3dcff','#5b66dc'],
  nova:['#321954','#d697ff','#ffbfec','#9850ee'],
  sol:['#422145','#ff977b','#ffed92','#ff743c']
 }
 const help='<p><b>Mission</b> · Bringe alle deine Aliens einmal im Uhrzeigersinn um den Planeten und in die eigene farbige Zielreihe. Türkis startet unten, Orange oben.</p>'+
  '<p><b>Start</b> · Mit einer Sechs musst du ein Alien aus der Basis auf deinen freien Start bringen. Räume das Startfeld beim nächsten Zug, wenn noch Aliens warten und es möglich ist. Eine Sechs gibt einen Extrawurf.</p>'+
  '<p><b>Drei Versuche</b> · Sind alle Aliens in der Basis oder ganz hinten eingeparkt, darfst du bis zu dreimal auf eine Sechs würfeln. Wenn kein Zug passt, wechselt die Runde automatisch.</p>'+
  '<p><b>Fangen</b> · Auf der Flugbahn darfst du überholen. Wer genau auf einem fremden Alien landet, schickt es zurück. Eigene Aliens dürfen nie zusammen auf einem Feld stehen.</p>'+
  '<p><b>Ziel</b> · Nach dem letzten Feld vor deinem Start geht es nach innen auf Ziel 1. Würfle passend und rücke weiter ein. In der Zielreihe darfst du weder überspringen noch über das Ende hinausziehen. Alle Plätze belegt? Gewonnen!</p>'
 function point(map,i){
  const a=i*2*Math.PI/maps[map].length
  const r=map==='luna'?256:map==='nova'?250+26*(1-Math.cos(4*a)):240+24*Math.cos(6*a)
  return [Math.round(300-r*Math.sin(a)),Math.round(300+r*Math.cos(a))]
 }
 function planet(map,id){
  const [,,light,dark]=themes[map]
  const ring=map==='nova'?'<path d="M-41 -12C-87 1 -47 16 0 16S87 1 41 -12" fill="none" stroke="#ffe0bf" stroke-width="7" stroke-linecap="round"/>':''
  const texture=map==='luna'?'<g fill="#4a58c3" opacity=".45"><circle cx="-16" cy="-18" r="11"/><circle cx="23" cy="-5" r="7"/><circle cx="8" cy="21" r="13"/><circle cx="-23" cy="10" r="5"/></g>':
   '<path d="M-34 -21Q0 -7 34 -21M-39 6Q0 22 39 6M-27 28Q0 37 27 28" stroke="white" opacity=".25" stroke-width="6" fill="none"/>'
  return '<defs><radialGradient id="'+id+'" cx=".3" cy=".2" r=".83"><stop stop-color="'+light+'"/><stop offset="1" stop-color="'+dark+'"/></radialGradient></defs>'+
   '<g transform="rotate(-25)">'+(map==='sol'?'<circle r="50" fill="none" stroke="'+light+'" stroke-width="8" stroke-dasharray="3 7"/>':'')+
   '<circle r="40" fill="url(#'+id+')"/>'+texture+ring+'</g>'
 }
 function thumb(map){
  const dots=Array.from({length:maps[map].length},(_,i)=>'<circle cx="'+point(map,i)[0]+'" cy="'+point(map,i)[1]+'" r="13"/>')
  return '<svg viewBox="0 0 600 600" aria-hidden="true"><g fill="'+themes[map][1]+'">'+dots.join('')+'</g><g transform="translate(300 300) scale(3.2)">'+planet(map,'preview-'+map)+'</g></svg>'
 }
 function init(){
  const m=Object.entries(maps).map(([id,x])=>'<button type="button" data-map="'+id+'">'+thumb(id)+x.name+'<small>'+x.length+' Felder</small></button>').join('')
  const n=[1,2,3,4,5].map(i=>'<button type="button" data-count="'+i+'">'+i+'</button>').join('')
  $('start').insertAdjacentHTML('beforebegin','<section id="flightPlan"><h3>Karte wählen</h3><div role="group" aria-label="Karte">'+m+'</div><h3>Aliens pro Person</h3><div role="group" aria-label="Aliens pro Person">'+n+'</div></section>')
  function choose(key,value){
   for(const b of $('flightPlan').querySelectorAll('[data-'+key+']'))b.setAttribute('aria-pressed',String(b.dataset[key]===value))
  }
  let prefs
  try{prefs=Duette.settings(JSON.parse(localStorage.getItem('alien-flight')||'{}'))}catch{prefs=Duette.settings()}
  choose('map',prefs.map)
  choose('count',String(prefs.count))
  $('flightPlan').onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.map)choose('map',b.dataset.map)
   else choose('count',b.dataset.count)
   try{localStorage.setItem('alien-flight',JSON.stringify(rules()))}catch{}
  }
 }
 function rules(){
  const active=k=>$('flightPlan').querySelector('[data-'+k+'][aria-pressed=true]').dataset[k]
  return {map:active('map'),count:Number(active('count'))}
 }
 const mode=joining=>{$('flightPlan').hidden=joining}
 function board(g,mine){
  const {map,length,count}=g.rules
  const pos=new Map(),targets=new Map()
  const key=(team,step)=>step>=length?'goal'+team+':'+step:(step+team*length/2)%length
  g.pieces.forEach((fleet,seat)=>fleet.forEach((step,i)=>{
   const trip=mine&&seat===g.turn&&flight(g,i)
   if(trip)targets.set(key(seat,trip.to),i)
   pos.set(step<0?'base'+seat+':'+i:key(seat,step),{seat,i,able:!!trip})
  }))
  const [bg,edge]=themes[map]
  const coords=Array.from({length},(_,i)=>point(map,i))
  let svg='<svg class="flightMap" viewBox="0 0 600 600" aria-label="'+maps[map].name+', '+length+' Felder im Uhrzeigersinn">'+
   '<defs><radialGradient id="space"><stop stop-color="'+bg+'"/><stop offset="1" stop-color="#110f31"/></radialGradient></defs>'+
   '<rect width="600" height="600" rx="60" fill="url(#space)"/>'
  for(let i=1;i<=88;i++){
   const x=(i*173)%560+20,y=(i*i*73)%560+20
   svg+='<circle cx="'+x+'" cy="'+y+'" r="'+(i%4===0?2.3:1.2)+'" fill="'+edge+'" opacity=".65"/>'
  }
  svg+='<polygon points="'+coords.join(' ')+'" fill="none" stroke="'+edge+'" stroke-width="7" opacity=".65"/>'+
   '<g transform="translate(300 300)">'+planet(map,'planet')+'</g>'
  function dot(id,x,y,r,color,text,fill='#29254e'){
   const who=pos.get(id),target=targets.has(id),able=who?.able
   const pick=able?who.i:targets.get(id)
   const recent=who&&!g.last?.miss&&g.last?.seat===who.seat&&g.last.index===who.i
   const stroke=able||target?'#ffdf69':recent?'#fff':who?teams[who.seat]:color
   const size=Math.max(19,r)
   return '<g transform="translate('+x+' '+y+')" '+(pick!==undefined?'class="pilot" data-fly="'+pick+'"':'')+'>'+
    '<circle r="'+r+'" stroke="'+stroke+'" stroke-width="'+(able||recent||target?5:3)+'" fill="'+(target?'#ffe593':fill)+'"/>'+
    (who?'<image x="'+(-size)+'" y="'+(-size)+'" width="'+(2*size)+'" height="'+(2*size)+'" href="/p'+who.seat+'.svg"/>'+
     '<circle cx="13" cy="13" r="11" fill="'+teams[who.seat]+'"/><text x="13" y="19" font-size="17" fill="#121333">'+(who.i+1)+'</text>':
     '<text fill="'+(target?'#2d224a':color)+'" font-size="'+r+'" y="'+r*.36+'">'+text+'</text>')+'</g>'
  }
  for(const seat of [0,1]){
   const anchor=coords[(seat?length/2:length)-1],c=teams[seat]
   const [dx,dy]=anchor.map(n=>n-300),radius=Math.hypot(dx,dy)
   const gap=Math.min(43,(radius-72)/count)
   const lane=i=>[300+dx*(1-gap*i/radius),300+dy*(1-gap*i/radius)]
   svg+='<path d="M'+anchor+' L'+lane(count)+'" stroke="'+c+'" stroke-width="9" stroke-dasharray="4 4"/>'
   const [tx,ty]=lane(count)
   svg+='<text x="'+(tx+(seat?-44:44))+'" y="'+(ty+6)+'" font-size="16" fill="'+c+'">ZIEL</text>'
   const bx=seat?440:160,by=seat?255:345
   svg+='<rect x="'+(bx-52)+'" y="'+(by-87)+'" width="104" height="174" rx="38" stroke="'+c+'" stroke-opacity=".44" stroke-width="2" fill="'+c+'" fill-opacity=".08"/>'+
    '<text x="'+bx+'" y="'+(by-56)+'" font-size="18" fill="'+c+'">BASIS</text>'
   for(let i=0;i<count;i++){
    const x=bx+(i===count-1&&count%2?0:i%2?23:-23)
    svg+=dot('base'+seat+':'+i,x,by+16+(Math.floor(i/2)-(Math.ceil(count/2)-1)/2)*44,18,c,'·',bg)
    const goal=length+i
    svg+=dot(key(seat,goal),...lane(i+1),Math.min(18,gap*.41),c,i+1,seat?'#62374a':'#16485b')
   }
  }
  const r={luna:25,nova:21,sol:15}[map]
  coords.forEach(([x,y],i)=>{
   const start=i===0||i===length/2
   svg+=dot(i,x,y,r,start?teams[i?1:0]:edge,start?i?'→':'←':i%4===0?'•':'',start?i?'#613449':'#16475b':'#25204a')
  })
  return svg+'</svg>'
 }
 function render(g,mine,seat,names){
  const {map,length,count}=g.rules,last=g.last
  const retry=attempts(g)===3
  const fleet=g.pieces[seat]
  const label=step=>step<0?'Basis':step>=length?'Ziel '+(step-length+1):step===0?'Start':step+' / '+length
  const path=maps[map].name+' · '+length+' Felder'
  const action=g.done?'Ziel erreicht':g.die?mine?'Alien auswählen':names[g.turn]+' wählt':mine?'Würfeln':names[g.turn]+' würfelt'
  $('turn').textContent=g.done?(g.winner===seat?'Du hast gewonnen!':names[g.winner]+' gewinnt!'):mine?
   g.die?(g.die===6&&fleet.includes(-1)&&!fleet.includes(0)?'Wähle ein Alien zum Start':fleet.includes(-1)&&fleet.includes(0)&&flight(g,fleet.indexOf(0))?'Räume dein Startfeld':'Wähle dein Alien'):
   retry?'Sechs zum Start · '+(g.misses+1)+'/3':last?.die===6&&last.seat===seat?'Dein Extrawurf':'Du bist dran':names[g.turn]+' ist dran'
  $('field').innerHTML=board(g,mine)
  const buttons=fleet.map((step,i)=>{
   const trip=mine&&flight(g,i)
   const text=trip?trip.hit>=0?'Fangen!':trip.from<0?'Starten':trip.to>=length?'→ '+label(trip.to):'→ '+trip.to:label(step)
   return '<button class="pilotKey" data-fly="'+i+'" '+(trip?'':'disabled')+'><span><img src="/p'+seat+'.svg" alt="Alien ">'+(i+1)+'</span><small>'+text+'</small></button>'
  }).join('')
  $('controls').innerHTML='<div class="launch"><span class="cube">'+Board.drawDie(g.die||last?.die)+'</span>'+
   (mine&&!g.die?'<button id="roll">Würfeln</button>':'<b>'+esc(action)+'</b>')+'</div>'+
   (g.done?'':'<div class="fleetKeys">'+buttons+'</div>')
  const canDock=mine&&fleet.some((_,i)=>flight(g,i)?.to>=length)
  const info=g.die?names[g.turn]+' · Wurf '+g.die+(canDock?' · Ins Ziel einrücken!':g.die===6?' · Danach noch einmal würfeln':' · Gelbe Felder sind erreichbar'):!last?'Mit einer Sechs geht es los.':names[last.seat]+' · '+last.die+' gewürfelt · '+
   (last.miss?(last.tries===3?'Keine Sechs':last.die===6?'Kein Zug · Extrawurf':'Kein passender Zug'):last.hit>=0?'Alien gefangen!':last.from===-1?'Gestartet!':last.to>=length?'Ziel '+(last.to-length+1)+' von '+count:'Alien '+(last.index+1)+' vorgerückt')
  $('note').innerHTML=esc(info)+'<small>'+path+' · Ziel genau treffen</small>'
 }
 return {init,mode,rules,render,help}
})()
