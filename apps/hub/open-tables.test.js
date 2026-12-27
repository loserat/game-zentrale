'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const createBoard=require('../boards/server')
const createDice=require('../knueppel/server')
const {openTables}=require('./server')

for(const game of ['knueppel','alien','quadro','flotte','bruno','paare','muehle']){
  test(game+' zeigt nur aktive Tische mit freiem Gastplatz',async t=>{
    const dir=fs.mkdtempSync(os.tmpdir()+'/tables-')
    const server=game==='knueppel'?createDice(dir,null):createBoard(game,dir,null)
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    t.after(async()=>{
      await new Promise(resolve=>server.close(resolve))
      fs.rmSync(dir,{recursive:true})
    })
    const base='http://127.0.0.1:'+server.address().port
    const action=data=>fetch(base+'/table',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
    const list=async()=> (await fetch(base+'/open-tables')).json()
    assert.equal((await fetch(base+'/open-tables.js')).status,200)
    assert.equal((await fetch(base+'/open-tables',{headers:{Origin:'https://example.org'}})).status,403)
    assert.equal((await action({op:'create',name:'Solo',bot:true})).status,200)
    assert.deepEqual(await list(),[])
    const {code,token}=await (await action({op:'create',name:'Test'})).json()
    assert.deepEqual(await list(),[{code,host:'Test'}])
    assert.equal((await action({op:'rename',name:'Gastgeber',code,token})).status,200)
    assert.deepEqual(await list(),[{code,host:'Gastgeber'}])
    const attempts=await Promise.all(['A','B'].map(name=>action({op:'join',name,code})))
    assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409])
    assert.deepEqual(await list(),[])
    assert.equal((await action({op:'sync',code,token})).status,200)
  })
}
test('Abwesende Gastgeber verschwinden und können wiederkommen',()=>{
  for(const kind of ['knueppel','boards']){
    const rooms=new Map([['ABCDEF',{tokens:['private'],game:{players:[{name:'Test'}]}}]])
    const presence=require('../'+kind+'/admin').createAdmin(null,rooms)
    assert.deepEqual(presence.openTables(),[])
    presence.visit('ABCDEF',0)
    assert.deepEqual(presence.openTables(Date.now()+11000),[])
    presence.visit('ABCDEF',0)
    assert.equal(presence.openTables().length,1)
    presence.forget('ABCDEF')
    assert.deepEqual(presence.openTables(),[])
  }
})
test('Zentrale leitet nur Einladungsdaten weiter, auch wenn ein Spiel ausfällt',async()=>{
  const rows=await openTables(async url=>{
    assert.equal(new URL(url).pathname,'/open-tables')
    if(url.includes('alien'))throw Error()
    if(url.includes('bruno'))return Response.json([{host:'Test',code:'ABCDEF',token:'private',hands:[]},{host:'Test',code:'invalid'}])
    return Response.json([])
  })
  assert.deepEqual(rows,[{game:'bruno',host:'Test',code:'ABCDEF'}])
})
