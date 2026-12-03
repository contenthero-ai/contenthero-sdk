import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { buildProgram } from '../program.js'

/**
 * `contenthero comments`: the same calls the MCP's comment tools make. Each case runs the real command against a local
 * server and asserts what it received. There is no delete command.
 */

type Seen = { method: string; path: string; query: URLSearchParams; body: Record<string, unknown> | null }
let server: Server
let baseUrl = ''
const seen: Seen[] = []
const THREAD = {
  id: '44444444-4444-4444-8444-444444444444',
  assetType: 'project',
  targetId: 'p1',
  resolved: false,
  resolvedAt: null,
  resolvedByUserId: null,
  needsReply: true,
  addressedTo: [],
  anchor: null,
  messages: [],
  createdAt: 'c',
}

before(async () => {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://x')
      seen.push({ method: req.method ?? '', path: url.pathname, query: url.searchParams, body: raw ? JSON.parse(raw) : null })
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ threads: [THREAD], nextCursor: null, thread: THREAD }))
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => server.close())

async function run(...args: string[]): Promise<Seen> {
  seen.length = 0
  await buildProgram().parseAsync(['--api-key', 'k', '--base-url', baseUrl, '--json', ...args], { from: 'user' })
  assert.equal(seen.length, 1, `expected one request for: ${args.join(' ')}`)
  return seen[0]!
}

test('comments list sends its target, filters, paging and sort as the API reads them', async () => {
  const r = await run('comments', 'list', 'project', 'p1', '--status', 'all', '--needs-reply', '--mentions-me', '--from-sec', '1.5', '--to-sec', '9', '--slide', 's1', '--sort', 'createdAt', '--order', 'desc', '--limit', '20', '--cursor', 'c1')
  assert.equal(`${r.method} ${r.path}`, 'GET /api/v1/comments')
  assert.deepEqual(Object.fromEntries(r.query), {
    assetType: 'project', id: 'p1', status: 'all', needsReply: 'true', mentionsMe: 'true', fromSec: '1.5', toSec: '9', slideId: 's1', sort: 'createdAt', order: 'desc', limit: '20', cursor: 'c1',
  })
  seen.length = 0
  await assert.rejects(buildProgram().parseAsync(['--api-key', 'k', '--base-url', baseUrl, '--json', 'comments', 'list', 'support_request', 'x'], { from: 'user' }))
  assert.equal(seen.length, 0)
})

test('comments create sends the body, the people it names and the anchor', async () => {
  const r = await run('comments', 'create', 'project', 'p1', 'Too dark', '--mention', 'u1', '--target', 'picture', '--at', '2.5', '--x', '0.3', '--y', '0.4', '--revision', '7')
  assert.equal(`${r.method} ${r.path}`, 'POST /api/v1/comments')
  assert.deepEqual(r.body, { assetType: 'project', id: 'p1', body: 'Too dark', mentions: ['u1'], anchor: { target: 'picture', startSec: 2.5, x: 0.3, y: 0.4 }, expectedRevision: 7 })

  const card = await run('comments', 'create', 'card', 'c1', 'Note')
  assert.deepEqual(card.body, { assetType: 'card', id: 'c1', body: 'Note' })

  seen.length = 0
  await assert.rejects(buildProgram().parseAsync(['--api-key', 'k', '--base-url', baseUrl, '--json', 'comments', 'create', 'project', 'p1', 'x', '--at', '2'], { from: 'user' }))
  assert.equal(seen.length, 0)
})

test('comments reply, resolve and reopen go to their routes, and there is no delete', async () => {
  const reply = await run('comments', 'reply', THREAD.id, 'Fixed', '--mention', 'u1')
  assert.equal(`${reply.method} ${reply.path}`, `POST /api/v1/comments/${THREAD.id}/replies`)
  assert.deepEqual(reply.body, { body: 'Fixed', mentions: ['u1'] })

  const resolve = await run('comments', 'resolve', THREAD.id, '--note', 'Done')
  assert.equal(`${resolve.method} ${resolve.path}`, `PATCH /api/v1/comments/${THREAD.id}`)
  assert.deepEqual(resolve.body, { resolved: true, note: 'Done' })

  const reopen = await run('comments', 'reopen', THREAD.id)
  assert.deepEqual(reopen.body, { resolved: false })

  seen.length = 0
  await assert.rejects(buildProgram().parseAsync(['--api-key', 'k', '--base-url', baseUrl, '--json', 'comments', 'delete', THREAD.id], { from: 'user' }))
  assert.equal(seen.length, 0)
})
