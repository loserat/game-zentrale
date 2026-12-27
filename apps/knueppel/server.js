'use strict'
const foodReceipts=require('../../shared/food')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {randomInt,randomBytes} = require('node:crypto')
const Duel = require('./app/rules')
const {createAdmin,logMove,archiveResult} = require('./admin')
const botActions = require('./app/bot')
const waitingLifetime = 24*60*60*1000
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const files = {'/open-tables.js':'open-tables.js','/invite.js':'invite.js','/qr.js':'qr.js','/admin':'admin.html','/admin/':'admin.html','/admin.js':'dashboard.js','/admin.css':'admin.css','/':'index.html','/rules.js':'rules.js','/ui.js':'ui.js','/style.css':'style.css',
  '/icon.svg':'icon.svg','/icon.png':'icon.png','/app.webmanifest':'app.webmanifest'}
const mime = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'}
function fail(status,message) { throw Object.assign(Error(message),{status}) }
async function body(req) {
  if(req.headers['content-type']!=='application/json') fail(415,'JSON erwartet.')
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if(size>2048) fail(413,'Anfrage zu groß.')
    chunks.push(chunk)
  }
  try {return JSON.parse(Buffer.concat(chunks).toString()) ?? {}}
  catch {fail(400,'Ungültige Eingabe.')}
}
function createServer(dir=process.env.DUELL_DATA||path.join(__dirname,'data'),passwordFile=process.env.DUELL_ADMIN_FILE) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const payout=foodReceipts(dir,'knueppel')
  const currentPoints=(room,seat)=>Duel.totals(room.game.players[seat]).total
  const earlier=(room,seat)=>room.foodBase?.[seat]??(room.results||[]).reduce((sum,r)=>sum+r.scores[seat],0)
  const credit=(room,seat)=>earlier(room,seat)+currentPoints(room,seat)
  const rooms = new Map()
  const password=passwordFile?fs.readFileSync(passwordFile,'utf8').trim():null
  const admin=createAdmin(password,rooms,fail)
  const file = code => path.join(dir,'duell-'+code+'.json')
  const archive=path.join(dir,'archiv')
  fs.mkdirSync(archive,{recursive:true,mode:0o700})
  // The live upgrade mirrors two-seat tables before the legacy timer can expire them.
  // Prefer the newest revision of the same table, never overwrite a reused code.
  for(const source of [dir,archive]) {
    for(const name of fs.readdirSync(source)) {
      const code=/^duell-([A-Z2-9]{6})\.json$/.exec(name)?.[1]
      if(!code)continue
      const room=JSON.parse(fs.readFileSync(path.join(source,name),'utf8'))
      const existing=rooms.get(code)
      if(!existing || (existing.tokens[0]===room.tokens[0] && room.rev>existing.rev))rooms.set(code,room)
    }
  }
  function keepResult(code,room) {
    const id=room.started||room.created||0
    const dest=path.join(archive,code+'-'+id+'.json')
    if(fs.existsSync(dest))return
    const result={at:room.finished||room.updated,game:room.game}
    fs.writeFileSync(dest+'.tmp',JSON.stringify(result),{mode:0o600})
    fs.renameSync(dest+'.tmp',dest)
  }
  function history(code,room) {
    const games=[]
    const current=room.started||room.created||0
    for(const name of fs.readdirSync(archive)) {
      const match=/^([A-Z2-9]{6})-(\d+)\.json$/.exec(name)
      if(!match || match[1]!==code || Number(match[2])===current)continue
      const {at,game}=JSON.parse(fs.readFileSync(path.join(archive,name),'utf8'))
      games.push({at,game})
    }
    return games.sort((a,b)=>b.at-a.at)
  }
  const cleanup=require('../../cleanup')({
    dir,fail,keys:()=>rooms.keys(),id:code=>code,
    files(code){
      const main=file(code),mirror=path.join(archive,'duell-'+code+'.json')
      const copies=fs.readdirSync(archive).filter(n=>n.startsWith(code+'-')&&/^[A-Z2-9]{6}-\d+\.json$/.test(n)).map(n=>path.join(archive,n))
      return [main,...(fs.existsSync(mirror)?[mirror]:[]),...copies]
    },
    fallback:code=>path.join(archive,'duell-'+code+'.json'),
    describe(code,room){
      if(rooms.has(code)&&rooms.get(code).rev!==room.rev)throw Error('Abweichender Archivstand')
      const g=room.game
      const waiting=room.tokens.length===1
      return {name:g.players.slice(0,room.tokens.length).map(p=>p.name).join(' & '),seen:room.updated,
        info:waiting?'Wartet auf Gast':(g.done?'Beendet':'Angefangen')+' · '+g.moves+' Züge',done:g.done,waiting}
    },
    remove(code){rooms.delete(code);admin.forget(code)},
    restore:(code,room)=>rooms.set(code,room)
  })
  for(const code of rooms.keys())if(cleanup.hidden(code))rooms.delete(code)
  function save(code,room) {
    room.rev++
    room.updated = Date.now()
    const dest = file(code)
    fs.writeFileSync(dest+'.tmp',JSON.stringify(room),{mode:0o600})
    fs.renameSync(dest+'.tmp',dest)
    rooms.set(code,room)
  }
  function expire() {
    for(const [code,room] of rooms) {
      if(room.tokens.length===1 && Date.now()-room.updated>waitingLifetime) {
        fs.unlinkSync(file(code))
        rooms.delete(code)
        admin.forget(code)
      }
    }
  }
  expire()
  const expiry = setInterval(expire,600000)
  expiry.unref()
  function perform(room,action) {
    const before=room.game
    room.game=Duel.move(before,action,()=>randomInt(1,7))
    logMove(room,before.turn,action,before)
    if(room.game.done){
      room.finished=Date.now()
      room.foodRounds=(room.foodRounds||0)+1
    }
  }
  function play(input) {
    let {code,token,op} = input
    const name = typeof input.name==='string' ? input.name.replace(/[\x00-\x1f<>]/g,'').trim().slice(0,15) : ''
    if(['create','join','rename'].includes(op)&&!name) fail(400,'Bitte gib deinen Namen ein.')
    if(op==='create') {
      const bot=input.bot===true
      if(!bot&&[...rooms.values()].filter(r=>r.tokens.length===1).length>=100) fail(429,'Alle Tische sind belegt.')
      do {code = Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')} while(rooms.has(code)||cleanup.hidden(code))
      token = randomBytes(24).toString('hex')
      const botName='Pip (Bot)'
      const opponent=bot?(name.toLowerCase()===botName.toLowerCase()?'Bot':botName):'Gast'
      const game=Duel.fresh([name,opponent])
      const created=Date.now()
      // Der zweite Platz ist reserviert, ohne einen Spielerzugang zu vergeben.
      save(code,{rev:0,created,game,again:[],tokens:bot?[token,null]:[token],...(bot?{bot,started:created}:{})})
    }
    let room = op==='sync'?rooms.get(code):structuredClone(rooms.get(code))
    if(!room&&cleanup.hidden(code))fail(410,'Dieser Tisch liegt im Papierkorb. Der Admin kann ihn zurückholen.')
    if(!room) fail(404,'Tisch nicht gefunden. Prüfe den Code oder eröffne einen neuen Tisch.')
    if(op==='join') {
      if(room.tokens.length>1) fail(409,'Der Tisch ist schon voll.')
      if(name.toLowerCase()===room.game.players[0].name.toLowerCase()) fail(400,'Der Name ist schon vergeben.')
      token = randomBytes(24).toString('hex')
      room.started=Date.now()
      room.tokens.push(token)
      room.game.players[1].name = name
      save(code,room)
    }
    const seat = room.tokens.indexOf(token)
    if(typeof token!=='string'||seat<0||(room.bot&&seat!==0)) fail(403,'Kein Platz an diesem Tisch.')
    if(op==='history')return {games:history(code,room)}
    if(op==='rename') {
      if(room.tokens.length===2 && room.game.players[1-seat].name.toLowerCase()===name.toLowerCase())fail(400,'Der Name ist schon vergeben.')
      room.game.players[seat].name=name
      save(code,room)
    } else if(op==='move'||op==='again') {
      if(input.rev!==room.rev || room.tokens.length!==2) fail(409,'Der Spielstand hat sich geändert.')
      if(op==='move') {
        if(room.game.turn!==seat) fail(403,'Warte auf deinen Zug.')
        try {perform(room,input.action)}
        catch {fail(400,'Dieser Zug ist nicht möglich.')}
      } else {
        if(!room.game.done || room.again.includes(seat)) fail(400,'Revanche nicht möglich.')
        room.again.push(seat)
        if(room.bot)room.again.push(1)
        if(room.again.length===2) {
          keepResult(code,room)
          room.foodBase=[0,1].map(i=>earlier(room,i)+currentPoints(room,i))
          archiveResult(room)
          room.game = Duel.fresh(room.game.players.map(p=>p.name),1-room.game.starter)
          room.again = []
        }
      }
      save(code,room)
    } else if(!['create','join','sync'].includes(op)) fail(400,'Unbekannte Aktion.')
    // Ein sichtbarer Bot-Schritt pro Aktualisierung. Nach Pause oder Neustart
    // geht es beim gespeicherten Wurf weiter. Mehrere Tabs teilen dieselbe Frist.
    if(op==='sync'&&room.bot&&!room.game.done&&room.game.turn===1&&Date.now()-room.updated>=550){
      room=structuredClone(room)
      for(const action of botActions(room.game))perform(room,action)
      save(code,room)
    }
    cleanup.visit(code)
    admin.visit(code,seat)
    return {code,token,seat,bot:!!room.bot,ready:room.tokens.length===2,rev:room.rev,updated:room.updated,game:room.game,again:room.again}
  }
  const server = http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('Content-Type','application/json; charset=utf-8')
    try {
      const url = req.url
      if(req.method==='GET' && Object.hasOwn(files,url)) {
        const name = files[url]
        let data = fs.readFileSync(['qr.js','open-tables.js'].includes(name)?path.join(__dirname,'../../shared',name):path.join(__dirname,'app',name))
        if(url==='/' && /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/i.test(req.headers.host)) {
          const host=process.env.TWIST_LAN_IP||''
          if(require('node:net').isIPv4(host))data=data.toString().replace('<!--LAN-->', '<meta name="lan-host" content="'+host+'">')
        }
        res.setHeader('Content-Type',mime[name.split('.').pop()]+'; charset=utf-8')
        return res.end(data)
      }
      if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host && req.headers.origin!=='https://'+req.headers.host) fail(403,'Falscher Ursprung.')
      if(req.method==='GET'&&url==='/open-tables'){
        if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Falscher Ursprung.')
        return res.end(JSON.stringify(admin.openTables()))
      }
      if(url.startsWith('/admin/api/')) {
        const input=req.method==='POST'?await body(req):{}
        return res.end(JSON.stringify(admin.api(req,new URL(url,'http://localhost'),input,cleanup)))
      }
      if(req.method!=='POST'||url!=='/table') fail(404,'Nicht gefunden.')
      const result=play(await body(req))
      if(result.ready){
        const room=rooms.get(result.code)
        const raw=credit(room,result.seat)
        payout(res,result.token,Math.floor(raw/5),{rounds:room.foodRounds,raw:raw})
      }
      res.end(JSON.stringify(result))
    } catch(e) {
      res.statusCode = e.status||500
      res.end(JSON.stringify({error:e.status ? e.message : 'Speichern oder Laden fehlgeschlagen.'}))
    }
  })
  server.on('close',()=>clearInterval(expiry))
  return server
}
if(require.main===module) createServer().listen(Number(process.env.PORT)||8080,process.env.HOST||'0.0.0.0')
module.exports = createServer
