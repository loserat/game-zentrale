'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const server=require('./server')

test('Startseite, Katalog, Grafiken und Dateigrenzen',async t=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const get=file=>fetch('http://127.0.0.1:'+server.address().port+'/'+file)
  const home=await (await get('')).text()
  assert.match(home,/Game-Zentrale/)
  for(const file of ['app.js','style.css','icon.svg','spiele.js']) {
    assert.ok(home.includes('/'+file))
    assert.equal((await get(file)).status,200)
  }
  const games=vm.runInNewContext(await (await get('spiele.js')).text()+'\nspiele')
  assert.equal(games.find(g=>g.titel==='Sudoku Twist').port,8098)
  assert.equal(games.find(g=>g.titel==='Knüppel').port,8099)
  assert.equal(games.find(g=>g.titel==='Blocksport').port,8101)
  assert.equal((await get('admin/api/blocksport/players')).status,401)
  assert.equal(games.find(g=>g.titel==='Ponygotchi').port,8102)
  assert.equal((await get('admin/api/ponygotchi/players')).status,401)
  const cat=games.find(g=>g.titel==='KotZi')
  assert.equal(cat.port,8102)
  assert.equal(cat.pfad,'/kotzi/')
  assert.equal((await get('admin/api/kotzi/players')).status,401)
  assert.equal(games.find(g=>g.titel==='Alien ärgert sich').port,8103)
  assert.equal(games.find(g=>g.titel==='quadro4quatschi').port,8104)
  for(const game of games) {
    assert.ok(game.port>0 && game.port<=65535)
    assert.equal((await get(game.bild)).status,200)
  }
  assert.match(home,/href="\/admin"/)
  for(const file of ['admin','admin/','verwaltung.css','verwaltung.js'])assert.equal((await get(file)).status,200)
  assert.equal((await get('admin/api/sudoku/players')).status,401)
  for(const file of ['server.js','compose.yaml','%2e%2e%2fserver.js','admin.js','.admin-passwort.txt','save'])
    assert.equal((await get(file)).status,404)
})
