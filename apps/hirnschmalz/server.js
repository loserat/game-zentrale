'use strict'
const fs=require('node:fs')
const http=require('node:http')
const {randomInt,randomBytes}=require('node:crypto')
const Game=require('./game')
const {createAdmin,archiveResult}=require('../boards/admin')
const files={'/':'public/index.html','/play.js':'public/play.js','/style.css':'public/style.css','/hirn.svg':'public/hirn.svg','/mascot.svg':'public/mascot.svg','/invite.js':'../boards/app/invite.js','/qr.js':'../../shared/qr.js','/open-tables.js':'../../shared/open-tables.js'}
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
const token=()=>randomBytes(24).toString('hex')
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
async function body(req){
 if(req.headers['content-type']!=='application/json')fail(415,'JSON erwartet.')
 let text=''
 req.setEncoding('utf8')
 for await(const part of req){text+=part;if(text.length>4096)fail(413,'Eingabe zu lang.')}
 try{return JSON.parse(text)||{}}catch{fail(400,'Ungültige Eingabe.')}
}
function create(dir,password){
 fs.mkdirSync(dir,{recursive:true})
 const payout=require('../../shared/food')(dir,'hirn')
 const rooms=new Map()
 const admin=createAdmin(password,rooms,fail)
 const file=code=>dir+'/duell-'+code+'.json'
 for(const name of fs.readdirSync(dir)){
  const code=/^duell-([A-Z2-9]{6})\.json$/.exec(name)?.[1]
  if(code)rooms.set(code,JSON.parse(fs.readFileSync(file(code))))
 }
 const cleanup=require('../../cleanup')({
  dir,fail,keys:()=>rooms.keys(),id:code=>code,files:code=>[file(code)],
  describe(code,room){
   const g=room.game,waiting=room.tokens.length===1
   return {name:g.players.slice(0,g.solo?1:room.tokens.length).map(p=>p.name).join(' & '),seen:room.updated,
    info:(waiting?'Wartet':g.done?'Beendet':'Training')+' · '+g.moves+' Aufgaben',done:g.done,waiting}
  },
  remove(code){rooms.delete(code);admin.forget(code)},restore:(code,room)=>rooms.set(code,room)
 })
 function save(code,room,now){
  room.updated=now
  room.rev++
  if(room.game.done&&!room.finished)room.finished=now
  const path=file(code)
  fs.writeFileSync(path+'.tmp',JSON.stringify(room),{mode:0o600})
  fs.renameSync(path+'.tmp',path)
  rooms.set(code,room)
 }
 function expire(){
  for(const [code,r] of rooms)if(r.tokens.length===1&&Date.now()-r.updated>86400000){
   fs.unlinkSync(file(code));rooms.delete(code);admin.forget(code)
  }
 }
 expire()
 const timer=setInterval(expire,600000)
 timer.unref()
 function play(input,res){
  let {code,op,token:key}=input
  const name=typeof input.name==='string'?input.name.trim():''
  if(['create','join','rename'].includes(op)&&(!name||name.length>15||/[<>\x00-\x1f]/.test(name)))fail(400,'Bitte gib einen Namen mit bis zu 15 Zeichen ein.')
  const now=Date.now()
  if(op==='create'){
   let rules
   try{rules=Game.settings(input.rules)}catch{fail(400,'Bitte prüfe deine Auswahl.')}
   const bot=rules.mode==='bot'
   const game=Game.fresh([name,bot?'Pip':'Gast'],rules,now)
   if(!bot&&!game.solo&&[...rooms.values()].filter(r=>r.tokens.length===1).length>=100)fail(429,'Zu viele offene Tische.')
   do{code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')}while(rooms.has(code)||cleanup.hidden(code))
   key=token()
   const ready=bot||game.solo
   save(code,{created:now,started:ready?now:null,rev:0,tokens:ready?[key,null]:[key],game,bot,again:[]},now)
  }
  if(typeof code!=='string'||!/^[A-Z2-9]{6}$/.test(code))fail(400,'Der Tischcode hat sechs Zeichen.')
  if(cleanup.hidden(code))fail(410,'Dieser Tisch wurde entfernt.')
  const stored=rooms.get(code)
  if(!stored)fail(404,'Tisch nicht gefunden.')
  const room=structuredClone(stored),g=room.game
  if(op==='join'){
   if(room.tokens.length!==1)fail(409,'Dieser Tisch ist bereits voll.')
   if(g.players[0].name.toLowerCase()===name.toLowerCase())fail(400,'Bitte wähle einen anderen Namen.')
   key=token()
   room.tokens.push(key)
   g.players[1].name=name
   room.started=now
  }
  const seat=room.tokens.indexOf(key)
  if(typeof key!=='string'||seat<0)fail(403,'Kein Platz an diesem Tisch.')
  const ready=room.tokens.length===2
  let changed=Game.settle(g,now)
  if(op==='rename')g.players[seat].name=name
  else if(op==='move'){
   if(!ready)fail(409,'Der zweite Platz ist noch frei.')
   if(!changed||g.phase==='play'){
    try{Game.play(g,seat,input.action,now)}catch(e){fail(409,e.message)}
   }
  }else if(op==='again'){
   if(!g.done||input.run!==g.run||room.again.includes(seat))fail(409,'Die Runde hat sich geändert.')
   room.again.push(seat)
   if(g.solo||room.bot||room.again.length===2){
    archiveResult(room)
    room.game=Game.fresh(g.players.map(p=>p.name),g.rules,now)
    room.again=[]
   }
  }else if(!['sync','create','join'].includes(op))fail(400,'Unbekannte Aktion.')
  if(changed||!['sync','create'].includes(op))save(code,room,now)
  cleanup.visit(code)
  admin.visit(code,seat)
  const state=Game.view(room.game,seat,now)
  if(state.done&&state.history.some(q=>q.answers[seat]?.index>=0)){
   const team=state.rules.mode==='team'
   const win=team?state.correct[0]+state.correct[1]>=Math.ceil(state.moves*1.4):state.winner===seat
   payout(res,key+state.run,0,{rounds:1,wins:Number(win),solo:Number(state.solo),
    pairs:state.rules.mode==='daily'?state.day:0,raw:Math.round(state.scores[seat]/state.moves)})
  }
  return {code,token:key,seat,bot:room.bot,ready,game:state,updated:room.updated,again:room.again,rev:room.rev}
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  res.setHeader('Content-Type','application/json; charset=utf-8')
  try{
   const url=req.url
   if(req.method==='GET'&&Object.hasOwn(files,url)){
    const f=files[url]
    let data=fs.readFileSync(__dirname+'/'+f)
    const host=process.env.TWIST_LAN_IP
    if(url==='/'&&require('node:net').isIPv4(host))data=data.toString().replace('</head>','<meta name="lan-host" content="'+host+'"></head>')
    res.setHeader('Content-Type',types[f.split('.').pop()]+'; charset=utf-8')
    return res.end(data)
   }
   if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&!['http://','https://'].some(p=>req.headers.origin===p+req.headers.host)))fail(403,'Falscher Ursprung.')
   if(req.method==='GET'&&url==='/open-tables')return res.end(JSON.stringify(admin.openTables()))
   if(url.startsWith('/admin/api/'))return res.end(JSON.stringify(admin.api(req,new URL(url,'http://localhost'),req.method==='POST'?await body(req):{},cleanup)))
   if(req.method!=='POST'||url!=='/table')fail(404,'Nicht gefunden.')
   return res.end(JSON.stringify(play(await body(req),res)))
  }catch(e){res.statusCode=e.status||500;res.end(JSON.stringify({error:e.status?e.message:'Speichern oder Laden fehlgeschlagen.'}))}
 })
 server.on('close',()=>clearInterval(timer))
 return server
}
module.exports=create
if(require.main===module)create('/data',fs.readFileSync('/run/secrets/admin-password','utf8').trim()).listen(8080)
