'use strict'
const {randomInt,randomUUID}=require('node:crypto')
const ids=['missing','place','math','scale','odd','ink','train','pattern','arrow','flash']
const modes=['free','daily','marathon','duel','five','team','bot']
const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'})
const day=now=>Date.parse(berlin.format(now))/86400000
function settings(input={}){
 const r={mode:'free',level:1,limit:15,length:10,preview:4,lives:3,adaptive:false,types:ids}
 for(const [k,allowed] of Object.entries({mode:modes,level:[0,1,2],limit:[0,5,10,15,30],length:[5,10,15,20],preview:[2,4,6,10],lives:[1,3,5],adaptive:[true,false]})){
  if(!Object.hasOwn(input,k))continue
  if(!allowed.includes(input[k]))throw Error('Ungültige Einstellung')
  r[k]=input[k]
 }
 if(input.types!==undefined){
  if(!Array.isArray(input.types)||!input.types.length||input.types.length>10||!input.types.every(id=>ids.includes(id)))throw Error('Wähle mindestens ein Spiel.')
  r.types=[...new Set(input.types)]
 }
 if(r.mode==='daily')return {...settings(),mode:'daily',length:5}
 if(r.mode==='five')Object.assign(r,{types:ids,length:5})
 if(r.mode==='marathon')Object.assign(r,{adaptive:false,length:100})
 if(r.mode==='team'&&!r.limit)r.limit=15
 return r
}
function rng(seed){
 return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
}
function mix(a,pick){
 const copy=a.slice()
 for(let i=copy.length-1;i>0;i--){
  const j=pick(i+1)
  ;[copy[i],copy[j]]=[copy[j],copy[i]]
 }
 return copy
}
function puzzle(type,level,pick=randomInt){
 const choose=a=>a[pick(a.length)]
 const random=a=>mix(a,pick)
 const animals=Array.from('🐶🐸🦊🐱🦁🐼🐵🐙🦋🐥🐢🐳🦄🐞🐷🐮🦉🐝🐰🦖')
 const symbols=Array.from('🌻🍄🍋🥝💎🎈🏀⚽🍉🎯🍓🚀🔥🌙🎁⭐🍭🧁🍇🍎')
 const q={type,level}
 function answer(value,choices){
  q.options=random(choices)
  q.correct=q.options.indexOf(value)
 }
 function numbers(value){
  const offsets=random([-1,1,-2,2,3,-3,5,-5,9,10].filter(x=>value+x>=0))
  answer(value,[value,...offsets.slice(0,3).map(x=>value+x)])
 }
 const grid=[3,4,5][level]
 if(type==='missing'){
  q.preview=random(symbols).slice(0,4+level*2)
  const missing=choose(q.preview)
  q.tiles=random(q.preview.filter(x=>x!==missing))
  answer(missing,[missing,...random(symbols.filter(x=>!q.preview.includes(x))).slice(0,3)])
 }else if(type==='place'){
  q.cols=grid
  const cells=Array(grid*grid).fill('')
  const faces=random(animals).slice(0,3+level*2)
  const locations=random(cells.map((_,i)=>i))
  faces.forEach((face,i)=>cells[locations[i]]=face)
  q.preview=cells
  q.target=choose(faces)
  q.correct=cells.indexOf(q.target)
  q.options=cells.map((_,i)=>i+1)
 }else if(type==='math'||type==='scale'){
  function expression(){
   const max=[9,25,70][level],a=1+pick(max),b=1+pick(max)
   if(level&&pick(3)===0){
    const x=2+pick(level*5),y=2+pick(10)
    return [x+' × '+y,x*y]
   }
   if(pick(2))return [a+' + '+b,a+b]
   return [Math.max(a,b)+' − '+Math.min(a,b),Math.abs(a-b)]
  }
  const [exp,value]=expression()
  if(type==='math'){q.target=exp;numbers(value)}
  else{
   const [other,v]=expression()
   q.tiles=[exp,other]
   q.options=['Links','Gleich','Rechts']
   q.correct=value>v?0:value===v?1:2
   q.explain=value+' '+(value>v?'>':value===v?'=':'<')+' '+v
  }
 }else if(type==='odd'){
  const [common,odd]=choose([['🐶','🐻'],['🌝','🌞'],['🍎','🍅'],['🐱','😸'],['🍊','🍑'],['🟦','🔵'],['😃','😄'],['🌑','🌘']])
  q.cols=grid+1
  q.options=Array(q.cols**2).fill(common)
  q.correct=pick(q.options.length)
  q.options[q.correct]=odd
 }else if(type==='ink'){
  const colors=['Rot','Blau','Grün','Lila','Orange','Pink'].slice(0,4+level)
  q.options=random(colors)
  q.correct=pick(colors.length)
  q.target=choose(colors.filter(x=>x!==q.options[q.correct]))
  q.ink=colors.indexOf(q.options[q.correct])
 }else if(type==='train'){
  const a=1+pick(12),step=1+pick(4+level*4),delta=level===2?1+pick(4):0
  const values=Array.from({length:6},(_,i)=>a+i*step+i*(i-1)/2*delta)
  if(level===1&&pick(2))values.reverse()
  numbers(values.pop())
  q.tiles=values
 }else if(type==='pattern'){
  const set=random(symbols).slice(0,4)
  const pattern=choose([[[0,1],[0,1,2]],[[0,1,0,2],[0,0,1,2]],[[0,1,1,2,3],[0,1,2,1,3]]][level])
  const shift=pick(pattern.length)
  const seq=Array.from({length:pattern.length*2+1},(_,i)=>set[pattern[(i+shift)%pattern.length]])
  answer(seq.pop(),set)
  q.tiles=seq
 }else if(type==='arrow'){
  q.options=['↑','→','↓','←']
  const i=pick(4),offset=choose([[0,2],[0,2,1],[2,1,3]][level])
  q.target=q.options[i]
  q.instruction=['Gleiche Richtung','90° nach rechts drehen','Gegenrichtung','90° nach links drehen'][offset]
  q.correct=(i+offset)%4
 }else if(type==='flash'){
  q.cols=grid
  q.options=Array(grid**2).fill('☁️')
  q.correct=pick(q.options.length)
  q.options[q.correct]='⚡'
  q.delay=900+pick(2100)
 }else throw Error('Unbekannte Aufgabe')
 return q
}
function fresh(names,rules,now=Date.now()){
 const solo=['free','daily','marathon'].includes(rules.mode)
 const pick=rules.mode==='daily'?rng(day(now)):randomInt
 const order=[]
 if(['daily','five'].includes(rules.mode)){
  order.push(...mix([0,2,4,6,8],pick).map(i=>ids[i+pick(2)]))
 }else while(order.length<rules.length)order.push(...mix(rules.types,pick))
 return {kind:'hirn',run:randomUUID(),rules,solo,day:day(now),players:names.map(name=>({name})),
   order:order.slice(0,rules.length),moves:0,turn:0,level:rules.level,lives:rules.lives,done:false,winner:null,
   phase:'ready',ready:[],scores:[0,0],correct:[0,0],victories:[0,0],history:[],answers:[null,null]}
}
const seats=g=>g.solo?[0]:[0,1]
function start(g,now){
 const type=g.order[g.moves]
 if(g.rules.mode==='marathon')g.level=Math.min(2,g.rules.level+Math.floor(g.moves/5))
 const pick=g.rules.mode==='daily'?rng(g.day*111+g.moves):randomInt
 const q=puzzle(type,g.level,pick)
 g.q=q
 g.answers=[null,null]
 g.ready=[]
 g.phase='play'
 g.begin=now+(g.solo?350:1300)
 g.go=g.begin+(q.preview?g.rules.preview*1000:q.delay||0)
 g.end=g.rules.limit?g.go+g.rules.limit*1000:0
 if(g.rules.mode==='bot')g.botTime=g.go+800+randomInt(2800)-250*g.level
}
function answer(g,seat,i,now){
 const ms=Math.max(0,now-g.go)
 const right=i===g.q.correct
 const speed=g.end?Math.max(0,Math.floor(50*(1-ms/(g.end-g.go)))):0
 g.answers[seat]={index:i,ms,right,points:right?100+g.level*25+speed:0}
}
function settle(g,now){
 if(g.phase!=='play')return false
 let changed=false
 if(g.rules.mode==='bot'&&!g.answers[1]&&now>=g.botTime){
  const i=g.q.correct
  answer(g,1,randomInt(100)<[58,75,90][g.level]?i:(i+1)%g.q.options.length,g.botTime)
  changed=true
 }
 for(const i of seats(g))if(!g.answers[i]&&g.end&&now>=g.end){answer(g,i,-1,g.end);changed=true}
 if(!seats(g).every(i=>g.answers[i]))return changed
 const {mode,adaptive,length}=g.rules
 const right=seats(g).filter(i=>g.answers[i].right).length
 for(const i of seats(g)){
  g.scores[i]+=g.answers[i].points
  g.correct[i]+=Number(g.answers[i].right)
 }
 g.history.push({type:g.q.type,answers:g.answers,level:g.level})
 if(mode==='five'){
  const [a,b]=g.answers
  if(a.right!==b.right)g.victories[Number(b.right)]++
  else if(a.right&&g.end&&a.ms!==b.ms)g.victories[Number(b.ms<a.ms)]++
 }
 if(mode==='marathon'&&!right)g.lives--
 if(adaptive){
  if(!right)g.level=Math.max(0,g.level-1)
  else if(right===seats(g).length&&g.history.slice(-2).length===2&&g.history.at(-2).answers.filter(a=>a?.right).length===right)g.level=Math.min(2,g.level+1)
 }
 g.moves++
 g.phase='review'
 g.done=g.moves>=length||g.lives===0||g.victories.includes(3)
 const tally=mode==='five'?g.victories:g.scores
 if(g.done&&!g.solo&&mode!=='team'&&tally[0]!==tally[1])g.winner=Number(tally[1]>tally[0])
 return true
}
function play(g,seat,action,now){
 if(!action||action.run!==g.run||action.step!==g.moves||g.done)throw Error('Aufgabe bereits beendet.')
 if(action.type==='ready'&&g.phase!=='play'&&!g.ready.includes(seat)){
  g.ready.push(seat)
  if(g.solo||g.rules.mode==='bot'||g.ready.length===2)start(g,now)
 }else if(action.type==='answer'&&g.phase==='play'&&!g.answers[seat]&&now>=g.go&&(!g.end||now<g.end)){
  if(!Number.isInteger(action.index)||action.index<0||action.index>=g.q.options.length)throw Error('Ungültige Antwort.')
  answer(g,seat,action.index,now)
  settle(g,now)
 }else throw Error('Diese Eingabe ist gerade nicht möglich.')
}
function view(g,seat,now){
 const {run,rules,moves,level,players,phase,ready,scores,correct,lives,done,winner,solo,day,history}=g
 const state={run,rules,moves,level,players,phase,ready,scores,correct,lives,done,winner,solo,day,history,victories:g.victories}
 if(phase==='ready'||seat===null)return state
 const {correct:index,preview,delay,explain,...q}=g.q
 state.answered=g.answers.map(Boolean)
 state.type=q.type
 if(phase==='review'){
  state.question=q
  state.solution=index
  state.explain=explain
 }else if(now<g.begin){state.phase='count';state.left=g.begin-now}
 else if(now<g.go){
  state.phase=preview?'preview':'wait'
  state.preview=preview
  state.cols=q.cols
  if(preview)state.left=g.go-now
 }else{
  state.question=q
  state.left=g.end?Math.max(0,g.end-now):null
 }
 return state
}
module.exports={settings,fresh,play,settle,view,puzzle,ids,day}
