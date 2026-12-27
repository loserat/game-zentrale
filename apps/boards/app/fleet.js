'use strict'
const Fleet=(()=>{
 const sizes=[4,3,3,2]
 const cells=Array.from({length:64},(_,i)=>i)
 const label=i=>'ABCDEFGH'[i%8]+(1+(i>>3))
 const near=(a,b)=>Math.max(Math.abs(a%8-b%8),Math.abs((a>>3)-(b>>3)))<=1
 function ship(start,length,vertical){
  if(!cells.includes(start)||(vertical?start>>3:start%8)+length>8)return null
  return Array.from({length},(_,i)=>start+i*(vertical?8:1))
 }
 function fits(line,others){
  return line&&line.every(i=>others.every(j=>!near(i,j)))
 }
 function valid(fleet){
  if(!Array.isArray(fleet)||fleet.length!==sizes.length)return false
  const used=[]
  for(const [n,line] of fleet.entries()){
   if(!Array.isArray(line)||line.length!==sizes[n]||!line.every(Number.isInteger))return false
   const expected=ship(line[0],sizes[n],line[1]-line[0]===8)
   if(!fits(expected,used)||!line.every((i,k)=>i===expected[k]))return false
   used.push(...line)
  }
  return true
 }
 const options=sizes.map(len=>cells.flatMap(i=>[ship(i,len,false),ship(i,len,true)]).filter(Boolean))
 function random(pick=n=>Math.floor(Math.random()*n)){
  function fill(lines){
   if(lines.length===sizes.length)return lines
   const used=lines.flat(),available=options[lines.length].filter(line=>fits(line,used))
   while(available.length){
    const [line]=available.splice(pick(available.length),1)
    const result=fill([...lines,line.slice()])
    if(result)return result
   }
  }
  return fill([])
 }
 function move(src,{type,index}){
  const seat=src.turn
  if(type!=='fire'||src.done||!src.fleets.every(Boolean)||!cells.includes(index)||
     src.shots[seat].some(s=>s.index===index))throw Error('Ungültiges Ziel')
  const g=structuredClone(src),shots=g.shots[seat]
  const line=g.fleets[1-seat].find(line=>line.includes(index))
  const sunk=line&&line.every(i=>i===index||shots.some(s=>s.index===i))
  g.last={seat,index,hit:!!line,sunk:sunk?line:null}
  shots.push(g.last)
  g.moves++
  if(sunk&&shots.filter(s=>s.sunk).length===sizes.length){
   g.done=true
   g.winner=seat
  }else g.turn=1-seat
  return g
 }
 // Snap a tap on the edge inwards so every scan covers exactly nine cells.
 function center(i){
  const inner=x=>Math.max(1,Math.min(6,x))
  return inner(i>>3)*8+inner(i%8)
 }
 const zone=i=>cells.filter(j=>near(center(i),j))
 function scan(g,index){
  const seat=g.turn
  if(!g.scans||g.scans[seat]||g.done||!g.fleets.every(Boolean)||!cells.includes(index))throw Error('Sonar nicht verfügbar')
  const field=zone(index),shots=g.shots[seat]
  const count=g.fleets[1-seat].flat().filter(i=>field.includes(i)&&!shots.some(s=>s.index===i)).length
  g.scans[seat]={index:center(index),count,after:shots.length}
 }
 // Compute the current reading from the original echo and subsequent hits.
 function remaining(scan,shots){
  const area=zone(scan.index)
  return scan.count-shots.slice(scan.after).filter(s=>s.hit&&area.includes(s.index)).length
 }
 function view({fleets,scans,...game},seat){
  return {...game,deployed:fleets.map(Boolean),own:fleets[seat]??null,
   sonar:!!scans,echo:scans?.[seat]??null}
 }
 // Only deduce water from public hits, the distance rule and our own sonar.
 function water(shots,echo){
  const wrecks=shots.flatMap(s=>s.sunk||[])
  const hits=shots.filter(s=>s.hit).map(s=>s.index)
  const clear=echo&&remaining(echo,shots)===0?zone(echo.index):[]
  return new Set(cells.filter(i=>clear.includes(i)||wrecks.some(j=>near(i,j))||
   hits.some(j=>near(i,j)&&i%8!==j%8&&(i>>3)!==(j>>3))))
 }
 function target(shots,pick,echo){
  const wrecks=shots.flatMap(s=>s.sunk||[])
  const hits=shots.filter(s=>s.hit&&!wrecks.includes(s.index)).map(s=>s.index)
  const blocked=water(shots,echo)
  const free=cells.filter(i=>!shots.some(s=>s.index===i)&&!blocked.has(i))
  const adjacent=free.filter(i=>hits.some(j=>near(i,j)))
  const extension=adjacent.filter(i=>hits.some(j=>near(i,j)&&hits.includes(j+j-i)))
  const ping=echo?free.filter(i=>zone(echo.index).includes(i)):[]
  const pattern=free.filter(i=>(i%8+(i>>3))%2===0)
  const choices=[extension,adjacent,ping,pattern,free].find(list=>list.length)
  return {type:'fire',index:choices[pick(choices.length)]}
 }
 return {sizes,cells,label,ship,valid,random,move,view,target,center,zone,scan,remaining,water}
})()
if(typeof module!=='undefined')module.exports=Fleet
