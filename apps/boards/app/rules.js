'use strict'
const Duette=(()=>{
 const width=8,height=7,orbit=24
 const field=(seat,step)=>(step+seat*orbit/2)%orbit
 const boost=pos=>pos===5||pos===17
 function fresh(kind,names,starter=0){
  const game={kind,players:names.map(name=>({name})),turn:starter,starter,moves:0,done:false,winner:null,last:null}
  if(kind==='flotte')return {...game,fleets:[null,null],shots:[[],[]]}
  if(kind==='alien')return {...game,pieces:[[-1,-1,-1],[-1,-1,-1]],die:0}
  if(kind==='quadro')return {...game,board:Array(width*height).fill(0),win:[]}
  throw Error('Spiel fehlt')
 }
 function score(g,seat){
  if(g.kind==='flotte')return g.shots[seat].filter(s=>s.sunk).length
  return g.kind==='alien'?g.pieces[seat].filter(x=>x===orbit).length:g.board.filter(v=>v===seat+1).length
 }
 function flight(g,index){
  if(g.done||!g.die||![0,1,2].includes(index))return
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
   if(type==='roll'&&!g.die){g.die=roll();return g}
   const trip=flight(g,index)
   if(type!=='fly'||!trip)throw Error('Flug nicht möglich')
   g.last=trip
   g.pieces[seat][index]=trip.to
   if(trip.hit>=0)g.pieces[1-seat][trip.hit]=-1
   g.done=score(g,seat)===3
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
 return {width,height,orbit,field,boost,fresh,score,flight,move}
})()
if(typeof module!=='undefined')module.exports=Duette
