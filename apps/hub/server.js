'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const admin = require('./admin').createAdmin()
const types = {html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml', png:'image/png'}
const server = http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
  if(req.url.startsWith('/admin/api/'))return admin(req,res)
  const url = req.url.split('?')[0]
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
