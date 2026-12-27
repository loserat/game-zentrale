'use strict'
const {randomBytes,timingSafeEqual}=require('node:crypto')
const Pairs=require('./app/paare')
const Bruno=require('./app/bruno')
const Fleet=require('./app/fleet')
const {score}=require('./app/rules')
const lifetime=8*3600000

// Only accepted actions enter the log. Never store request bodies or access tokens here.
function logMove(room,seat,action) {
  const g=room.game
  if(action.type==='roll')return
  room.events=[{at:Date.now(),...g.last},...(room.events||[])].slice(0,20)
}
function archiveResult(room) {
  room.results=[{at:room.finished,winner:room.game.winner,moves:room.game.moves},...(room.results||[])].slice(0,20)
  room.events=[]
  room.started=Date.now()
  room.finished=null
}
function brainSummary({rules,phase,moves,correct,done,winner,solo,scores}){
  return {rules,phase,moves,correct,done,winner,solo,scores}
}
function createAdmin(password,rooms,fail) {
  const sessions=new Map(), failures=new Map(), seen=new Map()
  function visit(code,seat) {
    const times=seen.get(code)||[]
    times[seat]=Date.now()
    seen.set(code,times)
  }
  // The lobby only needs an invitation, never a seat token or private game data.
  function openTables(now=Date.now()) {
    const list=[]
    for(const [code,room] of rooms){
      if(room.bot||room.tokens.length!==1||room.game.done)continue
      const last=seen.get(code)?.[0]
      if(last!=null&&now-last<10000)list.push({code,host:room.game.players[0].name})
    }
    return list
  }
  function report(selected,now) {
    const tables=[]
    for(const [code,room] of rooms) {
      const {game}=room
      const players=room.tokens.map((_,seat)=>{
        const p=game.players[seat]
        const last=seen.get(code)?.[seat]??null
        return {name:p.name,bot:!!room.bot&&seat===1,total:['paare','hirn'].includes(game.kind)?game.scores[seat]:game.kind==='bruno'?game.hands[seat].length:score(game,seat),last,online:last!==null && now-last<10000}
      })
      const state=game.done?'done':players.length<2?'waiting':'playing'
      if(game.solo)players.pop()
      tables.push({code,state,players,turn:game.turn,winner:game.winner,
        updated:room.updated,moves:game.moves})
    }
    tables.sort((a,b)=>Number(b.players.some(p=>p.online))-Number(a.players.some(p=>p.online)) || b.updated-a.updated)
    const code=selected??tables[0]?.code
    const room=rooms.get(code)
    const detail=room?{code,started:room.started??null,created:room.created??null,finished:room.finished??null,
      game:room.game.kind==='hirn'?brainSummary(room.game):room.game.kind==='paare'?Pairs.view(room.game,now,true):room.game.kind==='bruno'?Bruno.view(room.game):room.game.kind==='flotte'?Fleet.view(room.game):room.game,
      events:room.events||[],results:room.results||[],again:room.again}:null
    return {now,tables,detail}
  }
  function api(req,url,input,cleanup) {
    if(!password || password.length<16)fail(503,'Adminzugang nicht eingerichtet.')
    const now=Date.now()
    if(url.pathname==='/admin/api/login' && req.method==='POST') {
      const ip=req.socket.remoteAddress
      for(const [key,list] of failures)if(list.at(-1)<=now-60000)failures.delete(key)
      const attempts=(failures.get(ip)||[]).filter(ts=>ts>now-60000)
      if(attempts.length>=8)fail(429,'Zu viele Versuche. Bitte eine Minute warten.')
      const given=Buffer.from(typeof input.password==='string'?input.password:'')
      const expected=Buffer.from(password)
      if(given.length!==expected.length || !timingSafeEqual(given,expected)) {
        failures.set(ip,[...attempts,now])
        fail(401,'Passwort stimmt nicht.')
      }
      failures.delete(ip)
      for(const [key,expires] of sessions)if(expires<=now)sessions.delete(key)
      const token=randomBytes(32).toString('hex')
      sessions.set(token,now+lifetime)
      return {token}
    }
    const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1]
    if(!(sessions.get(token)>now))fail(401,'Bitte erneut anmelden.')
    if(url.pathname==='/admin/api/logout' && req.method==='POST') {
      sessions.delete(token)
      return {ok:true}
    }
    if(url.pathname==='/admin/api/cleanup'&&['POST','GET'].includes(req.method))return req.method==='POST'?cleanup.change(input):cleanup.list()
    if(url.pathname==='/admin/api/tables' && req.method==='GET')return report(url.searchParams.get('code'),now)
    fail(404,'Unbekannte Aktion.')
  }
  return {api,visit,openTables,forget:code=>seen.delete(code)}
}
module.exports={createAdmin,logMove,archiveResult}
