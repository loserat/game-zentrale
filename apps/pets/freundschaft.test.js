'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const {adopt,view,care}=require('./pflege')
const input={name:'Luna',coat:'rose',action:'adopt'}
const day=86400000
const start=Date.parse('2026-03-26T14:00:00Z')
function doCare(p,at,...actions){
 for(const action of actions){
  const res=care(p,{action},at)
  assert.equal(res.text,undefined)
  p=res.p
 }
 return p
}
test('Berliner Pflegetage, Sommerzeit, Serienbonus, Rekord und verpasste Tage',()=>{
 let p=adopt(input,start)
 for(let i=0;i<8;i++){
  const now=start+i*day
  p=doCare(p,now,'nap')
  p=doCare(p,now+60000,'pet','apple','play','pet')
  const s=view(p,now+60000)
  assert.equal(s.daily.streak,i+1)
  assert.equal(s.daily.best,i+1)
  assert.equal(s.bonus,[2,2,5,5,5,5,10,10][i])
  assert.equal(s.bond,(i+1)*7)
 }
 const end=start+7*day
 assert.equal(view(p,end+day).daily.streak,8)
 const missed=view(p,end+2*day)
 assert.equal(missed.daily.streak,0)
 assert.equal(missed.daily.best,8)
 assert.equal(missed.bond,56)
 assert.equal(view(p,end+3*day).bond,54)
 const edited=care(p,{...input,action:'edit'},end+3*day).p
 assert.equal(view(edited,end+4*day).bond,52)
 assert.equal(view(p,end+400*day).bond,0)
 assert.equal(p.bond,56)
 const resumed=doCare(edited,end+4*day,'nap')
 const reset=doCare(resumed,end+4*day+60000,'apple','play','pet')
 assert.equal(reset.daily.streak,1)
 assert.equal(reset.daily.best,8)
 assert.equal(reset.bond,58)
 for(const midnight of ['2026-03-28T23:00:00Z','2026-03-29T22:00:00Z','2026-10-25T23:00:00Z']){
  const at=Date.parse(midnight)
  const before=doCare(adopt(input,at-1),at-1,'pet')
  assert.deepEqual(view(before,at).daily.tasks,[])
 }
})
test('Alte Herzen bleiben, erfolglose Pflege zählt nicht und Herzen sind täglich begrenzt',()=>{
 const old={...adopt(input,start),bond:97}
 delete old.daily
 delete old.lessons
 const at=start+90*day
 assert.equal(view(old,at).bond,97)
 assert.ok(care(old,{action:'play'},at).text)
 assert.ok(care(old,{action:'carrot'},at).text)
 const p=doCare(old,at,...Array(25).fill('pet'))
 assert.equal(p.bond,109)
 assert.deepEqual(p.daily.tasks,['pet'])
 assert.equal(p.daily.hearts,12)
 assert.equal(doCare(p,at+day,'pet').bond,110)
})
test('Freigaben, Energie, alle drei dauerhaften Trickeffekte und Stufenverlust',()=>{
 let p=adopt(input,start)
 const train=skill=>care(p,{action:'train',skill},p.at)
 assert.throws(()=>train('__proto__'))
 assert.ok(train('bow').text)
 assert.ok(care(p,{action:'show',skill:'wave'},start).text)
 p=doCare(p,start,...Array(12).fill('pet'))
 assert.equal(care({...p,joy:0},{action:'pet'},start).p.joy,13)
 p.bond=36
 for(const skill of ['wave','bow','dance']){
  for(let i=0;i<3;i++)p=train(skill).p
  assert.ok(train(skill).text)
  assert.equal(care(p,{action:'show',skill},start).p.energy,p.energy)
 }
 assert.equal(p.energy,39)
 const later=view(p,start+30*day)
 assert.equal(later.level,1)
 assert.equal(care(later,{action:'show',skill:'dance'},later.at).text,undefined)
 const s=doCare({...later,energy:10},later.at,'pet','apple','play')
 assert.equal(s.joy,16+4+18)
 assert.equal(s.food,24-9)
 assert.equal(s.energy,0)
})
test('Gemeinsame Pflege zahlt je Tier und je Konto pro Tierart nur einmal, auch nach Neustart',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/pflegetest-')
 let server,base,now=start
 t.mock.method(Date,'now',()=>now)
 async function boot(){
  server=create(dir,'test-password-1234')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 await boot()
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 async function api(action,id='a',basket='1',cat=false){
  const body=action==='adopt'?{...input,coat:cat?'tiger':'rose'}:{action,bonus:500,skill:'wave'}
  const headers={'Content-Type':'application/json',[cat?'X-Cat':'X-Pony']:id.repeat(48)}
  if(basket)headers['X-Basket']=basket.repeat(48)
  const response=await fetch(base+(cat?'/pony/kotzi':'/pony'),{headers,method:action?'POST':'GET',body:action?JSON.stringify(body):undefined})
  assert.equal(response.status,200)
  return response.json()
 }
 await api('adopt')
 assert.equal((await api('claim')).wallet.balance,0)
 await api('train')
 await api('apple')
 await api('pet')
 await Promise.all([api('play'),api('play')])
 assert.equal((await api('claim')).wallet.balance,2)
 assert.equal((await api('claim','a','2')).pony.reward,'shared')
 assert.equal((await api(null,'a','2')).wallet.balance,0)
 for(const act of ['adopt','apple','play','pet'])await api(act,'b')
 assert.equal((await api(null,'b')).pony.reward,'limit')
 for(const act of ['adopt','kibble','play','pet'])await api(act,'a','1',true)
 await stop()
 await boot()
 const saved=await api()
 assert.equal(saved.wallet.byGame.pflege,4)
 assert.equal(saved.pony.lessons.wave,1)
 assert.equal(saved.pony.daily.streak,1)
 assert.equal((await api('claim')).wallet.balance,4)
 now+=day
 for(const act of ['pet','apple','play'])await api(act,'a',null)
 assert.equal((await api()).pony.reward,'pending')
 await Promise.all([api('claim'),api('claim')])
 assert.equal((await api()).wallet.balance,6)
})
