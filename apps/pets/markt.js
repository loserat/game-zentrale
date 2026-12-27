'use strict'
const fs=require('node:fs')
const {DatabaseSync}=require('node:sqlite')
const {createHash,createPublicKey,verify}=require('node:crypto')
const {pets}=require('./pflege')
const games=['sudoku','blocksport','knueppel','alien','quadro','flotte','bruno','paare','muehle']
const units={sudoku:10,blocksport:50,knueppel:5}
const careDefaults={first:2,third:5,seventh:10,every:10,bonus:0}
const defaults={ponygotchi:careDefaults,kotzi:careDefaults}
for(const name of games){
 const award=units[name]?{unit:units[name],points:1}:{win:30,loss:10}
 if(['quadro','paare','bruno','muehle'].includes(name))award.draw=20
 if(name==='paare')award.pair=1
 defaults[name]={...award,round:0,every:10,bonus:5}
}
// Only settle already issued receipts on installations with the old public key.
const legacyRule={round:2,win:8,record:5,daily:8,week:25,month:100,cap:150,every:10,bonus:5}
const berlin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'})
function market(dir){
 const db=new DatabaseSync(dir+'/futter.sqlite')
 db.exec(`
   CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, total INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS rates (game TEXT PRIMARY KEY, version INTEGER, rule TEXT);
   CREATE TABLE IF NOT EXISTS counters (id TEXT PRIMARY KEY, counts TEXT);
   CREATE TABLE IF NOT EXISTS milestones (wallet TEXT, game TEXT, rounds INTEGER, extra INTEGER, PRIMARY KEY(wallet,game));
   CREATE TABLE IF NOT EXISTS training (wallet TEXT PRIMARY KEY, best INTEGER, day INTEGER, daily INTEGER, streak INTEGER, amount INTEGER);
   CREATE TABLE IF NOT EXISTS credits (wallet TEXT, game TEXT, amount INTEGER NOT NULL, PRIMARY KEY(wallet,game));
   CREATE TABLE IF NOT EXISTS purchases (id TEXT PRIMARY KEY, wallet TEXT, pony TEXT, food TEXT, cost INTEGER, at INTEGER);
   CREATE INDEX IF NOT EXISTS by_pony ON purchases(pony,food);
   CREATE INDEX IF NOT EXISTS by_wallet ON purchases(wallet);
   CREATE TABLE IF NOT EXISTS care_rewards (
     pet TEXT, day INTEGER, wallet TEXT, kind TEXT, amount INTEGER,
     PRIMARY KEY(pet,day), UNIQUE(wallet,kind,day)
   );
 `)
 const keys=new Map()
 for(const game of [...games,'hirn']){
  const file=dir+'/.pony-'+game+'.pub'
  if(fs.existsSync(file))keys.set(game,createPublicKey(fs.readFileSync(file)))
 }
 const total=db.prepare('SELECT total FROM sources WHERE id=?')
 const mark=db.prepare('INSERT INTO sources VALUES (?,?) ON CONFLICT(id) DO UPDATE SET total=excluded.total')
 const add=db.prepare('INSERT INTO credits VALUES (?,?,?) ON CONFLICT(wallet,game) DO UPDATE SET amount=amount+excluded.amount')
 const earned=db.prepare('SELECT game,amount FROM credits WHERE wallet=?')
 const spent=db.prepare('SELECT COALESCE(SUM(cost),0) AS amount FROM purchases WHERE wallet=?')
 const purchase=db.prepare('INSERT INTO purchases VALUES (?,?,?,?,?,?)')
 const already=db.prepare('SELECT wallet,pony,food FROM purchases WHERE id=?')
 const items=db.prepare('SELECT food,COUNT(*) AS n FROM purchases WHERE pony=? GROUP BY food')
 const rewardForPet=db.prepare('SELECT wallet,amount FROM care_rewards WHERE pet=? AND day=?')
 const rewardForWallet=db.prepare('SELECT 1 FROM care_rewards WHERE wallet=? AND kind=? AND day=?')
 const reward=db.prepare('INSERT INTO care_rewards VALUES (?,?,?,?,?)')
 const counter=db.prepare('SELECT counts FROM counters WHERE id=?')
 const record=db.prepare('INSERT INTO counters VALUES (?,?) ON CONFLICT(id) DO UPDATE SET counts=excluded.counts')
 const progress=db.prepare('SELECT game,rounds,extra FROM milestones WHERE wallet=?')
 const tally=db.prepare('INSERT INTO milestones VALUES (?,?,?,?) ON CONFLICT(wallet,game) DO UPDATE SET rounds=excluded.rounds,extra=extra+excluded.extra')
 const change=db.prepare('INSERT INTO rates VALUES (?,?,?) ON CONFLICT(game) DO UPDATE SET version=excluded.version,rule=excluded.rule')
 const profile=db.prepare('SELECT * FROM training WHERE wallet=?')
 const saveTraining=db.prepare('INSERT OR REPLACE INTO training VALUES (?,?,?,?,?,?)')
 let previousRule=legacyRule
 const rates={...defaults},versions=Object.fromEntries(Object.keys(defaults).map(game=>[game,0]))
 for(const {game,rule,version} of db.prepare('SELECT * FROM rates').all()){
  if(game==='hirn'){previousRule=JSON.parse(rule);continue}
  rates[game]=JSON.parse(rule)
  versions[game]=version
 }
 function settings(input,fail){
  if(input!==undefined){
   const {game,rule,version}=input||{}
   if(typeof game!=='string'||!Object.hasOwn(defaults,game)||!rule||typeof rule!=='object'||Array.isArray(rule))fail(400,'Ungültige Spielregel.')
   const keys=Object.keys(defaults[game])
   if(keys.length!==Object.keys(rule).length||keys.some(k=>!Number.isInteger(rule[k])||rule[k]<(['every','unit'].includes(k)?1:0)||rule[k]>10000))fail(400,'Bitte prüfe die ganzen Zahlen und Grenzen.')
   if(version!==versions[game])fail(409,'Diese Regel wurde bereits geändert. Bitte öffne den Punktebereich erneut.')
   change.run(game,version+1,JSON.stringify(rule))
   rates[game]=rule
   versions[game]++
  }
  return {rates,versions,defaults}
 }
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 // Settle only advances over the highest signed counts for this source.
 // Multiple tables contribute to the same personal milestone for a game.
 function settle(owner,game,id,n,counts){
  const src=game+':'+id,rule=game==='hirn'?previousRule:rates[game]
  const prior=total.get(src)?.total||0
  const saved=counter.get(src)
  if(!counts){
   if(!saved&&n>prior){mark.run(src,n);add.run(owner,game,n-prior)}
   return
  }
  const old=saved?JSON.parse(saved.counts):[0,0,0,0,0,prior*(units[game]||0)]
  const [rounds,wins,draws,solo,pairs]=counts.map((v,i)=>v-old[i])
  if(rounds<0||wins<0||draws<0||solo<0||pairs<0||wins+draws+solo>rounds)return
  let amount=rounds*rule.round
  const played=progress.all(owner).find(r=>r.game===game)?.rounds||0
  let extra=(Math.floor((played+rounds)/rule.every)-Math.floor(played/rule.every))*rule.bonus
  if(game==='hirn'){
   // Each completed training run has a distinct signed source per seat.
   if(saved||rounds!==1)return
   const day=Date.parse(berlin.format(Date.now()))/86400000
   const prev=profile.get(owner)||{best:0,daily:0,streak:0}
   const used=prev.day===day?prev.amount:0
   const average=counts[5]
   let {daily,streak}=prev
   amount+=wins*rule.win
   if(prev.best&&average>prev.best)amount+=rule.record
   if(pairs===day&&daily!==day){
    streak=daily===day-1?streak+1:1
    daily=day
    amount+=rule.daily+(streak%30===0?rule.month:streak%7===0?rule.week:0)
   }
   amount=Math.min(amount,Math.max(0,rule.cap-used))
   extra=Math.min(extra,Math.max(0,rule.cap-used-amount))
   saveTraining.run(owner,Math.max(prev.best,average),day,daily,streak,used+amount+extra)
  }else if(rule.unit){
   counts[5]=Math.max(old[5],counts[5])
   amount+=(Math.floor(counts[5]/rule.unit)-Math.floor(old[5]/rule.unit))*rule.points
  }else{
   const losses=rounds-wins-draws-solo
   amount+=wins*rule.win+draws*(rule.draw||0)+losses*rule.loss+pairs*(rule.pair||0)
   // Older completed matches have no outcome counters. Honour unclaimed legacy credit.
   const legacy=n-counts[1]*30-counts[2]*20-(counts[0]-counts[1]-counts[2]-counts[3])*10-counts[4]
   amount+=Math.max(0,legacy-prior)
  }
  if(!rounds&&!amount&&counts[5]===old[5])return
  if(!Number.isSafeInteger(amount+extra))return
  if(rounds)tally.run(owner,game,played+rounds,extra)
  if(amount+extra)add.run(owner,game,amount+extra)
  mark.run(src,Math.max(prior,n))
  record.run(src,JSON.stringify(counts))
 }
 function collect(req,res){
  const key=req.headers['x-basket']
  if(!/^[a-f0-9]{48}$/.test(key||''))return null
  const owner=createHash('sha256').update('basket:'+key).digest('hex')
  const expired=[]
  for(const entry of (req.headers.cookie||'').split(';')){
   const pair=entry.trim().split('=')
   if(!/^pony_[a-f0-9]{32}$/.test(pair[0]))continue
   const parts=(pair[1]||'').split('.'),signature=parts.pop()
   const [game,id,count,stats]=parts
   const n=Number(count)
   if(!keys.has(game)||'pony_'+id!==pair[0]||!Number.isSafeInteger(n)||n<0||parts.length>4||!/^[a-zA-Z0-9_-]{86}$/.test(signature||''))continue
   if(stats!==undefined&&!/^v2(?:_\d+){6}$/.test(stats))continue
   const counts=stats?.split('_').slice(1).map(Number)
   if(counts&&!counts.every(Number.isSafeInteger))continue
   const data=Buffer.from(parts.join('.'))
   if(!verify(null,data,keys.get(game),Buffer.from(signature,'base64url')))continue
   transaction(()=>settle(owner,game,id,n,counts))
   expired.push(pair[0]+'=; Path=/pony; Max-Age=0; SameSite=Strict; HttpOnly')
  }
  if(expired.length)res.setHeader('Set-Cookie',expired)
  return owner
 }
 function account(owner,kind='pony'){
  const {prices}=pets[kind]
  if(!owner)return null
  const byGame=Object.fromEntries(earned.all(owner).map(r=>[r.game,r.amount]))
  const used=spent.get(owner).amount
  const played=Object.fromEntries(progress.all(owner).map(({game,rounds,extra})=>[game,{rounds,extra}]))
  return {prices,byGame,used,played,rates,balance:Object.values(byGame).reduce((a,b)=>a+b,0)-used}
 }
 // A purchase is a single ledger entry. Consumption is saved with the pony's
 // needs in one atomic file replacement, so a failed feed cannot lose stock.
 function stock(id,p,kind='pony'){
  const out=Object.fromEntries(Object.keys(pets[kind].prices).map(k=>[k,0]))
  for(const {food,n} of items.all(id))out[food]=Math.max(0,n-(p.eaten?.[food]||0))
  return out
 }
 function buy(owner,id,input,fail,kind='pony'){
  const {prices}=pets[kind]
  const {food,order}=input
  if(!owner)fail(400,'Zum Einkaufen muss der Browser deinen Punktestand speichern können.')
  if(!Object.hasOwn(prices,food)||typeof food!=='string'||!/^[a-f0-9]{48}$/.test(order))fail(400,'Ungültiger Einkauf.')
  return transaction(()=>{
   const old=already.get(order)
   if(old){
    if(old.wallet!==owner||old.pony!==id||old.food!==food)fail(409,'Bestellung wurde bereits verarbeitet.')
    return
   }
   if(account(owner,kind).balance<prices[food])fail(409,'Dafür reichen deine Futterpunkte noch nicht.')
   purchase.run(order,owner,id,food,prices[food],Date.now())
  })
 }
 // One payout per shared animal and one per species on each personal account.
 function careReward(owner,id,kind,p,claim){
  const rate=rates[kind==='cat'?'kotzi':'ponygotchi']
  const dayNumber=p.daily.streak+Number(p.daily.tasks.length!==3)
  p.bonus=(dayNumber>=7?rate.seventh:dayNumber>=3?rate.third:rate.first)+(dayNumber%rate.every===0?rate.bonus:0)
  p.rate=rate
  if(p.daily.tasks.length!==3)return null
  const {day}=p.daily
  function check(){
   const paid=rewardForPet.get(id,day)
   if(paid){p.bonus=paid.amount;return paid.wallet===owner?'mine':'shared'}
   if(!owner)return 'offline'
   if(rewardForWallet.get(owner,kind,day))return 'limit'
   if(!claim)return 'pending'
   reward.run(id,day,owner,kind,p.bonus)
   add.run(owner,'pflege',p.bonus)
   return 'mine'
  }
  return claim?transaction(check):check()
 }
 return {collect,account,buy,stock,careReward,settings,close:()=>db.close()}
}
module.exports=market
