import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describeTranscribeCost } from './describe.js'

test('a caption price is a flat price, and only word timing is priced from the video length', () => {
  const est = { getCost: true as const, creditsEstimate: 2, contentId: 'c1' }
  const captions = describeTranscribeCost({ ...est, wordTimed: false })
  assert.match(captions, /flat price/)
  assert.doesNotMatch(captions, /length/)
  assert.match(describeTranscribeCost({ ...est, wordTimed: true }), /priced from its video's length/)
})
