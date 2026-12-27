'use strict'
const {scores,totals}=require('./rules')

// Gleiche Ergebnisse nur einmal betrachten, aber mit ihrer Häufigkeit gewichten.
const outcomes=[[{dice:[],weight:1}]]
for(let n=1;n<=5;n++){
 const rolls=new Map()
 for(const {dice,weight} of outcomes[n-1])for(let value=1;value<=6;value++){
  const result=[...dice,value].sort(),key=result.join('')
  if(!rolls.has(key))rolls.set(key,{dice:result,weight:0})
  rolls.get(key).weight+=weight
 }
 outcomes.push([...rolls.values()])
}
const values=new Map(outcomes[5].map(({dice})=>[dice.join(''),scores(dice)]))
module.exports=function botActions(game){
 if(!game.rolls)return [{type:'roll'}]
 const player=game.players[game.turn]
 const {upper}=totals(player)
 // Wert eines offenen Felds für spätere Runden. Hohe Zahlen für den Bonus aufheben.
 const benefit=[2,5,8,11,14,17,17,10,15,20,13,5,21]
 const last=player.card.filter(n=>n===null).length===1
 function evaluate(dice){
  const points=values.get(dice.join(''))
  let best={value:-Infinity}
  for(let i=0;i<points.length;i++){
   if(player.card[i]!==null)continue
   const bonus=i<6&&upper<63&&upper+points[i]>=63?35:0
   const value=points[i]+bonus-(last?0:benefit[i])
   if(value>best.value)best={value,index:i}
  }
  return best
 }
 const current=evaluate([...game.dice].sort())
 const score=[{type:'score',index:current.index}]
 const star=game.rolls===3
 if(star&&!player.star)return score
 // Vergleiche alle Möglichkeiten zum Behalten mit dem sofortigen Eintrag.
 let threshold=current.value+(star&&!last?5:0),mask=null
 const seen=new Set()
 for(let bits=0;bits<31;bits++){
  const held=game.dice.filter((_,i)=>bits&(1<<i)).sort()
  if(star&&held.length!==4)continue
  const key=held.join('')
  if(seen.has(key))continue
  seen.add(key)
  const n=5-held.length
  let sum=0
  for(const {dice,weight} of outcomes[n])sum+=weight*evaluate([...held,...dice].sort()).value
  const expected=sum/(6**n)
  if(expected>threshold){threshold=expected;mask=bits}
 }
 if(mask===null)return score
 const keep=game.dice.map((_,i)=>Boolean(mask&(1<<i)))
 if(star)return [{type:'star',index:keep.indexOf(false)}]
 const actions=[]
 keep.forEach((v,index)=>{if(v!==game.held[index])actions.push({type:'hold',index})})
 return [...actions,{type:'roll'}]
}
