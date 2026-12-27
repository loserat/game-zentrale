'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const Bruno=require('./app/bruno')
const card=(color,rank)=>({color,rank})
const play=(index,extra={})=>({type:'play',index,...extra})
const draw={type:'draw'}
function setup(hand,deck=[]){
 const base=Bruno.fresh(['Mia','Finn'])
 return {...base,hands:[hand,[card(2,7)]],deck,pile:[card(1,5)],color:1}
}
test('Bruno · Farbe, Zahl, Doppel und ungültige Kombinationen',()=>{
 const g=setup([card(0,5),card(1,4),card(2,4),card(3,8)])
 for(const action of [draw,play('0'),play(-1),play(4),play(2),play(1,{pair:1}),play(0,{pair:3}),play(2,{pair:1}),play(1,{pair:19}),{type:'drop'}]){
  assert.throws(()=>Bruno.move(g,action))
 }
 const next=Bruno.move(g,play(1,{pair:2}))
 assert.equal(next.color,2)
 assert.equal(next.turn,1)
 assert.deepEqual(next.hands[0],[card(0,5),card(3,8)])
 assert.equal(g.hands[0].length,4)
 assert.equal(Bruno.move(g,play(0)).color,0)
 const win=Bruno.move(setup([card(1,8),card(0,8)]),play(0,{pair:1}))
 assert.ok(win.done&&win.winner===0)
 assert.throws(()=>Bruno.move(win,draw))
})
test('Bruno · Tatze, Naschpause, Wunschfarbe, Nachziehen und neuer Stapel',()=>{
 let g=setup([card(1,'paw'),card(2,'paw'),card(null,'wild')])
 g=Bruno.move(g,play(0))
 assert.equal(g.turn,0)
 assert.throws(()=>Bruno.move(g,play(0,{pair:1})))
 g=Bruno.move(g,play(0))
 assert.equal(g.color,2)
 for(const color of [undefined,null,4,-1,'1'])assert.throws(()=>Bruno.move(g,play(0,{color})))
 assert.equal(Bruno.move(g,play(0,{color:3})).color,3)
 const snack=setup([card(1,'snack'),card(3,4)],[card(2,8)])
 const next=Bruno.move(snack,play(0))
 assert.equal(next.hands[1].length,3)
 assert.equal(next.turn,1)
 assert.equal(next.pile.length,1)
 assert.equal(next.pile[0].rank,'snack')
 const wait=setup([card(0,1)],[card(3,8)])
 assert.equal(Bruno.move(wait,draw).turn,1)
 wait.deck.push(card(0,5))
 assert.equal(Bruno.move(wait,draw).turn,0)
 const empty=setup([card(0,1)])
 assert.equal(Bruno.move(Bruno.move(empty,draw),draw).done,true)
})
test('Bruno · 100 komplette Duelle mit verdeckten Händen und genau 84 Karten',()=>{
 for(let i=0;i<100;i++){
  let g=Bruno.fresh(['A','B'],i%2)
  assert.ok(Number.isInteger(g.pile[0].rank))
  while(!g.done){
   assert.ok(g.moves<800)
   const v=Bruno.view(g,g.turn)
   assert.ok(!('deck' in v||'pile' in v||'hands' in v))
   assert.deepEqual(v.hand,g.hands[g.turn])
   assert.deepEqual(Bruno.view(g).hand,[])
   g=Bruno.move(g,Bruno.bot(v))
   assert.equal(g.deck.length+g.pile.length+g.hands.flat().length,84)
  }
  assert.equal(g.hands[g.winner].length,0)
 }
})
test('Bruno · getrennte Plätze, Admin, Serverneustart, Bot, Revanche und Gutschrift',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/bruno-')
 const password='test-bruno-secret-123'
 fs.writeFileSync(dir+'/password',password)
 const {privateKey}=require('node:crypto').generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 let server,base,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function start(){
  server=create('bruno',dir,dir+'/password')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 await start()
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 async function api(body,status=200,path='/table',token=''){
  const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)})
  assert.equal(r.status,status)
  const data=await r.json()
  assert.doesNotMatch(JSON.stringify(data),/"(hands|deck|pile|index|pair)":/)
  return {...data,cookie:r.headers.get('set-cookie')}
 }
 await api({op:'create',name:'Mia',rules:{size:-1}},400)
 const options={size:8,draw:'until',snack:'stack',doubles:false,level:'smart'}
 const p=await api({op:'create',name:'Mia',rules:options})
 const q=await api({op:'join',code:p.code,name:'Finn',rules:{size:4}})
 assert.deepEqual(q.game.rules,options)
 const send=(player,op,rev,action,status)=>api({op,code:player.code,token:player.token,rev,action},status)
 const initial=await send(p,'sync')
 assert.equal(initial.game.hand.length,8)
 assert.equal(q.game.hand.length,8)
 assert.deepEqual(initial.game.hand,p.game.hand)
 const action=Bruno.bot(initial.game)
 await send(p,'move',p.rev,action,409)
 await send(q,'move',q.rev,action,403)
 await send(p,'move',q.rev,play(1000),400)
 const next=await send(p,'move',q.rev,action)
 await stop()
 await start()
 assert.deepEqual((await send(p,'sync')).game,next.game)
 const {token}=await api({password},200,'/admin/api/login')
 const report=await api(null,200,'/admin/api/tables',token)
 assert.deepEqual(report.detail.game.hand,[])
 assert.deepEqual(report.detail.events.map(({at,...event})=>event),[next.game.last])
 assert.ok(!JSON.stringify(report).includes(p.token))
 let state=next
 while(!state.game.done){
  const who=[p,q][state.game.turn]
  const current=await send(who,'sync')
  state=await send(who,'move',current.rev,Bruno.bot(current.game))
  assert.ok(state.game.moves<800)
 }
 assert.match(state.cookie,/=bruno\.[a-f0-9]+\.30\./)
 assert.match(state.cookie,/\.v2_1_1_0_0_0_0\./)
 assert.match((await send([p,q][1-state.seat],'sync')).cookie,/\.10\./)
 await send(p,'again',state.rev)
 const rematch=await send(q,'again',state.rev)
 assert.equal(rematch.game.turn,1)
 assert.deepEqual(rematch.game.counts,[8,8])
 assert.deepEqual(rematch.game.rules,options)
 assert.equal(rematch.results.length,1)
 const bot=await api({op:'create',name:'Lou',bot:true})
 state=bot
 while(!state.game.done){
  if(state.game.turn===1){
   now+=1000
   state=await send(bot,'sync')
  }else state=await send(bot,'move',state.rev,Bruno.bot(state.game))
  assert.ok(state.game.moves<800)
 }
 assert.equal((await send(bot,'again',state.rev)).game.turn,1)
})

