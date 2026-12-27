'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const Pairs=require('./app/paare')
const flip=index=>({type:'flip',index})

test('Paaradies · alle Größen und Motive haben genau zwei Exemplare je Paar',()=>{
 for(const size of Pairs.sizes)for(const theme of Pairs.choices.theme){
  const g=Pairs.fresh(['A','B'],0,{size,theme})
  assert.equal(size%Pairs.columns[Pairs.sizes.indexOf(size)],0)
  assert.equal(g.cards.length,size)
  assert.equal(new Set(g.cards).size,size/2)
  for(const face of new Set(g.cards))assert.equal(g.cards.filter(x=>x===face).length,2)
  assert.ok(Pairs.view(g).faces.every(x=>x===null))
 }
 for(const bad of [{size:7},{size:'8'},{theme:'x'},{extra:1},{preview:1},{level:'bot'},{delay:-1},null])assert.throws(()=>Pairs.settings(bad))
})
test('Paaradies · Vorschau, verdeckte Felder, Wartezeit und feste Zugfolge',()=>{
 let g=Pairs.fresh(['A','B'],0,{size:6,extra:false,preview:5,delay:1800})
 g.cards=['a','a','b','b','c','c']
 Pairs.start(g,1000)
 assert.deepEqual(Pairs.view(g,1000).faces,g.cards)
 assert.ok(Pairs.view(g,1000,true).faces.every(x=>x===null))
 assert.throws(()=>Pairs.move(g,flip(0),1001))
 assert.equal(Pairs.settle(g,5999),false)
 assert.equal(Pairs.settle(g,6000),true)
 for(const i of [6,-1,'1',null,2.5])assert.throws(()=>Pairs.move(g,flip(i),6001))
 g=Pairs.move(g,flip(0),6100)
 assert.throws(()=>Pairs.move(g,flip(0),6200))
 g=Pairs.move(g,flip(2),6201)
 assert.equal(g.turn,1)
 assert.equal(g.moves,1)
 assert.throws(()=>Pairs.move(g,flip(3),6300))
 assert.ok(Pairs.settle(g,8100))
 for(const i of [0,1])g=Pairs.move(g,flip(i),8200)
 assert.equal(g.turn,0)
 assert.throws(()=>Pairs.move(g,flip(0),8250))
 assert.deepEqual(g.scores,[0,1])
 for(const i of [2,3,4,5])g=Pairs.move(g,flip(i),8300)
 assert.equal(g.done,true)
 assert.equal(g.winner,1)
 assert.throws(()=>Pairs.move(g,flip(0),8500))
})
test('Paaradies · Pico behält das letzte Fehlpaar bis zur zweiten Karte im Gedächtnis',()=>{
 let g=Pairs.fresh(['A','Pico'],0,{size:6,level:'easy'})
 g.cards=['a','b','a','b','c','c']
 for(const i of [0,1])g=Pairs.move(g,flip(i),1000)
 Pairs.settle(g,3000)
 g=Pairs.move(g,flip(2),3100)
 assert.deepEqual(Pairs.bot(g,()=>0),flip(0))
})
test('Paaradies · Pico kennt nur Gesehenes und jede Stufe kann eine große Runde beenden',()=>{
 let seed=5
 const pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n)
 for(const level of Pairs.choices.level){
  let g=Pairs.fresh(['A','B'],0,{size:64,level},false,pick)
  let now=1000
  while(!g.done){
   Pairs.settle(g,now)
   const visible=new Set([...g.memory,...g.open])
   const restricted={...g,cards:new Proxy(g.cards,{get(target,key){
    assert.ok(visible.has(Number(key)))
    return target[key]
   }})}
   const action=Pairs.bot(restricted,pick)
   g=Pairs.move(g,action,now)
   now+=6000
   assert.ok(g.moves<5000)
  }
  assert.equal(g.scores[0]+g.scores[1],32)
 }
})
test('Paaradies · gespeicherte Solorunde, Futterbeleg, Revanche und Bot',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/paare-')
 const {privateKey}=require('node:crypto').generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 let server,base,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function start(){
  server=create('paare',dir,null)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 await start()
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 async function api(op,body,status=200){
  const res=await fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...body})})
  assert.equal(res.status,status)
  const data=await res.json()
  assert.doesNotMatch(JSON.stringify(data),/"(cards|memory|tokens)":/)
  return {...data,cookie:res.headers.get('set-cookie')}
 }
 await api('create',{name:'Test',rules:{size:42}},400)
 const rules={size:6,theme:'numbers',preview:5}
 const solo=await api('create',{name:'Test',rules,solo:true})
 const {code,token}=solo
 assert.deepEqual(await (await fetch(base+'/open-tables')).json(),[])
 await api('join',{name:'Fremd',code},409)
 const faces=solo.game.faces
 now+=5100
 let state=await api('sync',{code,token})
 assert.ok(state.game.faces.every(f=>f===null))
 const move=index=>api('move',{code,token,rev:state.rev,action:flip(index)})
 for(const face of new Set(faces)){
  state=await move(faces.indexOf(face))
  await stop()
  await start()
  assert.deepEqual((await api('sync',{code,token})).game,state.game)
  state=await move(faces.lastIndexOf(face))
 }
 assert.ok(state.game.done)
 assert.match(state.cookie,/=paare\.[a-f0-9]+\.3\./)
 assert.match(state.cookie,/\.v2_1_0_0_1_3_0\./)
 const next=await api('again',{code,token,rev:state.rev})
 assert.equal(next.cookie,state.cookie)
 assert.equal(next.game.turn,0)
 assert.equal(next.game.rules.size,6)
 assert.equal(next.game.preview,true)
 assert.equal(next.game.moves,0)
 const bot=await api('create',{name:'Test',rules:{size:6},bot:true})
 const auth={code:bot.code,token:bot.token}
 const cards=JSON.parse(fs.readFileSync(dir+'/duell-'+bot.code+'.json')).game.cards
 const first=await api('move',{...auth,rev:bot.rev,action:flip(0)})
 await api('move',{...auth,rev:first.rev,action:flip(cards.findIndex(c=>c!==cards[0]))})
 now+=5000
 const settled=await api('sync',auth)
 assert.equal(settled.game.turn,1)
 now+=1000
 assert.equal((await api('sync',auth)).game.open.length,1)
})
