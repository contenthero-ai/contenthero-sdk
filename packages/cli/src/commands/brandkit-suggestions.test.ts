import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { buildProgram } from '../program.js'

let server: Server
let baseUrl = ''
const seen: { method: string; path: string; body: unknown }[] = []
const suggestions = [{ id: 's1', target: 'title_font', sectionId: null, proposed: 'Inter', current: 'Arial', createdAt: 't' }]
const kit = { id: 'kit', name: 'Kit', sections: [], brandAccounts: [], inspirationAccounts: [], knowledge: [], suggestions }
before(async () => {
  server = createServer((req, res) => {
    let raw = ''
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => {
      seen.push({ method: req.method ?? '', path: req.url ?? '', body: raw ? JSON.parse(raw) : null })
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(req.url?.endsWith('/extract') ? { import: { extract: { status: 'enqueued' }, synthesis: null } } : kit))
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => server.close())
async function run(...args: string[]): Promise<string> {
  seen.length = 0
  const output: string[] = []
  const original = process.stdout.write
  process.stdout.write = ((value: string | Uint8Array) => { output.push(String(value)); return true }) as typeof original
  try {
    await buildProgram().parseAsync(['--api-key', 'key', '--base-url', baseUrl, ...args], { from: 'user' })
  } finally { process.stdout.write = original }
  return output.join('')
}

test('brand-kit update sends edited approvals and rejections on the existing PATCH', async () => {
  const resolveSuggestions = [{ id: 's1', action: 'approve', value: '' }, { id: 's2', action: 'reject' }]
  await run('brand-kit', 'update', 'kit', '--resolve-suggestions', JSON.stringify(resolveSuggestions))
  assert.deepEqual(seen, [{ method: 'PATCH', path: '/api/v1/brand-kits/kit', body: { resolveSuggestions } }])
})
test('every CLI read shows the proposals in human output and preserves them as JSON', async () => {
  for (const filter of [[], ['--detail', 'summary'], ['--tabs', 'voice']]) {
    const human = await run('--human', 'brand-kit', 'get', 'kit', ...filter)
    assert.match(human, /s1/)
    assert.match(human, /Inter/)
    const json = await run('--json', 'brand-kit', 'get', 'kit', ...filter)
    assert.deepEqual(JSON.parse(json).suggestions, suggestions)
  }
})
test('extract retains its existing POST transport', async () => {
  await run('brand-kit', 'extract', 'kit')
  assert.deepEqual(seen, [{ method: 'POST', path: '/api/v1/brand-kits/kit/extract', body: null }])
})
