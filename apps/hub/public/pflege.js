'use strict'
function createManager({$,esc,stamp,gameNames,request,ask,refresh}){
 const day=86400000
 const size=n=>n<1024?n+' B':(n/1024).toLocaleString('de-DE',{maximumFractionDigits:1})+' KB'
 const picks=new Set()
 let rows=[],visible=[],mode='all',loaded=false
 const isOld=r=>!r.trashed&&!r.lock&&r.age>=30
 const reset=()=>{
  picks.clear()
  rows=[];visible=[];loaded=false
  $('cleanSearch').value=''
  $('cleanAll').checked=false
  $('cleanActions').hidden=true
  for(const key of ['cleanStats','cleanRows','cleanInfo','cleanCount','selection'])$(key).replaceChildren()
 }
 $('cleanGame').innerHTML='<option value="">Alle Spiele</option>'+Object.entries(gameNames).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')
 function open(target){
  reset()
  mode='all'
  $('cleanGame').value=target?.game||''
  $('cleanSearch').value=target?.id||''
  $('cleanType').value='all'
  $('cleanInfo').textContent='Spielstände werden geprüft …'
 }
 async function load(current,force){
  if(loaded&&!force&&picks.size)return
  const warnings=[]
  const result=await Promise.all(Object.keys(gameNames).map(async game=>{
   try{
    const {entries,unreadable,now}=await request(game+'/cleanup')
    if(unreadable)warnings.push(gameNames[game]+' · '+unreadable+' nicht lesbar')
    return entries.map(r=>({...r,game,key:game+'-'+r.id,age:Math.max(0,Math.floor((now-r.seen)/day))}))
   }catch(e){
    if(e.status===401)throw e
    warnings.push(gameNames[game]+' nicht erreichbar')
    return []
   }
  }))
  if(!current()||(!force&&picks.size))return
  loaded=true
  rows=result.flat().sort((a,b)=>b.trashed-a.trashed||a.seen-b.seen)
  $('cleanInfo').textContent=warnings.join(' · ')
  if(force)picks.clear()
  render()
 }
 function render(){
  const bin=mode==='bin',game=$('cleanGame').value,type=$('cleanType').value
  const search=$('cleanSearch').value.toLowerCase().trim()
  const active=rows.filter(r=>!r.trashed)
  const groups={all:['Im Bestand',active],old:['Inaktiv ab 30 Tagen',active.filter(isOld)],lock:['Geschützt',active.filter(r=>r.lock)],bin:['Papierkorb',rows.filter(r=>r.trashed)]}
  $('cleanStats').innerHTML=Object.entries(groups).map(([key,[label,set]])=>'<button data-group="'+key+'" aria-pressed="'+(mode===key)+'"><b>'+set.length+'</b>'+label+'</button>').join('')
  $('cleanType').hidden=bin
  visible=groups[mode][1].filter(r=>(!game||r.game===game)&&(r.name+' '+r.id).toLowerCase().includes(search)&&
    (bin||type==='all'||(type==='guest'?r.guest&&!r.copies:type==='done'?r.done:type==='waiting'?r.waiting:r.age>=Number(type)&&!r.lock)))
  $('cleanCount').textContent=visible.length+' Treffer · '+size(visible.reduce((sum,r)=>sum+r.bytes,0))
  $('cleanRows').innerHTML=visible.map(r=>{
   const age=r.age===0?'Unter 24 Stunden':r.age===1?'Vor einem Tag':'Vor '+r.age+' Tagen'
   const when=bin?'Entfernt am '+stamp(r.trashed):age+' · '+stamp(r.seen)
   const status=r.lock||(!bin&&isOld(r)?'Inaktiv':bin?'Im Papierkorb':'')
   return '<label class="cleanRow"><input type="checkbox" value="'+r.key+'" '+(r.lock?'disabled':'')+'>'+
    '<img alt="" src="/'+r.game+'.svg"><span><strong>'+esc(r.name)+'</strong><small>'+esc(gameNames[r.game])+' · '+esc(r.id.slice(0,8))+' · '+esc(r.info)+'</small>'+
    '<small>'+esc(when)+' · '+size(r.bytes)+(r.copies?' · '+r.copies+' Archivdatei'+(r.copies===1?'':'en'):'')+'</small></span>'+
    (status?'<em class="'+(r.lock?'locked':'')+'">'+esc(status)+'</em>':'')+'</label>'
  }).join('')||'<p class="empty">'+(bin?'Keine passenden Einträge im Papierkorb.':'Keine passenden Einträge. Prüfe bei Bedarf die Filter.')+'</p>'
  update()
 }
 function update(){
  const count=visible.filter(r=>!r.lock).length
  $('cleanAll').disabled=!count
  $('cleanAll').checked=!!count&&count===picks.size
  $('cleanAll').indeterminate=picks.size>0&&picks.size<count
  $('cleanActions').hidden=!picks.size
  $('selection').textContent=picks.size+' ausgewählt'
  $('undoClean').hidden=mode!=='bin'
  $('dropClean').textContent=mode==='bin'?'Endgültig löschen':'In den Papierkorb'
 }
 function filter(){picks.clear();render()}
 $('cleanStats').onclick=e=>{
  const group=e.target.closest('button')?.dataset.group
  if(!group)return
  mode=group
  $('cleanGame').value='';$('cleanSearch').value='';$('cleanType').value='all'
  filter()
 }
 $('cleanType').onchange=()=>{
  if(/^\d+$/.test($('cleanType').value))mode='all'
  filter()
 }
 $('cleanGame').onchange=$('cleanSearch').oninput=filter
 $('reloadClean').onclick=refresh
 $('cleanRows').onchange=e=>{
  const input=e.target
  if(input.checked)picks.add(input.value)
  else picks.delete(input.value)
  update()
 }
 $('cleanAll').onchange=e=>{
  picks.clear()
  for(const input of $('cleanRows').querySelectorAll('input:enabled')){
   input.checked=e.target.checked
   if(input.checked)picks.add(input.value)
  }
  update()
 }
 function confirm(op){
  const selected=visible.filter(r=>picks.has(r.key)&&!r.lock)
  if(!selected.length)return
  const label={trash:'In den Papierkorb',restore:'Wiederherstellen',purge:'Endgültig löschen'}[op]
  const n=selected.length
  const note=op==='restore'?'Die Einträge werden mit den bisherigen Zugängen wieder verfügbar.':
   (op==='trash'?'Die Einträge verschwinden aus den Spielen und bleiben im Papierkorb wiederherstellbar.':
    'Die ausgewählten Serverdaten werden unwiderruflich gelöscht. Rückgängig ist dann nicht mehr möglich.')+
   ' '+(selected.some(r=>['knueppel','alien','quadro','flotte','bruno','paare','muehle'].includes(r.game))?'Jeder Tisch umfasst beide Plätze und den Verlauf. ':'')+
   (selected.some(r=>r.copies)?'Zugehörige Archivdateien sind eingeschlossen. ':'')+
   (selected.some(r=>['kotzi','ponygotchi'].includes(r.game))?'Das Futter gehört zum Tier. Keine Rückerstattung. ':'')+
   'Lokale Kopien, externe Backups und Futterpunkte bleiben erhalten.'
  ask(label+'?', '<p>'+esc(note)+'</p><strong>'+n+' '+(n===1?'Eintrag':'Einträge')+' · '+size(selected.reduce((s,r)=>s+r.bytes,0))+'</strong>'+
   '<ul class="cleanPreview">'+selected.map(r=>'<li>'+esc(r.name)+'<small>'+gameNames[r.game]+' · '+esc(r.id.slice(0,8))+' · '+esc(r.info)+'</small></li>').join('')+'</ul>'+
   (op==='purge'?'<label for="confirmDelete">Zur Bestätigung LÖSCHEN eingeben</label><input id="confirmDelete" required autocomplete="off" spellcheck="false" pattern="LÖSCHEN">':''),label,async()=>{
    const typed=$('confirmDelete')?.value
    if(op==='purge'&&typed!=='LÖSCHEN')throw Object.assign(Error('Bitte LÖSCHEN eingeben.'),{status:400})
    const failed=[]
    let count=0
    for(const r of selected){
     $('submit').textContent='Bearbeite '+(++count)+' / '+n
     try{await request(r.game+'/cleanup',{op,id:r.id,revision:r.revision,confirm:typed})}
     catch(err){
      if(err.status===401)throw err
      failed.push(r.name+' · '+(err.status?err.message:'Stand unbekannt. Bitte aktualisieren.'))
     }
    }
    picks.clear()
    if(failed.length){
     $('submit').hidden=true
     $('fields').textContent=(n-failed.length)+' von '+n+' erfolgreich. Schließen und Stand prüfen.'
     $('problem').textContent=failed.join(' · ')
     return
    }
    return n+' '+(n===1?'Eintrag':'Einträge')+' '+({trash:'im Papierkorb.',restore:'wiederhergestellt.',purge:'gelöscht.'}[op])
   })
  $('submit').classList.toggle('danger',op!=='restore')
 }
 $('dropClean').onclick=()=>confirm(mode==='bin'?'purge':'trash')
 $('undoClean').onclick=()=>confirm('restore')
 return {reset,open,load}
}
