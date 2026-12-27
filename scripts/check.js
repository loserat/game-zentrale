'use strict'
// Read-only health checks apart from a short-lived central admin session.
const fs=require('node:fs')
const assert=require('node:assert/strict')
async function check(){
  const base='http://127.0.0.1:8080/admin/api/'
  const headers={'Content-Type':'application/json'}
  async function api(route,body){
    const r=await fetch(base+route,{headers,method:body?'POST':'GET',body:body&&JSON.stringify(body),signal:AbortSignal.timeout(12000)})
    assert.equal(r.status,200,route+' nicht erreichbar (HTTP '+r.status+')')
    return r.json()
  }
  const {token}=await api('login',{password:fs.readFileSync('/run/secrets/zentrale','utf8').trim()})
  headers.Authorization='Bearer '+token
  try{
    for(const game of ['sudoku','knueppel','blocksport','ponygotchi','kotzi','alien','quadro','flotte','bruno','paare','muehle']){
      const path=game==='kotzi'?'ponygotchi:8080/kotzi/':game+':8080/'
      const r=await fetch('http://'+path,{signal:AbortSignal.timeout(6000)})
      assert.ok(r.ok&&(await r.text()).includes('<title>'),game+' Startseite fehlt')
      const resource=['knueppel','alien','quadro','flotte','bruno','paare','muehle'].includes(game)?'tables':'players'
      assert.ok(Array.isArray((await api(game+'/'+resource))[resource]),game)
      assert.ok(Array.isArray((await api(game+'/cleanup')).entries),game)
      console.log(game+' OK')
    }
  }finally{await api('logout',{})}
}
check().catch(err=>{console.error(err.message);process.exitCode=1})
