'use strict'
const foodReceipts=require('../../shared/food')
const http=require('node:http')
const fs=require('node:fs')
const {randomBytes,timingSafeEqual,createHash}=require('node:crypto')
const Arena=require('./public/arena')
const files={'/':'index.html','/sport.css':'sport.css','/arena.js':'arena.js','/play.js':'play.js','/icon.svg':'icon.svg'}
const types={html:'text/html',css:'text/css',svg:'image/svg+xml',js:'text/javascript'}
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
async function body(req){
  if(req.headers['content-type']!=='application/json')fail(415,'JSON erwartet.')
  const chunks=[]
  let size=0
  for await(const part of req){
    if((size+=part.length)>4096)fail(413,'Eingabe zu lang.')
    chunks.push(part)
  }
  try{return JSON.parse(Buffer.concat(chunks).toString())||{}}catch{fail(400,'Ungültige Eingabe.')}
}
function create(dir,password){
  if(!password||password.length<16)throw Error('Zugang fehlt')
  fs.mkdirSync(dir,{recursive:true})
  const payout=foodReceipts(dir,'blocksport')
  const players=new Map(),sessions=new Map(),failures=new Map()
  for(const file of fs.readdirSync(dir).filter(f=>/^[a-f0-9]{64}\.json$/.test(f))){
    const p=JSON.parse(fs.readFileSync(dir+'/'+file))
    players.set(file.slice(0,-5),p)
  }
  function report(p,now){
    const g=p.game
    const grid=g.grid.slice()
    if(!g.done)for(const [x,y,c] of g.active)grid[(g.y+y)*Arena.W+g.x+x]=c
    return {id:p.id,name:p.name,points:g.points,best:p.best,level:Arena.level(g),lines:g.lines,groups:g.groups,chain:g.topChain,
      turns:g.turns,seen:p.at,grid,status:g.done?'done':p.status==='playing'&&now-p.at<12000?'playing':'paused'}
  }
  const cleanup=require('../../cleanup')({
    dir,fail,retire:true,keys:()=>players.keys(),id:key=>key.slice(0,20),files:key=>[dir+'/'+key+'.json'],
    describe:(key,p)=>({name:p.name,seen:p.at,info:'Rekord '+p.best+' · '+p.game.points+' Punkte',done:p.game.done}),
    remove:key=>players.delete(key),restore:(key,p)=>players.set(key,p)
  })
  return http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
    const json=data=>{res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data))}
    try{
      const path=req.url,post=req.method==='POST',get=req.method==='GET'
      if(get&&Object.hasOwn(files,path)){
        const f=files[path]
        res.setHeader('Content-Type',types[f.split('.').pop()]+'; charset=utf-8')
        return res.end(fs.readFileSync(__dirname+'/public/'+f))
      }
      if(req.headers.origin&&!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))fail(403,'Falscher Ursprung.')
      if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Falscher Ursprung.')
      const now=Date.now()
      if(get&&path==='/best'){
        return json([...players.values()].filter(p=>p.best>0).sort((a,b)=>b.best-a.best).slice(0,10).map(p=>({name:p.name,best:p.best})))
      }
      if(path==='/round'&&(get||post)){
        const key=req.headers['x-player']
        if(!/^[a-f0-9]{48}$/.test(key||''))fail(401,'Spielzugang fehlt.')
        const id=createHash('sha256').update(key).digest('hex')
        if(get){
          const record=players.get(id)
          if(cleanup.hidden(id))fail(410,'Profil entfernt.')
          if(record)cleanup.visit(id)
          if(record)payout(res,id,Math.floor((record.lifetime??record.best)/50),{rounds:record.foodRounds,raw:record.lifetime??record.best})
          return json(record||null)
        }
        const {name,game,status,seq}=await body(req)
        if(typeof name!=='string'||!name.trim()||name.length>18||/[<>\x00-\x1f]/.test(name)||!Arena.valid(game)
          ||!['playing','paused','done'].includes(status)||!Number.isSafeInteger(seq)||seq<1)fail(400,'Ungültige Partie.')
        if(cleanup.hidden(id))fail(410,'Profil entfernt.')
        const previous=players.get(id)
        if(previous&&seq<=previous.seq)fail(409,'Neuerer Spielstand vorhanden.')
        if(!previous&&players.size>=500)fail(503,'Profilgrenze erreicht.')
        // Keep the previous best as initial credit. Only new points count on later rounds.
        const old=previous?.game
        const restarted=old&&(game.turns<old.turns||game.points<old.points)
        const gain=Math.max(0,game.points-(restarted?0:old?.points||0))
        const lifetime=(previous?.lifetime??previous?.best??0)+gain
        const foodRounds=(previous?.foodRounds||0)+Number(game.done&&!old?.done)
        const record={lifetime,foodRounds,id:id.slice(0,20),name:name.trim(),game,status,at:Date.now(),seq,best:Math.max(game.points,previous?.best||0)}
        const file=dir+'/'+id+'.json'
        fs.writeFileSync(file+'.tmp',JSON.stringify(record),{mode:0o600})
        fs.renameSync(file+'.tmp',file)
        players.set(id,record)
        payout(res,id,Math.floor(record.lifetime/50),{rounds:foodRounds,raw:record.lifetime})
        return json({best:record.best})
      }
      if(path==='/admin/api/login'&&post){
        const input=await body(req),ip=req.socket.remoteAddress
        for(const [key,until] of sessions)if(until<=now)sessions.delete(key)
        for(const [key,v] of failures)if(v.until<=now)failures.delete(key)
        const count=failures.get(ip)||{until:now+60000,n:0}
        if(count.n>=8)fail(429,'Bitte eine Minute warten.')
        const given=Buffer.from(typeof input.password==='string'?input.password:'')
        const expected=Buffer.from(password)
        if(given.length!==expected.length||!timingSafeEqual(given,expected)){
          count.n++;failures.set(ip,count);fail(401,'Zugang prüfen.')
        }
        failures.delete(ip)
        const token=randomBytes(32).toString('hex')
        sessions.set(token,now+2*3600000)
        return json({token})
      }
      if(path.startsWith('/admin/api/')){
        const key=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1]
        if(!(sessions.get(key)>now))fail(401,'Anmeldung erforderlich.')
        if(post&&path==='/admin/api/logout'){sessions.delete(key);return json({ok:true})}
        if(path==='/admin/api/cleanup')return json(post?cleanup.change(await body(req)):get?cleanup.list():fail(405,'Ungültige Methode.'))
        if(get&&path==='/admin/api/players')return json({players:[...players.values()].map(p=>report(p,now)).sort((a,b)=>b.seen-a.seen)})
      }
      fail(404,'Nicht gefunden.')
    }catch(error){res.statusCode=error.status||500;json({error:error.status?error.message:'Dienst nicht verfügbar.'})}
  })
}
if(require.main===module)create('/data',fs.readFileSync('/run/secrets/blocksport','utf8').trim()).listen(8080)
module.exports=create
