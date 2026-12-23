import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { BrandKit, BrandKitAccount } from '@contenthero/sdk'
import { brandKitListResult, brandKitResult } from './format.js'

/**
 * The full get_brand_kit read shows linked accounts as an AI needs them. A kit linked to 68 inspiration accounts
 * made the read about 60 KB (measured 2026-09-26), most of it signed avatar links a model cannot use.
 */

const account = (i: number, accountType: string): BrandKitAccount => ({
  id: `acc-${accountType}-${i}`,
  platform: 'instagram',
  name: `Creator ${i}`,
  handle: `creator${i}`,
  avatarUrl: `https://media.contenthero.ai/profiles/${i}/avatar.jpg?sig=${'x'.repeat(600)}`,
  followerCount: 1000 + i,
  accountType,
})

const kit = {
  id: 'kit-1',
  name: 'Test kit',
  isDefault: false,
  brandAccounts: [account(0, 'brand')],
  inspirationAccounts: Array.from({ length: 68 }, (_, i) => account(i + 1, 'inspiration')),
  sections: [],
  logos: [{ url: 'https://media.contenthero.ai/logo.png' }],
} as unknown as BrandKit

const printed = (): string => {
  const block = brandKitResult(kit).content[0]
  assert.equal(block.type, 'text')
  return (block as { text: string }).text
}

const parsed = () => JSON.parse(printed().slice(printed().indexOf('{')))

test('linked accounts keep who they are and drop the avatar link and the repeated type', () => {
  const out = parsed()
  assert.deepEqual(out.brandAccounts[0], {
    id: 'acc-brand-0',
    platform: 'instagram',
    name: 'Creator 0',
    handle: 'creator0',
    followerCount: 1000,
  })
  assert.equal(out.inspirationAccounts.length, 68)
  assert.ok(!printed().includes('avatar.jpg'), 'no avatar link reaches the model')
})

test('the rest of the kit is unchanged, logos included', () => {
  const out = parsed()
  assert.deepEqual(out.logos, [{ url: 'https://media.contenthero.ai/logo.png' }])
  assert.equal(out.name, 'Test kit')
})

test('68 inspiration accounts cost a few KB, not tens', () => {
  assert.ok(printed().length < 15_000, `printed ${printed().length} chars`)
})

test('full, summary and filtered reads show open proposals including when no section matches', async () => {
  const { brandKitSummaryResult, brandKitSectionsResult } = await import('./format.js')
  const suggestions = [{ id: 's1', target: 'colors' as const, sectionId: null, proposed: [{ hex: '#ffffff' }], current: [], createdAt: 't' }]
  const results = [
    brandKitResult({ ...kit, suggestions }),
    brandKitSummaryResult({ id: 'kit', name: 'Kit', sections: [], suggestions }),
    brandKitSectionsResult({ id: 'kit', name: 'Kit', sections: [], suggestions }),
  ]
  for (const result of results) {
    assert.match((result.content[0] as { text: string }).text, /s1/)
    assert.match((result.content[0] as { text: string }).text, /#ffffff/)
  }
})

test('suggestion conflicts preserve current state for the model and structured callers', async () => {
  const { ConflictError } = await import('@contenthero/sdk')
  const { errorResult } = await import('./format.js')
  const conflict = { id: 's1', status: 'stale', current: 'Concurrent body', currentVersion: 3 }
  const result = errorResult(new ConflictError('Suggestion changed', { code: 'brand_kit_suggestion_conflict', conflict }))
  assert.equal(result.isError, true)
  assert.match((result.content[0] as { text: string }).text, /Concurrent body/)
  assert.deepEqual(result.structuredContent, { error: 'Suggestion changed', code: 'brand_kit_suggestion_conflict', conflict })
})

test('a kit read carries its uploaded fonts, and the list names every uploaded font', () => {
  const font = { family: 'Acme Sans', weights: [400, 700], italicWeights: [], missingScripts: [], similarFont: 'Inter' }
  const read = brandKitResult({ ...kit, uploadedFonts: [font] }).content[0] as { text: string }
  assert.deepEqual(JSON.parse(read.text.slice(read.text.indexOf('{'))).uploadedFonts, [font])
  const list = brandKitListResult({ brandKits: [], nextCursor: null, uploadedFonts: [font] }).content[0] as { text: string }
  assert.match(list.text, /Acme Sans: weights 400 700; similar font Inter/)
})
