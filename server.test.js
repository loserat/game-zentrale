const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const crypto=require('node:crypto')

test('Admin dashboard with an isolated game and password',async t=>{
 const temp=fs.mkdtempSync(os.tmpdir()+'/sudoku-test-')
 const password=crypto.randomBytes(24).toString('hex')
 process.env.SUDOKU_DATA=temp
 process.env.ADMIN_FILE=temp+'/secret'
 fs.writeFileSync(process.env.ADMIN_FILE,password,{mode:0o600})
 const server=require('./server')
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve))
  fs.rmSync(temp,{recursive:true})
 })
 const address='http://127.0.0.1:'+server.address().port
 const key=crypto.randomBytes(16).toString('hex')
 const state={grid:Array(81).fill(0),start:Array(81).fill(0),answer:Array(81).fill(1),level:0,
  points:1000,seconds:80,done:false,help:[],prefs:{variant:'colors'},playerName:'Test'}
 const player=(path,body)=>fetch(address+path,{method:!body?'GET':path==='/save'?'PUT':'POST',
  headers:{'X-Save':key},body:body&&JSON.stringify(body)})
 let token
 const admin=(path,body)=>fetch(address+'/admin/api/'+path,{method:body?'POST':'GET',
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)})
 assert.equal((await admin('players')).status,401)
 assert.equal((await admin('login',{password:'invalid'})).status,401)
 token=(await (await admin('login',{password})).json()).token
 assert.ok(token)
 assert.equal((await player('/save',state)).status,204)
 const data=await (await admin('players')).json()
 const path='players/'+data.players[0].id
 assert.ok(!JSON.stringify(data).includes(key))
 const info=async()=>(await admin(path)).json()
 await player('/presence',{status:'playing',share:false})
 assert.equal((await info()).board,undefined)
 await player('/presence',{status:'playing',share:true,seconds:86,selected:2})
 const current=await info()
 assert.deepEqual(current.board.grid,state.grid)
 assert.equal(current.board.answer,undefined)
 assert.equal(current.seconds,86)
 await player('/presence',{status:'paused',share:true})
 assert.equal((await info()).board,undefined)
 const copy=(await (await admin(path+'/backup',{})).json()).backups[0]
 assert.equal((await admin(path+'/bonus',{points:500,previous:0})).status,200)
 assert.equal((await admin(path+'/bonus',{points:500,previous:0})).status,409)
 state.points+=100
 await player('/save',state)
 assert.equal((await info()).points,1600)
 const synced=await (await player('/save')).json()
 await player('/save',synced)
 assert.equal((await info()).points,1600)
 await admin(path+'/restore',{id:copy.id})
 assert.equal((await player('/save',synced)).status,409)
 assert.equal((await info()).points,1000)
 const recovered=await (await player('/save')).json()
 recovered.points+=50
 assert.equal((await player('/save',recovered)).status,204)
 assert.equal((await info()).points,1050)
 assert.equal((await info()).backups.length,3)
 assert.equal((await admin('rewards',{name:'Test',step:0})).status,400)
 const created=await (await admin('rewards',{name:'Test',step:500})).json()
 const id=created.catalog.at(-1).id
 await admin('rewards',{id,name:'Test 2',step:1000})
 assert.equal((await info()).rewards.at(-1).available,1)
 await admin('logout',{})
 assert.equal((await admin('players')).status,401)
})
