'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const {createAdmin}=require('./admin')
async function fixture(t){
  const calls=[]
  let stale=true
  const send=async(url,opts)=>{
    const dest=new URL(url)
    assert.equal(dest.port,'8080')
    assert.equal(opts.redirect,'error')
    calls.push([dest.hostname,dest.pathname,opts.method])
    if(dest.pathname.endsWith('/login'))return Response.json({token:'a'.repeat(64)})
    assert.equal(opts.headers.Authorization,'Bearer '+'a'.repeat(64))
    if(stale){stale=false;return Response.json({error:'expired'},{status:401})}
    if(dest.pathname.endsWith('/bonus'))return Response.json({error:'Konflikt'},{status:409})
    return Response.json({ok:true})
  }
  const server=http.createServer(createAdmin(name=>'test-access-'+name,send))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  let token
  async function api(route,body,origin){
    const headers={'Content-Type':'application/json'}
    if(token)headers.Authorization='Bearer '+token
    if(origin)headers.Origin=origin
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/admin/api/'+route,
      {method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined})
    const data=await response.json()
    if(data.token)token=data.token
    return response.status
  }
  return {api,calls}
}
test('Anmeldung, zulässige Wege, Sitzungserneuerung und Abmeldung',async t=>{
  const {api,calls}=await fixture(t)
  assert.equal(await api('sudoku/players'),401)
  assert.equal(await api('ponygotchi/points',{}),401)
  const login={password:'test-access-zentrale'}
  assert.equal(await api('login',login,'http://other.example'),403)
  assert.equal(await api('login',login),200)
  assert.equal(await api('knueppel/login',login),404)
  assert.equal(await api('knueppel/tables',{}),404)
  assert.equal(await api('sudoku/players?code=ABC123'),404)
  assert.equal(calls.length,0)
  assert.equal(await api('sudoku/players'),200)
  assert.equal(calls.length,4)
  assert.equal(await api('sudoku/players/'+'c'.repeat(20)+'/bonus',{points:2}),409)
  assert.equal(calls.length,5)
  assert.equal(await api('sudoku/turn-bonus',{points:25,limit:100}),200)
  assert.deepEqual(calls.at(-1),['sudoku','/admin/api/turn-bonus','POST'])
  assert.equal(await api('sudoku/turn-bonus'),404)
  assert.equal(await api('knueppel/turn-bonus',{}),404)
  assert.equal(await api('sudoku/players/'+'c'.repeat(20)+'/complete',{id:'test'}),200)
  assert.equal(calls.at(-1)[0],'sudoku')
  assert.equal(await api('sudoku/players/'+'c'.repeat(20)+'/complete'),404)
  assert.equal(await api('knueppel/tables?code=ABC123'),200)
  assert.equal(calls.at(-1)[0],'knueppel')
  assert.equal(await api('blocksport/players'),200)
  assert.equal(calls.at(-1)[0],'blocksport')
  assert.equal(await api('blocksport/players',{}),404)
  assert.equal(await api('ponygotchi/players'),200)
  assert.equal(calls.at(-1)[0],'ponygotchi')
  assert.equal(await api('ponygotchi/players',{}),404)
  assert.equal(await api('ponygotchi/points'),200)
  assert.equal(await api('ponygotchi/points',{game:'paare',version:0}),200)
  assert.deepEqual(calls.at(-1),['ponygotchi','/admin/api/points','POST'])
  assert.equal(await api('blocksport/points',{}),404)
  assert.equal(await api('kotzi/players'),200)
  assert.deepEqual(calls.at(-1),['ponygotchi','/admin/api/cats','GET'])
  assert.equal(await api('kotzi/players',{}),404)
  assert.equal(await api('hirn/tables'),404)
  assert.equal(await api('hirn/cleanup'),404)
  for(const [game,service] of [['alien','alien'],['quadro','quadro'],['flotte','flotte'],['bruno','bruno'],['paare','paare'],['muehle','muehle']]){
    assert.equal(await api(game+'/tables?code=ABC234'),200)
    assert.equal(calls.at(-1)[0],service)
    assert.equal(await api(game+'/tables',{}),404)
    assert.equal(await api(game+'/players'),404)
  }
  assert.equal(await api('logout',{}),200)
  assert.equal(await api('knueppel/tables'),401)
  assert.equal(calls.filter(c=>c[1].endsWith('/logout')).length,10)
})
test('Begrenzte Anmeldeversuche und Eingabegröße',async t=>{
  const {api}=await fixture(t)
  assert.equal(await api('login',{password:'x'.repeat(5000)}),413)
  for(let i=0;i<8;i++)assert.equal(await api('login',{password:'falsch'}),401)
  assert.equal(await api('login',{password:'falsch'}),429)
})
test('Ein ausgefallenes Spiel blockiert das andere nicht',async t=>{
  const send=async url=>{
    if(new URL(url).hostname==='sudoku')throw Error('offline')
    return Response.json(url.endsWith('/login')?{token:'b'.repeat(64)}:{tables:[]})
  }
  const server=http.createServer(createAdmin(()=> 'only-for-test-login',send))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const base='http://127.0.0.1:'+server.address().port+'/admin/api/'
  const login=await fetch(base+'login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'only-for-test-login'})})
  const opts={headers:{Authorization:'Bearer '+(await login.json()).token}}
  assert.equal((await fetch(base+'sudoku/players',opts)).status,502)
  assert.deepEqual(await (await fetch(base+'knueppel/tables',opts)).json(),{tables:[]})
})
