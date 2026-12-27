'use strict'
const {move,flight,width,height,orbit}=require('./rules')
const {randomInt}=require('node:crypto')

// Vervollständige eine Reihe oder verhindere die stärkste Antwort.
const rows=[]
for(const [dy,dx] of [[0,1],[1,0],[1,1],[1,-1]]){
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(y+3*dy>=height||x+3*dx<0||x+3*dx>=width)continue
  rows.push([0,1,2,3].map(i=>(y+i*dy)*width+x+i*dx))
 }
}
function value(game,seat){
 if(game.done)return game.winner===null?0:game.winner===seat?100000:-100000
 let score=0
 for(const cells of rows){
  let own=0,other=0
  for(const i of cells){
   if(game.board[i]===seat+1)own++
   else if(game.board[i])other++
  }
  if(!other)score+=[0,1,6,40][own]
  if(!own)score-=[0,1,6,40][other]
 }
 return score
}
function drops(game){
 const actions=[]
 for(let index=0;index<width;index++)if(!game.board[index])actions.push({type:'drop',index})
 return actions
}
function dropScore(game,action){
 const next=move(game,action)
 if(next.done)return value(next,game.turn)
 return Math.min(...drops(next).map(reply=>value(move(next,reply),game.turn)))
}
function flyScore(game,action){
 const trip=flight(game,action.index)
 const next=move(game,action)
 if(next.done)return 1000
 const limit=game.rules?.length??orbit
 let score=trip.to>=limit?35+(trip.to-limit)*4:trip.to-trip.from+trip.to/4
 if(trip.hit>=0)score+=12+game.pieces[1-game.turn][trip.hit]
 // Wie oft könnte der Gegner dieses Alien beim nächsten Wurf fangen?
 if(next.turn!==game.turn&&trip.to<limit){
  for(let die=1;die<=6;die++){
   const reply={...next,die}
   if(reply.pieces[reply.turn].some((_,i)=>flight(reply,i)?.hit===action.index))score-=(trip.to+1)/6
  }
 }
 return score
}
module.exports=function botActions(game){
 const alien=game.kind==='alien'
 if(alien&&!game.die)return [{type:'roll'}]
 const options=alien?[...game.pieces[game.turn].keys()].filter(i=>flight(game,i)).map(index=>({type:'fly',index})):drops(game)
 const scores=options.map(action=>alien?flyScore(game,action):dropScore(game,action))
 const best=Math.max(...scores)
 const choices=options.filter((_,i)=>scores[i]===best)
 return [choices[randomInt(choices.length)]]
}
