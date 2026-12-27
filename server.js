'use strict'
// Signed cumulative totals survive multiple rounds between visits to the shop.
function foodReceipts(dir,kind){
 const file=dir+'/.pony-private.pem'
 if(!fs.existsSync(file))return ()=>{}
 const {createHash,createPrivateKey,sign}=require('node:crypto')
 const key=createPrivateKey(fs.readFileSync(file))
 const recent=new Map()
 return (res,source,points,{rounds=0,wins=0,draws=0,solo=0,pairs=0,raw=0}={})=>{
  const counts=[rounds,wins,draws,solo,pairs,raw]
  if(![points,...counts].every(n=>Number.isSafeInteger(n)&&n>=0)||(!points&&!rounds&&!raw))return
  const id=createHash('sha256').update('futter-v1:'+kind+':'+source).digest('hex').slice(0,32)
  const value=kind+'.'+id+'.'+points+'.v2_'+counts.join('_')
  const prev=recent.get(id)
  if(prev&&prev.value===value&&Date.now()-prev.at<30000){
   res.setHeader('Set-Cookie',prev.cookie)
   return
  }
  const signature=sign(null,Buffer.from(value),key).toString('base64url')
  const cookie='pony_'+id+'='+value+'.'+signature+'; Path=/pony; Max-Age=2592000; SameSite=Strict; HttpOnly'
  res.setHeader('Set-Cookie',cookie)
  if(recent.size>=500)recent.clear()
  recent.set(id,{at:Date.now(),value,cookie})
 }
}
const fs=require('node:fs')
const http=require('node:http')
const crypto=require('node:crypto')
const data=process.env.SUDOKU_DATA||'/data'
const password=fs.readFileSync(process.env.ADMIN_FILE||'/run/secrets/admin-password','utf8').trim()
if(password.length<16)throw Error('Admin-Passwort fehlt oder zu kurz')
const defaults=fs.existsSync(__dirname+'/rewards.json')?require('./rewards.json'):require('./rewards.example.json')
const payout=foodReceipts(data,'sudoku')
const catalogFile=data+'/belohnungen.json'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
let catalog=fs.existsSync(catalogFile)?read(catalogFile):defaults
const turnBonusFile=data+'/drehbonus.json'
function validTurnBonus(rule){
 return Number.isInteger(rule?.points)&&rule.points>=0&&rule.points<=1000&&
  Number.isInteger(rule.limit)&&rule.limit>=0&&rule.limit<=100000
}
let turnBonus=fs.existsSync(turnBonusFile)?read(turnBonusFile):{points:10,limit:0}
if(!validTurnBonus(turnBonus))throw Error('Ungültiger Drehbonus in drehbonus.json')
const sessions=new Map(), failures=new Map(), presence=new Map()
const randomId=()=>crypto.randomBytes(24).toString('hex')
const playerId=key=>crypto.createHash('sha256').update(key).digest('hex').slice(0,20)
const fileFor=key=>data+'/'+key+'.json'
const backupDir=key=>data+'/sicherungen/'+playerId(key)
const load=key=>fs.existsSync(fileFor(key))?read(fileFor(key)):null
const validKey=key=>/^[a-f0-9]{32}$/.test(key)
const allKeys=()=>fs.readdirSync(data).filter(f=>/^[a-f0-9]{32}\.json$/.test(f)).map(f=>f.slice(0,-5))
const number=n=>Number.isSafeInteger(n)&&n>=0?n:0
// Spendable Sudoku balance and lifetime earnings serve different purposes.
const earned=game=>game.points+number(game.rewardSpent)
const solvedCount=game=>[0,1,2].reduce((n,i)=>n+number(game?.results?.[i]?.solved),0)
const clean=(value,max)=>typeof value==='string'?value.replace(/[<>\x00-\x1f]/g,'').trim().slice(0,max):''
function write(file,value,mtime){
 fs.writeFileSync(file+'.tmp',JSON.stringify(value),{mode:0o600})
 if(mtime)fs.utimesSync(file+'.tmp',mtime,mtime)
 fs.renameSync(file+'.tmp',file)
}
function archive(key,game,reason){
 const dir=backupDir(key)
 fs.mkdirSync(dir,{recursive:true})
 const id=Date.now()+'-'+crypto.randomBytes(4).toString('hex')
 write(dir+'/'+id+'.json',{at:Date.now(),reason,game})
 return id
}
function backups(key){
 const dir=backupDir(key)
 if(!fs.existsSync(dir))return []
 return fs.readdirSync(dir).filter(f=>/^\d+-[a-f0-9]{8}\.json$/.test(f)).sort().reverse().map(f=>{
  const {at,reason,game}=read(dir+'/'+f)
  return {id:f.slice(0,-5),at,reason,points:number(game.points),filled:game.grid.filter(Boolean).length}
 })
}
function sanitizeState(game){
 const board=(a,min)=>Array.isArray(a)&&a.length===81&&a.every(n=>Number.isInteger(n)&&n>=min&&n<=9)
 return game&&board(game.grid,0)&&board(game.start,0)&&board(game.answer,1)
  &&[0,1,2].includes(game.level)&&game.points===number(game.points)&&game.seconds===number(game.seconds)
  &&Array.isArray(game.help)&&typeof game.done==='boolean'
}
function player(key,game,detail=false){
 const id=playerId(key),p=presence.get(key)
 const now=Date.now(), recent=p&&now-p.seen<14000
 const saved=fs.statSync(fileFor(key)).mtimeMs
 const status=recent?p.status:!p&&now-saved<35000?'recent':'offline'
 const live=!!(recent&&p.share&&status==='playing')
 const hasSavedBoard=game.adminSnapshot===true
 const prefs=game.prefs||{}
 const result={
  id,name:clean(game.playerName,30),status,live,hasSavedBoard,saved,seen:p?.seen||saved,
  points:number(game.points),earned:earned(game),spent:number(game.rewardSpent),seconds:recent?p.seconds:number(game.seconds),level:game.level,
  solved:[0,1,2].reduce((sum,i)=>sum+number(game.results?.[i]?.solved),0),
  mode:prefs.variant==='colors'?'Farben':'Zahlen',done:game.done,
  filled:game.grid.filter(Boolean).length,clues:game.start.filter(Boolean).length
 }
 if(!detail)return result
 result.errors=Number.isSafeInteger(game.errors)?number(game.errors):null
 result.hints=game.help.length
 result.spin=prefs.spin?{angle:number(prefs.turnAngle),seconds:number(prefs.turnSeconds),direction:prefs.turnDirection}:null
 result.stats=[0,1,2].map(i=>{
  const r=game.results?.[i]
  return {solved:number(r?.solved),best:r?.best==null?null:number(r.best),high:number(r?.high)}
 })
 result.rewards=catalog.map(r=>{
  const used=number(game.redeemed?.[r.id])
  return {name:r.name,used,available:Math.floor(game.points/r.step)}
 })
 result.bonus=number(game.adminBonus)
 result.spinBonus=number(game.spinBonus)
 result.backups=backups(key)
 if(live||hasSavedBoard){
  // Keep the live field exclusive to active players, even for older dashboards.
  const selected=live?p.selected:game.selected
  result[live?'board':'savedBoard']={
   grid:game.grid,start:game.start.map(Boolean),
   selected:Number.isInteger(selected)&&selected>=0&&selected<81?selected:null,
   notes:game.grid.map((_,i)=>number(game.notes?.[i])),orientation:number(game.orientation)%4}
 }
 return result
}
const day=24*60*60*1000
function wallet(game){
 const {points,redeemed={},lastClaim=null,lastCost=0,rewardSpent=0,lastReceipt=null}=game
 return {points,redeemed,lastClaim,lastCost,rewardSpent,lastReceipt}
}
// Claim counts travel with the offline puzzle. Only new indices create tasks.
// Store the original price with each task so a catalog edit cannot change a refund.
function reconcileClaims(game,current){
 const now=Date.now(),total=earned(game)
 if(!Number.isSafeInteger(total))deny(400,'Punktestand ungültig.')
 const times=Array.isArray(game.claimTimes)?game.claimTimes.slice(-100):[]
 const requested=game.redeemed||{}
 const modern=game.rewardSpent!==undefined
 const undo=game.undoReceipt
 delete game.claimTimes
 delete game.undoReceipt
 const claims=[...(current?.adminClaims||[])]
 const counts={...current?.redeemed}
 let spent=number(current?.rewardSpent),last=current?.lastClaim||null
 let receipt=current?.lastReceipt||null,cost=number(current?.lastCost)
 // An offline cancellation may arrive together with a new purchase of the
 // same reward. Process the matching receipt before comparing the counts.
 if(receipt&&undo===receipt&&cost>0&&cost<=spent){
  const index=claims.findIndex(c=>c.rewardId===last&&c.index===counts[last]&&!c.doneAt)
  if(index>=0){
   claims.splice(index,1)
   spent-=cost
   counts[last]--
   last=receipt=null
   cost=0
  }
 }
 const pending=[]
 for(const reward of catalog){
  const before=number(counts[reward.id])
  const after=number(requested[reward.id])
  if(after<=before)continue
  // An imported copy carries previous purchases but no new obligations.
  const entries=times.filter(t=>t?.id===reward.id)
  if(!current&&!entries.length){
   counts[reward.id]=after
   continue
  }
  if(after-before>100)continue
  for(let i=before+1;i<=after;i++){
   const event=entries.find(t=>t.index===i)
   if(!current&&!event){counts[reward.id]=i;continue}
   if(modern&&!event)break
   const at=number(event?.at)&&event.at<=now?event.at:now
   pending.push({reward,index:i,event,at})
  }
 }
 if(!current){
  const newCost=pending.reduce((n,p)=>n+number(p.event?.cost),0)
  spent=Math.max(0,number(game.rewardSpent)-newCost)
 }
 pending.sort((a,b)=>a.at-b.at||times.indexOf(a.event)-times.indexOf(b.event))
 for(const {reward,index,event,at} of pending){
  if(number(counts[reward.id])+1!==index||spent+reward.step>total)continue
  if(modern&&(event.cost!==reward.step||!validKey(event.receipt)))continue
  cost=reward.step
  spent+=cost
  last=reward.id
  receipt=modern?event.receipt:randomId().slice(0,32)
  counts[last]=index
  claims.push({id:randomId(),rewardId:last,index,reward:reward.name,cost,at,due:at+day,doneAt:null})
 }
 game.points=Math.max(0,total-spent)
 game.rewardSpent=spent
 game.lastClaim=last
 game.lastCost=cost
 game.lastReceipt=receipt
 game.adminClaims=claims
 game.redeemed=counts
}
function players(){
 const list=[],claims=[]
 let unreadable=0
 for(const key of allKeys()){
  try{
   const game=load(key)
   if(!sanitizeState(game))throw Error()
   const p=player(key,game)
   list.push(p)
   for(const c of game.adminClaims||[])claims.push({...c,playerId:p.id,player:p.name||'Gast '+p.id.slice(0,6)})
  }catch{unreadable++}
 }
 const open=claims.filter(c=>!c.doneAt).sort((a,b)=>a.due-b.due)
 const done=claims.filter(c=>c.doneAt).sort((a,b)=>b.doneAt-a.doneAt).slice(0,10)
 return {players:list,unreadable,catalog,turnBonus,claims:[...open,...done],serverTime:Date.now()}
}
const deny=(code,message)=>{throw Object.assign(Error(message),{code})}
async function body(req){
 const chunks=[]
 let size=0
 for await(const part of req){
  size+=part.length
  if(size>65536)deny(413,'Anfrage zu groß')
  chunks.push(part)
 }
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{deny(400,'Ungültige Eingabe')}
}
function checkPassword(input){
 if(typeof input!=='string')return false
 const a=Buffer.from(password),b=Buffer.from(input)
 return a.length===b.length&&crypto.timingSafeEqual(a,b)
}
const cleanup=require('./cleanup')({
 dir:data,fail:deny,keys:allKeys,id:playerId,retire:true,
 files(key){
  const folder=backupDir(key)
  const copies=fs.existsSync(folder)?fs.readdirSync(folder).filter(n=>/^\d+-[a-f0-9]{8}\.json$/.test(n)).map(n=>folder+'/'+n):[]
  return [fileFor(key),...copies]
 },
 describe(key,game,stat){
  if(!sanitizeState(game))throw Error('Ungültiger Spielstand')
  const open=game.adminClaims?.filter(c=>!c.doneAt).length||0
  const guest=!clean(game.playerName,30)&&!game.points&&!game.done&&!game.help.length&&!game.adminBonus&&
   !game.results?.some(r=>r?.solved||r?.high)&&!game.adminClaims?.length&&!Object.values(game.redeemed||{}).some(Boolean)&&
   !game.notes?.some(Boolean)&&game.grid.every((n,i)=>n===game.start[i])
  return {guest,name:clean(game.playerName,30)||'Gast',seen:Math.max(stat.mtimeMs,presence.get(key)?.seen||0),
   info:game.points+' Punkte · '+(game.done?'Gelöst':'Spielstand'),done:game.done,lock:open?'Belohnung offen':''}
 },
 remove:key=>presence.delete(key),restore:()=>{}
})
function admin(req,path,input){
 const post=req.method==='POST'
 if(post&&req.headers['content-type']!=='application/json')deny(415,'JSON erwartet')
 const now=Date.now()
 if(path==='/admin/api/login'&&post){
  const ip=req.socket.remoteAddress
  const tries=(failures.get(ip)||[]).filter(ts=>now-ts<60000)
  if(tries.length>=8)deny(429,'Zu viele Versuche. Bitte eine Minute warten.')
  if(!checkPassword(input?.password)){
   failures.set(ip,[...tries,now])
   deny(401,'Passwort stimmt nicht.')
  }
  failures.delete(ip)
  for(const [id,expires] of sessions)if(expires<=now)sessions.delete(id)
  const token=randomId()
  sessions.set(token,now+8*3600000)
  return {token}
 }
 const token=/^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization||'')?.[1]
 if(!(sessions.get(token)>now))deny(401,'Bitte erneut anmelden.')
 if(path==='/admin/api/logout'&&post){sessions.delete(token);return {ok:true}}
 if(path==='/admin/api/cleanup')return post?cleanup.change(input):cleanup.list()
 if(path==='/admin/api/players'&&!post)return players()
 if(path==='/admin/api/turn-bonus'&&post){
  if(!validTurnBonus(input))deny(400,'Bitte gib ganze Punkte innerhalb der Grenzen ein.')
  if(input.previous?.points!==turnBonus.points||input.previous?.limit!==turnBonus.limit)
   deny(409,'Der Drehbonus wurde inzwischen geändert. Bitte öffne die Einstellungen erneut.')
  const updated={points:input.points,limit:input.limit}
  write(turnBonusFile,updated)
  turnBonus=updated
  return {turnBonus}
 }
 if(path==='/admin/api/rewards'&&post){
  const name=clean(input.name,60)
  if(!name||!Number.isSafeInteger(input.step)||input.step<1||input.step>1e9)deny(400,'Bitte Name und gültige Punktzahl angeben.')
  const found=catalog.find(r=>r.id===input.id)
  if(input.id&&!found)deny(404,'Belohnung nicht gefunden.')
  const updated=found?catalog.map(r=>r===found?{...r,name,step:input.step}:r):
   [...catalog,{id:'custom'+crypto.randomBytes(6).toString('hex'),name,step:input.step,icon:'gift',goal:'zur nächsten Belohnung'}]
  if(updated.length>50)deny(400,'Maximal 50 Belohnungen.')
  write(catalogFile,updated)
  catalog=updated
  return {catalog}
 }
 const match=path.match(/^\/admin\/api\/players\/([a-f0-9]{20})(?:\/(bonus|backup|restore|complete))?$/)
 if(!match)deny(404,'Unbekannte Aktion.')
 const key=allKeys().find(k=>playerId(k)===match[1])
 if(!key)deny(404,'Spielstand nicht gefunden.')
 const game=load(key)
 if(!post&&!match[2])return player(key,game,true)
 if(!post)deny(405,'POST erwartet.')
 if(match[2]==='complete'){
  const claim=game.adminClaims?.find(c=>c.id===input?.id)
  if(!claim)deny(404,'Einlösung ist nicht mehr offen. Bitte aktualisieren.')
  if(!claim.doneAt){
   claim.doneAt=now
   if(claim.rewardId===game.lastClaim&&claim.index===game.redeemed?.[game.lastClaim]){
    game.lastClaim=game.lastReceipt=null
    game.lastCost=0
   }
   const file=fileFor(key)
   write(file,game,fs.statSync(file).mtime)
  }
  return {doneAt:claim.doneAt}
 }
 if(match[2]==='backup'){
  archive(key,game,'Manuell')
 }else if(match[2]==='bonus'){
  const n=input.points
  if(!Number.isSafeInteger(n)||n<1||n>1000000||!Number.isSafeInteger(earned(game)+n))deny(400,'Bitte 1 bis 1.000.000 Punkte angeben.')
  if(input.previous!==number(game.adminBonus))deny(409,'Punktestand wurde geändert. Bitte erneut prüfen.')
  archive(key,game,'Vor Bonus')
  game.points+=n
  game.adminBonus=number(game.adminBonus)+n
  write(fileFor(key),game)
 }else if(match[2]==='restore'){
  if(!/^\d+-[a-f0-9]{8}$/.test(input.id))deny(400,'Ungültige Sicherung.')
  const file=backupDir(key)+'/'+input.id+'.json'
  if(!fs.existsSync(file))deny(404,'Sicherung nicht gefunden.')
  const restored=read(file).game
  if(!sanitizeState(restored))deny(400,'Sicherung ungültig.')
  archive(key,game,'Vor Wiederherstellung')
  // Restoring a puzzle must not recreate, cancel or complete actual promises.
  restored.adminClaims=game.adminClaims||[]
  const balance=Math.max(0,earned(restored)-number(game.rewardSpent))
  Object.assign(restored,wallet(game),{points:balance})
  delete restored.claimTimes
  delete restored.undoReceipt
  restored.foodSource=game.foodSource||playerId(key)
  restored.foodRounds=game.foodRounds||0
  restored.foodSolved=Math.max(game.foodSolved||0,solvedCount(game),solvedCount(restored))
  restored.restoreId=randomId()
  write(fileFor(key),restored)
  presence.delete(key)
 }else deny(404,'Unbekannte Aktion.')
 return player(key,load(key),true)
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 const reply=(status,data)=>{res.writeHead(status);res.end(data===undefined?undefined:JSON.stringify(data))}
 const get=req.method==='GET'
 const path=req.url
 try{
  if(get&&['/','/admin','/admin/'].includes(path)){
   res.setHeader('Content-Type','text/html; charset=utf-8')
   let html=fs.readFileSync(__dirname+(path==='/'?'/index.html':'/admin.html'),'utf8')
   if(path==='/'){
    html=html.replace('/*TURN_BONUS*/{points:10,limit:0}',JSON.stringify({points:turnBonus.points,limit:turnBonus.limit}))
    html=html.replace('/*REWARDS*/[]',()=>JSON.stringify(catalog).replaceAll('<','\\u003c'))
   }else{
    const nonce=randomId()
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    html=html.replace('<script>', '<script nonce="'+nonce+'">')
   }
   res.writeHead(200);return res.end(html)
  }
  if(path.startsWith('/admin/api/')){
   if(!get&&req.method!=='POST')deny(405,'Ungültige Methode.')
   if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)deny(403,'Falscher Ursprung.')
   return reply(200,admin(req,path,get?null:await body(req)))
  }
  const key=req.headers['x-save']
  if(!validKey(key)||!['/save','/presence'].includes(path))return reply(404)
  if(path==='/presence'&&req.method==='POST'){
   const report=await body(req)
   if(cleanup.hidden(key))return reply(410)
   const game=load(key)
   if(!game)return reply(404)
   const status=['playing','paused','done','offline'].includes(report.status)?report.status:'offline'
   presence.set(key,{seen:Date.now(),status,share:report.share===true,selected:number(report.selected),seconds:number(report.seconds)})
   payout(res,game.foodSource||playerId(key),Math.floor(earned(game)/10),{rounds:game.foodRounds,raw:earned(game)})
   return reply(200,{id:playerId(key).slice(0,6),catalog,turnBonus,lastReceipt:game.lastReceipt||null,restoreId:game.restoreId||null,bonus:number(game.adminBonus)})
  }
  if(path!=='/save')return reply(405)
  if(cleanup.hidden(key))return reply(410)
  if(get){
   const game=load(key)
   if(game){
    cleanup.visit(key)
    delete game.adminClaims
    game.foodSource=game.foodSource||playerId(key)
    payout(res,game.foodSource,Math.floor(earned(game)/10),{rounds:game.foodRounds,raw:earned(game)})
   }
   return reply(200,game)
  }
  if(req.method!=='PUT')return reply(405)
  const game=await body(req)
  if(cleanup.hidden(key))return reply(410)
  if(!sanitizeState(game))return reply(400)
  const current=load(key)
  if(current&&(game.restoreId||null)!==(current.restoreId||null))return reply(409)
  const credit=number(current?.adminBonus)
  if(current&&credit>number(game.adminBonus))game.points+=credit-number(game.adminBonus)
  game.adminBonus=credit
  game.restoreId=current?.restoreId||null
  game.playerName=clean(game.playerName??current?.playerName,30)
  // A copy restored via the private code keeps its original points identity.
  game.foodSource=current?.foodSource||(!current&&/^[a-f0-9]{20}$/.test(game.foodSource)?game.foodSource:playerId(key))
  const previousSolved=current?.foodSolved??solvedCount(current)
  game.foodSolved=Math.max(previousSolved,solvedCount(game))
  game.foodRounds=(current?.foodRounds||0)+Number(game.done&&game.foodSolved>previousSolved&&(current!=null||game.foodSource===playerId(key)))
  const modern=game.rewardSpent!==undefined
  const submitted=wallet(game)
  reconcileClaims(game,current)
  write(fileFor(key),game)
  payout(res,game.foodSource,Math.floor(earned(game)/10),{rounds:game.foodRounds,raw:earned(game)})
  // A stale price or an already fulfilled task must not replace the puzzle.
  const actual=wallet(game)
  if(modern&&(submitted.rewardSpent!==actual.rewardSpent||submitted.lastReceipt!==actual.lastReceipt||
     submitted.lastClaim!==actual.lastClaim||submitted.lastCost!==actual.lastCost||
     catalog.some(({id})=>number(submitted.redeemed[id])!==number(actual.redeemed[id])))){
   return reply(200,{wallet:actual,bonus:credit})
  }
  return reply(204)
 }catch(err){
  if(Number.isInteger(err.code))return reply(err.code,{error:err.message})
  return reply(500,{error:'Speichern oder Laden fehlgeschlagen.'})
 }
})
if(require.main===module)server.listen(Number(process.env.PORT)||8080,process.env.HOST||'0.0.0.0')
module.exports=server
