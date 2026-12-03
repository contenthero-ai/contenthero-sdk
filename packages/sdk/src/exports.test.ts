import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// The app's scripts load these entries through a CommonJS loader, which skips an `import` only condition and fails with
// ERR_PACKAGE_PATH_NOT_EXPORTED (the system template publisher, 2026-12-03).
test('every package entry resolves for any loader', () => {
  const { exports } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  for (const [entry, conditions] of Object.entries(exports as Record<string, Record<string, string>>)) {
    assert.equal(conditions.default, conditions.import, entry)
  }
})
