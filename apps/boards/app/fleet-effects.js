'use strict'
// Short synthesized effects. Audio starts only on a user gesture.
const FleetEffects=(()=>{
 let audio,enabled=false
 const Context=window.AudioContext||window.webkitAudioContext
 function tone(from,to,duration,volume,noise=false){
  if(!enabled||audio?.state!=='running')return
  const t=audio.currentTime,amp=audio.createGain()
  let source
  if(noise){
   source=audio.createBufferSource()
   const buf=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate)
   const data=buf.getChannelData(0)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   source.buffer=buf
   const filter=audio.createBiquadFilter()
   filter.type='bandpass'
   filter.frequency.setValueAtTime(from,t)
   filter.frequency.exponentialRampToValueAtTime(to,t+duration)
   source.connect(filter).connect(amp)
  }else{
   source=audio.createOscillator()
   source.frequency.setValueAtTime(from,t)
   source.frequency.exponentialRampToValueAtTime(to,t+duration)
   source.connect(amp)
  }
  amp.gain.setValueAtTime(0,t)
  amp.gain.linearRampToValueAtTime(volume,t+.009)
  amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
  amp.connect(audio.destination)
  source.start(t)
  source.stop(t+duration)
 }
 function ping(){tone(1100,840,.55,.09)}
 function impact(s){
  if(s.hit){
   tone(160,34,s.sunk?1:.5,.26)
   tone(2300,80,s.sunk?1.2:.65,.53,true)
  }else{
   tone(480,128,.25,.13)
   tone(6000,700,.57,.27,true)
  }
 }
 function init(button){
  if(!Context){button.hidden=true;return}
  try{enabled=localStorage.getItem('flotte-ton')==='an'}catch{}
  const paint=()=>{
   button.setAttribute('aria-pressed',String(enabled))
   button.title=enabled?'Ton ausschalten':'Ton einschalten'
   button.setAttribute('aria-label',button.title)
  }
  function unlock(){
   if(!enabled)return
   try{
    audio??=new Context()
    if(audio.state==='suspended')audio.resume().catch(()=>{})
   }catch{enabled=false;paint()}
  }
  button.onclick=()=>{
   enabled=!enabled
   unlock()
   paint()
   if(enabled)ping()
   try{localStorage.setItem('flotte-ton',enabled?'an':'aus')}catch{}
  }
  document.addEventListener('pointerdown',unlock)
  document.addEventListener('keydown',unlock)
  paint()
 }
 return {init,ping,impact}
})()
