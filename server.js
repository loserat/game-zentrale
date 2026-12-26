'use strict'
const fs=require('node:fs')
const http=require('node:http')
const crypto=require('node:crypto')
const data=process.env.SUDOKU_DATA||'/data'
const password=fs.readFileSync(process.env.ADMIN_FILE||'/run/secrets/admin-password','utf8').trim()
if(password.length<16)throw Error('Admin-Passwort fehlt oder zu kurz')
const defaults=fs.existsSync(__dirname+'/rewards.json')?require('./rewards.json'):require('./rewards.example.json')
const catalogFile=data+'/belohnungen.json'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
let catalog=fs.existsSync(catalogFile)?read(catalogFile):defaults
const sessions=new Map(), failures=new Map(), presence=new Map()
const randomId=()=>crypto.randomBytes(24).toString('hex')
const playerId=key=>crypto.createHash('sha256').update(key).digest('hex').slice(0,20)
const fileFor=key=>data+'/'+key+'.json'
const backupDir=key=>data+'/sicherungen/'+playerId(key)
const load=key=>fs.existsSync(fileFor(key))?read(fileFor(key)):null
const validKey=key=>/^[a-f0-9]{32}$/.test(key)
const allKeys=()=>fs.readdirSync(data).filter(f=>/^[a-f0-9]{32}\.json$/.test(f)).map(f=>f.slice(0,-5))
const number=n=>Number.isSafeInteger(n)&&n>=0?n:0
const clean=(value,max)=>typeof value==='string'?value.replace(/[<>\x00-\x1f]/g,'').trim().slice(0,max):''
function write(file,value){
 fs.writeFileSync(file+'.tmp',JSON.stringify(value),{mode:0o600})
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
 const prefs=game.prefs||{}
 const result={
  id,name:clean(game.playerName,30),status,live,saved,seen:p?.seen||saved,
  points:number(game.points),seconds:recent?p.seconds:number(game.seconds),level:game.level,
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
  return {name:r.name,used,available:Math.max(0,Math.floor(game.points/r.step)-used)}
 })
 result.bonus=number(game.adminBonus)
 result.backups=backups(key)
 if(live){
  result.board={grid:game.grid,start:game.start.map(Boolean),selected:p.selected,
   notes:game.grid.map((_,i)=>number(game.notes?.[i])),orientation:number(game.orientation)%4}
 }
 return result
}
function players(){
 const list=[]
 let unreadable=0
 for(const key of allKeys()){
  try{
   const game=load(key)
   if(!sanitizeState(game))throw Error()
   list.push(player(key,game))
  }catch{unreadable++}
 }
 return {players:list,unreadable,catalog}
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
 if(path==='/admin/api/players'&&!post)return players()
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
 const match=path.match(/^\/admin\/api\/players\/([a-f0-9]{20})(?:\/(bonus|backup|restore))?$/)
 if(!match)deny(404,'Unbekannte Aktion.')
 const key=allKeys().find(k=>playerId(k)===match[1])
 if(!key)deny(404,'Spielstand nicht gefunden.')
 const game=load(key)
 if(!post&&!match[2])return player(key,game,true)
 if(!post)deny(405,'POST erwartet.')
 if(match[2]==='backup'){
  archive(key,game,'Manuell')
 }else if(match[2]==='bonus'){
  const n=input.points
  if(!Number.isSafeInteger(n)||n<1||n>1000000||!Number.isSafeInteger(game.points+n))deny(400,'Bitte 1 bis 1.000.000 Punkte angeben.')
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
   const game=load(key)
   if(!game)return reply(404)
   const status=['playing','paused','done','offline'].includes(report.status)?report.status:'offline'
   presence.set(key,{seen:Date.now(),status,share:report.share===true,selected:number(report.selected),seconds:number(report.seconds)})
   return reply(200,{id:playerId(key).slice(0,6),catalog,restoreId:game.restoreId||null,bonus:number(game.adminBonus)})
  }
  if(path!=='/save')return reply(405)
  if(get)return reply(200,load(key))
  if(req.method!=='PUT')return reply(405)
  const game=await body(req)
  if(!sanitizeState(game))return reply(400)
  const current=load(key)
  if(current&&(game.restoreId||null)!==(current.restoreId||null))return reply(409)
  const credit=number(current?.adminBonus)
  if(current&&credit>number(game.adminBonus))game.points+=credit-number(game.adminBonus)
  game.adminBonus=credit
  game.restoreId=current?.restoreId||null
  game.playerName=clean(game.playerName??current?.playerName,30)
  write(fileFor(key),game)
  return reply(204)
 }catch(err){
  if(Number.isInteger(err.code))return reply(err.code,{error:err.message})
  return reply(500,{error:'Speichern oder Laden fehlgeschlagen.'})
 }
})
if(require.main===module)server.listen(Number(process.env.PORT)||8080,process.env.HOST||'0.0.0.0')
module.exports=server
