'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const rules=require('./app/rules')
const bot=require('./app/bot')

for(const kind of ['alien','quadro'])test(kind+' mit Bot · Zugrecht, Speicherung, ganze Partie, Revanche',async t=>{
 const dir=fs.mkdtempSync(os.tmpdir()+'/bot-')
 fs.writeFileSync(dir+'/password','local-bot-test-password')
 let server,url,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 async function start(){
  server=create(kind,dir,dir+'/password')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
 }
 const stop=()=>new Promise(r=>server.close(r))
 await start()
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 const api=async(body,path='/table',token='')=>{
  const r=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined})
  return {status:r.status,...await r.json()}
 }
 let state=await api({op:'create',name:'Kim',bot:true})
 const {code,token}=state
 const play=(op,action)=>api({op,action,code,token,rev:state.rev})
 assert.ok(state.bot&&state.ready)
 assert.match(state.game.players[1].name,/Bot/)
 assert.equal((await api({op:'join',code,name:'Sam'})).status,409)
 assert.equal((await api({op:'sync',code,token:null})).status,403)
 let resumed=false
 for(let steps=0;!state.game.done;steps++){
  assert.ok(steps<1600)
  const g=state.game
  if(g.turn===1){
   if(!resumed){
    assert.equal((await play('move',{type:'roll'})).status,403)
    await stop()
    await start()
    assert.deepEqual((await play('sync')).game,g)
    resumed=true
   }
   now+=1000
   const [first,second]=await Promise.all([play('sync'),play('sync')])
   assert.equal(first.rev,state.rev+1)
   assert.deepEqual(first.game,second.game)
   state=first
  }else{
   const action=kind==='quadro'?{type:'drop',index:g.board.indexOf(0)}:
    g.die?{type:'fly',index:[...g.pieces[g.turn].keys()].find(i=>rules.flight(g,i))}:{type:'roll'}
   state=await play('move',action)
  }
  assert.equal(state.status,200)
 }
 assert.ok(resumed)
 const auth=await api({password:'local-bot-test-password'},'/admin/api/login')
 const report=await api(null,'/admin/api/tables?code='+code,auth.token)
 assert.ok(report.tables[0].players[1].bot)
 assert.ok(!report.tables[0].players[1].online)
 assert.ok(report.detail.events.some(e=>e.seat===1))
 assert.ok(!JSON.stringify(report).includes(token))
 state=await play('again')
 assert.ok(!state.game.done&&state.bot)
 assert.equal(state.game.turn,1)
 now+=1000
 assert.equal((await play('sync')).rev,state.rev+1)
})

test('quadro · blockiert eine Dreierreihe und zieht einen Sieg vor',()=>{
 const play=cols=>cols.reduce((g,index)=>rules.move(g,{type:'drop',index}),rules.fresh('quadro',['Kim','Bot']))
 assert.equal(bot(play([0,5,1,5,2]))[0].index,3)
 assert.equal(bot(play([0,5,1,5,2,5,7]))[0].index,5)
})
test('Alien · letzter Flug ins Ziel hat Vorrang',()=>{
 const g=rules.fresh('alien',['Kim','Bot'],1,null)
 g.pieces[1]=[24,24,21]
 g.die=4
 assert.deepEqual(bot(g),[{type:'fly',index:2}])
})
