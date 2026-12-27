'use strict'
const pets={
 pony:{coats:['honig','rose','nacht'],food:{apple:20,carrot:15,cucumber:25,hay:32},prices:{carrot:10,cucumber:15}},
 cat:{coats:['tiger','silver','tux'],food:{kibble:20,meal:32,treat:15,fish:25},prices:{treat:10,fish:15}}
}
const hour=3600000
const clamp=n=>Math.max(0,Math.min(100,n))
function profile(input,kind){
 const name=typeof input.name==='string'?input.name.trim():''
 if(!name||name.length>18||/[<>\x00-\x1f]/.test(name))throw new Error('Wähle einen Namen mit bis zu 18 Zeichen ohne spitze Klammern.')
 if(!pets[kind].coats.includes(input.coat))throw new Error('Wähle eine Fellfarbe.')
 return {name,coat:input.coat}
}
function adopt(input,now,kind='pony'){
 return {...profile(input,kind),food:54,joy:65,energy:84,bond:0,created:now,at:now,nap:null,version:1,
   feeds:0,pets:0,games:0,last:'adopt'}
}
// Der Zeitverlauf wird beim Lesen berechnet. Es gibt keinen Hintergrundtimer pro Pony.
function current(source,now){
 const p={...source}
 const elapsed=Math.max(0,now-p.at)
 p.food=clamp(p.food-elapsed*4/hour)
 p.joy=clamp(p.joy-elapsed*2/hour)
 const rest=p.nap===null?0:Math.min(elapsed,Math.max(0,p.nap+60000-p.at))
 p.energy=clamp(p.energy+rest/600-(elapsed-rest)/hour)
 if(p.nap!==null&&now>=p.nap+60000)p.nap=null
 p.at=Math.max(p.at,now)
 return p
}
function care(source,input,now,stock={},kind='pony'){
 const {food,prices}=pets[kind]
 const p=current(source,now)
 const act=input.action
 if(act==='edit'){
   Object.assign(p,profile(input,kind))
 }else if(act==='wake'){
   if(p.nap===null)return {p,text:'Ich bin schon wach!'}
   p.nap=null
 }else if(p.nap!==null){
   return {p,text:'Zzz … Lass mich noch kurz träumen.'}
 }else if(typeof act==='string'&&Object.hasOwn(food,act)){
   if(p.food>96)return {p,text:'Danke, ich bin schon pappsatt!'}
   if(Object.hasOwn(prices,act)){
    if(!(stock[act]>0))return {p,text:'Unser Korb ist leer. Schau mal im Futterladen vorbei!'}
    p.eaten={...p.eaten,[act]:(p.eaten?.[act]||0)+1}
   }
   p.food=clamp(p.food+food[act])
   p.joy=clamp(p.joy+4)
   p.bond+=2;p.feeds++
 }else if(act==='pet'){
   p.joy=clamp(p.joy+12)
   p.bond++;p.pets++
 }else if(act==='play'){
   if(p.energy<15)return {p,text:'Ich bin müde. Zeit für ein Nickerchen!'}
   if(p.food<10)return {p,text:'Erst eine kleine Stärkung, bitte!'}
   p.energy=clamp(p.energy-15);p.food=clamp(p.food-9)
   p.joy=clamp(p.joy+18)
   p.bond+=3;p.games++
 }else if(act==='nap'){
   p.nap=now
 }else throw new Error('Diese Aktion kenne ich noch nicht.')
 p.last=act;p.version++
 return {p}
}
function view(source,now){
 const p=current(source,now)
 return {...p,food:Math.round(p.food),joy:Math.round(p.joy),energy:Math.round(p.energy),level:1+Math.floor(p.bond/12),
   at:source.at,remaining:p.nap===null?0:Math.ceil((p.nap+60000-now)/1000)}
}
module.exports={adopt,current,care,view,pets}