test('Bruno · Startkarten, verbotene Doppel und beide Nachziehvarianten',()=>{
 for(const size of Bruno.choices.size){
  const g=Bruno.fresh(['A','B'],0,undefined,{size})
  assert.deepEqual(g.hands.map(h=>h.length),[size,size])
  assert.equal(g.deck.length,83-2*size)
 }
 for(const invalid of [{size:99},{snack:'x'},{doubles:1},{draw:true},{level:'?'}])assert.throws(()=>Bruno.settings(invalid))
 const g=setup([card(1,4),card(2,4)])
 g.rules.doubles=false
 assert.throws(()=>Bruno.move(g,play(0,{pair:1})))
 assert.equal(Bruno.bot(Bruno.view(g,0)).pair,undefined)
 const h=setup([card(0,8)],[card(1,7),card(0,2)])
 h.rules.draw='until'
 const next=Bruno.move(h,draw)
 assert.equal(next.last.count,2)
 assert.equal(next.turn,0)
 h.rules.draw='pass'
 h.deck.pop()
 assert.equal(Bruno.move(h,draw).turn,1)
 delete h.rules
 delete h.debt
 assert.deepEqual(Bruno.view(h,0).rules,Bruno.defaults)
 assert.equal(Bruno.move(h,draw).turn,0)
})
test('Bruno · +2 stapeln, annehmen, aussetzen und mit +2 gewinnen',()=>{
 const g=setup([card(1,'snack'),card(2,6)],[card(0,3),card(0,4),card(1,1),card(2,1)])
 g.hands[1]=[card(0,'snack'),card(1,6),card(null,'wild')]
 g.rules.snack='skip'
 const skip=Bruno.move(g,play(0))
 assert.equal(skip.turn,0)
 assert.equal(skip.hands[1].length,5)
 g.rules.snack='stack'
 const two=Bruno.move(g,play(0))
 assert.equal(two.debt,2)
 for(const i of [1,2])assert.throws(()=>Bruno.move(two,play(i,{color:1})))
 const pay=Bruno.move(two,draw)
 assert.equal(pay.last.count,2)
 assert.equal(pay.turn,0)
 assert.equal(pay.debt,0)
 const four=Bruno.move(two,Bruno.bot(Bruno.view(two,1)))
 assert.equal(four.debt,4)
 assert.equal(Bruno.move(four,draw).last.count,4)
 two.hands[1].length=1
 const win=Bruno.move(two,play(0))
 assert.equal(win.winner,1)
 assert.equal(win.debt,0)
 assert.equal(win.hands[0].length,5)
})
test('Bruno · alle Kombinationen der Hausregeln und Momo-Stufen spielen bis zum Ende',()=>{
 let seed=5
 const pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n)
 const {draw,snack,doubles,level}=Bruno.choices
 for(const d of draw)for(const s of snack)for(const b of doubles)for(const l of level){
  const rules={size:10,draw:d,snack:s,doubles:b,level:l}
  let g=Bruno.fresh(['A','B'],0,pick,rules)
  while(!g.done){
   assert.ok(g.moves<1500,JSON.stringify(rules))
   const v=Bruno.view(g,g.turn)
   g=Bruno.move(g,Bruno.bot(v,pick),pick)
   assert.equal(g.hands.flat().length+g.deck.length+g.pile.length,84)
  }
  assert.equal(g.debt,0)
 }
})

test('Bruno · ein früherer Tisch bleibt mit beiden Plätzen und Originalregeln spielbar',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/bruno-old-')
 const game=setup([card(1,4),card(0,4)])
 delete game.rules
 delete game.debt
 const code='ABCDEF',tokens=['first','second']
 const file=dir+'/duell-'+code+'.json'
 const original=JSON.stringify({game,tokens,rev:7,created:Date.now(),updated:Date.now(),again:[]})
 fs.writeFileSync(file,original)
 const server=create('bruno',dir,null)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve))
  fs.rmSync(dir,{recursive:true})
 })
 async function call(seat,op,rev,action){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/table',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({op,code,token:tokens[seat],rev,action})})
  assert.equal(r.status,200)
  return r.json()
 }
 for(const seat of [0,1]){
  const state=await call(seat,'sync')
  assert.deepEqual(state.game.hand,game.hands[seat])
  assert.deepEqual(state.game.rules,Bruno.defaults)
 }
 assert.equal(fs.readFileSync(file,'utf8'),original)
 const finish=await call(0,'move',7,play(0,{pair:1}))
 assert.equal(finish.game.winner,0)
 await call(0,'again',8)
 const again=await call(1,'again',8)
 assert.deepEqual(again.game.rules,Bruno.defaults)
 assert.deepEqual(again.game.counts,[6,6])
})
