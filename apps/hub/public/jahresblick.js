'use strict'
// Shared by the game and both dashboards. Only the admin receives a profile list.
async function showRewardYears(root,load){
 const months=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember']
 const format=n=>n.toLocaleString('de-DE')
 const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function elapsed(ms){
  const min=Math.round(ms/60000)
  if(!min)return 'Unter 1 Min.'
  if(min<60)return min+' Min.'
  return Math.floor(min/60)+' Std. '+(min%60)+' Min.'
 }
 function chart(counts){
  const high=Math.max(...counts)
  return '<div class="yr-chart">'+counts.map((n,i)=>{
   const label=months[i]+' · '+format(n)
   const height=72*n/high
   return '<div role="img" aria-label="'+label+'" title="'+label+'">'+
    '<svg viewBox="0 0 14 74" aria-hidden="true"><rect x="1" y="'+(73-Math.max(2,height))+'" width="12" height="'+Math.max(2,height)+'" rx="3" fill="'+(!n?'var(--line)':n===high?'#eb9b21':'#8865da')+'"/></svg>'+
    '<span>'+months[i][0]+'</span></div>'
  }).join('')+'</div>'
 }
 const row=(name,value)=>'<div class="yr-row"><span>'+escape(name)+'</span><b>'+escape(value)+'</b></div>'
 function summary(y){
  if(!y)return '<p class="yr-empty">Für dieses Jahr sind keine Einlösungen gespeichert.</p>'
  const best=y.rewards.filter(r=>r.count===y.rewards[0].count)
  const list=y.rewards.map(r=>row(r.name,r.count+' ×')).join('')
  return '<div class="yr-hero"><div><b>'+format(y.count)+'</b>Einlösungen</div><div><b>'+
   (y.unknownCost===y.count?'–':format(y.spent)+(y.unknownCost?'+':''))+'</b>Punkte eingelöst</div></div>'+
   (y.unknownCost?'<small>Bei '+y.unknownCost+' Einlösungen fehlt der damalige Preis.</small>':'')+
   '<h3>'+(best.length>1?'Lieblingsprämien':'Lieblingsprämie')+'</h3>'+
   '<div class="yr-best">'+best.map(r=>escape(r.name)).join(' · ')+' <b>('+best[0].count+' ×'+(best.length>1?' je Prämie':'')+')</b></div>'+
   '<h3>Einlösungen pro Monat</h3>'+chart(y.months)+
   '<details><summary>Monatswerte ansehen</summary>'+y.months.map((v,i)=>row(months[i],format(v))).join('')+'</details>'+
   '<h3>Stand der Belohnungen</h3>'+row('Erledigt',y.done)+row('Bestätigung ausstehend',y.waiting)+row('Noch zu erfüllen',y.count-y.done-y.waiting)+
   row('Frist eingehalten',y.done?y.onTime+' von '+y.done:'–')+
   row('Ø bis zur Erfüllung',y.done?elapsed(y.duration/y.done):'–')+
   '<small>Frist und Durchschnitt beziehen sich auf erledigte Wünsche. Es zählt die Meldung des Admins.</small>'+
   '<details><summary>Alle Prämien</summary>'+list+'</details>'
 }
 root.classList.add('reward-years')
 root.innerHTML='<p role="status">Jahresrückblick wird geladen …</p>'
 try{
  const data=await load()
  if(!root.isConnected)return
  const years=Array.from(new Set([data.year,...Object.keys(data.years)])).sort().reverse()
  root.innerHTML='<div class="yr-pick"><select aria-label="Jahr"></select>'+
   (data.profiles?'<select aria-label="Sudoku-Profil"><option value="">Alle Profile</option></select>':'')+'</div>'+
   (data.unreadable?'<p role="alert">Einige Profile konnten nicht gelesen werden.</p>':'')+
   '<div class="yr-result" aria-live="polite"></div><small>Nach Einlösedatum in deutscher Zeit. Nur gespeicherte Einlösungen mit Datum zählen. Stornos entfallen.</small>'
  const [year,profile]=root.querySelectorAll('select')
  for(const n of years)year.add(new Option(n,n))
  if(profile){
   for(const p of data.profiles.sort((a,b)=>a.name.localeCompare(b.name,'de')))
    profile.add(new Option(p.name+' · '+p.id.slice(0,6),p.id))
  }
  function draw(){
   const source=profile?.value?data.profiles.find(p=>p.id===profile.value):data
   root.querySelector('.yr-result').innerHTML=summary(source.years[year.value])
  }
  root.onchange=draw
  draw()
 }catch{
  root.innerHTML='<p role="alert">Der Jahresrückblick ist gerade nicht erreichbar. Prüfe die Verbindung und öffne ihn erneut.</p>'
 }
}
