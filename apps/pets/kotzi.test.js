'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const {generateKeyPairSync,sign,randomBytes}=require('node:crypto')
const create=require('./server')
const key=()=>randomBytes(24).toString('hex')

test('KotZi und Ponygotchi teilen nur das Guthaben, auch nach einem Neustart',async t=>{
 const root=fs.mkdtempSync(os.tmpdir()+'/kotzi-')
 const password=key(),id=key(),basket=key()
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(root+'/.pony-alien.pub',publicKey.export({format:'pem',type:'spki'}))
 const source='a'.repeat(32),value='alien.'+source+'.30'
 const cookie='pony_'+source+'='+value+'.'+sign(null,Buffer.from(value),privateKey).toString('base64url')
 let server,url
 async function start(){
  server=create(root,password)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 await start()
 t.after(async()=>{await stop();fs.rmSync(root,{recursive:true})})
 const api=async(path,headers,body)=>{
  const response=await fetch(url+path,{headers:{...headers,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)})
  return {status:response.status,...await response.json()}
 }
 // Gleicher Zugang und derselbe Punktebeleg für beide Tierarten.
 const cat=body=>api('/pony/kotzi',{'X-Cat':id,'X-Basket':basket,cookie},body)
 const pony=body=>api('/pony',{'X-Pony':id,'X-Basket':basket,cookie},body)
 const buy=food=>({action:'buy',food,order:key()})
 assert.equal((await fetch(url+'/kotzi/')).status,200)
 assert.equal((await (await fetch(url+'/kotzi/app.webmanifest')).json()).start_url,'/kotzi/')
 assert.equal((await api('/pony/kotzi',{'X-Pony':id})).status,401)
 assert.equal((await cat({action:'adopt',name:'Mochi',coat:'rose'})).status,400)
 assert.equal((await cat({action:'adopt',name:'Mochi',coat:'tiger'})).wallet.balance,30)
 assert.equal((await pony({action:'adopt',name:'Wolke',coat:'rose'})).wallet.balance,30)
 assert.equal((await cat({action:'carrot'})).status,400)
 assert.equal((await cat(buy('cucumber'))).status,400)
 assert.equal((await pony(buy('fish'))).status,400)
 const order=buy('fish')
 await Promise.all([cat(order),cat(order),pony(buy('carrot'))])
 assert.equal((await cat()).wallet.balance,5)
 assert.equal((await cat(buy('treat'))).status,409)
 await cat({action:'nap'})
 assert.equal((await cat({action:'fish'})).cat.feeds,0)
 await stop()
 await start()
 assert.equal((await cat()).wallet.balance,5)
 assert.equal((await pony()).wallet.balance,5)
 assert.deepEqual((await pony()).pony.stock,{carrot:1,cucumber:0})
 assert.deepEqual((await cat()).cat.stock,{treat:0,fish:1})
 await cat({action:'wake'})
 await Promise.all([cat({action:'fish'}),cat({action:'fish'})])
 assert.equal((await cat()).cat.feeds,1)
 assert.equal((await cat()).cat.food,79)
 assert.equal((await pony()).pony.food,54)
 assert.equal((await api('/admin/api/cats',{})).status,401)
 const {token}=await api('/admin/api/login',{},{password})
 const headers={Authorization:'Bearer '+token}
 const cats=(await api('/admin/api/cats',headers)).players
 assert.deepEqual(cats.map(p=>p.name),['Mochi'])
 assert.equal(cats[0].stock.fish,0)
 assert.deepEqual((await api('/admin/api/players',headers)).players.map(p=>p.name),['Wolke'])
})
