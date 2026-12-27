const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')

// Exercise the actual browser functions without importing a DOM or a third-party test runner.
const html = fs.readFileSync(__dirname + '/index.html', 'utf8')
function section(start, end) {
  const first = html.indexOf(start)
  const last = html.indexOf(end, first)
  assert.ok(first >= 0 && last > first, 'Missing game code starting at ' + start)
  return html.slice(first, last)
}
const game = vm.runInNewContext([
  section('const $=id=>', 'let s,sel,historyList'),
  section('const turnIntervals=', 'let turnDeadline='),
  section('const palette=', 'function colors()'),
  ';({puzzle,count,cells,peers,positionMaps,palette})'
].join('\n'))

test('Every puzzle has exactly one solution and preserves its clues', () => {
  for (const level of [0, 1, 2]) {
    for (let round = 0; round < 8; round++) {
      const { grid, start, answer } = game.puzzle(level)
      assert.equal(game.count(grid), 1)
      assert.deepEqual(grid, start)
      assert.notEqual(grid, start)
      assert.ok(grid.includes(0))
      for (const i of game.cells) {
        assert.ok(answer[i] >= 1 && answer[i] <= 9)
        if (grid[i]) assert.equal(grid[i], answer[i])
        for (const j of game.peers[i]) {
          if (j !== i) assert.notEqual(answer[i], answer[j])
        }
      }
    }
  }
})

test('All four rotations preserve all 81 cells and have an inverse', () => {
  for (const [turns, map] of game.positionMaps.entries()) {
    assert.equal(new Set(map).size, 81)
    assert.equal(map[0], [0, 8, 80, 72][turns])
    for (const i of game.cells) assert.equal(game.positionMaps[(4 - turns) % 4][map[i]], i)
  }
})

test('Game and live dashboard use the same nine colors in the same order', () => {
  const admin = fs.readFileSync(__dirname + '/admin.html', 'utf8')
  const colors = admin.match(/const colors=(\[[^\n]+\])/)[1].match(/#[a-f0-9]{6}/g)
  assert.equal(new Set(colors).size, 9)
  assert.deepEqual(Array.from(game.palette, entry => entry[1]), colors)
})

test('Sudoku rewards share one balance, independent of redemption history', () => {
  const {s, rewards, rewardCount, rewardState, setRedemption} = vm.runInNewContext([
    'const s={points:4000,redeemed:{coffee:3}}',
    section('let rewards=', 'function updateGift()'),
    ';({s,rewards,rewardCount,rewardState,setRedemption})'
  ].join('\n'))
  const coffee = {id:'coffee',step:2000}
  const movie = {id:'movie',step:4000}
  rewards.push(coffee,movie)
  assert.equal(rewardCount(),2)
  assert.equal(rewardState(coffee).available,2)
  setRedemption({redemption:{remaining:1}})
  assert.equal(rewardState(coffee).available,1)
  assert.equal(rewardCount(),2)
  setRedemption({redemption:{remaining:0}})
  assert.equal(rewardCount(),0)
  assert.equal(rewardState(movie).available,0)
  setRedemption({redemption:null})
  assert.equal(rewardCount(),2)
  s.points -= coffee.step
  assert.equal(rewardCount(),1)
  assert.equal(rewardState(coffee).available,1)
  assert.equal(rewardState(movie).missing,2000)
  s.points -= coffee.step
  assert.equal(rewardCount(),0)
})

test('Drehbonus berücksichtigt Änderungen, Restbetrag, Abschaltung und bereits verdiente Punkte',()=>{
 const state={prefs:{spin:true},points:1200,spinBonus:500,answer:[7],tempo:[null],help:[]}
 const ctx=vm.runInNewContext([
  section('let turnBonus=', 'function celebrateTurn('),
  'let sel=0',
  ';({award(n=7,assisted=false){bonusDeadline=100;return claimTurnBonus(n,assisted)},set:updateTurnBonus,next:turnPrize})'
 ].join('\n'),{s:state,performance:{now:()=>1},matchMedia:()=>({}),showTurnTime:()=>{},$:()=>null})
 ctx.set({points:25,limit:540})
 assert.equal(ctx.award(4),false)
 assert.equal(ctx.award(7,true),false)
 state.tempo[0]=0
 assert.equal(ctx.award(),false)
 state.tempo[0]=null
 assert.equal(ctx.award(),25)
 assert.equal(ctx.next(),15)
 assert.equal(ctx.award(),15)
 assert.equal(ctx.next(),0)
 assert.equal(ctx.award(),0)
 assert.equal(state.spinBonus,540)
 assert.equal(state.points,1240)
 ctx.set({points:0,limit:0})
 assert.equal(ctx.award(),0)
 assert.equal(state.points,1240)
 ctx.set({points:7,limit:0})
 assert.equal(ctx.award(),7)
 assert.equal(state.points,1247)
})
