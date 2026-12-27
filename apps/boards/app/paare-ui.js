'use strict'
const PairsUI=(()=>{
 const help='<p><b>Ziel</b> · Decke zwei Karten auf. Gleiche Motive gehören dir. Wer am Ende die meisten Paare hat, gewinnt.</p>'+
  '<p><b>Solo</b> · Finde alle Paare mit möglichst wenigen Versuchen. Deine Bestleistung wird für diese Größe, Motivwelt und Vorschau auf diesem Gerät gespeichert.</p>'+
  '<p><b>Gegen Pico</b> · Der Tukan merkt sich je nach Stufe die letzten 2, 8 oder alle aufgedeckten Karten. Die Vorschau nutzt er nicht.</p>'+
  '<p><b>Spielregeln</b> · Wähle die Vorschau, die Anzeigedauer bei Fehlern und ob ein Treffer einen weiteren Versuch bringt. Die Regeln gelten auch für die Revanche.</p>'
 const levels=['Locker','Normal','Profi']
 const themes=Object.keys(Pairs.themes)
 const icons=['🦊','🍓','🚀','🎸','🔢']
 const prefKey='paaradies-options'
 const settingsIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>'
 let options={...Pairs.defaults},local={numbers:false,hide:false,motion:true},timer
 try{
  const saved=JSON.parse(localStorage.getItem(prefKey))
  if(saved){
   options=Pairs.settings(saved.options)
   for(const k of Object.keys(local))if(typeof saved.local?.[k]==='boolean')local[k]=saved.local[k]
  }
 }catch{}
 function persist(){
  try{localStorage.setItem(prefKey,JSON.stringify({options,local}))}catch{}
 }
 const columns=size=>Pairs.columns[Pairs.sizes.indexOf(size)]
 const summary=r=>r.size+' Felder · '+Pairs.themes[r.theme][0]+' · '+(r.preview?r.preview+' s Vorschau':'Ohne Vorschau')
 function choose(){
  const {size,theme}=options
  const cols=columns(size)
  $('pairOptions').innerHTML='<div class="label">Felder <span>'+cols+' × '+size/cols+' · '+size/2+' Paare</span></div>'+
   '<div class="sizes">'+Pairs.sizes.map(n=>'<button type="button" data-size="'+n+'" aria-pressed="'+(size===n)+'">'+n+'</button>').join('')+'</div>'+
   '<div class="label">Motive <span>'+Pairs.themes[theme][0]+'</span></div><div class="themes">'+
   themes.map((v,i)=>'<button type="button" data-theme="'+v+'" aria-label="'+Pairs.themes[v][0]+'" aria-pressed="'+(v===theme)+'">'+icons[i]+'</button>').join('')+
   '</div><button id="pairSettings" type="button">'+settingsIcon+' Spielregeln & Anzeige <b>›</b></button>'
  $('pairSettings').onclick=preferences
 }
 function mode(invited){
  clearInterval(timer)
  $('pairOptions').hidden=$('solo').hidden=invited
 }
 function init(){
  $('title').insertAdjacentHTML('afterbegin','<img alt="" src="/icon.svg">')
  $('help').insertAdjacentHTML('beforebegin','<button class="circle" id="pairMenu" aria-label="Spielregeln und Anzeige">'+settingsIcon+'</button>')
  $('pairMenu').onclick=preferences
  $('start').insertAdjacentHTML('beforebegin','<div id="pairOptions"></div>')
  $('bot').insertAdjacentHTML('afterend','<button class="soft" type="submit" id="solo">Solo üben</button>')
  $('bot').textContent='Gegen Pico'
  $('pairOptions').addEventListener('click',e=>{
   const button=e.target.closest('button')
   if(!button||button.id==='pairSettings')return
   if(button.dataset.size)options.size=Number(button.dataset.size)
   if(button.dataset.theme)options.theme=button.dataset.theme
   persist()
   choose()
   $('pairOptions').querySelector(button.dataset.size?'[data-size][aria-pressed=true]':'[data-theme][aria-pressed=true]').focus({preventScroll:true})
  })
  choose()
 }
 function preferences(){
  const locked=!!room||joining,r={...(room?.game.rules||options)},device={...local}
  const group=(key,label,text)=>'<section><b>'+label+'</b><div class="lineOptions">'+Pairs.choices[key].map((v,i)=>
   '<button data-key="'+key+'" data-index="'+i+'" aria-pressed="'+(r[key]===v)+'">'+text[i]+'</button>').join('')+'</div></section>'
  const toggle=(key,label,checked)=>'<button class="pairSwitch" data-toggle="'+key+'" role="switch" aria-checked="'+checked+'">'+label+'<i></i></button>'
  const rules=locked?room?'<p>'+summary(r)+'<br>Fehlpaar · '+r.delay/1000+' s'+(room.game.solo?'':r.extra?'<br>Treffer gibt einen Extrazug.':'<br>Abwechselnd spielen.')+(room.bot?'<br>Pico · '+levels[Pairs.choices.level.indexOf(r.level)]:'')+'</p>':'<p>Die Regeln kommen vom gewählten Tisch.</p>':
   group('preview','Alle Karten vor dem Start zeigen',['Aus','5 s','10 s','20 s'])+
   group('delay','Fehlpaar sichtbar lassen',['1 s','1,8 s','3 s','5 s'])+
   toggle('extra','Extrazug bei Treffer',r.extra)+
   group('level','Picos Gedächtnis',levels)+'<small>Pico merkt sich 2, 8 oder alle aufgedeckten Karten.</small>'
  modal('Spielregeln & Anzeige','<div id="pairPrefs">'+rules+
   '<h3>Auf diesem Gerät</h3>'+toggle('numbers','Felder nummerieren',device.numbers)+
   toggle('hide','Gefundene Paare ausblenden',device.hide)+toggle('motion','Karten animieren',device.motion)+
   '<button class="primary" id="applyPairs">Übernehmen</button></div>')
  $('pairPrefs').onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   const {key,index,toggle}=button.dataset
   if(key){
    r[key]=Pairs.choices[key][index]
    for(const b of button.parentElement.children)b.setAttribute('aria-pressed',String(b===button))
   }else if(toggle){
    const target=toggle==='extra'?r:device
    target[toggle]=!target[toggle]
    button.setAttribute('aria-checked',String(target[toggle]))
   }else if(button.id==='applyPairs'){
    if(!locked)options=r
    local=device
    persist()
    $('dialog').close()
    if(room?.ready)render(room)
   }
  }
 }
 function profile(g,i,seat){
  const active=!g.done&&!g.preview&&g.turn===i&&!g.remaining
  return '<div class="player p'+i+(active?' active':'')+'"><img alt="" src="/p'+i+'.svg"><div><b>'+
   esc(g.players[i].name)+(i===seat?' (du)':'')+'</b><small>'+g.scores[i]+(g.scores[i]===1?' Paar':' Paare')+'</small></div></div>'
 }
 function personalBest(g){
  const r=g.rules,key='paaradies-best-'+[r.size,r.theme,r.preview].join('-')
  try{
   const old=Number(localStorage.getItem(key))
   if(g.done&&(!old||g.moves<old)){localStorage.setItem(key,g.moves);return g.moves}
   return old||'–'
  }catch{return '–'}
 }
 function render({game:g,seat}){
  const r=g.rules,cols=columns(r.size),found=g.scores[0]+g.scores[1]
  const mine=!g.done&&g.turn===seat&&!g.remaining
  $('players').innerHTML=g.solo?profile(g,0,seat)+'<div class="best">Bestleistung <b>'+personalBest(g)+'</b></div>':profile(g,0,seat)+profile(g,1,seat)
  const result=g.solo?'Alle Paare gefunden!':g.winner===null?'Unentschieden!':g.winner===seat?'Du hast gewonnen!':g.players[g.winner].name+' gewinnt!'
  $('turn').textContent=g.done?result:g.preview?'Präge dir die Karten ein':g.open.length===2?'Kein Paar':!mine?g.players[g.turn].name+' ist dran':
   g.open.length?'Finde die zweite Karte':g.last?.match&&g.last.seat===seat?'Treffer! Noch einmal':'Du bist dran'
  clearInterval(timer)
  if(g.preview){
   const end=performance.now()+g.remaining
   const tick=()=>{$('turn').textContent='Einprägen · '+Math.max(0,Math.ceil((end-performance.now())/1000))+' s'}
   tick()
   timer=setInterval(tick,250)
  }
  const field=$('field')
  if(field.children.length!==r.size){
   field.innerHTML=Array.from({length:r.size},(_,i)=>'<button class="tile" data-flip="'+i+'"><span></span></button>').join('')
  }
  field.className='tiles col'+cols+' rows'+r.size/cols+(local.motion?' motion':'')
  for(const [i,tile] of Array.from(field.children).entries()){
   const owner=g.owners[i],matched=owner!==null,face=g.faces[i],visible=face!==null
   const label='Feld '+(i+1)+(matched?', gefunden':visible?', '+face:', verdeckt')
   tile.disabled=!mine||visible
   tile.className='tile'+(visible?' faceUp':'')+(matched?' found p'+owner+(local.hide?' gone':''):'')+(g.open.includes(i)&&g.open.length===2?' miss':'')
   tile.setAttribute('aria-label',label)
   tile.firstElementChild.textContent=visible?face:local.numbers?i+1:''
  }
  $('controls').innerHTML='<span>'+found+' / '+r.size/2+' Paare</span><span>'+g.moves+(g.moves===1?' Versuch':' Versuche')+'</span>'
  $('note').textContent=g.done?'Punkte im Futterladen abholen':g.preview?'Gleich werden alle Karten verdeckt.':g.open.length===2?g.solo?'Merk dir die beiden Motive.':'Gleich wechselt der Zug.':g.solo?'Solotraining · '+Pairs.themes[r.theme][0]:r.extra?'Bei einem Treffer bleibst du dran.':'Ihr spielt abwechselnd.'
 }
 function click(e){
  const tile=e.target.closest('[data-flip]')
  if(tile&&!tile.disabled)send({op:'move',action:{type:'flip',index:Number(tile.dataset.flip)}})
 }
 return {init,mode,click,render,help,rules:()=>options}
})()
