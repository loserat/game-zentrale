'use strict'
const pets={
 pony:{coats:['honig','rose','nacht'],food:{apple:20,carrot:15,cucumber:25,hay:32},prices:{carrot:10,cucumber:15}},
 cat:{coats:['tiger','silver','tux'],food:{kibble:20,meal:32,treat:15,fish:25},prices:{treat:10,fish:15}}
}
const hour=3600000
const clamp=n=>Math.max(0,Math.min(100,n))
// Count local calendar days, including 23- and 25-hour days in Berlin.
const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'})
function dayOf(now){
 const {year,month,day}=Object.fromEntries(clock.formatToParts(now).map(p=>[p.type,p.value]))
 return Date.UTC(+year,month-1,+day)/86400000
}
const skills={wave:1,bow:2,dance:4}
const level=p=>1+Math.floor(p.bond/12)
const trained=(p,id)=>p.lessons[id]===3
function progress(p,now){
 const day=dayOf(now),prev=p.daily
 p.lessons={...p.lessons}
 if(prev&&day<=prev.day){
  p.daily={...prev,tasks:[...prev.tasks]}
  return
 }
 // Older profiles have no care calendar. Preserve all their existing hearts.
 if(prev&&p.lastCareDay!=null){
  const missed=Math.max(0,day-Math.max(prev.day,p.lastCareDay+2))
  p.bond=Math.max(0,p.bond-2*missed)
 }
 const streak=prev?.day===day-1&&prev.tasks.length===3?prev.streak:0
 p.daily={day,streak,best:prev?.best||0,tasks:[],hearts:0}
}
function tend(p,task,hearts){
 const d=p.daily
 p.lastCareDay=d.day
 const gain=Math.min(hearts,12-d.hearts)
 d.hearts+=gain
 p.bond+=gain
 if(d.tasks.includes(task))return
 d.tasks.push(task)
 if(d.tasks.length===3){
  d.streak++
  d.best=Math.max(d.best,d.streak)
 }
}
function profile(input,kind){
 const name=typeof input.name==='string'?input.name.trim():''
 if(!name||name.length>18||/[<>\x00-\x1f]/.test(name))throw new Error('Wähle einen Namen mit bis zu 18 Zeichen ohne spitze Klammern.')
 if(!pets[kind].coats.includes(input.coat))throw new Error('Wähle eine Fellfarbe.')
 return {name,coat:input.coat}
}
function adopt(input,now,kind='pony'){
 const p={...profile(input,kind),food:54,joy:65,energy:84,bond:0,created:now,at:now,nap:null,version:1,
   feeds:0,pets:0,games:0,last:'adopt'}
 progress(p,now)
 return p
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
 progress(p,p.at)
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
   p.food=clamp(p.food+food[act]+(trained(p,'bow')?4:0))
   p.joy=clamp(p.joy+4)
   tend(p,'feed',2);p.feeds++
 }else if(act==='pet'){
   p.joy=clamp(p.joy+12+Math.min(5,level(p)-1)+(trained(p,'wave')?4:0))
   tend(p,'pet',1);p.pets++
 }else if(act==='play'){
   const cost=trained(p,'dance')?10:15
   if(p.energy<cost)return {p,text:'Ich bin müde. Zeit für ein Nickerchen!'}
   if(p.food<10)return {p,text:'Erst eine kleine Stärkung, bitte!'}
   p.energy=clamp(p.energy-cost);p.food=clamp(p.food-9)
   p.joy=clamp(p.joy+18)
   tend(p,'play',3);p.games++
 }else if(act==='train'||act==='show'){
   const id=input.skill
   if(typeof id!=='string'||!Object.hasOwn(skills,id))throw Error('Unbekannter Trick.')
   if(act==='show'){
    if(!trained(p,id))return {p,text:'Das müssen wir erst noch üben!'}
   }else{
    if(trained(p,id))return {p,text:'Den Trick kann ich schon!'}
    if(level(p)<skills[id])return {p,text:'Dafür brauchen wir Stufe '+skills[id]+'.'}
    if(p.energy<5)return {p,text:'Vor dem Üben brauche ich ein Nickerchen.'}
    if(p.food<10)return {p,text:'Erst eine kleine Stärkung, bitte!'}
    p.energy-=5
    p.lessons[id]=(p.lessons[id]||0)+1
   }
   p.lastSkill=id
 }else if(act==='nap'){
   p.nap=now
 }else throw new Error('Diese Aktion kenne ich noch nicht.')
 p.last=act;p.version++
 return {p}
}
function view(source,now){
 const p=current(source,now)
 const target=p.daily.streak+(p.daily.tasks.length===3?0:1)
 const bonus=target>=7?10:target>=3?5:2
 return {...p,skills,bonus,food:Math.round(p.food),joy:Math.round(p.joy),energy:Math.round(p.energy),level:level(p),
   at:source.at,remaining:p.nap===null?0:Math.ceil((p.nap+60000-now)/1000)}
}
module.exports={adopt,current,care,view,pets}
