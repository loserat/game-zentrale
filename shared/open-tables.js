'use strict'
// Poll only while a lobby is visible. Keep buttons stable during taps and typing.
const OpenTables=(()=>{
  let watching
  async function load(){
    const response=await fetch('/open-tables',{signal:AbortSignal.timeout(3500)})
    if(!response.ok)throw Error()
    return response.json()
  }
  async function refresh(){
    const view=watching
    if(!view||view.loading||document.hidden||!view.box.getClientRects().length)return
    view.loading=true
    try{
      const rows=(await load()).filter(row=>!view.own(row.code))
      if(watching!==view)return
      const next=JSON.stringify(rows)
      if(view.previous===next)return
      view.previous=next
      const buttons=rows.map(({host,code})=>{
        const button=document.createElement('button')
        button.type='button'
        button.className='freeSeat'
        const text=document.createElement('span')
        text.textContent=host+' wartet'
        const action=document.createElement('b')
        action.textContent='Beitreten ›'
        button.append(text,action)
        button.onclick=()=>view.join(code)
        return button
      })
      view.box.replaceChildren(...buttons)
    }catch{
      view.previous=null
      view.box.replaceChildren()
    }finally{view.loading=false}
  }
  setInterval(refresh,3000)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  function watch(box,own,join){
    watching={box,own,join}
    refresh()
  }
  // A shared code still works when the host has switched tabs.
  async function host(code,show){
    try{
      const row=(await load()).find(table=>table.code===code)
      if(row)show(row.host)
    }catch{}
  }
  return {watch,host}
})()
