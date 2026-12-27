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
 const signingKey=crypto.generateKeyPairSync('ed25519').privateKey
 fs.writeFileSync(temp+'/.pony-private.pem',signingKey.export({format:'pem',type:'pkcs8'}))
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
 assert.equal((await admin('turn-bonus',{points:500,limit:0})).status,401)
 assert.equal((await admin('login',{password:'invalid'})).status,401)
 token=(await (await admin('login',{password})).json()).token
 assert.ok(token)
 assert.equal((await player('/save',state)).status,204)
 const data=await (await admin('players')).json()
 const previous=data.turnBonus
 assert.deepEqual(previous,{points:10,limit:0})
 const award={points:17,limit:40}
 for(const input of [{points:1.5,limit:0},{points:1001,limit:0},{points:2,limit:-1},{points:-1,limit:1},{points:2,limit:100001}]){
  assert.equal((await admin('turn-bonus',{...input,previous})).status,400)
 }
 assert.equal((await admin('turn-bonus',{...award,previous})).status,200)
 assert.equal((await admin('turn-bonus',{...award,previous})).status,409)
 assert.deepEqual(JSON.parse(fs.readFileSync(temp+'/drehbonus.json')),award)
 assert.deepEqual((await (await player('/presence',{status:'playing'})).json()).turnBonus,award)
 assert.ok((await (await fetch(address)).text()).includes('let turnBonus='+JSON.stringify(award)))
 assert.equal((await (await player('/save')).json()).points,1000)
 assert.equal((await admin('turn-bonus',{points:0,limit:0,previous:award})).status,200)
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
 assert.equal((await info()).savedBoard,undefined)
 state.adminSnapshot=true
 state.selected=12
 state.grid[10]=6
 state.notes=Array(81).fill(0)
 state.notes[12]=64
 state.orientation=3
 assert.equal((await player('/save',state)).status,204)
 for(const status of ['paused','offline']){
  await player('/presence',{status,share:false,selected:4})
  const snapshot=await info()
  assert.equal(snapshot.live,false)
  assert.equal(snapshot.board,undefined)
  assert.equal(snapshot.savedBoard.grid[10],6)
  assert.equal(snapshot.savedBoard.selected,12)
  assert.equal(snapshot.savedBoard.notes[12],64)
  assert.equal(snapshot.savedBoard.orientation,3)
  assert.equal(snapshot.savedBoard.answer,undefined)
  assert.ok(snapshot.saved>0)
 }
 const summary=(await (await admin('players')).json()).players[0]
 assert.equal(summary.hasSavedBoard,true)
 assert.equal(summary.savedBoard,undefined)
 await player('/presence',{status:'playing',share:true,selected:8})
 const resumed=await info()
 assert.equal(resumed.board.selected,8)
 assert.equal(resumed.savedBoard,undefined)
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
 assert.equal((await info()).savedBoard.grid[10],6)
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
 // Earlier counts and copied games carry no invented deadline.
 const tasks=async()=>(await (await admin('players')).json()).claims
 assert.deepEqual(await tasks(),[])
 const at=Date.now()-25*3600000
 function claim(game,id,cost,time=Date.now()){
  const receipt=crypto.randomBytes(16).toString('hex')
  const index=(game.redeemed[id]||0)+1
  game.redeemed[id]=index
  game.points-=cost
  game.rewardSpent+=cost
  game.lastClaim=id
  game.lastCost=cost
  game.lastReceipt=receipt
  game.claimTimes=[{id,index,at:time,cost,receipt}]
 }
 const read=async()=>(await player('/save')).json()
 claim(recovered,id,1000,at)
 const redemption=await player('/save',recovered)
 assert.equal(redemption.status,204)
 assert.match(redemption.headers.get('set-cookie'),/sudoku\.[a-f0-9]+\.105\./)
 const first=(await tasks())[0]
 assert.equal(first.cost,1000)
 assert.equal((await info()).points,50)
 assert.equal((await info()).earned,1050)
 assert.equal((await info()).spent,1000)
 assert.equal(first.reward,'Test 2')
 assert.equal(first.player,'Test')
 assert.equal(first.at,at)
 assert.equal(first.due,at+86400000)
 assert.equal(first.doneAt,null)
 assert.equal((await (await player('/save')).json()).adminClaims,undefined)
 recovered.adminClaims=[{...first,doneAt:at}]
 await player('/save',recovered)
 assert.deepEqual(await tasks(),[first])
 await admin('rewards',{id,name:'Neu',step:500})
 assert.equal((await read()).points,50)
 const alternate=(await (await admin('rewards',{name:'Andere',step:100})).json()).catalog.at(-1)
 assert.equal((await info()).rewards.at(-1).available,0)
 const stale=await read()
 claim(stale,alternate.id,50)
 const corrected=await (await player('/save',stale)).json()
 assert.equal(corrected.wallet.points,50)
 assert.equal((await tasks()).length,1)
 // A second debit cannot draw on the same earned points.
 const older={...recovered,points:1050,redeemed:{[id]:2}}
 delete older.rewardSpent
 await player('/save',older)
 assert.equal((await read()).points,50)
 assert.equal((await tasks()).length,1)
 recovered.points+=500
 claim(recovered,id,500)
 await player('/save',recovered)
 assert.equal((await read()).points,50)
 const second=(await tasks())[1]
 assert.equal(second.reward,'Neu')
 assert.equal((await tasks())[0].reward,'Test 2')
 assert.equal(second.due-second.at,86400000)
 await admin('rewards',{id,name:'Neu',step:250})
 // Only the latest open task can be undone, at the price actually paid.
 const undo=await read()
 undo.redeemed[id]=1
 undo.points+=500
 undo.rewardSpent-=500
 undo.undoReceipt=undo.lastReceipt
 undo.lastReceipt=undo.lastClaim=null
 undo.lastCost=0
 await player('/save',undo)
 await player('/save',undo)
 assert.equal((await read()).points,550)
 assert.equal((await info()).rewards.find(r=>r.name==='Neu').available,2)
 assert.deepEqual(await tasks(),[first])
 assert.equal((await admin(path+'/complete',{id:second.id})).status,404)
 // Reporting fulfillment is not a player's confirmation.
 const answer=(c,received)=>player('/reward-confirmation',{id:c.id,report:c.report,received})
 const waiting=async()=>(await (await player('/presence',{status:'paused'})).json()).confirmations
 assert.equal((await answer({...first,report:1},true)).status,409)
 const report=await (await admin(path+'/complete',{id:first.id})).json()
 assert.ok(report.reportedAt>first.due)
 assert.equal(report.doneAt,null)
 assert.deepEqual(await (await admin(path+'/complete',{id:first.id})).json(),report)
 const [asked]=await waiting()
 assert.equal(asked.reward,first.reward)
 assert.equal((await answer(asked,'yes')).status,400)
 assert.equal((await answer(asked,false)).status,200)
 assert.equal((await answer(asked,true)).status,409)
 assert.deepEqual(await waiting(),[])
 const declined=(await tasks())[0]
 assert.ok(declined.declinedAt)
 assert.equal(declined.doneAt,null)
 assert.equal(declined.due,first.due)
 assert.equal((await admin(path+'/complete',{id:first.id})).status,409)
 await admin(path+'/complete',{id:first.id,report:declined.report})
 const [again]=await waiting()
 assert.equal((await answer(asked,true)).status,409)
 assert.equal((await answer(again,true)).status,200)
 const result=(await tasks())[0]
 assert.ok(result.doneAt>=result.reportedAt)
 assert.equal((await answer(again,true)).status,200)
 assert.equal((await tasks())[0].doneAt,result.doneAt)
 assert.deepEqual(await waiting(),[])
 assert.equal((await read()).points,550)
 const fresh=await read()
 claim(fresh,alternate.id,100)
 await player('/save',fresh)
 const open=(await tasks())[0]
 assert.equal(open.cost,100)
 await admin(path+'/complete',{id:open.id})
 assert.equal((await read()).points,450)
 assert.equal((await read()).lastReceipt,null)
 const staleUndo={...undo,undoReceipt:fresh.lastReceipt}
 const refused=await (await player('/save',staleUndo)).json()
 assert.equal(refused.wallet.points,450)
 assert.equal((await read()).rewardSpent,1100)
 assert.equal((await tasks()).find(c=>c.id===open.id).doneAt,null)
 await answer((await waiting())[0],true)
 assert.equal((await read()).points,450)
 assert.equal((await tasks()).find(c=>c.id===first.id).doneAt,result.doneAt)
 const copied=await (await player('/save')).json()
 const newKey=crypto.randomBytes(16).toString('hex')
 await fetch(address+'/save',{method:'PUT',headers:{'X-Save':newKey},body:JSON.stringify(copied)})
 assert.equal((await tasks()).length,2)
 const imported=await (await fetch(address+'/save',{headers:{'X-Save':newKey}})).json()
 assert.equal(imported.points,450)
 assert.equal(imported.rewardSpent,1100)
 await admin(path+'/restore',{id:copy.id})
 assert.equal((await tasks()).find(c=>c.id===first.id).doneAt,result.doneAt)
 assert.equal((await info()).points,0)
 assert.equal((await info()).rewards.at(-1).used,1)
 // A queued undo followed by the same purchase must replace the old deadline.
 imported.points+=100
 claim(imported,alternate.id,100,at)
 const upload=()=>fetch(address+'/save',{method:'PUT',headers:{'X-Save':newKey},body:JSON.stringify(imported)})
 await upload()
 const priorTask=(await tasks())[0]
 imported.undoReceipt=imported.lastReceipt
 imported.rewardSpent-=100
 imported.points+=100
 imported.redeemed[alternate.id]--
 claim(imported,alternate.id,100)
 await upload()
 await upload()
 const openTasks=(await tasks()).filter(c=>!c.doneAt)
 assert.equal(openTasks.length,1)
 assert.notEqual(openTasks[0].id,priorTask.id)
 assert.equal(openTasks[0].at,imported.claimTimes[0].at)
 await admin('logout',{})
 assert.equal((await admin('players')).status,401)
})

