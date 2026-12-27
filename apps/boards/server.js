'use strict'
const foodReceipts=require('../../shared/food')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {randomInt,randomBytes} = require('node:crypto')
const Mill = require('./app/muehle')
const Pairs = require('./app/paare')
const Bruno = require('./app/bruno')
const Fleet = require('./app/fleet')
const Duel = require('./app/rules')
const {createAdmin,logMove,archiveResult} = require('./admin')
const botActions = require('./app/bot')
const waitingLifetime = 24*60*60*1000
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const files={'/p0.svg':'pawn0','/p1.svg':'pawn1','/':'index.html','/rules.js':'rules.js','/ui.js':'ui.js','/style.css':'style.css','/qr.js':'qr.js','/open-tables.js':'open-tables.js','/invite.js':'invite.js','/board.js':'board.js'}
const extras={
  alien:['alien.css','alien-ui.js'],
  muehle:['muehle.css','muehle.js','muehle-ui.js'],
  flotte:['fleet.css','fleet.js','fleet-effects.js','fleet-ui.js'],
  paare:['paare.css','paare.js','paare-ui.js'],
  bruno:['bruno.css','bruno.js','bruno-ui.js']
}
for(const file of Object.values(extras).flat())files['/'+file]=file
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
function createServer(kind=process.env.GAME,dir='/data',passwordFile='/run/secrets/admin-password') {
  if(!['alien','quadro','flotte','bruno','paare','muehle'].includes(kind))throw Error('Unbekanntes Spiel')
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const payout=foodReceipts(dir,kind)
  const prize=(winner,seat)=>winner===null?20:winner===seat?30:10
  const earlier=(room,seat)=>room.foodBase?.[seat]??(room.results||[]).reduce((sum,r)=>sum+prize(r.winner,seat),0)
  const currentPoints=(room,seat)=>!room.game.done?0:room.game.solo?room.game.scores[0]:prize(room.game.winner,seat)
  const credit=(room,seat)=>earlier(room,seat)+currentPoints(room,seat)
  const rooms = new Map()
  const password=passwordFile?fs.readFileSync(passwordFile,'utf8').trim():null
  const admin=createAdmin(password,rooms,fail)
  const file = code => path.join(dir,'duell-'+code+'.json')
  for(const name of fs.readdirSync(dir)){
    const code=/^duell-([A-Z2-9]{6})\.json$/.exec(name)?.[1]
    if(code)rooms.set(code,JSON.parse(fs.readFileSync(file(code),'utf8')))
  }
  const cleanup=require('../../cleanup')({
    dir,fail,keys:()=>rooms.keys(),id:code=>code,
    files:code=>[file(code)],
    describe(code,room){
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
  const mill=kind==='muehle',sea=kind==='flotte',cards=kind==='bruno',pairs=kind==='paare'
  const title={alien:'Alien ärgert sich',quadro:'quadro4quatschi',flotte:'Flottenfunk',bruno:'Bruno',paare:'Paaradies',muehle:'MühlenMischmasch'}[kind]
  const scripts=(extras[kind]||[]).map(name=>name.endsWith('.css')?
    '<link rel="stylesheet" href="/'+name+'">':'<script defer src="/'+name+'"></script>').join('')
  function fresh(names,starter,bot,sonar,rules,solo=false) {
    if(mill)return Mill.fresh(names,starter,rules)
    if(pairs)return Pairs.fresh(names,starter,rules,solo,randomInt)
    if(cards)return Bruno.fresh(names,starter,randomInt,rules)
    const game=Duel.fresh(kind,names,starter,kind==='alien'&&!rules?null:rules)
    if(sea&&sonar)game.scans=[null,null]
    if(sea&&bot)game.fleets[1]=Fleet.random(randomInt)
    return game
  }
  function perform(room,action) {
    const before=room.game
    if(mill&&!before.take&&(!room.bot||before.turn===0)){
      room.undo={game:before,events:room.events||[]}
    }
    room.game=mill?Mill.move(before,action):pairs?Pairs.move(before,action,Date.now()):cards?Bruno.move(before,action,randomInt):sea?Fleet.move(before,action):Duel.move(before,action,()=>randomInt(1,7))
    logMove(room,before.turn,action,before)
    if(room.game.done){
      delete room.undo
      room.finished=Date.now()
      const g=room.game
      const paid=room.foodStats??={rounds:0,wins:[0,0],draws:0,solo:0,pairs:0}
      paid.rounds++
      if(g.solo){paid.solo++;paid.pairs+=g.scores[0]}
      else if(g.winner===null)paid.draws++
      else paid.wins[g.winner]++
    }
  }
  function play(input) {
    let {code,token,op} = input
    const name = typeof input.name==='string' ? input.name.replace(/[\x00-\x1f<>]/g,'').trim().slice(0,15) : ''
    if(['create','join','rename'].includes(op)&&!name) fail(400,'Bitte gib deinen Namen ein.')
    if(op==='create') {
      const solo=pairs&&input.solo===true
      const bot=!solo&&input.bot===true
      if(!solo&&!bot&&[...rooms.values()].filter(r=>r.tokens.length===1).length>=100) fail(429,'Alle Tische sind belegt.')
      do {code = Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')} while(rooms.has(code)||cleanup.hidden(code))
      token = randomBytes(24).toString('hex')
      const botName=mill?'Milla (Bot)':pairs?'Pico (Bot)':cards?'Momo (Bot)':sea?'Boje (Bot)':kind==='alien'?'Novi (Bot)':'Blubb (Bot)'
      const opponent=solo?'Solo':bot?(name.toLowerCase()===botName.toLowerCase()?'Bot':botName):'Gast'
      let rules
      if(kind==='alien'){
        try{rules=Duel.settings(input.rules)}
        catch{fail(400,'Bitte prüfe Karte und Anzahl der Aliens.')}
      }else if(cards||pairs||mill){
        try{rules=(mill?Mill:pairs?Pairs:Bruno).settings(input.rules)}
        catch{fail(400,'Bitte prüfe die Tischregeln.')}
      }
      const game=fresh([name,opponent],0,bot,input.sonar===true,rules,solo)
      const created=Date.now()
      if(pairs&&(solo||bot))Pairs.start(game,created)
      // Der zweite Platz ist reserviert, ohne einen Spielerzugang zu vergeben.
      save(code,{rev:0,created,game,again:[],tokens:bot||solo?[token,null]:[token],...(bot||solo?{bot,started:created}:{})})
    }
    let room = op==='sync'?rooms.get(code):structuredClone(rooms.get(code))
    if(!room&&cleanup.hidden(code))fail(410,'Dieser Tisch liegt im Papierkorb. Der Admin kann ihn zurückholen.')
    if(!room) fail(404,'Tisch nicht gefunden. Prüfe den Code oder eröffne einen neuen Tisch.')
    if(op==='join') {
      if(room.tokens.length>1) fail(409,'Der Tisch ist schon voll.')
      if(name.toLowerCase()===room.game.players[0].name.toLowerCase()) fail(400,'Der Name ist schon vergeben.')
      token = randomBytes(24).toString('hex')
      room.started=Date.now()
      if(pairs)Pairs.start(room.game,room.started)
      room.tokens.push(token)
      room.game.players[1].name = name
      save(code,room)
    }
    const seat = room.tokens.indexOf(token)
    if(typeof token!=='string'||seat<0||(room.bot&&seat!==0)) fail(403,'Kein Platz an diesem Tisch.')

    if(op==='rename') {
      if(!room.game.solo&&room.tokens.length===2 && room.game.players[1-seat].name.toLowerCase()===name.toLowerCase())fail(400,'Der Name ist schon vergeben.')
      room.game.players[seat].name=name
      save(code,room)
    } else if(mill&&op==='undo'){
      const prev=room.undo
      if(input.rev!==room.rev||!prev||room.game.done)fail(409,'Der Zug hat sich geändert.')
      const mine=prev.game.turn===seat
      if(input.choice==='request'&&mine&&!prev.asked)prev.asked=true
      else if(input.choice==='decline'&&!mine&&prev.asked)delete room.undo
      else if(input.choice!=='accept'||mine||!prev.asked)fail(403,'Rücknahme nicht möglich.')
      if(room.bot||input.choice==='accept'){
        room.game={...prev.game,players:room.game.players}
        room.events=prev.events
        delete room.undo
      }
      save(code,room)
    } else if(sea&&op==='place') {
      const fleets=room.game.fleets
      // Both players can confirm the same revision independently.
      const parallel=input.rev===room.rev-1&&fleets[1-seat]
      if(room.tokens.length!==2||fleets[seat]||(input.rev!==room.rev&&!parallel))fail(409,'Aufstellung nicht mehr möglich.')
      if(!Fleet.valid(input.fleet))fail(400,'Prüfe deine Schiffe und ihren Abstand.')
      fleets[seat]=input.fleet
      save(code,room)
    } else if(sea&&op==='scan') {
      if(input.rev!==room.rev)fail(409,'Der Spielstand hat sich geändert.')
      if(room.game.turn!==seat)fail(403,'Warte auf deinen Zug.')
      try {Fleet.scan(room.game,input.index)}
      catch {fail(400,'Sonar nicht verfügbar.')}
      save(code,room)
    } else if(op==='move'||op==='again') {
      const parallel=op==='again'&&room.again.length===1&&input.rev===room.rev-1
      if((input.rev!==room.rev&&!parallel) || room.tokens.length!==2) fail(409,'Der Spielstand hat sich geändert.')
      if(op==='move') {
        if(room.game.turn!==seat) fail(403,'Warte auf deinen Zug.')
        try {perform(room,input.action)}
        catch {fail(400,'Dieser Zug ist nicht möglich.')}
      } else {
        if(!room.game.done || room.again.includes(seat)) fail(400,'Revanche nicht möglich.')
        room.again.push(seat)
        if(room.bot||room.game.solo)room.again.push(1)
        if(room.again.length===2) {
          room.foodBase=[0,1].map(i=>earlier(room,i)+currentPoints(room,i))
          archiveResult(room)
          room.game = fresh(room.game.players.map(p=>p.name),1-room.game.starter,room.bot,!!room.game.scans,room.game.rules,room.game.solo)
          if(pairs)Pairs.start(room.game,Date.now())
          room.again = []
        }
      }
      save(code,room)
    } else if(!['create','join','sync'].includes(op)) fail(400,'Unbekannte Aktion.')
    // Publish a single shared end to the preview or mismatch interval.
    if(pairs&&op==='sync'&&room.game.until&&Date.now()>=room.game.until){
      room=structuredClone(room)
      Pairs.settle(room.game,Date.now())
      save(code,room)
    }
    // Ein sichtbarer Bot-Schritt pro Aktualisierung. Nach Pause oder Neustart
    // geht es beim gespeicherten Wurf weiter. Mehrere Tabs teilen dieselbe Frist.
    if(op==='sync'&&room.bot&&!room.game.until&&!room.game.done&&room.game.turn===1&&(!sea||room.game.fleets.every(Boolean))&&Date.now()-room.updated>=550){
      room=structuredClone(room)
      if(mill)perform(room,Mill.bot(room.game,randomInt))
      else if(pairs)perform(room,Pairs.bot(room.game,randomInt))
      else if(cards)perform(room,Bruno.bot(Bruno.view(room.game,1),randomInt))
      else if(sea){
        const g=room.game
        if(g.scans&&!g.scans[1])Fleet.scan(g,randomInt(1,7)*8+randomInt(1,7))
        perform(room,Fleet.target(g.shots[1],randomInt,g.scans?.[1]))
      }else for(const action of botActions(room.game))perform(room,action)
      save(code,room)
    }
    cleanup.visit(code)
    admin.visit(code,seat)
    const undo=room.undo&&{seat:room.undo.game.turn,asked:!!room.undo.asked}
    return {code,token,seat,undo,bot:!!room.bot,ready:room.tokens.length===2,rev:room.rev,updated:room.updated,game:pairs?Pairs.view(room.game):cards?Bruno.view(room.game,seat):sea?Fleet.view(room.game,seat):room.game,again:room.again,results:room.results||[]}
  }
  const server = http.createServer(async(req,res)=>{
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
    res.setHeader('Content-Type','application/json; charset=utf-8')
    try {
      const url = req.url
      if(req.method==='GET' && (Object.hasOwn(files,url)||url==='/cover.svg'||url==='/icon.svg')) {
        const name = ['/p0.svg','/p1.svg'].includes(url)?kind+'-'+url[2]+'.svg':url==='/cover.svg'?kind+'.svg':url==='/icon.svg'?kind+'-icon.svg':files[url]
        let data = fs.readFileSync(['qr.js','open-tables.js'].includes(name)?path.join(__dirname,'../../shared',name):path.join(__dirname,'app',name))
        if(url==='/')data=data.toString().replaceAll('GAMEID',kind).replace('<!--FLEET-->',scripts).replaceAll('GAMETITLE',title)
        if(url==='/' && /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?$/i.test(req.headers.host)) {
          const host=process.env.TWIST_LAN_IP||''
          if(require('node:net').isIPv4(host))data=data.toString().replace('<!--LAN-->', '<meta name="lan-host" content="'+host+'">')
        }
        res.setHeader('Content-Type',mime[name.split('.').pop()]+'; charset=utf-8')
        return res.end(data)
      }
      if(req.headers['sec-fetch-site']==='cross-site') fail(403,'Falscher Ursprung.')
      if(req.headers.origin && req.headers.origin!=='http://'+req.headers.host && req.headers.origin!=='https://'+req.headers.host) fail(403,'Falscher Ursprung.')
      if(req.method==='GET'&&url==='/open-tables'){
        return res.end(JSON.stringify(admin.openTables()))
      }
      if(url.startsWith('/admin/api/')) {
        const input=req.method==='POST'?await body(req):{}
        return res.end(JSON.stringify(admin.api(req,new URL(url,'http://localhost'),input,cleanup)))
      }
      if(req.method!=='POST'||url!=='/table') fail(404,'Nicht gefunden.')
      const result=play(await body(req))
      if(result.ready){
        const room=rooms.get(result.code),stats=room.foodStats
        payout(res,result.token,credit(room,result.seat),{...stats,wins:stats?.wins[result.seat]})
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
