'use strict'
const Duel = (() => {
  const categories = ['Einser','Zweier','Dreier','Vierer','Fünfer','Sechser',
    'Dreierpasch','Viererpasch','Full House','Kleine Straße','Große Straße','Fünferpasch','Chance']
  const rules = [
    ...categories.slice(0,6).map((name,i) => 'Nur die '+(i+1)+'er zählen.'),
    'Mindestens drei gleiche Würfel. Alle Augen zählen.',
    'Mindestens vier gleiche Würfel. Alle Augen zählen.',
    'Drei gleiche und ein anderes Paar bringen 25 Punkte.',
    'Vier aufeinanderfolgende Zahlen bringen 30 Punkte.',
    'Fünf aufeinanderfolgende Zahlen bringen 40 Punkte.',
    'Fünf gleiche Würfel bringen 50 Punkte.',
    'Alle Augen zählen, ganz egal, was du würfelst.'
  ]
  function scores(dice) {
    const counts = Array(6).fill(0)
    for (const n of dice) counts[n-1]++
    const sum = dice.reduce((a,b) => a+b,0)
    const max = Math.max(...counts)
    const line = counts.map(n => n ? '1' : '0').join('')
    return [...counts.map((n,i) => n*(i+1)), max>=3 ? sum : 0, max>=4 ? sum : 0,
      counts.includes(3) && counts.includes(2) ? 25 : 0,
      line.includes('1111') ? 30 : 0, line.includes('11111') ? 40 : 0, max===5 ? 50 : 0, sum]
  }
  function totals(player) {
    const sum = list => list.reduce((s,n) => s+(n??0),0)
    const upper = sum(player.card.slice(0,6))
    const bonus = upper>=63 ? 35 : 0
    return {upper,bonus,total:sum(player.card)+bonus}
  }
  function fresh(names, starter=0) {
    return {players:names.map(name => ({name,card:Array(13).fill(null),star:true})),
      turn:starter,starter,moves:0,rolls:0,dice:[5,2,6,3,4],held:Array(5).fill(false),done:false}
  }
  // Only actual throws count. Retain the last three normal throws per seat
  // plus a star reroll while its original third throw is still in the list.
  function rememberThrow(g,star=false,index,held) {
    if(!g.rolls)return
    const seat=g.turn
    const round=Math.min(13,1+Math.floor(g.moves/2))
    const recent=(g.recentRolls??=[[],[]])[seat]
    const entry={round,roll:g.rolls,dice:[...g.dice],star}
    if(star && index!=null) {
      entry.index=index
      entry.held=g.dice.map((_,j)=>j!==index)
    }else if(!star && held)entry.held=[...held]
    if(recent.some(e=>e.round===round && e.roll===g.rolls && e.star===star))return
    recent.unshift(entry)
    let regular=0
    g.recentRolls[seat]=recent.filter(e=>e.star?regular<3:++regular<=3).slice(0,4)
  }

  // While the previous server version is finishing its live session we can
  // only show throws received by this browser. Never infer missed dice.
  function observeThrows(g,previous,action,revisionDelta) {
    if(g.recentRolls)return
    const same=previous && previous.starter===g.starter && previous.moves<=g.moves
    if(same && previous.recentRolls)g.recentRolls=structuredClone(previous.recentRolls)
    if(!g.rolls)return
    const star=action?.type==='star'||!!(same && previous.players[g.turn].star && !g.players[g.turn].star && g.rolls===3)
    const last=g.recentRolls?.[g.turn][0]
    if(!star && last?.star && last.round===Math.min(13,1+Math.floor(g.moves/2)) && g.rolls===3)return
    // A later hold/release changes g.held. In a skipped sequence, the
    // second throw and a subsequent selection cannot be distinguished.
    let index=action?.index
    if(star && index==null && previous?.moves===g.moves && previous.rolls===3) {
      const changed=g.dice.findIndex((n,j)=>n!==previous.dice[j])
      if(changed>=0)index=changed
    }
    const observedRoll=same && previous.moves===g.moves && previous.rolls+1===g.rolls && revisionDelta===1
    let held
    if(g.rolls===1)held=g.dice.map(()=>false)
    else if(action?.type==='roll'||observedRoll||(g.rolls===3 && g.players[g.turn].star))held=g.held
    rememberThrow(g,star,index,held)
  }
  function move(game, action, roll) {
    const g = structuredClone(game)
    const p = g.players[g.turn]
    const i = action?.index
    const die = Number.isInteger(i) && i>=0 && i<5
    if (!g.done) {
      if (action?.type==='roll' && g.rolls<3 && !g.held.every(Boolean)) {
        g.dice = g.dice.map((n,j) => g.held[j] ? n : roll())
        g.rolls++
        rememberThrow(g,false,undefined,game.held)
        return g
      }
      if (action?.type==='hold' && die && g.rolls>0 && g.rolls<3) {
        g.held[i] = !g.held[i]
        return g
      }
      if (action?.type==='star' && die && g.rolls===3 && p.star) {
        p.star = false
        g.dice[i] = roll()
        g.held[i] = false
        rememberThrow(g,true,i)
        return g
      }
      if (action?.type==='score' && g.rolls>0 && Number.isInteger(i) && p.card[i]===null) {
        p.card[i] = scores(g.dice)[i]
        g.moves++
        g.done = g.moves===26
        if (!g.done) {
          g.turn = 1-g.turn
          g.rolls = 0
          g.held.fill(false)
        }
        return g
      }
    }
    throw Error('Dieser Zug ist nicht möglich.')
  }
  return {categories,rules,scores,totals,fresh,move,observeThrows}
})()
if (typeof module!=='undefined') module.exports = Duel
