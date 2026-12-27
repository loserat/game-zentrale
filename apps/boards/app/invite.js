'use strict'
const Invitation=(()=>{
  const valid=code=>/^[A-HJ-NP-Z2-9]{6}$/.test(code)
  function parse(hash) {
    const code=new URLSearchParams(hash.slice(1)).get('tisch')?.toUpperCase()
    return valid(code)?code:null
  }
  function link(origin,code,lanHost) {
    if(!valid(code))return null
    const url=new URL('/',origin)
    if(['localhost','127.0.0.1','[::1]','0.0.0.0'].includes(url.hostname)) {
      if(!lanHost)return null
      url.hostname=lanHost
    }
    url.hash='tisch='+code
    return url.href
  }
  function draw(canvas,url) {
    const matrix=inviteMatrix(url)
    const size=matrix.length+8
    const scale=12
    canvas.width=canvas.height=size*scale
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#201733'
    matrix.forEach((row,y)=>row.forEach((black,x)=>{
      if(black)ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)
    }))
  }
  async function copy(input,message) {
    try {
      await navigator.clipboard.writeText(input.value)
      message.textContent='Link kopiert'
      return
    }catch{}
    input.hidden=false
    input.focus()
    input.select()
    input.setSelectionRange(0,input.value.length)
    try{
      if(document.execCommand('copy')) {
        input.hidden=true
        message.textContent='Link kopiert'
        return
      }
    }catch{}
    message.textContent='Halte den markierten Link gedrückt und wähle „Kopieren“.'
  }
  function show(container,code) {
    const url=link(location.origin,code,document.querySelector('meta[name="lan-host"]')?.content)
    if(!url) {
      container.textContent='Öffne das Spiel über die WLAN-Adresse, um den QR-Code zu teilen. Der Tischcode funktioniert auch direkt.'
      return
    }
    container.innerHTML='<canvas aria-label="QR-Code zum Beitritt" role="img"></canvas>'+
      '<p>Im selben WLAN mit der Handykamera scannen.</p>'+
      '<div class="invite-actions"><button class="primary" type="button">Link kopieren</button></div>'+
      '<input readonly hidden aria-label="Einladungslink"><span role="status"></span>'
    const canvas=container.querySelector('canvas')
    const actions=container.querySelector('.invite-actions')
    const input=container.querySelector('input')
    const message=container.querySelector('span')
    input.value=url
    const copyLink=()=>copy(input,message)
    actions.firstChild.onclick=copyLink
    if(typeof navigator.share==='function') {
      actions.firstChild.className=''
      const share=document.createElement('button')
      share.className='primary'
      share.textContent='Teilen'
      share.onclick=async()=>{
        try{await navigator.share({title:document.title,text:'Spiel mit mir '+document.title+'!',url})}
        catch(e){if(e.name!=='AbortError')await copyLink()}
      }
      actions.prepend(share)
    }
    try{draw(canvas,url)}
    catch{
      canvas.hidden=true
      container.querySelector('p').textContent='Kopiere den Link und öffne ihn auf dem zweiten Handy im selben WLAN.'
    }
  }
  return {parse,link,show}
})()
if(typeof module!=='undefined')module.exports=Invitation
