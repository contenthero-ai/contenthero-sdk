/**
 * `favorite` and `archive` take every type the contract declares, under its own spelling or with hyphens for
 * underscores. The CLI kept its own copy of both lists and the copies fell behind (blind tests could not be archived).
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { ARCHIVE_ASSET_TYPES, DELETE_ASSET_TYPES, FAVORITE_ASSET_TYPES } from '@contenthero/sdk'
import { buildProgram } from '../program.js'

let server: Server
let baseUrl: string
const bodies: Array<Record<string, unknown>> = []

before(async () => {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      bodies.push(JSON.parse(raw))
      res.setHeader('content-type', 'application/json')
      res.end('{}')
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => server.close())

const run = (...args: string[]) => buildProgram().parseAsync(['--api-key', 'k', '--base-url', baseUrl, '--json', ...args], { from: 'user' })

for (const [verb, types] of [['archive', ARCHIVE_ASSET_TYPES], ['favorite', FAVORITE_ASSET_TYPES]] as const) {
  test(`${verb} sends every contract type`, async () => {
    bodies.length = 0
    for (const type of types) await run(verb, type, 'x1')
    assert.deepEqual(bodies.map((b) => b.assetType), [...types])
  })
}

test('a hyphenated spelling is sent as the contract spells it', async () => {
  bodies.length = 0
  for (const type of ['blind-test', 'tier-list', 'style-library']) await run('archive', type, 'x1')
  await run('favorite', 'caption-template', 'x1')
  assert.deepEqual(bodies.map((b) => b.assetType), ['blind_test', 'tier_list', 'style_library', 'caption-template'])
})

test('a type the contract does not declare is refused before any request', async () => {
  bodies.length = 0
  await assert.rejects(run('archive', 'channel', 'x1'))
  assert.equal(bodies.length, 0)
})

test('delete sends every contract type with the confirm, hyphens accepted', async () => {
  bodies.length = 0
  for (const type of DELETE_ASSET_TYPES) await run('delete', type, 'x1', '--yes')
  await run('delete', 'brand-kit', 'x1', '--yes')
  assert.deepEqual(bodies.map((b) => b.assetType), [...DELETE_ASSET_TYPES, 'brand_kit'])
  assert.ok(bodies.every((b) => b.confirm === true))
})

test('delete without --yes, or of a media file, is refused before any request', async () => {
  bodies.length = 0
  await assert.rejects(run('delete', 'project', 'x1'), /irreversible/)
  await assert.rejects(run('delete', 'media', 'x1', '--yes'), /trash/)
  assert.equal(bodies.length, 0)
})
