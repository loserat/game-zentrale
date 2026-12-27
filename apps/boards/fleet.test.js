'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const {generateKeyPairSync}=require('node:crypto')
const Fleet=require('./app/fleet')
const Duel=require('./app/rules')
const server=require('./server')
const a=[[0,1,2,3],[16,17,18],[32,33,34],[48,49]]
const b=a.map(line=>line.map(i=>i+4))
const fire=index=>({type:'fire',index})

test('Flottenfunk · gerade Schiffe, Grenzen, Abstand und zufällige Aufstellungen',()=>{
 assert.ok(Fleet.valid(a)&&Fleet.valid(b))
 for(const first of [[6,7,8,9],[0,9,18,27],[0,1,2,2],[0,1,2],[8,9,10,11],[11,12,13,14],[-1,0,1,2],[0,1,2,'3'],null]){
  assert.equal(Fleet.valid([first,...a.slice(1)]),false)
 }
 for(let i=0;i<100;i++)assert.ok(Fleet.valid(Fleet.random()))
})

test('Flottenfunk · Bot beendet Partien nur anhand der bereits bekannten Schüsse',()=>{
 for(let n=0;n<30;n++){
  let g=Duel.fresh('flotte',['A','B'])
  g.fleets=[Fleet.random(),Fleet.random()]
  while(!g.done){
   assert.ok(g.moves<128)
   g=Fleet.move(g,Fleet.target(g.shots[g.turn],count=>Math.floor(count*Math.random())))
  }
  assert.equal(Duel.score(g,g.winner),4)
  assert.throws(()=>Fleet.move(g,fire(1)))
 }
})

test('Flottenfunk · zwei Plätze, Sichtschutz, Fortsetzen, Futter und Revanche',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/flotte-'),password='fixture-fleet-password'
 fs.writeFileSync(dir+'/pw',password)
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 fs.writeFileSync(dir+'/.pony-flotte.pub',publicKey.export({format:'pem',type:'spki'}))
 let s,base,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function start(){
  s=server('flotte',dir,dir+'/pw')
  await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+s.address().port
 }
 const stop=()=>new Promise(resolve=>s.close(resolve))
 await start()
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 async function api(body,status=200,path='/table',token=''){
  const r=await fetch(base+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)})
  assert.equal(r.status,status)
  const data=await r.json()
  assert.ok(!JSON.stringify(data).includes('"fleets"'))
  return {...data,cookie:r.headers.get('set-cookie')}
 }
 const p=await api({op:'create',name:'Mia'})
 const q=await api({op:'join',code:p.code,name:'Sam'})
 const send=(player,rev,op,extra={},status)=>api({code:player.code,token:player.token,rev,op,...extra},status)
 const move=(player,rev,index,status)=>send(player,rev,'move',{action:fire(index)},status)
 await move(p,2,0,400)
 await send(p,2,'place',{fleet:[...a,b]},400)
 const state=await send(p,2,'place',{fleet:a})
 assert.deepEqual(state.game.own,a)
 assert.equal((await send(q,2,'sync')).game.own,null)
 const ready=await send(q,2,'place',{fleet:b})
 assert.deepEqual(ready.game.own,b)
 await send(p,4,'place',{fleet:b},409)
 await move(q,4,0,403)
 await move(p,3,0,409)
 for(const i of [64,-1,2.1,'2',null])await move(p,4,i,400)
 const first=await move(p,4,4)
 assert.deepEqual(first.game.last,{seat:0,index:4,hit:true,sunk:null})
 await stop()
 await start()
 assert.deepEqual((await send(p,5,'sync')).game,first.game)
 const auth=await api({password},200,'/admin/api/login')
 const report=await api(null,200,'/admin/api/tables',auth.token)
 assert.equal(report.detail.game.own,null)
 assert.deepEqual(report.detail.game.deployed,[true,true])
 assert.ok(!JSON.stringify(report).includes(p.token))
 let rev=5,end
 const misses=Fleet.cells.filter(i=>!a.flat().includes(i))
 for(const i of b.flat().slice(1)){
  await move(q,rev++,misses.shift())
  await move(p,rev,4,400)
  end=await move(p,rev++,i)
  if(i===7)assert.deepEqual(end.game.last.sunk,b[0])
 }
 assert.equal(end.game.winner,0)
 assert.match(end.cookie,/=flotte\.[a-f0-9]+\.30\./)
 assert.match((await send(q,rev,'sync')).cookie,/\.10\./)
 const market=require('../pets/markt')(dir)
 const collect=()=>market.collect({headers:{cookie:end.cookie,'x-basket':'e'.repeat(48)}},{setHeader(){}})
 assert.equal(market.account(collect()).byGame.flotte,30)
 assert.equal(market.account(collect()).balance,30)
 assert.deepEqual(market.account(collect()).played.flotte,{rounds:1,extra:0})
 market.close()
 await send(q,rev,'again')
 const next=await send(p,rev,'again')
 assert.deepEqual(next.game.deployed,[false,false])
 assert.equal(next.game.turn,1)
 assert.equal(next.results[0].winner,0)
 const bot=await api({op:'create',name:'Mia',bot:true})
 assert.deepEqual(bot.game.deployed,[false,true])
 let turn=await send(bot,bot.rev,'place',{fleet:a})
 while(!turn.game.done){
  if(turn.game.turn===0)turn=await move(bot,turn.rev,turn.game.shots[0].length)
  else{now+=1000;turn=await send(bot,turn.rev,'sync')}
 }
 const again=await send(bot,turn.rev,'again')
 now+=1000
 assert.equal((await send(bot,again.rev,'sync')).game.moves,0)
 await send(bot,again.rev,'place',{fleet:a})
 now+=1000
 assert.equal((await send(bot,again.rev,'sync')).game.moves,1)
})

