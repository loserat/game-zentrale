'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const {createAdmin,gameOrigin}=require('./admin')
const admin=createAdmin()
const multiplayer=['knueppel','alien','quadro','flotte','bruno','paare','muehle']
// Fixed destinations only. Each game publishes a small public waiting list.
async function openTables(send=fetch){
  const lists=await Promise.all(multiplayer.map(async game=>{
    try{
      const response=await send(gameOrigin(game)+'/open-tables',{redirect:'error',signal:AbortSignal.timeout(1600)})
      if(!response.ok)return []
      const rows=await response.json()
      return rows.filter(r=>/^[A-HJ-NP-Z2-9]{6}$/.test(r.code)&&typeof r.host==='string')
        .map(({code,host})=>({game,code,host}))
    }catch{return []}
  }))
  return lists.flat()
}
let pending

const types = {html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml', png:'image/png'}
const server = http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
  if(req.url.startsWith('/admin/api/'))return admin(req,res)
  const url = req.url.split('?')[0]
  if(req.method==='GET'&&url==='/open-tables'){
    if(req.headers['sec-fetch-site']==='cross-site'){res.writeHead(403);return res.end()}
    res.setHeader('Content-Type','application/json; charset=utf-8')
    pending??=openTables().finally(()=>{pending=null})
    return pending.then(list=>res.end(JSON.stringify(list)))
  }
  const file = url==='/' ? 'index.html' : ['/admin','/admin/'].includes(url)?'admin.html':url.slice(1)
  const ext = /^[-a-z0-9]+\.(html|css|js|svg|png)$/.exec(file)?.[1]
  if(!['GET','HEAD'].includes(req.method) || !url.startsWith('/') || !ext) {
    res.writeHead(404)
    return res.end()
  }
  fs.readFile(path.join(__dirname,'public',file),(error,data)=>{
    if(error) {res.writeHead(404);return res.end()}
    res.writeHead(200,{'Content-Type':types[ext]})
    res.end(data)
  })
})
if(require.main===module) server.listen(Number(process.env.PORT)||8080,process.env.HOST||'0.0.0.0')
module.exports = server
module.exports.openTables = openTables
