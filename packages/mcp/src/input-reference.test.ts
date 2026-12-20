/**
 * A long input is listed in short and read in full with get_schema kind 'input'. The short form is derived from the one
 * declaration, so the listing, the answer and the validator cannot disagree.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { inputReferences, toolInputSchema } from '@contenthero/sdk'
import { registerTools, SERVER_INFO } from './server.js'

async function connect() {
  const server = new McpServer({ ...SERVER_INFO })
  registerTools(server, { getClient: () => { throw new Error('no call is made') }, isStaff: async () => false })
  const [a, b] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test', version: '0' })
  await Promise.all([server.connect(a), client.connect(b)])
  return client
}

const textOf = (result: unknown) => (result as { content: Array<{ text: string }> }).content.map((c) => c.text).join('\n')

test('a long input is listed in short and points at its full shape', async () => {
  const client = await connect()
  const { tools } = await client.listTools()
  const placement = (tools.find((t) => t.name === 'generate_image')!.inputSchema.properties as Record<string, Record<string, unknown>>).placement!
  assert.equal(placement.type, 'object')
  assert.equal(placement.properties, undefined)
  assert.match(placement.description as string, /get_schema kind 'input', name 'generate_image\.placement'/)
})

test('get_schema kind input answers the declared shape, and lists the names without one', async () => {
  const client = await connect()
  const names = textOf(await client.callTool({ name: 'get_schema', arguments: { kind: 'input' } }))
  assert.match(names, /create_style_library\.elements/)
  const full = JSON.parse(textOf(await client.callTool({ name: 'get_schema', arguments: { kind: 'input', name: 'create_style_library.elements' } })))
  assert.deepEqual(full, inputReferences('create_style_library').get('create_style_library.elements'))
  const declared = (toolInputSchema('create_style_library').properties.elements) as Record<string, unknown>
  assert.deepEqual(full.items, declared.items)
  const missing = await client.callTool({ name: 'get_schema', arguments: { kind: 'input', name: 'nope.field' } })
  assert.equal(missing.isError, true)
})
