'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const {adopt,care,view}=require('./pflege')
const input={action:'adopt',name:' Flöckchen ',coat:'rose'}
test('Name und Fell ändern, Fortschritt behalten',()=>{
 const p=adopt(input,0)
 assert.equal(p.name,'Flöckchen')
 for(const name of ['  ','x'.repeat(19),'<script>'])assert.throws(()=>adopt({...input,name},0))
 assert.throws(()=>adopt({...input,coat:'falsch'},0))
 const result=care(care(p,{action:'pet'},0).p,{action:'edit',name:'Max',coat:'nacht'},0).p
 assert.equal(result.name,'Max')
 assert.equal(result.pets,1)
 assert.equal(result.coat,'nacht')
})
test('Füttern, Streicheln und Spielen erhöhen die Freundschaft',()=>{
 let p=adopt(input,0)
 for(const action of ['apple','carrot','hay'])p=care(p,{action},0,{carrot:1}).p
 assert.equal(p.food,100)
 assert.match(care(p,{action:'apple'},0).text,/satt/)
 for(const action of ['play','pet','pet','pet'])p=care(p,{action},0).p
 assert.deepEqual([p.bond,p.feeds,p.pets,p.games,p.food,p.energy],[12,3,3,1,91,69])
 assert.equal(view(p,0).level,2)
 assert.throws(()=>care(p,{action:'alter'},0))
})
test('Schlaf, vorzeitiges Wecken und lange Abwesenheit',()=>{
 const p=care({...adopt(input,0),energy:0},{action:'nap'},0).p
 assert.ok(care(p,{action:'pet'},100).text)
 assert.equal(view(p,30000).remaining,30)
 assert.equal(view(p,30000).energy,50)
 assert.equal(view(p,60000).energy,100)
 assert.equal(view(p,60000).remaining,0)
 assert.equal(view(care(p,{action:'wake'},30000).p,60000).energy,50)
 const later=view(p,3600000*200)
 assert.deepEqual([later.energy,later.food,later.joy],[0,0,0])
 assert.ok(care(later,{action:'play'},later.at).text)
 assert.equal(care(later,{action:'hay'},later.at).p.food,32)
})
test('Privater Zugang, zwei gleichzeitige Aktionen, Neustart und Verwaltung',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/pony-test-')
 const password='test-passwort-1234'
 let server
 async function start(){
  server=create(dir,password)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 }
 t.after(()=>{server.close();fs.rmSync(dir,{recursive:true})})
 const key='1'.repeat(48)
 const api=(body,headers={'X-Pony':key},path='/pony')=>fetch('http://127.0.0.1:'+server.address().port+path,{
  method:body?'POST':'GET',headers:{...headers,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
 await start()
 assert.equal((await api(null,{})).status,401)
 assert.equal((await api(input,{'X-Pony':key,Origin:'http://example.test'})).status,403)
 assert.equal((await api({...input,name:''})).status,400)
 assert.equal((await api(input)).status,200)
 assert.equal((await api(input)).status,409)
 assert.equal((await api(null,{'X-Pony':'0'.repeat(48)})).status,404)
 const actions=await Promise.all([api({action:'pet'}),api({action:'pet'})])
 assert.ok(actions.every(r=>r.ok))
 await new Promise(resolve=>server.close(resolve))
 await start()
 const {pony}=await (await api()).json()
 assert.equal(pony.pets,2)
 const list='/admin/api/players'
 assert.equal((await api(null,{},list)).status,401)
 const {token}=await (await api({password},{},'/admin/api/login')).json()
 const headers={Authorization:'Bearer '+token}
 const data=await (await api(null,headers,list)).json()
 assert.equal(data.players[0].name,pony.name)
 assert.equal(data.players[0].pets,2)
 assert.ok(!JSON.stringify(data).includes(key))
 assert.equal((await api({},headers,'/admin/api/logout')).status,200)
 assert.equal((await api(null,headers,list)).status,401)
 for(const path of ['/server.js','/.admin-passwort.txt','/data/'])assert.equal((await api(null,{},path)).status,404)
})
