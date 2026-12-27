'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {fresh,move,scores,totals}=require('./app/rules')
const server=require('./server')
const names=['Rot','Blau']
test('Kombinationen und Bonusgrenze',()=>{
  assert.deepEqual(scores([2,2,2,5,5]),[0,6,0,0,10,0,16,0,25,0,0,0,16])
  assert.deepEqual(scores([6,6,6,6,6]),[0,0,0,0,0,30,30,30,0,0,0,50,30])
  assert.equal(scores([3,3,2,4,5])[9],30)
  assert.equal(scores([1,2,4,5,6])[9],0)
  assert.equal(scores([2,3,4,6,5])[10],40)
  assert.equal(scores([5,1,2,3,4])[10],40)
  assert.deepEqual(totals({card:[2,6,9,12,15,18,30]}),{upper:62,bonus:0,total:92})
  assert.deepEqual(totals({card:[3,6,9,12,15,18,30]}),{upper:63,bonus:35,total:128})
})
test('Halten, Freigeben, drei Würfe, ein Stern und keine doppelte Wertung',()=>{
  let g=fresh(names)
  const act=(type,index,n=6)=>{g=move(g,{type,index},()=>n)}
  assert.throws(()=>act('score',1))
  assert.throws(()=>act('hold',0))
  act('roll')
  act('hold',1)
  act('roll',null,4)
  assert.deepEqual(g.dice,[4,6,4,4,4])
  act('hold',1)
  assert.throws(()=>act('star',1))
  act('roll',null,2)
  assert.throws(()=>act('roll'))
  assert.throws(()=>act('star',-1))
  act('star',3,5)
  assert.deepEqual(g.dice,[2,2,2,5,2])
  assert.throws(()=>act('star',4))
  act('score',0)
  assert.equal(g.players[0].card[0],0)
  assert.equal(g.turn,1)
  assert.equal(g.rolls,0)
  assert.ok(g.players[1].star)
  act('roll')
  act('score',1)
  act('roll')
  act('roll')
  act('roll')
  assert.throws(()=>act('score',0))
  assert.throws(()=>act('star',0))
})
test('Zwei getrennte Plätze, Neustart, ganze Partie und Revanche',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'duell-'))
  let app,base
  async function listen(){
    app=server(dir)
    await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
    base='http://127.0.0.1:'+app.address().port
  }
  const close=()=>new Promise(resolve=>app.close(resolve))
  await listen()
  t.after(async()=>{await close();fs.rmSync(dir,{recursive:true})})
  for(const file of ['/','/rules.js','/ui.js','/style.css','/icon.svg','/icon.png','/app.webmanifest']) {
    assert.equal((await fetch(base+file)).status,200)
  }
  assert.equal((await fetch(base+'/server.js')).status,404)
  let code,rev
  const send=async(op,token,extra={},status=200)=>{
    const res=await fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({op,token,code,rev,...extra})})
    const data=await res.json()
    assert.equal(res.status,status,JSON.stringify(data))
    if(status===200) {code=data.code;rev=data.rev}
    return data
  }
  const a=await send('create',null,{name:names[0]})
  const roll={action:{type:'roll'}}
  await send('move',a.token,roll,409)
  const b=await send('join',null,{name:names[1]})
  assert.ok(!JSON.stringify(b).includes(a.token))
  await send('join',null,{name:'Dritt'},409)
  await send('sync','x',{},403)
  await send('move',b.token,roll,403)
  await send('move',a.token,{...roll,rev:1},409)
  let end
  for(let i=0;i<26;i++){
    const token=[a.token,b.token][i%2]
    const thrown=await send('move',token,roll)
    if(i===3) {
      await close()
      await listen()
      assert.deepEqual((await send('sync',token)).game,thrown.game)
    }
    const index=Math.floor(i/2)
    end=await send('move',token,{action:{type:'score',index,value:9999}})
    assert.equal(end.game.players[i%2].card[index],scores(thrown.game.dice)[index])
    assert.equal(end.game.done,i===25)
  }
  assert.deepEqual((await send('sync',a.token)).game,end.game)
  await send('move',b.token,roll,400)
  await send('again',b.token)
  await send('again',b.token,{},400)
  assert.deepEqual((await send('again',a.token)).game,fresh(names,1))
})
