'use strict'
const fs=require('node:fs')
const {DatabaseSync}=require('node:sqlite')
const {createHash,createPublicKey,verify}=require('node:crypto')
const {pets}=require('./pflege')
const games=['sudoku','blocksport','knueppel','alien','quadro']
function market(dir){
 const db=new DatabaseSync(dir+'/futter.sqlite')
 db.exec(`
   CREATE TABLE IF NOT EXISTS sources (id TEXT PRIMARY KEY, total INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS credits (wallet TEXT, game TEXT, amount INTEGER NOT NULL, PRIMARY KEY(wallet,game));
   CREATE TABLE IF NOT EXISTS purchases (id TEXT PRIMARY KEY, wallet TEXT, pony TEXT, food TEXT, cost INTEGER, at INTEGER);
   CREATE INDEX IF NOT EXISTS by_pony ON purchases(pony,food);
   CREATE INDEX IF NOT EXISTS by_wallet ON purchases(wallet);
 `)
 const keys=new Map()
 for(const game of games){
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
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 function collect(req,res){
  const key=req.headers['x-basket']
  if(!/^[a-f0-9]{48}$/.test(key||''))return null
  const owner=createHash('sha256').update('basket:'+key).digest('hex')
  const expired=[]
  for(const entry of (req.headers.cookie||'').split(';')){
   const pair=entry.trim().split('=')
   if(!/^pony_[a-f0-9]{32}$/.test(pair[0]))continue
   const [game,id,count,signature,...extra]=(pair[1]||'').split('.')
   const n=Number(count)
   if(!keys.has(game)||'pony_'+id!==pair[0]||!Number.isSafeInteger(n)||n<1||extra.length||!/^[a-zA-Z0-9_-]{86}$/.test(signature||''))continue
   const data=Buffer.from([game,id,count].join('.'))
   if(!verify(null,data,keys.get(game),Buffer.from(signature,'base64url')))continue
   const src=game+':'+id
   const delta=n-(total.get(src)?.total||0)
   if(delta>0)transaction(()=>{mark.run(src,n);add.run(owner,game,delta)})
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
  return {prices,byGame,used,balance:Object.values(byGame).reduce((a,b)=>a+b,0)-used}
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
 return {collect,account,buy,stock,close:()=>db.close()}
}
module.exports=market
