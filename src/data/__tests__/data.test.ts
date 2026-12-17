// Run with: npm test — guards the hand-maintained data files against typos
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GEORGIA_TOP, formatUsd } from '../rankings'
import { upcomingTournaments, formatDates, seriesColor } from '../tournaments'

test('rankings: 25 players, ranks 1..25, earnings strictly descending', () => {
  assert.equal(GEORGIA_TOP.length, 25)
  GEORGIA_TOP.forEach((p, i) => {
    assert.equal(p.rank, i + 1, `rank of ${p.name}`)
    if (i > 0) assert.ok(p.earnings < GEORGIA_TOP[i - 1].earnings, `${p.name} must earn less than #${i}`)
  })
  assert.equal(new Set(GEORGIA_TOP.map(p => p.name)).size, 25, 'no duplicate names')
})

test('formatUsd', () => {
  assert.equal(formatUsd(6474839), '$6,474,839')
})

test('tournaments: valid ISO dates, end not before start', () => {
  const all = upcomingTournaments(new Date('2000-01-01'))
  assert.ok(all.length > 0)
  for (const t of all) {
    assert.match(t.start, /^\d{4}-\d{2}-\d{2}$/, `${t.name} start`)
    assert.match(t.end, /^\d{4}-\d{2}-\d{2}$/, `${t.name} end`)
    assert.ok(t.end >= t.start, `${t.name} ends before it starts`)
    assert.ok(t.source.startsWith('https://'), `${t.name} needs a source`)
  }
  assert.equal(new Set(all.map(t => t.id)).size, all.length, 'unique ids')
})

test('tournaments: finished events disappear (Tbilisi date)', () => {
  const later = upcomingTournaments(new Date('2100-01-01'))
  assert.equal(later.length, 0)
})

test('formatDates spans months and years', () => {
  const t = { start: '2026-12-28', end: '2027-01-03' } as Parameters<typeof formatDates>[0]
  assert.equal(formatDates(t, 'en'), '28 Dec 2026 – 3 Jan 2027')
})

test('seriesColor falls back for unknown series', () => {
  assert.match(seriesColor('Nope'), /bg-gray-100/)
  assert.match(seriesColor('EPT'), /bg-red-100/)
})
