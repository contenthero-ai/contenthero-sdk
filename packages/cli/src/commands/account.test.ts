import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accountRows, parseSpendCap } from './account.js'

test('account rows open with whose account it is', () => {
  const account = { name: 'Avery Brooks', email: 'avery@example.com', balance: 1, available: 1, held: 0, spentThisMonth: 0, spendCap: null, tier: 'hero' as const, autoTopupEnabled: false }
  const rows = accountRows(account)
  assert.match(rows.split('\n')[0], /^Name:\s+Avery Brooks$/)
  assert.match(rows.split('\n')[1], /^Email:\s+avery@example\.com$/)
  assert.match(accountRows({ ...account, name: null, email: null }), /Email:\s+none/)
})

test('account update --spend-cap takes whole credits or "none", and refuses anything else', () => {
  assert.equal(parseSpendCap('25000'), 25000)
  assert.equal(parseSpendCap('none'), null)
  assert.equal(parseSpendCap('None'), null)
  for (const bad of ['0', '-5', '12.5', 'abc', '']) {
    assert.throws(() => parseSpendCap(bad), /whole number of credits/, bad)
  }
})
