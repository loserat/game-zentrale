'use strict'
const Duette=(()=>{
 const width=8,height=7,orbit=24
 const field=(seat,step)=>(step+seat*orbit/2)%orbit
 const boost=pos=>pos===5||pos===17
 const maps={luna:{name:'Mondring',length:24},nova:{name:'Novabucht',length:32},sol:{name:'Sonnenwind',length:40}}
 function settings(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Ungültige Flugregeln')
  const {map='nova',count=4}=input
  if(typeof map!=='string'||!Object.hasOwn(maps,map)||!Number.isInteger(count)||count<1||count>5)throw Error('Ungültige Flugregeln')
  return {map,count,length:maps[map].length}
 }
 // Steps are relative to the team's start. Only the outer track is shared.
 function destination(g,index){
  const seat=g.turn,{length,count}=g.rules,own=g.pieces[seat],from=own[index],die=g.die
  if(from<0&&die!==6)return
  const to=from<0?0:from+die
  if(to>=length+count||own.includes(to))return
  // In the docking lane an occupied slot also blocks passage.
  if(to>=length&&own.some(x=>x>=length&&x>from&&x<to))return
  const hit=to>=length?-1:g.pieces[1-seat].findIndex(x=>x>=0&&x<length&&(x+length/2)%length===to)
  return {seat,index,from,to,hit,die}
 }
 function raceMoves(g){
  const own=g.pieces[g.turn]
  const moves=own.map((_,i)=>destination(g,i)).filter(Boolean)
  const launches=moves.filter(m=>m.from<0)
  if(launches.length)return launches
  const clear=moves.find(m=>m.from===0)
  return clear&&own.includes(-1)?[clear]:moves
 }
 function attempts(g){
  if(!g.rules)return 1
  const own=g.pieces[g.turn],{length,count}=g.rules
  if(!own.includes(-1)||own.some(x=>x>=0&&x<length))return 1
  // Three attempts only when every deployed alien is already parked at the back.
  if(own.some(x=>x>=length&&x+1<length+count&&!own.includes(x+1)))return 1
  return 3
 }
 function rollRace(g,die){
  if(!Number.isInteger(die)||die<1||die>6)throw Error('Ungültiger Wurf')
  const tries=attempts(g),attempt=g.misses+1
  g.die=die
  if(raceMoves(g).length){g.misses=0;return g}
  g.last={seat:g.turn,die,miss:true,attempt,tries}
  g.die=0
  g.misses=attempt<tries?attempt:0
  if(!g.misses&&die!==6)g.turn=1-g.turn
  return g
 }
 function fresh(kind,names,starter=0,input){
  const game={kind,players:names.map(name=>({name})),turn:starter,starter,moves:0,done:false,winner:null,last:null}
  if(kind==='flotte')return {...game,fleets:[null,null],shots:[[],[]]}
  if(kind==='alien'){
   // Existing rooms without rules use the original orbit, including on rematches.
   if(input===null)return {...game,pieces:[[-1,-1,-1],[-1,-1,-1]],die:0}
   const rules=settings(input)
   return {...game,rules,pieces:names.map(()=>Array(rules.count).fill(-1)),die:0,misses:0}
  }
  if(kind==='quadro')return {...game,board:Array(width*height).fill(0),win:[]}
  throw Error('Spiel fehlt')
 }
 function score(g,seat){
  if(g.kind==='flotte')return g.shots[seat].filter(s=>s.sunk).length
  return g.kind==='alien'?g.pieces[seat].filter(x=>x>=(g.rules?.length??orbit)).length:g.board.filter(v=>v===seat+1).length
 }
 function flight(g,index){
  if(g.done||!g.die||!Number.isInteger(index)||index<0||index>=g.pieces[g.turn].length)return
  if(g.rules)return raceMoves(g).find(m=>m.index===index)
  const seat=g.turn,own=g.pieces[seat],from=own[index]
  if(from===orbit)return
  const jump=from+g.die<orbit&&boost(field(seat,from+g.die))
  const to=Math.min(orbit,from+g.die+(jump?2:0))
  if(to<orbit&&own.includes(to))return
  const hit=to===orbit?-1:g.pieces[1-seat].findIndex(x=>x>=0&&x<orbit&&field(1-seat,x)===field(seat,to))
  return {seat,index,from,to,jump,hit,die:g.die}
 }
 function line(board,row,col){
  const at=(y,x)=>y*width+x
  const cell=at(row,col),wins=new Set()
  for(const [dy,dx] of [[0,1],[1,0],[1,1],[1,-1]]){
   const run=[cell]
   for(const sign of [-1,1]){
    let y=row+dy*sign,x=col+dx*sign
    while(y>=0&&y<height&&x>=0&&x<width&&board[at(y,x)]===board[cell]){
     run.push(at(y,x));y+=dy*sign;x+=dx*sign
    }
   }
   if(run.length>=4)for(const i of run)wins.add(i)
  }
  return [...wins]
 }
 function move(src,action,roll){
  if(src.done)throw Error('Beendet')
  const g=structuredClone(src),seat=g.turn
  const {type,index}=action
  if(g.kind==='alien'){
   if(type==='roll'&&!g.die){
    if(g.rules)return rollRace(g,roll())
    g.die=roll()
    return g
   }
   const trip=flight(g,index)
   if(type!=='fly'||!trip)throw Error('Flug nicht möglich')
   g.last=trip
   g.pieces[seat][index]=trip.to
   if(trip.hit>=0)g.pieces[1-seat][trip.hit]=-1
   g.done=score(g,seat)===g.pieces[seat].length
   if(g.done)g.winner=seat
   else if(g.die!==6)g.turn=1-seat
   g.die=0
  }else{
   if(type!=='drop'||!Number.isInteger(index)||index<0||index>=width||g.board[index])throw Error('Spalte gesperrt')
   let row=height-1
   while(g.board[row*width+index])row--
   const cell=row*width+index
   g.board[cell]=seat+1
   g.last={seat,index,row,cell}
   g.win=line(g.board,row,index)
   if(g.win.length)g.winner=seat
   g.done=g.win.length>0||g.board.every(Boolean)
   if(!g.done)g.turn=1-seat
  }
  g.moves++
  return g
 }
 return {width,height,orbit,field,boost,fresh,score,flight,move,maps,settings,attempts}
})()
if(typeof module!=='undefined')module.exports=Duette
