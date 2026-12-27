'use strict'
const http=require('node:http')
const fs=require('node:fs')
const {randomBytes,timingSafeEqual,createHash}=require('node:crypto')
const {adopt,care,view}=require('./pflege')
const files={'/':'index.html','/pony.css':'pony.css','/pony.js':'pony.js','/qr.js':'qr.js','/icon.svg':'icon.svg','/wiese.svg':'wiese.svg'}
files['/kotzi/']='kotzi/index.html'
files['/kotzi']='kotzi/index.html'
for(const file of ['kotzi.css','icon.svg','zimmer.svg','app.webmanifest'])files['/kotzi/'+file]='kotzi/'+file
const types={webmanifest:'application/manifest+json',html:'text/html',css:'text/css',svg:'image/svg+xml',js:'text/javascript'}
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
  const market=require('./markt')(dir)
  const sessions=new Map(),failures=new Map()
  // Separate save directories and inventory IDs. Only the personal balance is shared.
  function collection(kind,folder){
    fs.mkdirSync(folder,{recursive:true})
    const players=new Map()
    for(const file of fs.readdirSync(folder).filter(f=>/^[a-f0-9]{64}\.json$/.test(f))){
      players.set(file.slice(0,-5),JSON.parse(fs.readFileSync(folder+'/'+file)))
    }
    function store(id,p){
      const file=folder+'/'+id+'.json'
      fs.writeFileSync(file+'.tmp',JSON.stringify(p),{mode:0o600})
      fs.renameSync(file+'.tmp',file)
      players.set(id,p)
    }
    const basketId=id=>kind==='cat'?'cat:'+id:id
    const stock=(id,p)=>market.stock(basketId(id),p,kind)
    function report(now){
      return [...players].map(([id,p])=>({
        ...view(p,now),stock:stock(id,p),id:id.slice(0,20),seen:p.at,
        status:p.nap!==null&&now<p.nap+60000?'sleeping':'awake'
      })).sort((a,b)=>b.seen-a.seen)
    }
    const cleanup=require('../../cleanup')({
      dir:folder,fail,retire:true,keys:()=>players.keys(),id:key=>key.slice(0,20),files:key=>[folder+'/'+key+'.json'],
      describe(key,p){
        const units=Object.values(stock(key,p)).reduce((sum,n)=>sum+n,0)
        return {name:p.name,seen:p.at,info:view(p,Date.now()).bond+' Herzen · '+units+' im Futterkorb',lock:p.nap!==null&&p.nap+60000>Date.now()?'Schläft gerade':''}
      },
      remove:key=>players.delete(key),restore:(key,p)=>players.set(key,p)
    })
    return {players,store,stock,report,basketId,cleanup}
  }
  const groups={pony:collection('pony',dir),cat:collection('cat',dir+'/kotzi')}
  const server=http.createServer(async(req,res)=>{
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
        let data=fs.readFileSync(__dirname+(f==='qr.js'?'/../../shared/qr.js':'/public/'+f))
        const host=process.env.TWIST_LAN_IP||''
        if(f.endsWith('.html')&&require('node:net').isIPv4(host)){
          data=data.toString().replace('</head>','<meta name="lan-host" content="'+host+'"></head>')
        }
        return res.end(data)
      }
      if(req.headers.origin&&!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))fail(403,'Falscher Ursprung.')
      if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Falscher Ursprung.')
      const now=Date.now()
      if((path==='/pony'||path==='/pony/kotzi')&&(get||post)){
        const kind=path==='/pony'?'pony':'cat'
        const {players,store,stock,basketId}=groups[kind]
        const key=req.headers[kind==='cat'?'x-cat':'x-pony']
        if(!/^[a-f0-9]{48}$/.test(key||''))fail(401,'Zugang fehlt.')
        const id=createHash('sha256').update(key).digest('hex')
        // Erst nach dem Einlesen den aktuellen Stand holen, auch bei zwei Geräten.
        const input=post?await body(req):null
        if(groups[kind].cleanup.hidden(id))fail(410,'Im Adminbereich entfernt. Du kannst einen neuen Liebling aufnehmen.')
        const old=players.get(id),at=Date.now()
        if(old)groups[kind].cleanup.visit(id)
        if(!old&&input?.action!=='adopt')fail(404,kind==='cat'?'Diese Katze wurde nicht gefunden.':'Dieses Pony wurde nicht gefunden.')
        const owner=market.collect(req,res)
        function send(p,text,claim=false){
          const state=view(p,at)
          state.reward=market.careReward(owner,basketId(id),kind,state,claim)
          return json({[kind]:{...state,stock:stock(id,p)},wallet:market.account(owner,kind),text})
        }
        if(get)return send(old)
        if(input.action==='claim')return send(old,undefined,true)
        if(input.action==='buy'){
          market.buy(owner,basketId(id),input,fail,kind)
          return send(old)
        }
        if(input.action==='adopt'&&old)fail(409,'Der Name wurde schon vergeben.')
        if(!old&&players.size>=500)fail(503,'Alle Plätze sind belegt.')
        let result
        try{
          result=old?care(old,input,at,stock(id,old),kind):{p:adopt(input,at,kind)}
        }catch(e){fail(400,e.message)}
        if(!result.text)store(id,result.p)
        const completed=!result.text&&result.p.daily.tasks.length===3&&
          (old?.daily?.day!==result.p.daily.day||old.daily.tasks.length<3)
        return send(players.get(id),result.text,completed)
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
        if((get||post)&&path==='/admin/api/points')return json(market.settings(post?await body(req):undefined,fail))
        if((get||post)&&['/admin/api/cleanup','/admin/api/cats/cleanup'].includes(path)){
          const bin=path==='/admin/api/cleanup'?groups.pony.cleanup:groups.cat.cleanup
          return json(post?bin.change(await body(req)):bin.list())
        }
        if(get&&path==='/admin/api/players')return json({players:groups.pony.report(now)})
        if(get&&path==='/admin/api/cats')return json({players:groups.cat.report(now)})
      }
      fail(404,'Nicht gefunden.')
    }catch(error){res.statusCode=error.status||500;json({error:error.status?error.message:'Dienst nicht verfügbar.'})}
  })
  server.on('close',market.close)
  return server
}
if(require.main===module)create('/data',fs.readFileSync('/run/secrets/ponygotchi','utf8').trim()).listen(8080)
module.exports=create
