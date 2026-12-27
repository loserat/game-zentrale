'use strict'
const Mill=(()=>{
 // Each ring starts at the top left and runs clockwise. Odd positions connect the rings.
 const spots=Array.from({length:24},(_,i)=>i)
 const points=spots.map(i=>{
  const r=Math.floor(i/8),s=6-r
  return [[r,r],[3,r],[s,r],[s,3],[s,s],[3,s],[r,s],[r,3]][i%8]
 })
 const labels=points.map(([x,y])=>'ABCDEFG'[x]+(7-y))
 const lines=[0,8,16].flatMap(r=>[0,2,4,6].map(i=>[r+i,r+i+1,r+(i+2)%8]))
 for(const i of [1,3,5,7])lines.push([i,i+8,i+16])
 const through=spots.map(i=>lines.filter(line=>line.includes(i)))
 const adjacent=spots.map(i=>through[i].flatMap(line=>line[1]===i?[line[0],line[2]]:[line[1]]))
 function settings({level=1}={}){
  if(![0,1,2].includes(level))throw Error('Stufe fehlt')
  return {level}
 }
 function fresh(names,starter=0,rules){
  return {kind:'muehle',players:names.map(name=>({name})),turn:starter,starter,rules:settings(rules),
   board:Array(24).fill(0),stock:[9,9],moves:0,quiet:0,visits:{},take:false,last:null,done:false,winner:null}
 }
 const stones=(g,seat)=>spots.filter(i=>g.board[i]===seat+1)
 const closed=(g,i)=>through[i].filter(line=>line.every(k=>g.board[k]===g.board[i]&&g.board[i]))
 function targets(g){
  const rival=stones(g,1-g.turn),free=rival.filter(i=>!closed(g,i).length)
  return free.length?free:rival
 }
 function phase(g){
  return g.done?'done':g.take?'take':g.stock[g.turn]?'place':stones(g,g.turn).length===3?'fly':'slide'
 }
 function actions(g){
  const mode=phase(g)
  if(mode==='done')return []
  if(mode==='take')return targets(g).map(index=>({type:'take',index}))
  const empty=i=>!g.board[i]
  if(mode==='place')return spots.filter(empty).map(index=>({type:'place',index}))
  return stones(g,g.turn).flatMap(from=>(mode==='fly'?spots:adjacent[from]).filter(empty).map(index=>({type:'move',from,index})))
 }
 function advance(src,action){
  const {type,index,from}=action,seat=src.turn
  const g={...src,stock:[...src.stock],board:[...src.board],last:{...action,seat}}
  if(type==='take'){
   g.board[index]=0
   g.take=false
   g.quiet=0
   g.visits={}
  }else{
   if(type==='place')g.stock[seat]--
   else{g.board[from]=0;g.quiet++}
   g.moves++
   g.board[index]=seat+1
   if(closed(g,index).length&&stones(g,1-seat).length){
    g.take=true
    return g
   }
  }
  g.turn=1-seat
  if(stones(g,g.turn).length+g.stock[g.turn]<3||!actions(g).length){
   g.done=true
   g.winner=seat
  }else if(!g.stock[0]&&!g.stock[1]){
   const key=g.board.join('')+'/'+g.turn
   const count=(g.visits[key]||0)+1
   g.visits={...g.visits,[key]:count}
   if(count===3||g.quiet>=50)g.done=true
  }
  return g
 }
 function move(g,input){
  const legal=actions(g).find(a=>a.type===input?.type&&a.index===input.index&&a.from===input.from)
  if(!legal)throw Error('Ungültiger Zug')
  return advance(g,legal)
 }
 function value(g,seat){
  const own=seat+1,other=2-seat
  let score=0
  for(const line of lines){
   let a=0,b=0
   for(const i of line){
    a+=Number(g.board[i]===own)
    b+=Number(g.board[i]===other)
   }
   if(!b)score+=[0,2,20,12][a]
   if(!a)score-=[0,2,22,12][b]
  }
  return score
 }
 function bot(g,pick){
  const options=actions(g),level=g.rules.level
  if(level===0&&pick(3)!==0)return options[pick(options.length)]
  const seat=g.turn
  function evaluate(p){
   if(p.done)return p.winner===null?0:p.winner===seat?10000:-10000
   const material=s=>stones(p,s).length+p.stock[s]
   return (material(seat)-material(1-seat))*200+value(p,seat)+(p.take?(p.turn===seat?200:-200):0)
  }
  function rank(p){
   if(p.done||level<2)return evaluate(p)
   // Finish our capture, then evaluate the opponent's strongest reply.
   if(p.take&&p.turn===seat)return Math.max(...actions(p).map(a=>rank(advance(p,a))))
   return Math.min(...actions(p).map(a=>evaluate(advance(p,a))))
  }
  const scores=options.map(a=>rank(advance(g,a)))
  const best=Math.max(...scores),choices=options.filter((_,i)=>scores[i]===best)
  return choices[pick(choices.length)]
 }
 return {settings,fresh,points,labels,lines,closed,stones,phase,actions,move,bot}
})()
if(typeof module!=='undefined')module.exports=Mill
