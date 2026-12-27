'use strict'
// Gemeinsame Spielverwaltung. Pfade stammen ausschließlich aus der lokalen
// Bestandsliste. Die Zentrale erhält nur die öffentlichen IDs und Metadaten.
const fs=require('node:fs')
const {createHash,randomBytes}=require('node:crypto')
const digest=s=>createHash('sha256').update(s).digest('hex')
module.exports=function cleanup({dir,fail,keys,id,files,describe,remove,restore,retire=false,fallback}){
 const bin=dir+'/.papierkorb'
 const started=Date.now(),recent=new Map(),trash=new Map()
 const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
 const retired=key=>bin+'/alt-'+digest(key)
 if(fs.existsSync(bin))for(const name of fs.readdirSync(bin)){
  const m=/^([A-Za-z0-9]+)-(\d+)-([a-f0-9]{16})\.json$/.exec(name)
  if(m)trash.set(m[1],{file:bin+'/'+name,at:Number(m[2])})
 }
 function hidden(key){return trash.has(key)||(retire&&fs.existsSync(retired(key)))}
 function visit(key){recent.set(key,Date.now())}
 function record(key){
  const deleted=trash.get(key)
  const [main,...extra]=files(key)
  let source=deleted?.file||main
  if(!deleted&&fallback&&!fs.existsSync(main)&&extra[0]===fallback(key))source=extra.shift()
  const fileset=[source,...extra]
  const stats=fileset.map(f=>fs.statSync(f))
  const item=read(source)
  const info=describe(key,item,stats[0])
  const seen=Math.max(info.seen||0,recent.get(key)||0)
  const now=Date.now()
  const lock=info.lock||(!deleted&&(now-started<15000||now-seen<60000)?'Gerade aktiv oder kürzlich benutzt':'')
  const revision=digest(JSON.stringify([source,seen,stats.map(f=>[f.ino,f.size,f.mtimeMs,f.ctimeMs])])).slice(0,32)
  const summary={...info,id:id(key),revision,seen,lock,trashed:deleted?.at||0,
   bytes:stats.reduce((n,f)=>n+f.size,0),copies:extra.length}
  return {summary,source,main,extra,item}
 }
 function list(){
  const entries=[]
  let unreadable=0
  for(const key of new Set([...keys(),...trash.keys()])){
   try{entries.push(record(key).summary)}catch{unreadable++}
  }
  return {entries,unreadable,now:Date.now()}
 }
 function change(input){
  const {op,id:target,revision,confirm}=input||{}
  if(!['trash','restore','purge'].includes(op)||typeof target!=='string'||typeof revision!=='string')fail(400,'Unbekannte Aktion.')
  if(op==='purge'&&confirm!=='LÖSCHEN')fail(400,'Löschen ausdrücklich bestätigen.')
  const matches=[...(op==='trash'?keys():trash.keys())].filter(k=>id(k)===target)
  if(matches.length!==1)fail(409,'Eintrag nicht mehr verfügbar. Bitte aktualisieren.')
  const key=matches[0]
  const {summary,source,main,extra,item}=record(key)
  if(summary.lock)fail(409,summary.lock)
  if(summary.revision!==revision||Boolean(summary.trashed)!==(op!=='trash'))fail(409,'Eintrag geändert. Bitte erneut prüfen.')
  if(op==='trash'){
   fs.mkdirSync(bin,{recursive:true,mode:0o700})
   const at=Date.now(),file=bin+'/'+key+'-'+at+'-'+randomBytes(8).toString('hex')+'.json'
   fs.renameSync(source,file)
   trash.set(key,{file,at})
   recent.delete(key)
   remove(key)
  }else if(op==='restore'){
   if(fs.existsSync(main))fail(409,'Der Platz ist inzwischen belegt.')
   fs.renameSync(source,main)
   trash.delete(key)
   restore(key,item)
  }else{
   if(fs.existsSync(main))fail(409,'Dieser Platz wurde neu belegt.')
   // Alte Offline-Kopien dürfen das entfernte Profil nicht automatisch neu anlegen.
   for(const file of extra)fs.unlinkSync(file)
   if(retire)fs.writeFileSync(retired(key),'',{mode:0o600})
   fs.unlinkSync(source)
   trash.delete(key)
  }
  return {ok:true}
 }
 return {list,change,hidden,visit}
}