test('Einlöselimits gelten pro Profil für alle Prämien, auch bei Offline-Sammelbuchungen',async t=>{
 const temp=fs.mkdtempSync(os.tmpdir()+'/sudoku-limits-')
 const password=crypto.randomBytes(24).toString('hex')
 process.env.SUDOKU_DATA=temp
 process.env.ADMIN_FILE=temp+'/secret'
 fs.writeFileSync(process.env.ADMIN_FILE,password,{mode:0o600})
 const hour=3600000,start=Date.now()
 let now=start,server,url,token
 t.mock.method(Date,'now',()=>now)
 const admin=(path,body)=>fetch(url+'/admin/api/'+path,{method:body?'POST':'GET',
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body&&JSON.stringify(body)})
 async function boot(){
  if(server)await new Promise(resolve=>server.close(resolve))
  delete require.cache[require.resolve('./server')]
  server=require('./server')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
  token=(await (await admin('login',{password})).json()).token
 }
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve))
  fs.rmSync(temp,{recursive:true})
 })
 await boot()
 const data=async()=>await (await admin('players')).json()
 const off={max:0,hours:24,waitMinutes:0,open:0}
 const rule={max:2,hours:3,waitMinutes:60,open:1}
 const configure=(limits,previous=off)=>admin('rewards',{action:'limits',limits,previous})
 const initial=await data()
 assert.deepEqual(initial.limits,off)
 for(const change of [{max:-1},{hours:0},{waitMinutes:2.5},{open:1001}]){
  assert.equal((await configure({...rule,...change})).status,400)
 }
 assert.equal((await configure(rule)).status,200)
 assert.equal((await configure(rule)).status,409)
 await boot()
 assert.deepEqual((await data()).limits,rule)
 const [a,b]=initial.catalog
 const balance=5*(a.step+b.step)
 async function profile(){
  const headers={'X-Save':crypto.randomBytes(16).toString('hex')}
  const save=body=>fetch(url+'/save',{method:'PUT',headers,body:JSON.stringify(body)})
  await save({grid:Array(81).fill(0),start:Array(81).fill(0),answer:Array(81).fill(1),level:0,
   points:balance,rewardSpent:0,seconds:0,done:false,help:[]})
  const read=async()=>await (await fetch(url+'/save',{headers})).json()
  async function buy(...items){
   const game=await read()
   game.claimTimes=[]
   for(const {id,step} of items){
    game.points-=step
    game.rewardSpent+=step
    game.lastClaim=id
    game.lastCost=step
    game.lastReceipt=crypto.randomBytes(16).toString('hex')
    const index=game.redeemed[id]=(game.redeemed[id]||0)+1
    game.claimTimes.push({id,index,cost:step,at:now-hour/4,receipt:game.lastReceipt})
   }
   return save(game)
  }
  const answer=c=>fetch(url+'/reward-confirmation',{method:'POST',headers,body:JSON.stringify({id:c.id,report:c.report,received:true})})
  return {save,read,buy,answer}
 }
 const first=await profile(),second=await profile()
 const batch=await (await first.buy(a,b)).json()
 assert.equal(batch.wallet.points,balance-a.step)
 assert.equal(batch.redemption.remaining,0)
 assert.equal(batch.redemption.nextAt,start+hour)
 const [claim]=(await data()).claims
 assert.equal(claim.at,start)
 assert.equal(claim.due,start+24*hour)
 assert.equal((await (await second.buy(b)).json()).redemption.openCount,1)
 assert.equal((await data()).claims.length,2)
 const cancel=await second.read()
 cancel.undoReceipt=cancel.lastReceipt
 cancel.points+=b.step
 cancel.rewardSpent=0
 cancel.redeemed[b.id]=0
 assert.equal((await (await second.save(cancel)).json()).redemption.remaining,1)
 assert.equal((await second.read()).points,balance)
 const annual=await (await admin('rewards',{action:'yearly'})).json()
 assert.equal(Object.values(annual.years).reduce((n,y)=>n+y.count,0),1)
 const finish=c=>admin('players/'+c.playerId+'/complete',{id:c.id})
 await finish(claim)
 await boot()
 const pending=(await data()).claims.find(c=>c.id===claim.id)
 assert.equal(pending.doneAt,null)
 assert.equal((await second.answer(pending)).status,404)
 assert.equal((await (await first.buy(b)).json()).redemption.openCount,1)
 assert.equal((await (await first.answer(pending)).json()).redemption.openCount,0)
 const blocked=await (await first.buy(b)).json()
 assert.equal(blocked.redemption.openCount,0)
 assert.equal(blocked.wallet.points,balance-a.step)
 now+=hour
 const secondClaim=await (await first.buy(b)).json()
 assert.equal(secondClaim.redemption.nextAt,start+3*hour)
 assert.equal(secondClaim.redemption.used,2)
 now=start+3*hour
 const open=await (await first.buy(a)).json()
 assert.equal(open.redemption.nextAt,0)
 assert.equal(open.redemption.remaining,0)
 assert.equal(open.wallet.points,balance-a.step-b.step)
 await finish((await data()).claims.find(c=>!c.doneAt))
 const awaiting=await (await first.buy(a)).json()
 assert.equal(awaiting.redemption.remaining,0)
 assert.equal(awaiting.redemption.openCount,1)
 assert.equal((await first.answer((await data()).claims.find(c=>!c.doneAt))).status,200)
 assert.equal((await (await first.buy(a)).json()).redemption.used,2)
 assert.equal((await configure(off,rule)).status,200)
 assert.equal((await first.buy(b)).status,204)
 assert.equal((await first.read()).points,balance-2*(a.step+b.step))
 // A purchase while limits are off retains its offline time, here 15 minutes
 // earlier. After tightening, both purchases must expire, newest one last.
 const single={...off,max:1,hours:2}
 assert.equal((await configure(single)).status,200)
 const full=await (await first.buy(b)).json()
 assert.equal(full.redemption.used,2)
 assert.equal(full.redemption.nextAt,now+2*hour)
 assert.equal(full.wallet.points,balance-2*(a.step+b.step))
 assert.equal((await configure({...off,waitMinutes:30},single)).status,200)
 const wait=await (await first.buy(a)).json()
 assert.equal(wait.redemption.nextAt,now+30*60000)
 now+=30*60000
 const accepted=await (await first.buy(a)).json()
 assert.equal(accepted.wallet,undefined)
 assert.equal(accepted.redemption.nextAt,now+30*60000)
})

