'use strict'
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const http=require('node:http')
const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {createAdmin}=require('./admin')
const hash=key=>createHash('sha256').update(key).digest('hex')
const games=['sudoku','knueppel','blocksport','ponygotchi','kotzi','alien','quadro','flotte','bruno','paare','hirn']
const password='private-only-for-tests'
async function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zentrale-test-'))
 const addresses={},servers=[]
 const ago=Date.now()-50*86400000
 function put(file,value){
  fs.mkdirSync(path.dirname(root+file),{recursive:true})
  fs.writeFileSync(root+file,JSON.stringify(value))
  fs.utimesSync(root+file,new Date(ago),new Date(ago))
 }
 fs.writeFileSync(root+'/password',password)
 const key='a'.repeat(32),owner='b'.repeat(48),id=hash(owner),user=hash(key).slice(0,20)
 const puzzle={playerName:'Mia',grid:Array(81).fill(0),start:Array(81).fill(0),answer:Array(81).fill(1),level:0,points:300,seconds:80,done:false,help:[]}
 put('/sudoku/'+key+'.json',puzzle)
 put('/sudoku/sicherungen/'+user+'/100-abcdef01.json',{game:puzzle,at:ago})
 put('/sudoku/'+'c'.repeat(32)+'.json',{...puzzle,playerName:'Offen',adminClaims:[{id:'one',reward:'Test',at:ago,due:ago+86400000}]})
 put('/blocksport/'+id+'.json',{name:'Kimi',game:require('../blocksport/public/arena').start(),id:id.slice(0,20),seq:1,at:ago,status:'paused',best:110})
 const {adopt}=require('../pets/pflege')
 put('/pets/'+id+'.json',adopt({name:'Stern',coat:'rose'},ago))
 put('/pets/kotzi/'+id+'.json',adopt({name:'Mochi',coat:'silver'},ago,'cat'))
 for(const kind of ['knueppel','alien','quadro','flotte','bruno','paare','hirn']){
  const names=['Sam','Jule']
  const game=kind==='hirn'?require('../hirnschmalz/game').fresh(names,require('../hirnschmalz/game').settings({mode:'duel'})):kind==='paare'?require('../boards/app/paare').fresh(names):kind==='bruno'?require('../boards/app/bruno').fresh(names):kind==='knueppel'?require('../knueppel/app/rules').fresh(names):require('../boards/app/rules').fresh(kind,names)
  const room={tokens:['first','second'],updated:ago,game,rev:3,again:[]}
  put('/'+kind+'/duell-ABCDEF.json',room)
  if(kind==='knueppel'){
   put('/knueppel/archiv/duell-ABCDEF.json',{...room,rev:1})
   put('/knueppel/archiv/ABCDEF-123.json',{game,at:ago})
  }
 }
 const old=[process.env.SUDOKU_DATA,process.env.ADMIN_FILE]
 process.env.SUDOKU_DATA=root+'/sudoku'
 process.env.ADMIN_FILE=root+'/password'
 const sudoku=require('../../server')
 for(const [i,name] of ['SUDOKU_DATA','ADMIN_FILE'].entries()){
  if(old[i]===undefined)delete process.env[name]
  else process.env[name]=old[i]
 }
 async function listen(port,s){
  servers.push(s)
  await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve))
  addresses[port]='http://127.0.0.1:'+s.address().port
 }
 await listen(8098,sudoku)
 await listen(8099,require('../knueppel/server')(root+'/knueppel',root+'/password'))
 await listen(8101,require('../blocksport/server')(root+'/blocksport',password))
 await listen(8102,require('../pets/server')(root+'/pets',password))
 await listen(8108,require('../hirnschmalz/server')(root+'/hirn',password))
 for(const [i,game] of ['alien','quadro','flotte','bruno','paare'].entries())await listen(8103+i,require('../boards/server')(game,root+'/'+game,root+'/password'))
 const proxy=createAdmin(()=>password,(url,opts)=>{
  const u=new URL(url)
  const ports={sudoku:8098,knueppel:8099,blocksport:8101,ponygotchi:8102,alien:8103,quadro:8104,flotte:8105,bruno:8106,paare:8107,hirn:8108}
  return fetch(addresses[ports[u.hostname]]+u.pathname+u.search,opts)
 })
 await listen(8100,http.createServer(proxy))
 async function close(){
  await Promise.all(servers.map(s=>new Promise(r=>s.close(r))))
  fs.rmSync(root,{recursive:true})
 }
 return {root,addresses,proxy,close,password,puzzle,key,owner,id}
}
module.exports=fixture
if(require.main===module)test('Aufräumen · alle elf Spiele, Schutz, Rücknahme, endgültige Löschung und alte Geräte',
 async t=>{
 const {root,addresses,close,key,owner,id,puzzle}=await fixture()
 t.after(close)
 let now=Date.now(),token=''
 t.mock.method(Date,'now',()=>now)
 const api=async(route,body,status=200)=>{
  const r=await fetch(addresses[8100]+'/admin/api/'+route,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
  const data=await r.json()
  assert.equal(r.status,status,route+' '+(data.error||''))
  return data
 }
 await api('sudoku/cleanup',null,401)
 token=(await api('login',{password})).token
 const list=async game=>(await api(game+'/cleanup')).entries
 const change=(game,r,op,status,confirm)=>api(game+'/cleanup',{op,id:r.id,revision:r.revision,confirm},status)
 const send=(port,route,body,headers={},method='POST')=>fetch(addresses[port]+route,{method,headers:{'Content-Type':'application/json',...headers},body:body&&JSON.stringify(body)})
 const writeSudoku=()=>send(8098,'/save',puzzle,{'X-Save':key},'PUT')
 assert.ok((await list('quadro'))[0].lock)
 now+=70000
 const pending=(await list('sudoku')).find(r=>r.name==='Offen')
 assert.match(pending.lock,/Belohnung/)
 await change('sudoku',pending,'trash',409)
 assert.equal((await send(8103,'/table',{op:'sync',code:'ABCDEF',token:'first'})).status,200)
 await change('alien',(await list('alien'))[0],'trash',409)
 const old=(await list('blocksport'))[0]
 await send(8101,'/round',null,{'X-Player':owner},'GET')
 now+=70000
 await change('blocksport',old,'trash',409)
 await api('sudoku/cleanup',{op:'trash',id:'../secret',revision:'x'},409)
 for(const game of games){
  const first=async()=>(await list(game)).find(r=>r.name!=='Offen')
  const r=await first()
  assert.ok(!r.lock&&r.bytes>0)
  assert.ok(!JSON.stringify(r).includes(key))
  if(game==='knueppel')assert.equal(r.copies,2)
  await change(game,r,'purge',409,'LÖSCHEN')
  await change(game,r,'trash')
  const trash=await first()
  assert.ok(trash.trashed)
  if(game==='sudoku')assert.equal((await writeSudoku()).status,410)
  if(game==='blocksport')assert.deepEqual(await (await fetch(addresses[8101]+'/best')).json(),[])
  if(game==='ponygotchi')assert.equal((await list('kotzi'))[0].trashed,0)
  await change(game,trash,'restore')
  assert.equal((await first()).trashed,0)
  await change(game,await first(),'trash')
  const next=await first()
  await change(game,next,'purge',400)
  await change(game,next,'purge',200,'LÖSCHEN')
  assert.equal(await first(),undefined)
 }
 assert.equal((await writeSudoku()).status,410)
 assert.equal((await send(8101,'/round',{game:require('../blocksport/public/arena').start(),name:'Kimi',seq:3,status:'paused'},{'X-Player':owner})).status,410)
 assert.equal((await send(8102,'/pony/kotzi',{action:'adopt',name:'Kitty',coat:'silver'},{'X-Cat':owner})).status,410)
 assert.equal(fs.existsSync(root+'/pets/'+id+'.json'),false)
 assert.deepEqual(fs.readdirSync(root+'/knueppel/archiv'),[])
 assert.deepEqual(fs.readdirSync(root+'/sudoku/sicherungen/'+hash(key).slice(0,20)),[])
 assert.equal((await list('sudoku')).length,1)
})

if(require.main===module)test('Papierkorb und Knüppel-Archiv über Neustarts hinweg',
 async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'korb-'))
 const file=dir+'/duell-ABCDEF.json'
 const game=require('../knueppel/app/rules').fresh(['Name','Gast'])
 const room={tokens:['a','b'],updated:Date.now()-1e7,game,rev:4,again:[]}
 fs.mkdirSync(dir+'/archiv')
 fs.writeFileSync(dir+'/password',password)
 fs.writeFileSync(file,JSON.stringify(room))
 fs.writeFileSync(dir+'/archiv/duell-ABCDEF.json',JSON.stringify({...room,rev:2}))
 const create=require('../knueppel/server')
 let server,base,token,now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const api=async(route,body)=>{
  const response=await fetch(base+route,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})
  assert.equal(response.status,200)
  return response.json()
 }
 const stop=()=>new Promise(resolve=>server.close(resolve))
 const start=async()=>{
  server=create(dir,dir+'/password')
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port+'/admin/api/'
  token=(await api('login',{password})).token
  now+=70000
 }
 t.after(async()=>{await stop();fs.rmSync(dir,{recursive:true})})
 await start()
 const action=async op=>{
  const {id,revision}=(await api('cleanup')).entries[0]
  await api('cleanup',{id,revision,op})
 }
 await action('trash')
 await stop()
 await start()
 assert.equal((await api('tables')).tables.length,0)
 await action('restore')
 await stop()
 await start()
 assert.equal((await api('tables')).tables.length,1)
 assert.deepEqual(JSON.parse(fs.readFileSync(file)),room)
})
