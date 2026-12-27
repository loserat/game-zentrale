'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const {generateKeyPairSync}=require('node:crypto')
const receipts=require('../../shared/food')
const market=require('./markt')
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
function setup(t){
 const dir=fs.mkdtempSync(os.tmpdir()+'/punkte-')
 const {privateKey,publicKey}=generateKeyPairSync('ed25519')
 fs.writeFileSync(dir+'/.pony-private.pem',privateKey.export({format:'pem',type:'pkcs8'}))
 for(const game of ['sudoku','quadro','paare','muehle','knueppel','blocksport','hirn'])fs.writeFileSync(dir+'/.pony-'+game+'.pub',publicKey.export({format:'pem',type:'spki'}))
 let m=market(dir)
 t.after(()=>{m.close();fs.rmSync(dir,{recursive:true})})
 const issue=(game,source,points,stats)=>{
  let cookie
  receipts(dir,game)({setHeader:(_,v)=>{cookie=v}},source,points,stats)
  return cookie
 }
 function collect(cookie='',basket='a'){
  const owner=m.collect({headers:{cookie,'x-basket':basket.repeat(48)}},{setHeader(){}})
  return m.account(owner)
 }
 const edit=(game,patch,version=0)=>m.settings({game,version,rule:{...m.settings().rates[game],...patch}},fail)
 return {issue,collect,edit,restart(){m.close();m=market(dir)},m}
}
test('Zehn Partien über mehrere Tische, Wiederholungen, Regelwechsel und Neustart',t=>{
 const {issue,edit,collect,restart}=setup(t)
 const table=(src,count)=>issue('quadro',src,count*30,{rounds:count,wins:count})
 const old=table('A',9)
 assert.equal(collect(old).balance,270)
 edit('quadro',{win:4,bonus:12})
 assert.equal(collect(old).balance,270)
 assert.equal(collect(table('B',1)).balance,286)
 restart()
 assert.equal(collect(table('B',1),'b').balance,0)
 const after=collect(table('A',30))
 assert.equal(after.balance,286+21*4+24)
 assert.deepEqual(after.played.quadro,{rounds:31,extra:36})
 assert.equal(collect(old).balance,after.balance)
 assert.equal(collect(table('A',31).replace('v2_31','v2_99')).balance,after.balance)
 edit('quadro',{win:0,round:0,bonus:0},1)
 assert.equal(collect(table('A',40)).balance,after.balance)
 edit('quadro',{win:10,bonus:5},2)
 assert.equal(collect(table('A',40)).balance,after.balance)
})
test('Frei einstellbare Umrechnung, Rundenzahl auch ohne Grundpunkte und getrennte Spiele',t=>{
 const {edit,issue,collect}=setup(t)
 for(const [name,unit] of Object.entries({sudoku:10,knueppel:5,blocksport:50})){
  edit(name,{unit:4,points:3,every:2,bonus:8,round:1})
  const read=(raw,rounds)=>collect(issue(name,'A',Math.floor(raw/unit),{raw,rounds})).byGame[name]
  assert.equal(read(0,1),1)
  assert.equal(read(11,1),7)
  assert.equal(read(12,2),19)
  edit(name,{unit:1},1)
  assert.equal(read(12,2),19)
  assert.equal(read(13,2),22)
 }
 assert.equal(collect().balance,66)
})
test('Paare, Sieg, Niederlage, Remis und Altguthaben bleiben getrennt',t=>{
 const {issue,edit,collect}=setup(t)
 edit('paare',{pair:2,win:12,loss:3,draw:7,round:1})
 const table=issue('paare','both',90,{rounds:3,wins:1,draws:1})
 assert.equal(collect(table).balance,30+12+7+3+3)
 const solo=issue('paare','solo',11,{rounds:2,solo:2,pairs:11})
 assert.equal(collect(solo).balance,55+22+2)
 assert.equal(collect(table).balance,79)
})
test('Pflegebonus gilt je Tierart und verbuchte Punkte behalten den ursprünglichen Wert',t=>{
 const {m,edit}=setup(t)
 edit('kotzi',{first:4,every:2,bonus:8})
 const state={daily:{day:34,tasks:['feed','pet','play'],streak:2}}
 assert.equal(m.careReward('A','cat:1','cat',state,true),'mine')
 assert.equal(state.bonus,12)
 edit('kotzi',{first:20},1)
 m.careReward('A','cat:1','cat',state,true)
 assert.equal(state.bonus,12)
 m.careReward('A','1','pony',state,true)
 assert.equal(m.account('A').balance,14)
 assert.equal(state.bonus,2)
})
test('Unbekannte, unvollständige, ungültige und veraltete Regeln werden abgewiesen',t=>{
 const {m,edit}=setup(t)
 for(const patch of [{win:-1},{loss:3.5},{extra:1},{bonus:10001},{every:0},{bonus:'42'}])assert.throws(()=>edit('quadro',patch),{status:400})
 assert.throws(()=>m.settings({game:'none',rule:{}},fail),{status:400})
 assert.throws(()=>m.settings({game:'paare',rule:{}},fail),{status:400})
 edit('quadro',{bonus:0})
 assert.throws(()=>edit('quadro',{bonus:5}),{status:409})
})
test('Mühle · Sieg, Remis und Niederlage werden nur einmal gutgeschrieben',t=>{
 const {collect,issue,edit}=setup(t)
 const run=issue('muehle','test',60,{rounds:3,wins:1,draws:1})
 assert.equal(collect(run).balance,60)
 assert.equal(collect(run).balance,60)
 edit('muehle',{win:7})
 assert.equal(collect(issue('muehle','test',90,{rounds:4,wins:2,draws:1})).balance,67)
})

test('Frühere Guthaben und offene Belege bleiben ohne aktive Spielregel nutzbar',t=>{
 const {issue,collect,edit,restart,m}=setup(t)
 assert.ok(!Object.hasOwn(m.settings().rates,'hirn'))
 assert.throws(()=>edit('hirn',{round:100}),{status:400})
 const receipt=issue('hirn','previous',0,{rounds:1,wins:1,raw:80})
 assert.equal(collect(receipt).balance,10)
 restart()
 const wallet=collect(receipt)
 assert.equal(wallet.balance,10)
 assert.equal(wallet.byGame.hirn,10)
 assert.ok(!Object.hasOwn(wallet.rates,'hirn'))
 assert.equal(collect(issue('muehle','new',30,{rounds:1,wins:1})).balance,40)
})
