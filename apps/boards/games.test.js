'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const create=require('./server')
const {fresh,move,flight,score}=require('./app/rules')
const invite=require('./app/invite')
const names=['Eins','Zwei']
const play=columns=>columns.reduce((g,index)=>move(g,{type:'drop',index}),fresh('quadro',names))
test('Alle vier Richtungen, Sieg und Zug nach Spielende',()=>{
 const diagonal=[0,1,1,2,4,2,2,3,5,3,6,3,3]
 for(const cols of [[0,0,1,1,2,2,3],[1,2,1,2,1,2,1],diagonal,diagonal.map(n=>7-n)]){
  const g=play(cols)
  assert.equal(g.win.length,4)
  assert.equal(g.winner,0)
  assert.throws(()=>move(g,{type:'drop',index:0}))
 }
})
test('Volle Spalten, ungültige Spalten und Unentschieden',()=>{
 const full=play([1,1,1,1,1,1,1])
 for(const index of [1,8,-1,2.1])assert.throws(()=>move(full,{type:'drop',index}))
 const pair=[0,2,1,3,4,6,5,7,2,0,3,1,6,4,7,5]
 const draw=play([...pair,...pair,...pair,...pair.slice(0,8)])
 assert.equal(draw.done,true)
 assert.equal(draw.winner,null)
})
test('Sternsprung, Fangen, Extra-Wurf und eigene Blockade',()=>{
 const g=fresh('alien',names,0,null)
 g.pieces[1][0]=19
 const rolled=move(g,{type:'roll'},()=>6)
 assert.throws(()=>move(rolled,{type:'roll'},()=>2))
 const next=move(rolled,{type:'fly',index:0})
 assert.equal(next.pieces[0][0],7)
 assert.equal(next.last.jump,true)
 assert.equal(next.pieces[1][0],-1)
 assert.equal(next.turn,0)
 next.die=6
 assert.equal(flight(next,1),undefined)
 assert.throws(()=>move(next,{type:'fly',index:1}))
 assert.equal(g.pieces[0][0],-1)
})
test('Beide Plätze erreichen das Ziel, kein Würfeln nach dem Sieg',()=>{
 for(const starter of [0,1]){
  let g=fresh('alien',names,starter,null)
  for(let n=0;!g.done&&n<200;n++){
   g=move(g,{type:'roll'},()=>6)
   const index=[...g.pieces[g.turn].keys()].find(i=>flight(g,i))
   g=move(g,{type:'fly',index})
  }
  assert.equal(score(g,starter),3)
  assert.equal(g.winner,starter)
  assert.throws(()=>move(g,{type:'roll'}))
 }
})
for(const kind of ['alien','quadro'])test(kind+' · Tisch, zwei Geräte, Zugrecht, Neustart, Admin und Revanche',async t=>{
 const root=fs.mkdtempSync(os.tmpdir()+'/duell-')
 const password='secret-for-test-only'
 fs.writeFileSync(root+'/password',password)
 let server,url
 async function start(){
  server=create(kind,root,root+'/password')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
 }
 await start()
 t.after(()=>{server.close();fs.rmSync(root,{recursive:true})})
 const api=async(body,path='/table',token='')=>{
  const r=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body?JSON.stringify(body):undefined})
  return {status:r.status,...await r.json()}
 }
 assert.equal((await api({op:'create',name:''})).status,400)
 if(kind==='alien')assert.equal((await api({op:'create',name:names[0],rules:{count:7}})).status,400)
 const a=await api({op:'create',name:names[0],rules:{map:'sol',count:5}})
 const code=a.code
 const link=invite.link(url,code,'192.0.2.10')
 assert.equal(invite.parse(new URL(link).hash),code)
 assert.ok(!link.includes(a.token))
 assert.equal((await api({op:'join',code,name:names[0]})).status,400)
 const b=await api({op:'join',code,name:names[1]})
 assert.equal(b.ready,true)
 if(kind==='alien')assert.deepEqual(b.game.rules,{map:'sol',count:5,length:40})
 assert.equal((await api({op:'join',code,name:'Drei'})).status,409)
 assert.equal((await api({op:'sync',code,token:'bad'})).status,403)
 let state=b
 const act=(seat,action,rev=state.rev)=>api({op:'move',code,token:[a,b][seat].token,rev,action})
 const first=kind==='alien'?{type:'roll'}:{type:'drop',index:0}
 assert.equal((await act(1,first)).status,403)
 const duplicate=await Promise.all([act(0,first),act(0,first)])
 assert.deepEqual(duplicate.map(r=>r.status).sort(),[200,409])
 state=duplicate.find(r=>r.status===200)
 await new Promise(resolve=>server.close(resolve))
 await start()
 const loaded=await api({op:'sync',code,token:a.token})
 assert.deepEqual(loaded.game,state.game)
 for(let i=0;!state.game.done&&i<1200;i++){
  const g=state.game
  let action
  if(kind==='quadro')action={type:'drop',index:g.turn}
  else if(!g.die)action={type:'roll'}
  else action={type:'fly',index:[...g.pieces[g.turn].keys()].find(j=>flight(g,j))}
  state=await act(g.turn,action)
  assert.equal(state.status,200)
 }
 assert.ok(state.game.done)
 const path='/admin/api/tables?code='+code
 assert.equal((await api(null,path)).status,401)
 const auth=await api({password},'/admin/api/login')
 const report=await api(null,path,auth.token)
 assert.deepEqual(report.detail.game,state.game)
 assert.equal(report.tables[0].state,'done')
 assert.ok(!JSON.stringify(report).includes(a.token))
 const again=await Promise.all([a,b].map(({token})=>api({op:'again',token,code,rev:state.rev})))
 assert.ok(again.every(r=>r.status===200))
 const next=await api({op:'sync',code,token:b.token})
 assert.equal(next.game.turn,1)
 assert.equal(next.game.moves,0)
 if(kind==='alien')assert.deepEqual(next.game.rules,b.game.rules)
 assert.equal(next.results[0].winner,state.game.winner)
})
