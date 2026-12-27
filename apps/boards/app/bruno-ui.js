'use strict'
const BrunoUI=(()=>{
 const presets=[
  {name:'Bruno',rules:Bruno.defaults},
  {name:'Blitz',rules:{size:4,doubles:true,draw:'pass',snack:'skip'}},
  {name:'Wild',rules:{size:8,doubles:true,draw:'until',snack:'stack'}}
 ]
 const labels={draw:['Eine ziehen','Zug endet','Bis es passt'],snack:['Weiterspielen','Aussetzen','Stapeln'],level:['Locker','Normal','Clever']}
 const descriptions={
  draw:{
   single:'Zieh eine Karte. Passt sie, bist du weiter dran.',
   pass:'Zieh eine Karte. Danach wechselt der Zug immer.',
   until:'Du ziehst automatisch, bis eine Karte passt oder der Stapel leer ist.'
  },
  snack:{
   play:'Die andere Seite zieht zwei Karten und ist dann dran.',
   skip:'Die andere Seite zieht zwei Karten und setzt aus. Du bist erneut dran.',
   stack:'Antworte mit einer weiteren +2 oder zieh die Summe und setze aus. Bei der letzten Karte wird sofort abgerechnet.'
  },
  level:{
   easy:'Momo spielt einzelne Karten und wählt die Farbe zufällig.',
   normal:'Momo bevorzugt die häufigste Farbe und nutzt erlaubte Doppel.',
   smart:'Momo plant weitere Züge und reagiert auf deine Kartenzahl.'
  }
 }
 const displayDefaults={sort:'dealt',large:false,hints:true,motion:true}
 let config={...Bruno.defaults},display={...displayDefaults}
 try{
  const saved=JSON.parse(localStorage.getItem('bruno-settings'))
  if(saved){
   config=Bruno.settings(saved.rules)
   for(const [key,val] of Object.entries(displayDefaults)){
    const value=saved.display?.[key]
    if(key==='sort'?['dealt','color','rank'].includes(value):typeof value===typeof val)display[key]=value
   }
  }
 }catch{}
 const current=()=>room?.game.rules||config
 const variant=r=>presets.find(p=>Object.entries(p.rules).every(([k,v])=>k==='level'||v===r[k]))?.name||'Eigene Regeln'
 const slides='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>'
 function summary(){
  $('ruleSetup').innerHTML=slides+'<span><b>Tischregeln · '+variant(config)+'</b><small>'+config.size+' Karten · '+(config.doubles?'Doppel':'Einzeln')+' · +2 '+labels.snack[Bruno.choices.snack.indexOf(config.snack)]+'</small></span><strong>›</strong>'
  document.documentElement.classList.toggle('still',!display.motion)
 }
 function mode(invited){$('ruleSetup').hidden=invited}
 function tableInfo(r){
  return '<p><b>'+variant(r)+' · '+r.size+' Startkarten</b><br>Bären-Doppel '+(r.doubles?'erlaubt':'ausgeschaltet')+'</p>'+
   '<p><b>Nachziehen</b> · '+descriptions.draw[r.draw]+'</p><p><b>Naschpause</b> · '+descriptions.snack[r.snack]+'</p>'+
   (room?.bot?'<p><b>Momo</b> · '+descriptions.level[r.level]+'</p>':'')
 }
 function openSettings(){
  const rules={...current()},personal={...display}
  const locked=!!room||joining
  let tab=locked?'display':'rules'
  modal('Einstellungen','<div id="brunoSettings"></div>')
  const box=$('brunoSettings')
  const segment=(key,values,text,selected)=>'<div class="segments">'+values.map((v,i)=>
   '<button type="button" data-option="'+key+'" data-choice="'+i+'" aria-pressed="'+(v===selected)+'">'+text[i]+'</button>').join('')+'</div>'
  const field=(title,key,text,desc)=>'<section><b>'+title+'</b>'+segment(key,Bruno.choices[key],text,rules[key])+
    (desc?'<small>'+desc+'</small>':'')+'</section>'
  const toggle=(key,title,desc,on)=>'<button type="button" class="brunoToggle" role="switch" aria-checked="'+on+'" data-switch="'+key+'"><span>'+title+'<small>'+desc+'</small></span><i></i></button>'
  const sort=['dealt','color','rank']
  function paint(){
   const scroll=box.querySelector('.settingsList')?.scrollTop||0,focus=box.contains(document.activeElement)?document.activeElement:null
   const focusIndex=[...box.querySelectorAll('button')].indexOf(focus)
   const editor=tab==='rules'
   box.innerHTML=segment('tab',['rules','display'],['Tischregeln','Mein Handy'],tab)+'<div class="settingsList">'+
    (editor?locked?'<div class="readRules">'+(room?tableInfo(rules):'<p>Die Regeln kommen vom gewählten Tisch.</p>')+'<small>Die Regeln gelten bis zur letzten Revanche. Für andere Regeln eröffne einen neuen Tisch.</small></div>':
     '<section><b>Spielvariante</b>'+segment('preset',presets.map(p=>p.name),presets.map(p=>p.name),variant(rules))+'<small>'+({Bruno:'Das Original mit Doppel und einer Karte zum Nachziehen.',Blitz:'Kurze Runde mit vier Karten und Aussetzen bei +2.',Wild:'Acht Startkarten und +2-Ketten. Ziehe, bis es passt.'}[variant(rules)]||'Eigene Regeln für beide Plätze und jede Revanche.')+'</small></section>'+
     field('Startkarten','size',Bruno.choices.size)+
     toggle('doubles','Bären-Doppel','Zwei gleiche Zahlen zusammen ablegen.',rules.doubles)+
     field('Wenn nichts passt','draw',labels.draw,descriptions.draw[rules.draw])+
     field('Naschpause · +2','snack',labels.snack,descriptions.snack[rules.snack])+
     field('Momo · nur gegen Bot','level',labels.level,descriptions.level[rules.level]):
     '<section><b>Hand sortieren</b>'+segment('sort',sort,['Wie gezogen','Farbe','Zahl'],personal.sort)+'<small>Nur auf diesem Gerät. Die andere Hand bleibt geheim.</small></section>'+
     toggle('large','Große Karten','Weniger Karten pro Reihe.',personal.large)+
     toggle('hints','Spielbare Karten markieren','Passende Karten und Doppel hervorheben.',personal.hints)+
     toggle('motion','Animationen','Kartenbewegungen und Bruno-Ruf.',personal.motion))+
    '</div><div class="settingActions"><button type="button" data-reset>Standard</button><button type="button" class="primary" data-save>Übernehmen</button></div>'
   box.querySelector('[data-reset]').hidden=editor&&locked
   if(focusIndex>=0)box.querySelectorAll('button')[focusIndex]?.focus({preventScroll:true})
   box.querySelector('.settingsList').scrollTop=scroll
  }
  box.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   const {option,choice,switch:key}=button.dataset
   if(option==='tab')tab=['rules','display'][choice]
   else if(option==='sort')personal.sort=sort[choice]
   else if(option==='preset')Object.assign(rules,presets[choice].rules,{level:rules.level})
   else if(option)rules[option]=Bruno.choices[option][choice]
   else if(key==='doubles')rules.doubles=!rules.doubles
   else if(key)personal[key]=!personal[key]
   else if(button.hasAttribute('data-reset')){
    if(tab==='display')Object.assign(personal,displayDefaults)
    else Object.assign(rules,Bruno.defaults)
   }else if(button.hasAttribute('data-save')){
    if(!locked)config=rules
    display=personal
    try{localStorage.setItem('bruno-settings',JSON.stringify({rules:config,display}))}catch{}
    $('dialog').close()
    summary()
    if(room?.ready)render(room)
    return
   }
   paint()
  }
  paint()
 }
 function help(){
  return '<p><b>Ziel</b> · Wer zuerst die Hand leer hat, gewinnt. Bei der letzten Karte ruft die App automatisch „Bruno!“.</p>'+
   tableInfo(current())+'<p><b>Ablegen</b> · Farbe, Zahl oder Aktionssymbol müssen passen. Tippe auf die Karte und bestätige unten.</p>'+
   (current().doubles?'<p><b>Bären-Doppel</b> · Nach einer passenden Zahlenkarte darfst du eine zweite mit derselben Zahl antippen. Sie bestimmt die nächste Farbe.</p>':'')+
   '<p><b>Tatze</b> · Du bist noch einmal dran. <b>Wunschfarbe</b> · Wähle die nächste Farbe. Gegen eine +2-Kette hilft nur eine weitere +2.</p>'+
   '<p><b>Leerer Stapel</b> · Alle abgelegten Karten bis auf die oberste werden neu gemischt. Könnt ihr beide weder ziehen noch ablegen, endet das Spiel unentschieden. Die Handkarten bleiben geheim.</p>'
 }
 function order(hand){
  const rank=c=>({paw:9,snack:10,wild:11}[c.rank]||c.rank)
  const indices=hand.map((_,i)=>i)
  if(display.sort==='dealt')return indices
  return indices.sort((i,j)=>{
   const a=hand[i],b=hand[j],colors=(a.color??4)-(b.color??4),numbers=rank(a)-rank(b)
   return display.sort==='color'?colors||numbers:numbers||colors
  })
 }
 const paw='<ellipse cx="32" cy="40" rx="17" ry="14"/><circle cx="12" cy="27" r="7"/><ellipse cx="24" cy="15" rx="7" ry="9"/><ellipse cx="41" cy="15" rx="7" ry="9"/><circle cx="53" cy="27" r="7"/>'
 const shapes=[
  '<path d="M32 57C-20 23 14 -6 32 15C50 -6 84 23 32 57Z"/>',
  '<path d="m32 1 7 11 13-3-1 13 12 7-10 9 4 13-14-1-11 13-10-13-14 1 4-13-11-9 12-7L12 9l13 3Z"/>',
  '<path d="M56 5Q-4 5 10 46L4 57l5 3 8-11Q59 61 56 5M14 48 43 18 20 48Z" fill-rule="evenodd"/>',
  '<path d="M49 8A28 28 0 1 0 59 43Q21 45 38 6Z"/><path d="m51 11 3 8 8 3-8 3-3 9-4-9-8-3 8-3Z"/>'
 ]
 const svg=path=>'<svg viewBox="0 0 64 64" aria-hidden="true">'+path+'</svg>'
 const cardCount=n=>n+(n===1?' Karte':' Karten')
 const icons=shapes.map(svg)
 const symbol=c=>c.rank==='paw'?svg(paw):c.rank==='wild'?svg('<path d="m32 2 7 21 21 9-21 7-7 23-8-23L2 32l22-9Z"/>'):c.rank==='snack'?'+2':c.rank
 function face(c){
  const value=symbol(c)
  return '<span class="face c'+(c.color??'x')+(c.rank==='snack'?' emph':'')+'" aria-hidden="true"><i>'+value+'</i><em>'+value+'</em><i>'+(icons[c.color]||value)+'</i></span>'
 }
 let revision,first,pair,wish
 function clear(){first=pair=wish=null}
 function init(){
  document.querySelector('#enter > small').textContent='Offene Tische sind mit deinem Namen im WLAN sichtbar. Deine Handkarten siehst nur du.'
  $('help').insertAdjacentHTML('beforebegin','<button class="circle" id="settings" aria-label="Einstellungen">'+slides+'</button>')
  $('start').insertAdjacentHTML('beforebegin','<button id="ruleSetup" type="button"></button>')
  $('ruleSetup').onclick=$('settings').onclick=openSettings
  summary()
  $('title').insertAdjacentHTML('afterbegin','<img src="/icon.svg" alt="">')
 }
 function describe(g,seat){
  const e=g.last
  const rules=g.rules||Bruno.defaults
  if(!e)return variant(rules)+' · '+rules.size+' Startkarten · '+(rules.doubles?'Doppel erlaubt':'Nur Einzelkarten')
  const self=e.seat===seat,who=self?'Du':g.players[e.seat].name
  if(e.type==='draw')return who+(e.count?(self?' ziehst ':' zieht ')+cardCount(e.count)+'.':self?' passt.':' passt.')
  const last=e.played.at(-1),rank=last.rank
  const phrase=e.played.length===2?'Bären-Doppel · '+rank+' + '+rank:
    rank==='wild'?'Wunschfarbe '+Bruno.colors[e.color]:
    rank==='paw'?'Tatze'+(g.done?'':' · noch einmal'):
    rank==='snack'?(g.debt?'Naschpause · jetzt +'+g.debt:'Naschpause · +'+e.count):Bruno.label(last)
  return who+' · '+phrase
 }
 function profiles(g,seat){
  $('players').innerHTML=[seat,1-seat].map(i=>{
   const count=g.counts[i],on=(g.done?g.winner:g.turn)===i
   return '<div class="player p'+i+(on?' active':'')+'"><img alt="" src="/p'+i+'.svg"><div><b>'+
    esc(g.players[i].name)+(i===seat?' (du)':'')+'</b><small>'+cardCount(count)+'</small></div>'+
    (count===1?'<span class="call">Bruno!</span>':'')+'</div>'
  }).join('')
 }
 function render({code,game:g,seat,rev}){
  const id=code+'-'+rev
  const rules=g.rules||Bruno.defaults
  const advanced=revision!==id
  if(advanced){clear();revision=id}
  const {hand,top,color}=g
  const fits=c=>Bruno.playable(c,top,color,g.debt)
  const mine=!g.done&&g.turn===seat,draw=mine&&!hand.some(fits)
  const mayDraw=mine&&(draw||g.debt>0)
  const card=hand[first],wild=card?.rank==='wild'
  const twin=i=>rules.doubles&&Number.isInteger(card?.rank)&&hand[i].rank===card.rank&&i!==first
  profiles(g,seat)
  $('turn').textContent=g.done?g.winner===null?'Unentschieden!':g.winner===seat?'Du hast gewonnen!':g.players[g.winner].name+' gewinnt!':
   !mine?g.players[g.turn].name+' ist dran':g.debt?(draw?'Zieh '+cardCount(g.debt):'+2 legen oder '+g.debt+' ziehen'):draw?g.stock?rules.draw==='until'?'Zieh, bis es passt':'Zieh eine Karte':'Du musst passen':wild?'Wähle die nächste Farbe':pair!==null?'Bären-Doppel!':'Du bist dran'
  const count=g.counts[1-seat]
  const backs=Array.from({length:Math.min(count,12)},()=>'<i></i>').join('')
  const remaining=hand.length-(pair!==null?2:1)
  const prompt=!mine?'':g.debt?card?'Weitergeben · jetzt +'+(g.debt+2):'Beim Ziehen setzt du aus.':draw?descriptions.draw[rules.draw]:!card?display.hints?'Wähle eine helle Karte.':'Wähle eine passende Karte.':wild?'Die gewählte Farbe gilt ab sofort.':
   pair!==null?'Zuerst '+Bruno.colors[card.color]+', dann '+Bruno.colors[hand[pair].color]+'.':
   hand.some((_,i)=>twin(i))?'Noch eine '+card.rank+' antippen für ein Doppel.':
   card.rank==='snack'?descriptions.snack[rules.snack]:card.rank==='paw'?'Du darfst noch einmal legen.':Bruno.label(card)
  const topLabel=top.rank==='wild'?'Wunschfarbe':Bruno.label(top)
  $('field').innerHTML='<div class="felt">'+
   '<div class="backs" aria-label="Gegenseite hat '+cardCount(count)+'">'+backs+'</div>'+
   '<div class="piles"><button type="button" class="pile" data-draw aria-label="Karten ziehen" '+(mayDraw?'':'disabled')+'><span class="back">'+svg(paw)+'</span><b>Stapel · '+g.stock+'</b></button>'+
   '<div class="pile" aria-label="Ablage '+topLabel+'"><div class="topCard'+(advanced&&g.last?.type==='play'?' dealt':'')+'">'+face(top)+'</div><b>Ablage</b></div></div>'+
   '<div class="current c'+color+'">'+icons[color]+Bruno.colors[color]+'</div>'+
   '<div class="recentMove" role="status">'+esc(describe(g,seat))+'</div></div>'
  const row=order(hand).map(i=>{
   const c=hand[i]
   const selected=i===first||i===pair
   const can=mine&&(fits(c)||twin(i))
   return '<button class="playing'+(selected?' selected':'')+(twin(i)&&mine?' twin':'')+'" data-card="'+i+'" aria-pressed="'+selected+'" aria-label="'+
    Bruno.label(c)+(twin(i)?' als Doppel':'')+'" '+(can?'':'disabled')+'>'+face(c)+
    (selected?'<span class="order">'+(i===first?'1':'2')+'</span>':'')+'</button>'
  }).join('')
  const picker=wild?'<div class="picker">'+Bruno.colors.map((name,i)=>'<button data-wish="'+i+'" class="c'+i+'" aria-pressed="'+(wish===i)+'">'+icons[i]+name+'</button>').join('')+'</div>':''
  const confirm=card&&(!wild||wish!==null)
  const playLabel=pair!==null?'Doppel legen':wild&&wish!==null?'Wunsch · '+Bruno.colors[wish]:'Ablegen'
  const drawLabel=g.debt?g.debt+' ziehen':!g.stock?'Passen':rules.draw==='until'?'Nachziehen':'Karte ziehen'
  const button='<div class="cardActions">'+
   (mayDraw?'<button class="primary" data-draw>'+drawLabel+'</button>':'')+
   (draw?'':'<button class="primary" data-play '+(confirm?'':'disabled')+'>'+playLabel+(confirm&&remaining===1?' · Bruno!':'')+'</button>')+'</div>'
  $('controls').innerHTML=(row?'<div class="handTitle">Deine Hand <span>'+cardCount(hand.length)+'</span></div><div class="hand'+(mine?' myTurn':'')+(display.large?' large':'')+(display.hints?'':' noHints')+'">'+row+'</div>':'')+
   (g.done?'<div class="prize">Punkte im Futterladen abholen</div>':
    mine?picker+'<div class="prompt">'+prompt+'</div>'+button:'<div class="prompt">Warte auf '+esc(g.players[g.turn].name)+' …</div>')
  $('note').textContent=''
 }
 function click(e,room){
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  const hand=room.game.hand
  if(b.hasAttribute('data-draw'))return send({op:'move',action:{type:'draw'}})
  if(b.hasAttribute('data-play')){
   const action={type:'play',index:first}
   if(pair!==null)action.pair=pair
   if(wish!==null)action.color=wish
   return send({op:'move',action})
  }
  if(b.hasAttribute('data-wish'))wish=Number(b.dataset.wish)
  else if(b.hasAttribute('data-card')){
   const i=Number(b.dataset.card)
   if(first===i)clear()
   else if(pair===i)pair=null
   else if((room.game.rules||Bruno.defaults).doubles&&first!==null&&Number.isInteger(hand[i].rank)&&hand[i].rank===hand[first].rank)pair=i
   else{clear();first=i}
  }
  render(room)
  const actions=$('controls').querySelector('.cardActions')
  if(first!==null&&actions&&actions.getBoundingClientRect().bottom>innerHeight)actions.scrollIntoView({block:'nearest'})
 }
 return {init,mode,rules:()=>config,get help(){return help()},click,render}
})()
