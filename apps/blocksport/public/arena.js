'use strict'
const Arena=(()=>{
  const W=8,H=13
  const shapes=[
    [[0,0],[1,0]],
    [[0,0],[1,0],[1,1]],
    [[0,0],[1,0],[2,0]],
    [[0,0],[0,1],[1,1],[2,1],[2,0]],
    [[0,1],[1,1],[1,0],[2,1],[1,2]],
    [[0,0],[1,0],[0,1],[1,1],[2,1]]
  ]
  function normalize(cells){
    const x=Math.min(...cells.map(c=>c[0])),y=Math.min(...cells.map(c=>c[1]))
    return cells.map(([i,j,c])=>[i-x,j-y,c])
  }
  function turn(cells){return normalize(cells.map(([x,y,c])=>[-y,x,c]))}
  function make(random){
    const pick=n=>Math.floor(random()*n)
    const shape=shapes[[0,0,1,1,1,2,2,3,4,5][pick(10)]]
    const a=1+pick(4),b=(a+pick(3))%4+1
    let cells=shape.map(([x,y],i)=>[x,y,i===0||i>1&&random()<.58?a:b])
    for(let n=pick(4);n>0;n--)cells=turn(cells)
    return cells
  }
  function fits(g,x=g.x,y=g.y,cells=g.active){
    return cells.every(([i,j])=>i+x>=0&&i+x<W&&j+y>=0&&j+y<H&&!g.grid[(y+j)*W+x+i])
  }
  function spawn(g,r){
    g.active=g.next
    g.next=make(r)
    g.x=Math.floor((W-1-Math.max(...g.active.map(c=>c[0])))/2)
    g.y=0
    g.done=!fits(g)
  }
  function start(random=Math.random){
    const g={grid:Array(W*H).fill(0),next:make(random),points:0,turns:0,lines:0,groups:0,chain:0,topChain:0,cleared:0}
    spawn(g,random)
    return g
  }
  function move(g,x,y){
    if(g.done||!fits(g,g.x+x,g.y+y))return false
    g.x+=x;g.y+=y
    return true
  }
  function rotate(g){
    if(g.done)return false
    const cells=turn(g.active)
    for(const [x,y] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[0,-2]]){
      if(fits(g,g.x+x,g.y+y,cells)){
        g.active=cells;g.x+=x;g.y+=y
        return true
      }
    }
    return false
  }
  function landing(g){
    let y=g.y
    while(fits(g,g.x,y+1))y++
    return y
  }
  // Score a row and a colour group together. An overlapping cell disappears once.
  function matches(grid){
    const seen=new Set(),removed=new Set()
    let lines=0,groups=0
    for(let i=0;i<grid.length;i++){
      if(!grid[i])continue
      if(i%W===0&&grid.slice(i,i+W).every(Boolean)){
        lines++
        for(let k=i;k<i+W;k++)removed.add(k)
      }
      if(seen.has(i))continue
      const group=[i]
      seen.add(i)
      for(const j of group){
        const adjacent=[j-W,j+W]
        if(j%W)adjacent.push(j-1)
        if(j%W!==W-1)adjacent.push(j+1)
        for(const k of adjacent)if(grid[k]===grid[i]&&!seen.has(k)){
          seen.add(k);group.push(k)
        }
      }
      if(group.length>=5){
        groups++
        for(const j of group)removed.add(j)
      }
    }
    return {lines,groups,removed:[...removed]}
  }
  function resolve(g){
    const stages=[]
    while(true){
      const m=matches(g.grid)
      if(!m.removed.length)break
      const gain=(m.removed.length*10+m.lines*80+m.groups*30)*(stages.length+1)
      stages.push({...m,before:g.grid.slice(),gain})
      g.points+=gain;g.lines+=m.lines;g.groups+=m.groups;g.cleared+=m.removed.length
      for(const i of m.removed)g.grid[i]=0
      for(let x=0;x<W;x++){
        let write=(H-1)*W+x
        for(let i=write;i>=0;i-=W)if(g.grid[i]){
          const color=g.grid[i];g.grid[i]=0;g.grid[write]=color;write-=W
        }
      }
    }
    g.chain=stages.length
    g.topChain=Math.max(g.topChain,g.chain)
    return stages
  }
  function drop(g,random=Math.random){
    if(g.done)return []
    g.y=landing(g)
    for(const [x,y,c] of g.active)g.grid[(g.y+y)*W+g.x+x]=c
    g.turns++
    const stages=resolve(g)
    spawn(g,random)
    return stages
  }
  const level=g=>Math.min(15,1+Math.floor(g.turns/10))
  const interval=g=>Math.max(145,Math.round(880*Math.pow(.88,level(g)-1)))
  const cell=c=>Number.isInteger(c)&&c>=0&&c<=4
  const piece=p=>Array.isArray(p)&&p.length>=2&&p.length<=5&&p.every(v=>Array.isArray(v)&&v.length===3&&
    cell(v[0])&&v[0]<3&&cell(v[1])&&v[1]<3&&cell(v[2])&&v[2]>0)
  function valid(g){
    return !!g && Array.isArray(g.grid)&&g.grid.length===W*H&&g.grid.every(cell)&&piece(g.active)&&piece(g.next)&&
      ['x','y','points','turns','lines','groups','cleared','chain','topChain'].every(k=>Number.isSafeInteger(g[k])&&g[k]>=0&&g[k]<1e10)&&
      typeof g.done==='boolean'&&g.x<W&&g.y<H&&(g.done||fits(g))
  }
  return {W,H,start,valid,move,rotate,landing,drop,level,interval,matches,resolve}
})()
if(typeof module!=='undefined')module.exports=Arena
