'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const A=require('./public/arena')
test('Speichern, Neustart, Rangliste und getrennte Adminansicht',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/blocksport-')
 const password='local-example-secret'
 let s,url
 async function start(){
   s=create(dir,password)
   await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
   url='http://127.0.0.1:'+s.address().port
 }
 await start()
 t.after(async()=>{await new Promise(r=>s.close(r));fs.rmSync(dir,{recursive:true})})
 const api=(path,data,headers)=>fetch(url+path,{headers:{'Content-Type':'application/json',...headers},method:data?'POST':'GET',body:data&&JSON.stringify(data)})
 const headers={'X-Player':'a'.repeat(48)}
 const game=A.start()
 game.points=450
 const record={game,name:'Demo',status:'paused',seq:1}
 assert.equal((await api('/round',record)).status,401)
 assert.equal((await api('/round',{...record,game:{}},headers)).status,400)
 assert.equal((await api('/round',record,headers)).status,200)
 assert.equal((await api('/round',record,headers)).status,409)
 await new Promise(r=>s.close(r))
 await start()
 assert.deepEqual((await (await api('/round',null,headers)).json()).game,game)
 assert.equal((await (await api('/round',null,{'X-Player':'b'.repeat(48)})).json()),null)
 assert.deepEqual(await (await api('/best')).json(),[{name:'Demo',best:450}])
 assert.equal((await api('/admin/api/players')).status,401)
 const auth=await (await api('/admin/api/login',{password})).json()
 const bearer={Authorization:'Bearer '+auth.token}
 const report=await (await api('/admin/api/players',null,bearer)).json()
 assert.equal(report.players[0].status,'paused')
 assert.equal(report.players[0].grid.length,104)
 assert.ok(!JSON.stringify(report).includes(headers['X-Player']))
 await api('/admin/api/logout',{},bearer)
 assert.equal((await api('/admin/api/players',null,bearer)).status,401)
})
