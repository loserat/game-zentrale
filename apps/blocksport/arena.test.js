'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const A=require('./public/arena')
test('Farbgruppen zählen über Kanten, nicht diagonal oder um den Rand',()=>{
 const g=A.start()
 for(const i of [6,7,8,9,10])g.grid[i]=1
 assert.equal(A.matches(g.grid).groups,0)
 g.grid[17]=g.grid[25]=1
 const result=A.matches(g.grid)
 assert.equal(result.groups,1)
 assert.equal(result.removed.length,5)
})
test('Reihe und Farbe gleichzeitig mit nur einmal gewerteten Blöcken',()=>{
 const g=A.start()
 g.grid.splice(-8,8,1,1,1,1,1,3,2,4)
 assert.equal(A.resolve(g).length,1)
 assert.equal(g.lines,1)
 assert.equal(g.groups,1)
 assert.equal(g.points,190)
 assert.ok(!g.grid.some(Boolean))
})
test('Nachrutschen löst eine zweite Gruppe mit doppelter Punktzahl aus',()=>{
 const g=A.start()
 // Bridge the gap after the first group vanishes.
 g.grid.splice(-16,16,0,0,2,2,2,0,0,0, 1,1,1,1,1,2,2,0)
 const stages=A.resolve(g)
 assert.deepEqual(stages.map(s=>s.gain),[80,160])
 assert.equal(g.topChain,2)
 assert.equal(g.cleared,10)
})
test('Drehen, Kollision, Landung und volle Startzone',()=>{
 const g=A.start(()=>0)
 while(A.move(g,-1,0)){}
 assert.equal(g.x,0)
 const original=g.active
 for(let i=0;i<4;i++)assert.ok(A.rotate(g))
 assert.deepEqual(g.active,original)
 assert.equal(A.landing(g),A.H-1)
 g.grid[3]=3
 A.drop(g,()=>0)
 assert.equal(g.done,true)
 assert.equal(A.move(g,1,0),false)
 assert.ok(A.valid(g))
})
test('Reproduzierbare Partien bleiben nach jeder Aktion speicherbar',()=>{
 let seed=21
 const r=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<80;i++){
   const g=A.start(r)
   for(let j=0;j<100&&!g.done;j++){
     assert.ok(A.valid(g))
     for(let k=0;k<8;k++){
       if(r()<.4)A.rotate(g)
       else A.move(g,r()<.5?-1:1,0)
     }
     A.drop(g,r)
     assert.ok(A.valid(JSON.parse(JSON.stringify(g))))
     assert.equal(A.matches(g.grid).removed.length,0)
   }
 }
})