test('Jahresrückblick zählt die volle Historie je Profil nach Berliner Einlösedatum',async t=>{
 const temp=fs.mkdtempSync(os.tmpdir()+'/sudoku-years-')
 const password=crypto.randomBytes(24).toString('hex')
 process.env.SUDOKU_DATA=temp
 process.env.ADMIN_FILE=temp+'/secret'
 fs.writeFileSync(process.env.ADMIN_FILE,password,{mode:0o600})
 delete require.cache[require.resolve('./server')]
 const server=require('./server')
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(async()=>{
  await new Promise(resolve=>server.close(resolve))
  fs.rmSync(temp,{recursive:true})
 })
 const address='http://127.0.0.1:'+server.address().port
 const hour=3600000,midnight=Date.parse('2024-12-31T23:00:00Z')
 const a='a'.repeat(32),b='b'.repeat(32)
 function profile(key,playerName,adminClaims){
  fs.writeFileSync(temp+'/'+key+'.json',JSON.stringify({playerName,adminClaims,grid:Array(81).fill(0),
   start:Array(81).fill(0),answer:Array(81).fill(1),level:0,help:[],done:false,seconds:0,points:500}))
 }
 const claim={rewardId:'film',reward:'Film',cost:120,at:midnight,due:midnight+24*hour,doneAt:null}
 profile(a,'Anna',[
  {...claim,at:midnight-1,due:midnight-1+24*hour,reportedAt:midnight-1+2*hour,doneAt:midnight+48*hour},
  ...Array.from({length:12},(_,i)=>({...claim,id:String(i),doneAt:midnight+hour})),
  {...claim,reward:'Kino',at:midnight+hour,reportedAt:midnight+2*hour,cost:150},
  {...claim,rewardId:'tee',reward:'Tee',declinedAt:midnight+hour,reportedAt:null,cost:10}
 ])
 profile(b,'Bob',[{...claim,doneAt:midnight+25*hour,cost:undefined}])
 const own=key=>fetch(address+'/reward-years',{headers:{'X-Save':key}})
 assert.equal((await fetch(address+'/reward-years')).status,404)
 const result=await (await own(a)).json()
 assert.deepEqual(Object.keys(result.years),['2024','2025'])
 assert.equal(result.profiles,undefined)
 assert.equal(result.years[2024].months[11],1)
 assert.equal(result.years[2024].duration,2*hour)
 assert.equal(result.years[2024].onTime,1)
 const y=result.years[2025]
 assert.equal(y.months[0],14)
 assert.equal(y.done,12)
 assert.equal(y.waiting,1)
 assert.equal(y.spent,1600)
 assert.deepEqual(y.rewards,[{name:'Kino',count:13},{name:'Tee',count:1}])
 assert.equal((await (await own(b)).json()).years[2025].count,1)
 let token
 const api=(path,body)=>fetch(address+'/admin/api/'+path,{method:'POST',
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
 assert.equal((await api('rewards',{action:'yearly'})).status,401)
 token=(await (await api('login',{password})).json()).token
 const report=await (await api('rewards',{action:'yearly'})).json()
 assert.equal(report.profiles.length,2)
 assert.equal(report.years[2025].count,15)
 assert.equal(report.years[2025].done,13)
 assert.equal(report.years[2025].onTime,12)
 assert.equal(report.years[2025].unknownCost,1)
 assert.deepEqual(report.profiles.find(p=>p.name==='Anna').years,result.years)
 for(const path of ['/jahresblick.css','/jahresblick.js'])assert.equal((await fetch(address+path)).status,200)
})
