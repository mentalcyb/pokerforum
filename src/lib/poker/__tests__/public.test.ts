// Open (public) tables: start without a host, free idle seats.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Ctx, GameState, idleSeats, initialState, PUBLIC_IDLE_MS, rebuy, setSittingOut, sit, TableConfig, tick } from '../engine'

const cfg: TableConfig = { smallBlind: 5, bigBlind: 10, startingStack: 1000, maxSeats: 6, turnSeconds: 30, public: true }
const T0 = 5_000_000
function ctx(now: number, config = cfg): Ctx {
  let seed = 4242
  return { cfg: config, now, randInt: (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n } }
}
function table(names: string[], config = cfg): GameState {
  let s = initialState(config)
  names.forEach((name, k) => { s = sit(s, config, k, { userId: `u-${name}`, name, avatar: null }) })
  return s
}
const empty = { deck: [], hands: {} }

test('public table starts by itself once two players sit', () => {
  const one = table(['a'])
  assert.equal(one.started, true)
  assert.equal(one.public, true)
  assert.equal(tick(one, empty, ctx(T0)), null) // alone: nothing to do
  const r = tick(table(['a', 'b']), empty, ctx(T0))
  assert.ok(r)
  assert.equal(r!.state.phase, 'playing')
})

test('a player who sits out is removed after the idle time, with the ledger entry', () => {
  let s = table(['a', 'b', 'c'])
  s = setSittingOut(s, 2, true, T0)
  assert.equal(s.seats[2]!.idleSince, T0)
  assert.deepEqual(idleSeats(s, T0 + PUBLIC_IDLE_MS - 1), [])
  // two others still play: the hand starts first, the idle seat goes once the clock runs out
  s = { ...s, started: false } // keep this test about seats, not hands
  const r = tick(s, empty, ctx(T0 + PUBLIC_IDLE_MS))
  assert.ok(r)
  assert.equal(r!.state.seats[2], null)
  assert.equal(r!.state.ledger['u-c'], undefined)
  assert.ok(r!.state.ledger['u-a'])
})

test('sitting back in or rebuying stops the idle clock', () => {
  let s = table(['a', 'b'])
  s = setSittingOut(s, 1, true, T0)
  s = setSittingOut(s, 1, false, T0 + 1000)
  assert.equal(s.seats[1]!.idleSince, undefined)
  s.seats[0]!.stack = 0
  s.seats[0]!.idleSince = T0
  s = rebuy(s, cfg, 0)
  assert.equal(s.seats[0]!.idleSince, undefined)
  assert.equal(s.seats[0]!.stack, 1000)
})

test('private tables never free seats on their own', () => {
  const priv: TableConfig = { ...cfg, public: undefined }
  let s = table(['a', 'b'], priv)
  assert.equal(s.started, false)
  s = setSittingOut(s, 1, true, T0)
  assert.equal(s.seats[1]!.idleSince, undefined)
  assert.deepEqual(idleSeats(s, T0 + 10 * PUBLIC_IDLE_MS), [])
})
