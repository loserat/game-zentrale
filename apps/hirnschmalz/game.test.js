'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const {generateKeyPairSync}=require('node:crypto')
const Game=require('./game')
const create=require('./server')
const fresh=(input={},time=100)=>Game.fresh(['A','B'],Game.settings(input),time)
const play=(g,seat,index,now)=>Game.play(g,seat,{type:index==null?'ready':'answer',run:g.run,step:g.moves,index},now)

test('Hirnschmalz: zehn Aufgaben auf allen drei Stufen',()=>{
 for(const id of Game.ids)for(let l=0;l<3;l++)for(let n=0;n<40;n++){
  const q=Game.puzzle(id,l),v=q.options[q.correct]
  assert.notEqual(v,undefined)
  assert.equal(q.options.filter(x=>x===v).length,1)
  if(id==='place')assert.equal(q.preview[q.correct],q.target)
  if(id==='missing'){
   assert.ok(q.preview.includes(v)&&!q.tiles.includes(v))
   assert.deepEqual(q.options.filter(x=>q.preview.includes(x)),[v])
  }
  if(id==='ink')assert.equal(v,['Rot','Blau','Grün','Lila','Orange','Pink'][q.ink])
  if(id==='flash')assert.equal(v,'⚡')
  if(id==='math'){
   const [a,op,b]=q.target.split(' ')
   assert.equal(v,op==='+'?+a+ +b:op==='×'?a*b:a-b)
  }
  if(id==='pattern')assert.equal(v,q.tiles[q.tiles.length/2])
  if(id==='train'){
   const [a,b,c]=q.tiles.slice(-3)
   assert.equal(v,c+(c-b)+(c-b)-(b-a))
  }
 }
 for(const r of [{level:3},{types:[]},{types:['bogus']},{length:4},{limit:-1},{mode:'xyz'},{lives:0}])assert.throws(()=>Game.settings(r))
})
test('Tagesmix folgt dem Berliner Kalendertag und enthält jede Kategorie einmal',()=>{
 const t=Date.parse('2026-03-29T11:00:00Z')
 const a=fresh({mode:'daily'},t),b=fresh({mode:'daily',types:['flash'],level:0},t+3600000)
 assert.equal(new Set(a.order.map(id=>Math.floor(Game.ids.indexOf(id)/2))).size,5)
 assert.equal(Game.day(Date.parse('2026-03-29T22:00Z')),a.day+1)
 for(let i=0;i<5;i++){
  for(const g of [a,b])play(g,0,null,t)
  assert.deepEqual(a.q,b.q)
  for(const g of [a,b])play(g,0,g.q.correct,g.go+200)
 }
 assert.equal(a.correct[0],5)
 assert.ok(a.done)
})
test('Duell wartet auf beide und verbirgt Lösungen und Antworten bis zur Auswertung',()=>{
 const g=fresh({mode:'duel',types:['place'],limit:5})
 play(g,0,null,0)
 assert.equal(g.phase,'ready')
 play(g,1,null,10)
 assert.equal(Game.view(g,0,g.begin).question,undefined)
 assert.throws(()=>play(g,0,0,g.go-1))
 const v=Game.view(g,1,g.go+1)
 assert.equal(v.preview,undefined)
 assert.equal(v.question.correct,undefined)
 assert.equal(v.solution,undefined)
 assert.deepEqual(Game.view(g,0,g.go+1).question,v.question)
 play(g,1,g.q.correct,g.go+100)
 assert.deepEqual(Game.view(g,0,g.go+101).history,[])
 assert.throws(()=>play(g,1,1,g.go+120))
 assert.equal(Game.settle(g,g.end),true)
 assert.equal(g.moves,1)
 assert.equal(g.history[0].answers[0].index,-1)
 assert.equal(Game.settle(g,g.end+1),false)
 assert.equal(Game.view(g,1,g.end).solution,g.q.correct)
})
test('Best of 5, Bot, Marathon, Team und Training ohne Uhr',()=>{
 for(const mode of ['five','bot','marathon','team','free']){
  const g=fresh({mode,limit:0,lives:1,length:5,adaptive:true})
  for(let n=0;!g.done&&n<6;n++){
   play(g,0,null,n*20000)
   if(!g.solo&&mode!=='bot')play(g,1,null,n*20000)
   const good=g.q.correct,bad=(good+1)%g.q.options.length
   play(g,0,mode==='marathon'?bad:good,g.go+10)
   if(mode==='bot')Game.settle(g,g.go+5000)
   else if(!g.solo)play(g,1,bad,g.go+50)
  }
  assert.ok(g.done)
  assert.equal(g.moves,mode==='five'?3:mode==='marathon'?1:5)
  if(mode==='five')assert.equal(g.winner,0)
  if(mode==='free'){assert.equal(g.level,2);assert.equal(g.end,0)}
  if(mode==='team')assert.equal(g.winner,null)
 }
})
test('Offene Tische, zwei Plätze, Neustart, Futterkonto und Revanche',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/hirntest-')
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 fs.writeFileSync(dir+'/.pony-hirn.pub',publicKey.export({format:'pem',type:'spki'}))
 const market=require('../pets/markt')(dir)
 let server,base,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function boot(){
  server=create(dir,'local-test-password')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 await boot()
 t.after(async()=>{market.close();await stop();fs.rmSync(dir,{recursive:true})})
 const api=async(body,status=200)=>{
  const response=await fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  assert.equal(response.status,status)
  return {...await response.json(),cookie:response.headers.get('set-cookie')}
 }
 const open=async()=>await (await fetch(base+'/open-tables')).json()
 const a=await api({op:'create',name:'A',rules:{mode:'duel',types:['math'],length:5}})
 const {code}=a
 assert.deepEqual(await open(),[{code,host:'A'}])
 const b=await api({op:'join',name:'B',code})
 assert.deepEqual(await open(),[])
 await api({op:'join',name:'C',code},409)
 await api({op:'sync',code,token:null},403)
 const run=a.game.run
 const send=(p,op,action)=>api({code,token:p.token,op,action,run})
 let end
 for(let step=0;step<5;step++){
  await Promise.all([a,b].map(p=>send(p,'move',{type:'ready',step,run})))
  now+=2000
  const g=(await send(a,'sync')).game
  if(step===1){await stop();await boot();assert.deepEqual((await send(b,'sync')).game,g)}
  const correct=JSON.parse(fs.readFileSync(dir+'/duell-'+code+'.json')).game.q.correct
  await Promise.all([a,b].map((p,i)=>send(p,'move',{type:'answer',index:(correct+i)%4,step,run})))
  end=await send(a,'sync')
 }
 assert.equal(end.game.winner,0)
 const collect=()=>market.account(market.collect({headers:{cookie:end.cookie,'x-basket':'1'.repeat(48)}},{setHeader(){}}))
 assert.equal(collect().balance,10)
 assert.equal(collect().balance,10)
 await send(b,'again')
 const next=await send(a,'again')
 assert.notEqual(next.game.run,run)
 assert.equal(next.game.moves,0)
})
test('Tagesbonus nur einmal, Serien nach 7 und 30 Tagen, Rekord und Tageslimit',t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/hirnbonus-')
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 fs.writeFileSync(dir+'/.pony-hirn.pub',publicKey.export({format:'pem',type:'spki'}))
 const market=require('../pets/markt')(dir)
 t.after(()=>{market.close();fs.rmSync(dir,{recursive:true})})
 const issue=require('../../shared/food')(dir,'hirn')
 let now=Date.parse('2026-03-20T11:00:00Z')
 t.mock.method(Date,'now',()=>now)
 function settle(id,raw=100){
  let cookie
  issue({setHeader:(_,v)=>{cookie=v}},id,0,{rounds:1,solo:1,pairs:Game.day(now),raw})
  const owner=market.collect({headers:{cookie,'x-basket':'b'.repeat(48)}},{setHeader(){}})
  return market.account(owner).balance
 }
 assert.equal(settle('one'),10)
 assert.equal(settle('one'),10)
 assert.equal(settle('two',120),17)
 let expected=17
 for(let day=2;day<=30;day++){
  now+=86400000
  expected+=10+(day%7===0?25:day===30?100:0)+((day+1)%10===0?5:0)
  assert.equal(settle('day'+day),expected)
 }
 const r=market.settings().rates.hirn
 market.settings({game:'hirn',rule:{...r,cap:111},version:0})
 assert.equal(settle('cap'),expected+1)
 assert.equal(settle('cap2'),expected+1)
})