test('Sonar · Randfelder, private Messung, spätere Treffer und bekannte Wasserfelder',()=>{
 for(const index of Fleet.cells){
  const area=Fleet.zone(index)
  assert.ok(area.length===9&&area.includes(index))
 }
 let g=Duel.fresh('flotte',['Mia','Sam'])
 g.fleets=[a,b]
 assert.throws(()=>Fleet.scan(g,7))
 g.scans=[null,null]
 assert.throws(()=>Fleet.scan(g,-1))
 g=Fleet.move(g,fire(7))
 g=Fleet.move(g,fire(0))
 Fleet.scan(g,7)
 assert.deepEqual(Fleet.view(g,0).echo,{index:14,count:4,after:1})
 assert.equal(Fleet.view(g,1).echo,null)
 assert.equal(Fleet.view(g).echo,null)
 assert.ok(!('scans' in Fleet.view(g,1)))
 assert.throws(()=>Fleet.scan(g,30))
 assert.equal(g.moves,2)
 g=Fleet.move(g,fire(6))
 assert.equal(Fleet.remaining(g.scans[0],g.shots[0]),3)
 assert.equal(Fleet.target(g.shots[0],()=>0,g.scans[0]).index,5)
 Fleet.scan(g,63)
 assert.equal(g.scans[1].count,0)
 assert.ok(Fleet.water(g.shots[1],g.scans[1]).has(63))
})

test('Sonar-Duell · keine Extra-Schüsse, kein Mithören, gleicher Modus bei Revanche',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/sonar-')
 const password='local-sonar-test-password'
 fs.writeFileSync(dir+'/pw',password)
 const s=server('flotte',dir,dir+'/pw')
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{await new Promise(r=>s.close(r));fs.rmSync(dir,{recursive:true})})
 const api=async(body,status=200,path='/table',token='')=>{
  const r=await fetch('http://127.0.0.1:'+s.address().port+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)})
  assert.equal(r.status,status)
  const data=await r.json()
  assert.ok(!JSON.stringify(data).includes('"scans"'))
  return data
 }
 const p=await api({op:'create',name:'Kimi',sonar:true})
 const q=await api({op:'join',name:'Finn',code:p.code})
 let rev=q.rev
 async function send(player,op,extra={},status=200){
  const res=await api({op,code:player.code,token:player.token,rev,...extra},status)
  if(res.rev)rev=res.rev
  return res.game
 }
 await send(p,'scan',{index:10},400)
 await send(p,'place',{fleet:a})
 await send(q,'place',{fleet:b})
 await send(q,'scan',{index:10},403)
 await send(p,'scan',{index:10,rev:1},409)
 const reading=await send(p,'scan',{index:0})
 assert.equal(reading.turn,0)
 assert.equal(reading.moves,0)
 assert.deepEqual(reading.echo,{index:9,count:0,after:0})
 assert.equal((await send(q,'sync')).echo,null)
 await send(p,'scan',{index:14},400)
 const {token}=await api({password},200,'/admin/api/login')
 const {detail}=await api(null,200,'/admin/api/tables',token)
 assert.equal(detail.game.echo,null)
 assert.deepEqual(detail.events,[])
 const misses=Fleet.cells.filter(i=>!a.flat().includes(i))
 for(const [n,i] of b.flat().entries()){
  const g=await send(p,'move',{action:fire(i)})
  if(n===0){
   const other=await send(q,'scan',{index:0})
   assert.equal(other.echo.count,6)
   assert.deepEqual((await send(p,'sync')).echo,reading.echo)
  }
  if(!g.done)await send(q,'move',{action:fire(misses.shift())})
 }
 await send(p,'again')
 const next=await send(q,'again')
 assert.equal(next.sonar,true)
 assert.equal(next.echo,null)
 assert.equal(next.turn,1)
 const classic=await api({op:'create',name:'Jane',bot:true,sonar:false})
 rev=classic.rev
 await send(classic,'place',{fleet:a})
 await send(classic,'scan',{index:9},400)
})

test('Sonar · alle freien Schiffsteile bleiben erreichbar, auch beim Bot',()=>{
 for(let round=0;round<75;round++){
  let g=Duel.fresh('flotte',['S','T'])
  g.scans=[null,null]
  g.fleets=[Fleet.random(),Fleet.random()]
  while(!g.done){
   const seat=g.turn,shots=g.shots[seat]
   if(!g.scans[seat]&&shots.length>=round%14)Fleet.scan(g,(7*round+seat)%64)
   const echo=g.scans[seat],safe=Fleet.water(shots,echo)
   const intact=g.fleets[1-seat].flat().filter(i=>!shots.some(s=>s.index===i))
   assert.ok(intact.every(i=>!safe.has(i)))
   if(echo)assert.equal(Fleet.remaining(echo,shots),intact.filter(i=>Fleet.zone(echo.index).includes(i)).length)
   g=Fleet.move(g,Fleet.target(shots,n=>Math.floor(Math.random()*n),echo))
  }
  assert.equal(Duel.score(g,g.winner),4)
 }
})
