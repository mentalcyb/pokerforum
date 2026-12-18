// Pot-Limit Omaha: dealing, the 2+3 showdown rule and the pot-limit cap.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, Ctx, GameState, initialState, maxRaiseTo, Secret, sit, startGame, TableConfig, validateConfig } from '../engine'
import { bestScore, handCategoryFor, omahaBestScore } from '../evaluate'

const cfg: TableConfig = { smallBlind: 5, bigBlind: 10, startingStack: 1000, maxSeats: 6, turnSeconds: 30, game: 'omaha' }

function ctx(): Ctx {
  let seed = 777
  return { cfg, now: 1_000_000, randInt: (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n } }
}

function table(names: string[]): GameState {
  let s = initialState(cfg)
  names.forEach((name, k) => { s = sit(s, cfg, k, { userId: `u-${name}`, name, avatar: null }) })
  return s
}

const cards = (s: string) => s.split(' ')

test('omaha evaluator uses exactly two hole cards and three board cards', () => {
  const board = cards('As Ks Qs Js 2d')
  // one spade in hand: a flush in Hold'em, nothing in Omaha
  const hole = cards('3s 4c 5c 6c')
  assert.equal(bestScore([...hole, ...board])[0], 5)
  assert.equal(omahaBestScore(hole, board)[0], 0)
  // four of a kind on the board plays as a full house at most
  assert.equal(omahaBestScore(cards('Ah Ad 2c 3c'), cards('9s 9h 9d 9c Kd'))[0], 6)
  // two spades in hand do make the flush, but not the royal: Ts alone can't join four board cards
  assert.equal(omahaBestScore(cards('Ts 2s 7h 8h'), board)[0], 5)
  assert.equal(bestScore([...cards('Ts 2s 7h 8h'), ...board])[0], 8)
})

test('omaha hand label needs a flop', () => {
  assert.equal(handCategoryFor('omaha', cards('Ah Ad Kc Kd'), []), null)
  assert.equal(handCategoryFor('omaha', cards('Ah Ad Kc Kd'), cards('2s 7h 9c')), 1)
  assert.equal(handCategoryFor('holdem', cards('Ah Ad'), []), 1)
})

test('omaha deals four hole cards to every player', () => {
  const r = startGame(table(['a', 'b', 'c']), { deck: [], hands: {} }, ctx())
  const all = Object.values(r.secret.hands)
  assert.equal(all.length, 3)
  for (const h of all) assert.equal(h.length, 4)
  assert.equal(new Set(all.flat()).size, 12)
  assert.equal(r.secret.current?.game, 'omaha')
})

test('pot-limit caps bets and raises at the size of the pot', () => {
  const r = startGame(table(['a', 'b', 'c']), { deck: [], hands: {} }, ctx())
  const s = r.state
  const first = s.toAct!
  // blinds 5/10: call 10, pot becomes 25, raise by 25 → to 35
  assert.equal(maxRaiseTo(s, cfg, first), 35)
  assert.throws(() => act(s, r.secret, ctx(), first, { type: 'raise', amount: 36 }), /not_enough_chips/)
  const r2 = act(s, r.secret, ctx(), first, { type: 'raise', amount: 35 })
  const next = r2.state.toAct!
  const p = r2.state.seats[next]!
  // pot 5 + 10 + 35 = 50, this player calls 35 - bet first
  const toCall = 35 - p.bet
  assert.equal(maxRaiseTo(r2.state, cfg, next), 35 + 50 + toCall)
  // Hold'em at the same spot allows all-in
  assert.equal(maxRaiseTo(r2.state, { game: 'holdem' }, next), p.bet + p.stack)
})

test('omaha showdown: trips with two aces beat a one-card "flush"', () => {
  let r: { state: GameState; secret: Secret } = startGame(table(['a', 'b']), { deck: [], hands: {} }, ctx())
  // rig: seat 0 has a single spade, seat 1 has two aces; board gives the "flush" only in Hold'em
  const board = cards('As Ks Qs Js 2d')
  const draws = ['XX', board[0], board[1], board[2], 'XX', board[3], 'XX', board[4]].reverse()
  r = { state: r.state, secret: { ...r.secret, deck: draws, hands: { 0: cards('3s 4c 5c 6c'), 1: cards('Ah Ad 7c 8c') } } }
  const before = r.state.seats[1]!.stack + r.state.seats[1]!.committed
  for (let i = 0; i < 20 && r.state.phase === 'playing'; i++) {
    const seat = r.state.toAct!
    const p = r.state.seats[seat]!
    r = act(r.state, r.secret, ctx(), seat, p.bet < r.state.currentBet ? { type: 'call' } : { type: 'check' })
  }
  assert.equal(r.state.phase, 'handOver')
  assert.deepEqual(r.state.lastResult!.pots[0].winners.map(w => w.seat), [1])
  assert.equal(r.state.lastResult!.pots[0].hand, 3)
  assert.equal(r.state.seats[1]!.stack, before + 10)
})

test('config accepts only known games', () => {
  assert.equal(validateConfig(cfg), null)
  assert.equal(validateConfig({ ...cfg, game: undefined }), null)
  assert.equal(validateConfig({ ...cfg, game: 'stud' as never }), 'invalid_config')
})
