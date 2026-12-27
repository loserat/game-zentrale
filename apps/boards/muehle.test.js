'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const Mill=require('./app/muehle')
const create=require('./server')
const fresh=(level=1)=>Mill.fresh(['A','B'],0,{level})
const place=index=>({type:'place',index})
const slide=(from,index)=>({type:'move',from,index})
const take=index=>({type:'take',index})
function board(own,other){
 const g=fresh()
 g.stock=[0,0]
 for(const i of own)g.board[i]=1
 for(const i of other)g.board[i]=2
 return g
}
test('Mühle · 24 Punkte, 16 Linien, genau 32 Wege in beide Richtungen',()=>{
 assert.equal(new Set(Mill.labels).size,24)
 assert.equal(Mill.lines.length,16)
 let edges=0
 for(let from=0;from<24;from++){
  const g=board([from],[])
  const options=Mill.actions(g)
  edges+=options.length
  for(const a of options)assert.ok(Mill.actions(board([a.index],[])).some(b=>b.index===from))
 }
 assert.equal(edges,64)
 assert.ok(!Mill.actions(board([17],[])).some(a=>a.index===21))
 assert.throws(()=>fresh(3))
})
test('Setzen und Entfernen bleiben getrennt. Nur außerhalb einer Mühle schlagen, falls möglich',()=>{
 let g=fresh()
 for(const i of [0,8,1,9,2])g=Mill.move(g,place(i))
 assert.equal(g.turn,0)
 assert.equal(g.take,true)
 assert.equal(g.moves,5)
 assert.throws(()=>Mill.move(g,place(3)))
 assert.throws(()=>Mill.move(g,take(0)))
 g=Mill.move(g,take(8))
 assert.equal(g.turn,1)
 assert.equal(g.moves,5)
 assert.equal(g.stock[1],7)
 assert.throws(()=>Mill.move(g,place(1)))
 assert.throws(()=>Mill.move(g,slide(9,8)))
 assert.throws(()=>Mill.move(g,place('8')))
 const h=board([0,2,9,17],[8,15,14,4])
 h.stock=[1,1]
 const both=Mill.move(h,place(1))
 assert.equal(Mill.closed(both,1).length,2)
 assert.deepEqual(Mill.actions(both),[take(4)])
 assert.throws(()=>Mill.move(both,take(8)))
 assert.equal(Mill.move(both,take(4)).turn,1)
 both.board[4]=0
 assert.equal(Mill.actions(both).length,3)
})
test('Ziehen, Springen mit drei Steinen, Sieg durch Schlag oder Blockade',()=>{
 const g=board([0,2,8,12],[4,6,9,19])
 assert.throws(()=>Mill.move(g,slide(0,22)))
 assert.throws(()=>Mill.move(g,slide(4,3)))
 assert.equal(Mill.move(g,slide(0,7)).board[7],1)
 let h=board([0,2,8],[4,6,9])
 h=Mill.move(h,slide(8,1))
 assert.ok(h.take)
 h=Mill.move(h,take(4))
 assert.equal(h.winner,0)
 assert.throws(()=>Mill.move(h,place(17)))
 const end=Mill.move(board([1,3,5,15],[0,2,4,6]),slide(15,7))
 assert.equal(end.winner,0)
})
test('Dreimalige Stellung oder 50 Züge ohne Entnahme ergeben ein Remis',()=>{
 let g=board([0,2,8,12],[4,6,9,19])
 const cycle=[slide(0,7),slide(4,3),slide(7,0),slide(3,4)]
 for(let i=0;i<9;i++)g=Mill.move(g,cycle[i%4])
 assert.equal(g.done,true)
 assert.equal(g.winner,null)
 g=board([0,2,8,12],[4,6,9,19])
 g.quiet=49
 assert.equal(Mill.move(g,slide(0,7)).done,true)
})
test('Milla schließt und blockiert Mühlen. Alle drei Stufen spielen ganze Partien',()=>{
 const pick=n=>Math.floor(n/2)
 for(const level of [1,2]){
  for(const v of [1,2]){
   const g=fresh(level)
   g.board[0]=g.board[1]=v
   g.board[12]=g.board[16]=3-v
   g.stock=[7,7]
   assert.deepEqual(Mill.bot(g,pick),place(2))
  }
 }
 for(const level of [0,1,2]){
  let g=fresh(level),steps=0
  while(!g.done&&steps++<800)g=Mill.move(g,Mill.bot(g,pick))
  assert.ok(g.done)
 }
})
test('Zwei Plätze, Neustart bei offener Mühle, Zugrücknahme mit Zustimmung und Revanche',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/muehle-')
 let server,base
 async function start(){
  server=create('muehle',dir,null)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 await start()
 async function api(data,status=200){
  const res=await fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal(res.status,status)
  return res.json()
 }
 const a=await api({op:'create',name:'A'})
 const b=await api({op:'join',name:'B',code:a.code})
 let r=b
 const op=(p,op,body={},status=200)=>api({op,code:a.code,rev:r.rev,token:p.token,...body},status)
 const move=async action=>{r=await op(r.game.turn?b:a,'move',{action})}
 await op(b,'move',{action:place(0)},403)
 await op(a,'move',{action:place(0),rev:0},409)
 for(const i of [0,8,1,9,2])await move(place(i))
 await stop()
 await start()
 r=await op(a,'sync')
 assert.ok(r.game.take)
 await move(take(8))
 await op(b,'undo',{choice:'request'},403)
 r=await op(a,'undo',{choice:'request'})
 await op(a,'undo',{choice:'accept'},403)
 r=await op(b,'undo',{choice:'accept'})
 assert.equal(r.game.moves,4)
 assert.equal(r.game.board[8],2)
 assert.equal(r.game.board[2],0)
 for(let n=0;!r.game.done&&n<800;n++)await move(Mill.bot(r.game,()=>0))
 assert.ok(r.game.done)
 await op(a,'undo',{choice:'request'},409)
 r=await op(b,'again')
 r=await op(a,'again')
 assert.equal(r.game.turn,1)
 assert.equal(r.game.moves,0)
 assert.equal(r.results.length,1)
})
