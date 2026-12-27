'use strict'
const Pairs=(()=>{
 const sizes=[6,8,12,16,20,24,30,36,40,48,56,64]
 const columns=[3,4,3,4,4,4,5,6,5,6,7,8]
 const themes={
  animals:['Tierwelt','🐶🐱🐮🐷🐸🦊🐼🐨🐯🦁🐵🐭🐹🐰🐻🐔🐧🐦🦉🐝🐞🦋🐌🐍🐢🐬🐳🐙🦀🐘🐴🦒🦔🦛🦩🦜'],
  picnic:['Picknick','🍎🍐🍊🍋🍌🍉🍇🍓🍒🍑🍍🥝🍅🥑🍆🥕🌽🥦🥐🥨🧀🍔🍕🍟🍿🍣🍩🍭🧁🍪🍰🍫🍯🥥🥞🍄'],
  travel:['Unterwegs','🚗🚕🚌🚑🚒🚜🚲🚂🚀🚁🚤🚢🚠🚦🚧⛽🗼🗽🏰🎡🎢🎪🌋🏝🌉🏠🏥🗻🌍🌵⛺🎒🏆🧭🚇🛸'],
  things:['Schatzkiste','🎈🎁🎀💎🔑🔔🎸🎺🎻🥁🎲🧸🪁🎨📚📷💡🔭⏰💰🧲💌📎👑🎩👓👟💄💍🔨⚽🏀🎾🎯🎮🚿'],
  numbers:['Zahlen',Array.from({length:36},(_,i)=>String(i+1))]
 }
 const choices={size:sizes,theme:Object.keys(themes),preview:[0,5,10,20],delay:[1000,1800,3000,5000],extra:[true,false],level:['easy','normal','hard']}
 const defaults={size:16,theme:'animals',preview:0,delay:1800,extra:true,level:'normal'}
 function settings(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Regeln fehlen')
  const result={...defaults}
  for(const [key,allowed] of Object.entries(choices)){
   if(!Object.hasOwn(input,key))continue
   if(!allowed.includes(input[key]))throw Error('Ungültige Regel')
   result[key]=input[key]
  }
  return result
 }
 function shuffle(list,pick){
  for(let i=list.length-1;i>0;i--){
   const j=pick(i+1)
   ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
 }
 function fresh(names,starter=0,input,solo=false,pick=n=>Math.floor(Math.random()*n)){
  const rules=settings(input)
  const faces=shuffle(Array.from(themes[rules.theme][1]),pick).slice(0,rules.size/2)
  return {kind:'paare',rules,solo,starter:solo?0:starter,turn:solo?0:starter,players:names.map(name=>({name})),
   cards:shuffle([...faces,...faces],pick),owners:Array(rules.size).fill(null),open:[],memory:[],
   scores:[0,0],moves:0,done:false,winner:null,last:null,until:0}
 }
 function start(g,now){
  if(g.rules.preview)g.until=now+1000*g.rules.preview
 }
 function settle(g,now){
  if(!g.until||now<g.until)return false
  g.until=0
  g.open=[]
  return true
 }
 function move(src,{type,index},now){
  const valid=Number.isInteger(index)&&index>=0&&index<src.cards.length
  if(type!=='flip'||!valid||src.done||src.until||src.owners[index]!==null||src.open.includes(index))throw Error('Karte gesperrt')
  const g=structuredClone(src),seat=g.turn
  g.open.push(index)
  const capacity={easy:2,normal:8,hard:64}[g.rules.level]
  // The face-up first card never displaces a remembered card during this turn.
  g.last={seat,index,match:null}
  if(g.open.length===1)return g
  g.memory=[...g.memory.filter(i=>!g.open.includes(i)),...g.open].slice(-capacity)
  g.moves++
  const match=g.cards[g.open[0]]===g.cards[index]
  g.last.match=match
  if(match){
   g.scores[seat]++
   for(const i of g.open)g.owners[i]=seat
   g.open=[]
   g.memory=g.memory.filter(i=>g.owners[i]===null)
   if(g.scores[0]+g.scores[1]===g.cards.length/2){
    g.done=true
    g.winner=g.scores[0]===g.scores[1]?null:Number(g.scores[1]>g.scores[0])
   }
  }else g.until=now+g.rules.delay
  if(!g.done&&!g.solo&&(!match||!g.rules.extra))g.turn=1-seat
  return g
 }
 // No concealed values or bot memory leave the server during play.
 function view(g,now=Date.now(),admin=false){
  const {kind,rules,solo,starter,turn,players,owners,open,scores,moves,done,winner,last}=g
  const preview=!!g.until&&!open.length
  return {kind,rules,solo,starter,turn,players,owners,open,scores,moves,done,winner,last,
   preview,remaining:Math.max(0,g.until-now),
   faces:g.cards.map((face,i)=>(preview&&!admin)||owners[i]!==null||open.includes(i)?face:null)}
 }
 function bot(g,pick){
  // Consult only previously turned cards. Unknown locations are chosen uniformly.
  const available=g.owners.flatMap((owner,i)=>owner===null&&!g.open.includes(i)?[i]:[])
  const known=g.memory.filter(i=>available.includes(i))
  const match=known.find(i=>g.open.length?g.cards[i]===g.cards[g.open[0]]:known.some(j=>i!==j&&g.cards[i]===g.cards[j]))
  const unseen=available.filter(i=>!known.includes(i))
  const pool=unseen.length?unseen:available
  return {type:'flip',index:match??pool[pick(pool.length)]}
 }
 return {sizes,columns,themes,defaults,choices,settings,fresh,start,settle,move,view,bot}
})()
if(typeof module!=='undefined')module.exports=Pairs
