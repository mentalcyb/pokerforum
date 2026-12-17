// Run with: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { NextRequest } from 'next/server'
import { timeAgo } from '../timeAgo'
import { clientIp } from '../clientIp'

const words = { min: 'min', hr: 'hr', day: 'day', ago: 'ago' }
const NOW = Date.parse('2026-12-16T12:00:00Z')

test('timeAgo: minutes, hours, days', () => {
  assert.equal(timeAgo('2026-12-16T11:55:00Z', words, NOW), '5 min ago')
  assert.equal(timeAgo('2026-12-16T09:00:00Z', words, NOW), '3 hr ago')
  assert.equal(timeAgo('2026-12-13T12:00:00Z', words, NOW), '3 day ago')
})

test('timeAgo: a slightly future timestamp never shows a negative number', () => {
  assert.equal(timeAgo('2026-12-16T12:01:00Z', words, NOW), '0 min ago')
})

function req(headers: Record<string, string>): NextRequest {
  const h = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
  return { headers: { get: (k: string) => h.get(k.toLowerCase()) ?? null } } as unknown as NextRequest
}

test('clientIp: trusts CF-Connecting-IP when the request came through Cloudflare', () => {
  assert.equal(clientIp(req({ 'x-forwarded-for': '162.158.1.2', 'cf-connecting-ip': '31.146.10.20' })), '31.146.10.20')
})

test('clientIp: ignores a forged CF-Connecting-IP sent straight to the server', () => {
  assert.equal(clientIp(req({ 'x-forwarded-for': '5.6.7.8', 'cf-connecting-ip': '1.1.1.1' })), '5.6.7.8')
})

test('clientIp: falls back to x-real-ip, then "unknown"', () => {
  assert.equal(clientIp(req({ 'x-real-ip': '9.9.9.9' })), '9.9.9.9')
  assert.equal(clientIp(req({})), 'unknown')
})

import { modelList, DEFAULT_MODELS } from '../ai'

test('modelList: env override goes first, defaults follow without duplicates', () => {
  assert.deepEqual(modelList(undefined), DEFAULT_MODELS)
  assert.deepEqual(modelList('  '), DEFAULT_MODELS)
  assert.equal(modelList('x/y')[0], 'x/y')
  assert.equal(modelList(DEFAULT_MODELS[1]).filter(m => m === DEFAULT_MODELS[1]).length, 1)
})
