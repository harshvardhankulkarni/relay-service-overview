import test from 'node:test'
import assert from 'node:assert/strict'
import { payload } from './api/usage.mjs'
import { summarize, deterioration } from './usage.mjs'

const { rows, notes } = JSON.parse(payload)
const dates = [...new Set(rows.map(r => r.date))]

test('duplicate and conflicting labels leave one canonical payment per day', () => {
  assert.equal(rows.length, 239)
  const payments = rows.filter(r => r.service === 'payments-api')
  assert.equal(payments.length, 30)
  assert.equal(new Set(payments.map(r => r.date)).size, 30)
  assert.equal(payments.find(r => r.date === '2026-10-19').requests, 95398)
  assert.ok(notes.some(n => n.includes('web-gateway')))
})

test('missing measurements preserve valid traffic', () => {
  assert.equal(rows.filter(r => r.p95_ms === null).length, 2)
  const search = rows.find(r => r.service === 'search' && r.date === '2026-10-09')
  assert.equal(summarize([search]).cost, null)
  assert.equal(search.requests, 273809)
  assert.equal(summarize(rows).cost, 16713.25)
})

test('error rate weights by requests and handles empty selections', () => {
  assert.equal(summarize([{ requests: 1, errors: 1 }, { requests: 99, errors: 0 }]).rate, 1)
  assert.equal(summarize([]).rate, null)
})

test('only compare complete windows', () => {
  const change = deterioration(rows, dates)
  assert.equal(change.service, 'search')
  assert.equal(change.before.toFixed(2), '0.84')
  assert.equal(change.after.toFixed(2), '2.70')
  assert.equal(deterioration(rows.filter(r => r.date !== dates.at(-1)), dates), undefined)
})
