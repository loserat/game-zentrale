'use strict'
const {readFileSync}=require('node:fs')
const {randomBytes,timingSafeEqual}=require('node:crypto')
const games={
  alien:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  quadro:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  flotte:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  bruno:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  muehle:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  paare:{GET:/^tables(?:\?code=[A-Z2-9]{6})?$/},
  ponygotchi:{GET:/^(players|points)$/,POST:/^points$/},
  blocksport:{GET:/^players$/},
  sudoku:{GET:/^players(?:\/[a-f0-9]{20})?$/, POST:/^(?:turn-bonus|rewards|players\/[a-f0-9]{20}\/(?:backup|bonus|restore|complete))$/},
  knueppel:{GET:/^tables(?:\?code=[A-Z0-9]{6})?$/}
}
function fail(status,message){throw Object.assign(Error(message),{status})}
function readPassword(name){
  try{
    const value=readFileSync('/run/secrets/'+name,'utf8').trim()
    if(value.length>=16)return value
  }catch{}
  fail(503,'Adminzugang nicht eingerichtet.')
}
async function body(req){
  if(req.headers['content-type']!=='application/json')fail(415,'JSON erwartet.')
  let size=0
  const parts=[]
  for await(const part of req){
    if((size+=part.length)>4096)fail(413,'Eingabe zu lang.')
    parts.push(part)
  }
  try{
    const value=JSON.parse(Buffer.concat(parts).toString())
    if(value && typeof value==='object' && !Array.isArray(value))return value
  }catch{}
  fail(400,'Ungültige Eingabe.')
}

// Only predefined game admin routes are forwarded. Game credentials and tokens stay on the server.
const gameOrigin=name=>'http://'+name+':8080'
function createAdmin(password=readPassword,send=fetch){
  const sessions=new Map(),failures=new Map()
  const origin=name=>gameOrigin(name)+'/admin/api/'
  async function call(name,route,token,input){
    const headers={'Content-Type':'application/json'}
    if(token)headers.Authorization='Bearer '+token
    const response=await send(origin(name)+route,{headers,method:input?'POST':'GET',
      body:input?JSON.stringify(input):undefined,redirect:'error',signal:AbortSignal.timeout(4500)})
    const data=await response.json()
    if(!response.ok){
      if(route==='login')fail(503,'Spielzugang prüfen.')
      fail(response.status,data.error||'Anfrage fehlgeschlagen.')
    }
    return data
  }
  function close(key){
    const session=sessions.get(key)
    session.closed=true
    sessions.delete(key)
    for(const [name,pending] of session.access){
      pending.then(token=>call(name,'logout',token,{})).catch(()=>{})
    }
  }
  async function forward(session,name,route,input){
    for(let attempt=0;attempt<2;attempt++){
      if(!session.access.has(name)){
        const login=call(name,'login',null,{password:password(name)}).then(result=>{
          if(!/^(?:[a-f0-9]{48}|[a-f0-9]{64})$/.test(result.token))fail(502,'Spielzugang prüfen.')
          return result.token
        })
        session.access.set(name,login)
      }
      const pending=session.access.get(name)
      let token
      try{
        token=await pending
        if(session.closed || session.until<=Date.now())fail(401,'Bitte erneut anmelden.')
        return await call(name,route,token,input)
      }catch(err){
        if((!token||err.status===401)&&pending===session.access.get(name))session.access.delete(name)
        if(err.status!==401||!token||session.closed)throw err
      }
    }
    fail(503,'Spielzugang prüfen.')
  }
  async function handle(req){
    const now=Date.now(),ip=req.socket.remoteAddress
    if(req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))fail(403,'Falscher Ursprung.')
    if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Falscher Ursprung.')
    const path=req.url.slice('/admin/api/'.length)
    for(const [key,session] of sessions)if(session.until<=now)close(key)
    if(path==='login' && req.method==='POST'){
      for(const [key,times] of failures)if(times.at(-1)<=now-60000)failures.delete(key)
      const times=(failures.get(ip)||[]).filter(t=>t>now-60000)
      if(times.length>=8)fail(429,'Bitte eine Minute warten.')
      const input=await body(req)
      const expected=Buffer.from(password('zentrale'))
      const given=Buffer.from(typeof input.password==='string'?input.password:'')
      if(given.length!==expected.length || !timingSafeEqual(expected,given)){
        failures.set(ip,[...times,now])
        fail(401,'Passwort stimmt nicht.')
      }
      failures.delete(ip)
      const token=randomBytes(32).toString('hex')
      sessions.set(token,{until:now+2*3600000,access:new Map()})
      return {token}
    }
    const key=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1]
    const session=sessions.get(key)
    if(!session)fail(401,'Bitte erneut anmelden.')
    if(path==='logout' && req.method==='POST'){
      close(key)
      return {ok:true}
    }
    const clean=/^(sudoku|blocksport|ponygotchi|kotzi|knueppel|alien|quadro|flotte|bruno|paare|muehle)\/cleanup$/.exec(path)
    if(clean&&['GET','POST'].includes(req.method)){
      const cat=clean[1]==='kotzi'
      return forward(session,cat?'ponygotchi':clean[1],cat?'cats/cleanup':'cleanup',req.method==='POST'?await body(req):undefined)
    }
    if(path==='kotzi/players'&&req.method==='GET')return forward(session,'ponygotchi','cats')
    const [,name,route]=/^(sudoku|knueppel|blocksport|ponygotchi|alien|quadro|flotte|bruno|paare|muehle)\/(.+)$/.exec(path)||[]
    if(!name||!['GET','POST'].includes(req.method)||!games[name][req.method]?.test(route))fail(404,'Unbekannte Aktion.')
    return forward(session,name,route,req.method==='POST'?await body(req):undefined)
  }
  return async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8')
    try{res.end(JSON.stringify(await handle(req)))}
    catch(err){
      res.statusCode=err.status||502
      res.end(JSON.stringify({error:err.status?err.message:'Spiel nicht erreichbar.'}))
    }
  }
}
module.exports={createAdmin,gameOrigin}
