'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {settings,flight,move,score,attempts,fresh,maps}=require('./app/rules')
const bot=require('./app/bot')
const start=(map='luna',count=4,seat=0)=>fresh('alien',['Mika','Jana'],seat,{map,count})
const roll=(g,n)=>move(g,{type:'roll'},()=>n)
const fly=(g,index)=>move(g,{type:'fly',index})

test('Alien · Tischoptionen sind begrenzt, Streckenlänge wird vom Server festgelegt',()=>{
 assert.deepEqual(settings(),{map:'nova',count:4,length:32})
 assert.equal(settings({map:'sol',length:7}).length,40)
 for(const x of [null,[],{map:'foo'},{map:'constructor'},{count:0},{count:6},{count:'2'},{count:2.5}])assert.throws(()=>settings(x))
})
test('Alien · drei Fehlversuche, Start mit Sechs, Start räumen und Flugpflicht',()=>{
 let g=start()
 g=roll(roll(g,1),2)
 assert.equal(g.misses,2)
 assert.equal(g.turn,0)
 const passed=roll(g,3)
 assert.equal(passed.turn,1)
 assert.equal(passed.die,0)
 assert.equal(passed.misses,0)
 assert.throws(()=>fly(passed,0))
 g=fly(roll(g,6),3)
 assert.equal(g.turn,0)
 assert.equal(g.pieces[0][3],0)
 assert.equal(attempts(g),1)
 g.pieces[0][0]=10
 g=roll(g,6)
 assert.throws(()=>fly(g,0))
 assert.throws(()=>fly(g,1))
 g=fly(g,3)
 assert.equal(g.pieces[0][3],6)
 g=roll(g,6)
 assert.throws(()=>fly(g,3))
 g=fly(g,1)
 g=roll(g,6)
 // The start is blocked by a friendly alien six steps ahead.
 assert.equal(flight(g,1),undefined)
 assert.equal(flight(g,0).to,16)
 assert.throws(()=>roll(g,2))
})
test('Alien · genau einrücken, Lücken schließen und blockierte Würfe abgeben',()=>{
 let g=start()
 g.pieces[0]=[23,24,26,27]
 assert.equal(score(g,0),3)
 const overshoot=roll(g,5)
 assert.equal(overshoot.die,0)
 assert.equal(overshoot.turn,1)
 assert.equal(overshoot.last.miss,true)
 const blocked=roll(g,2)
 assert.equal(blocked.turn,1)
 assert.equal(blocked.die,0)
 g=roll(g,1)
 assert.throws(()=>fly(g,0))
 g=fly(g,1)
 assert.equal(g.pieces[0][1],25)
 assert.equal(g.done,false)
 g.turn=0
 g=fly(roll(g,1),0)
 assert.equal(g.done,true)
 assert.equal(g.winner,0)
 assert.deepEqual(g.pieces[0],[24,25,26,27])
 assert.throws(()=>roll(g,2))
})
test('Alien · nur fest eingeparkte Figuren blockieren keinen dritten Versuch',()=>{
 const g=start()
 g.pieces[0]=[-1,-1,26,27]
 assert.equal(attempts(g),3)
 g.pieces[0]=[-1,-1,25,27]
 assert.equal(attempts(g),1)
 assert.equal(roll(g,2).turn,1)
 const extra=roll(g,6)
 assert.equal(extra.die,6)
 assert.equal(flight(extra,1).to,0)
})
for(const map of Object.keys(maps)){
 test('Alien · '+map+' · beide Flugrichtungen, Startschlag und geschütztes Ziel',()=>{
  for(const seat of [0,1]){
   const g=start(map,1,seat),n=g.rules.length
   g.pieces[1-seat][0]=n/2
   const captured=fly(roll(g,6),0)
   assert.equal(captured.pieces[1-seat][0],-1)
   assert.equal(captured.last.hit,0)
   g.pieces[1-seat][0]=n+1
   g.pieces[seat][0]=n-3
   const miss=roll(g,4)
   assert.equal(miss.turn,1-seat)
   const final=fly(roll(g,3),0)
   assert.equal(final.winner,seat)
   assert.equal(final.last.hit,-1)
  }
 })
 test('Alien · '+map+' · Novi findet Züge für jede Teamgröße',()=>{
  for(let count=1;count<=5;count++){
   let g=start(map,count),seed=count
   const die=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return 1+Math.floor(seed/2**32*6)}
   for(let i=0;!g.done&&i<3000;i++){
    const [action]=bot(g)
    assert.ok(action)
    g=move(g,action,die)
    for(const fleet of g.pieces){
     const deployed=fleet.filter(n=>n>=0)
     assert.equal(new Set(deployed).size,deployed.length)
     assert.ok(deployed.every(n=>n<g.rules.length+count))
    }
   }
   assert.equal(g.done,true)
   assert.equal(score(g,g.winner),count)
  }
 })
}
