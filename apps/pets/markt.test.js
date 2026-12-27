'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const {generateKeyPairSync,sign,randomBytes}=require('node:crypto')
const create=require('./server')
const key=()=>randomBytes(24).toString('hex')
test('Futterpunkte, zwei Handys, gemeinsame Vorräte und dauerhafte Käufe',async t=>{
 const root=fs.mkdtempSync(os.tmpdir()+'/markt-')
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(root+'/.pony-alien.pub',publicKey.export({format:'pem',type:'spki'}))
 const source='a'.repeat(32)
 function receipt(amount){
  const value='alien.'+source+'.'+amount
  return 'pony_'+source+'='+value+'.'+sign(null,Buffer.from(value),privateKey).toString('base64url')
 }
 let server,url
 async function start(){
  server=create(root,'password-only-for-test')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port+'/pony'
 }
 await start()
 t.after(async()=>{await new Promise(r=>server.close(r));fs.rmSync(root,{recursive:true})})
 const first=key(),second=key(),pony=key()
 const api=async(body=null,basket=first,cookie='',id=pony)=>{
  const response=await fetch(url,{headers:{'X-Pony':id,'X-Basket':basket,Cookie:cookie,'Content-Type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
  return {status:response.status,...await response.json()}
 }
 const adopt={action:'adopt',name:'Wolke',coat:'rose'}
 const initial=await api(adopt,first,receipt(30))
 assert.equal(initial.wallet.balance,30)
 assert.equal((await api(null,first,receipt(30))).wallet.balance,30)
 assert.equal((await api(null,second,receipt(30))).wallet.balance,0)
 assert.equal((await api(null,second,receipt(30).replace('.30.','.60.'))).wallet.balance,0)
 assert.equal((await api({action:'carrot'})).pony.feeds,0)
 const order={action:'buy',food:'carrot',order:key()}
 assert.equal((await api(order,second)).status,409)
 await Promise.all([api(order),api(order)])
 const saved=await api()
 assert.equal(saved.wallet.balance,20)
 assert.equal(saved.pony.stock.carrot,1)
 assert.equal((await api({action:'buy',food:'cucumber',order:key()})).wallet.balance,5)
 assert.equal((await api({...order,order:key()})).status,409)
 assert.equal((await api(adopt,first,'',key())).pony.stock.carrot,0)
 await api({action:'nap'})
 assert.equal((await api({action:'cucumber'})).pony.stock.cucumber,1)
 await api({action:'wake'})
 await new Promise(resolve=>server.close(resolve))
 await start()
 assert.equal((await api()).wallet.balance,5)
 assert.equal((await api(null,second)).pony.stock.cucumber,1)
 await Promise.all([api({action:'carrot'},second),api({action:'carrot'})])
 assert.equal((await api()).pony.feeds,1)
 assert.equal((await api({action:'cucumber'})).pony.food,94)
 assert.equal((await api()).pony.stock.cucumber,0)
 await api({action:'hay'})
 const extra=await api({...order,order:key()},first,receipt(50))
 assert.equal(extra.wallet.balance,15)
 assert.equal((await api({action:'carrot'})).pony.stock.carrot,1)
 assert.equal((await api(null,first,receipt(30))).wallet.balance,15)
})
