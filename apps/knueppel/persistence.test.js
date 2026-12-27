'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {fresh}=require('./app/rules')
const server=require('./server')

test('Alte WLAN-Partien einschließlich Würfeln dauerhaft laden, freie Tische räumen',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knueppel-'))
  const archive=path.join(dir,'archiv')
  fs.mkdirSync(archive)
  const updated=Date.now()-365*86400000
  const room={tokens:['a','b'],rev:9,started:updated,updated,game:fresh(['Sam','Kim']),again:[]}
  Object.assign(room.game,{dice:[1,6,3,6,2],held:[false,true,false,true,false],rolls:2,turn:1,moves:1})
  room.game.players[0].card[1]=0
  room.game.players[0].star=false
  const put=(folder,code,r)=>fs.writeFileSync(path.join(folder,'duell-'+code+'.json'),JSON.stringify(r))
  put(dir,'ABCDEF',room)
  put(archive,'ABCDEF',{...room,rev:4,game:fresh(['Alt','Alt2'])})
  put(archive,'QWERTY',room)
  put(dir,'ZXCVBN',{...room,tokens:['c']})
  let app,base
  async function start(){
    app=server(dir)
    await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
    base='http://127.0.0.1:'+app.address().port
  }
  const close=()=>new Promise(resolve=>app.close(resolve))
  await start()
  t.after(async()=>{await close();fs.rmSync(dir,{recursive:true})})
  async function send(code,token,op='sync',extra={},status=200) {
    const res=await fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code,token,op,...extra})})
    assert.equal(res.status,status)
    return res.json()
  }
  assert.deepEqual((await send('ABCDEF','a')).game,room.game)
  assert.deepEqual((await send('QWERTY','b')).game,room.game)
  await send('QWERTY','bad','sync',{},403)
  await send('ZXCVBN','c','sync',{},404)
  const next=await send('QWERTY','b','move',{action:{type:'roll'},rev:9})
  assert.equal(next.game.dice[1],6)
  assert.equal(next.game.dice[3],6)
  await close()
  await start()
  assert.deepEqual((await send('QWERTY','a')).game,next.game)
})

test('Endstände bleiben nach mehr als zehn Revanchen nur für die beiden Plätze abrufbar',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'knueppel-'))
  const game=fresh(['Rot','Blau'])
  game.moves=26
  game.done=true
  game.players.forEach(p=>p.card.fill(2))
  const room={tokens:['abc','def'],rev:4,updated:Date.now(),started:100,finished:200,again:[1],game}
  fs.mkdirSync(path.join(dir,'archiv'))
  for(let i=1;i<=12;i++)fs.writeFileSync(path.join(dir,'archiv','ABCDEF-'+i+'.json'),JSON.stringify({at:i,game}))
  fs.writeFileSync(path.join(dir,'duell-ABCDEF.json'),JSON.stringify(room))
  const app=server(dir)
  await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
  t.after(async()=>{await new Promise(resolve=>app.close(resolve));fs.rmSync(dir,{recursive:true})})
  const call=(op,token)=>fetch('http://127.0.0.1:'+app.address().port+'/table',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({code:'ABCDEF',token,op,rev:4})})
  assert.equal((await call('history','wrong')).status,403)
  assert.equal((await call('again','abc')).status,200)
  const history=await (await call('history','def')).json()
  assert.equal(history.games.length,13)
  assert.deepEqual(history.games[0],{at:200,game})
  assert.equal((await (await call('sync','abc')).json()).game.moves,0)
})
