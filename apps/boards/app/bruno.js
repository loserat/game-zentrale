'use strict'
const Bruno=(()=>{
 const colors=['Koralle','Honig','Minze','Flieder']
 const names={paw:'Tatze',snack:'Naschpause',wild:'Wunschfarbe'}
 const pickDefault=n=>Math.floor(Math.random()*n)
 const label=c=>c.rank==='wild'?names.wild:colors[c.color]+' · '+(names[c.rank]||c.rank)
 const matches=(card,top,color)=>card.rank==='wild'||card.color===color||card.rank===top.rank
 const choices={size:[4,6,8,10],doubles:[true,false],draw:['single','pass','until'],snack:['play','skip','stack'],level:['easy','normal','smart']}
 const defaults={size:6,doubles:true,draw:'single',snack:'play',level:'normal'}
 function settings(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Ungültige Einstellungen')
  const result={...defaults}
  for(const [key,allowed] of Object.entries(choices)){
   if(!Object.hasOwn(input,key))continue
   if(!allowed.includes(input[key]))throw Error('Ungültige Einstellung')
   result[key]=input[key]
  }
  return result
 }
 const playable=(card,top,color,debt)=>debt?card.rank==='snack':matches(card,top,color)
 function shuffle(deck,pick){
  for(let i=deck.length-1;i>0;i--){
   const j=pick(i+1),swap=deck[i]
   deck[i]=deck[j]
   deck[j]=swap
  }
  return deck
 }
 function fresh(players,starter=0,pick=pickDefault,options){
  const rules=settings(options)
  const deck=[]
  for(let color=0;color<4;color++){
   for(let copy=0;copy<2;copy++){
    for(let rank=1;rank<=8;rank++)deck.push({color,rank})
    deck.push({color,rank:'paw'},{color,rank:'snack'})
   }
   deck.push({color:null,rank:'wild'})
  }
  shuffle(deck,pick)
  const [top]=deck.splice(deck.findIndex(c=>Number.isInteger(c.rank)),1)
  const hands=[deck.splice(0,rules.size),deck.splice(0,rules.size)]
  return {kind:'bruno',players:players.map(name=>({name})),turn:starter,starter,moves:0,done:false,winner:null,last:null,
   rules,debt:0,hands,deck,pile:[top],color:top.color,passes:0}
 }
 function take(g,seat,n,pick){
  for(let count=0;count<n;count++){
   if(!g.deck.length)g.deck=shuffle(g.pile.splice(0,g.pile.length-1),pick)
   if(!g.deck.length)return count
   g.hands[seat].push(g.deck.pop())
  }
  return n
 }
 function move(src,{type,index,pair,color},pick=pickDefault){
  if(src.done)throw Error('Beendet')
  const g=structuredClone(src),seat=g.turn,other=1-seat,hand=g.hands[seat]
  const rules=g.rules||defaults
  const fits=c=>playable(c,g.pile.at(-1),g.color,g.debt)
  if(type==='draw'){
   const debt=g.debt||0
   if(!debt&&hand.some(fits))throw Error('Passende Karte vorhanden')
   let count=take(g,seat,debt||1,pick)
   if(!debt&&rules.draw==='until'){
    while(!hand.some(fits)&&take(g,seat,1,pick))count++
   }
   g.passes=count?0:g.passes+1
   if(debt||rules.draw==='pass'||!hand.some(fits))g.turn=other
   if(g.passes===2)g.done=true
   g.debt=0
   g.last={seat,type,count}
  }else if(type==='play'){
   const card=hand[index]
   if(!Number.isInteger(index)||!card||!fits(card))throw Error('Karte passt nicht')
   const played=[card]
   if(pair!==undefined){
    if(!rules.doubles||!Number.isInteger(pair)||pair===index||!Number.isInteger(card.rank)||hand[pair]?.rank!==card.rank)throw Error('Ungültiges Doppel')
    played.push(hand[pair])
   }
   if(card.rank==='wild'){
    if(!Number.isInteger(color)||color<0||color>=colors.length)throw Error('Farbe fehlt')
    g.color=color
   }else g.color=played.at(-1).color
   g.hands[seat]=hand.filter((_,i)=>i!==index&&i!==pair)
   g.pile.push(...played)
   g.passes=0
   const won=!g.hands[seat].length
   let count=0
   if(card.rank==='snack'){
    const amount=(g.debt||0)+2
    if(rules.snack==='stack'&&!won)g.debt=amount
    else{count=take(g,other,amount,pick);g.debt=0}
   }
   g.last={seat,type,played,color:g.color,count}
   if(won){g.done=true;g.winner=seat}
   else if(card.rank!=='paw'&&!(card.rank==='snack'&&rules.snack==='skip'))g.turn=other
  }else throw Error('Unbekannter Zug')
  g.moves++
  return g
 }
 // No deck order, opponent hand, card indices or drawn faces go into public events.
 function view(g,seat){
  const {kind,players,turn,starter,moves,done,winner,last,color}=g
  return {kind,players,turn,starter,moves,done,winner,last,color,rules:g.rules||defaults,debt:g.debt||0,top:g.pile.at(-1),
   counts:g.hands.map(h=>h.length),stock:g.deck.length||g.pile.length-1,hand:g.hands[seat]??[]}
 }
 function bot({hand,counts,top,color,rules=defaults,debt=0,turn},pick=pickDefault){
  const rival=counts[1-turn]
  if(rules.level==='easy'){
   const options=hand.flatMap((c,index)=>playable(c,top,color,debt)?[index]:[])
   if(!options.length)return {type:'draw'}
   const index=options[pick(options.length)]
   return {type:'play',index,...(hand[index].rank==='wild'?{color:pick(4)}:{})}
  }
  const frequencies=colors.map((_,n)=>hand.filter(c=>c.color===n).length)
  const favorite=frequencies.indexOf(Math.max(...frequencies))
  let best=-1,action={type:'draw'}
  for(const [index,c] of hand.entries()){
   if(!playable(c,top,color,debt))continue
   const pairs=rules.doubles&&Number.isInteger(c.rank)?hand.flatMap((v,i)=>i!==index&&v.rank===c.rank?[i]:[]):[]
   const pair=pairs.sort((i,j)=>frequencies[hand[j].color]-frequencies[hand[i].color])[0]
   let weight=pair!==undefined?50:c.rank==='paw'?40:c.rank==='snack'?(rival<3?55:30):c.rank==='wild'?0:10+frequencies[c.color]
   if(rules.level==='smart'){
    // Prefer a finish or an extra turn with a playable follow-up. No opponent cards are inspected.
    if(hand.length===(pair===undefined?1:2))weight=100
    else if(c.rank==='paw'||(c.rank==='snack'&&rules.snack==='skip')){
     weight=hand.some((next,i)=>i!==index&&matches(next,c,c.color))?80:5
    }else if(c.rank==='snack'&&rival<=2)weight=70
    else if(pair!==undefined)weight+=frequencies[hand[pair].color]
    else if(c.rank==='wild'&&frequencies[favorite]>=3)weight=17
   }
   if(weight>best){
    best=weight
    action={type:'play',index,...(pair!==undefined?{pair}:{}),...(c.rank==='wild'?{color:favorite}:{})}
   }
  }
  return action
 }
 return {colors,names,label,matches,playable,choices,defaults,settings,fresh,move,view,bot}
})()
if(typeof module!=='undefined')module.exports=Bruno
