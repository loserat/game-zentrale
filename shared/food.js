'use strict'
const fs=require('node:fs')
// Signed cumulative totals survive multiple rounds between visits to the shop.
function foodReceipts(dir,kind){
 const file=dir+'/.pony-private.pem'
 if(!fs.existsSync(file))return ()=>{}
 const {createHash,createPrivateKey,sign}=require('node:crypto')
 const key=createPrivateKey(fs.readFileSync(file))
 const recent=new Map()
 return (res,source,points,{rounds=0,wins=0,draws=0,solo=0,pairs=0,raw=0}={})=>{
  const counts=[rounds,wins,draws,solo,pairs,raw]
  if(![points,...counts].every(n=>Number.isSafeInteger(n)&&n>=0)||(!points&&!rounds&&!raw))return
  const id=createHash('sha256').update('futter-v1:'+kind+':'+source).digest('hex').slice(0,32)
  const value=kind+'.'+id+'.'+points+'.v2_'+counts.join('_')
  const prev=recent.get(id)
  if(prev&&prev.value===value&&Date.now()-prev.at<30000){
   res.setHeader('Set-Cookie',prev.cookie)
   return
  }
  const signature=sign(null,Buffer.from(value),key).toString('base64url')
  const cookie='pony_'+id+'='+value+'.'+signature+'; Path=/pony; Max-Age=2592000; SameSite=Strict; HttpOnly'
  res.setHeader('Set-Cookie',cookie)
  if(recent.size>=500)recent.clear()
  recent.set(id,{at:Date.now(),value,cookie})
 }
}
module.exports=foodReceipts
