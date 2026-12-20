import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as sdk from './index.js'
import { AGENT_CONTRACT, AGENT_CONTRACT_VERSION, toolDescription } from './contract.generated.js'
import { contractChoices, optionFromContract, targetsOf } from './contract.js'

const artifact = JSON.parse(readFileSync(new URL('../contract/agent-contract.json', import.meta.url), 'utf8')) as {
  version: string
  vocabularies: Record<string, readonly string[]>
}

test('the SDK carries the version of the contract artifact', () => {
  assert.equal(AGENT_CONTRACT_VERSION, artifact.version)
  assert.equal(AGENT_CONTRACT.version, artifact.version)
})

test('every SDK export sharing a contract vocabulary name holds the contract values', () => {
  const exported = sdk as unknown as Record<string, unknown>
  let shared = 0
  for (const [name, values] of Object.entries(artifact.vocabularies)) {
    if (!(name in exported)) continue
    shared += 1
    assert.deepEqual([...(exported[name] as string[])], [...values], name)
  }
  assert.ok(shared > 0)
})

test('view says contact sheets are lossy and never for telling renders apart', () => {
  for (const audience of ['mcp', 'in-app'] as const) {
    const text = toolDescription('view', audience)
    assert.match(text, /contact sheet is a lossy, downscaled copy/)
    assert.match(text, /never to measure or to test whether two renders differ/)
  }
})

test('a CLI option reads its words and choices from the contract', () => {
  const sort = optionFromContract('list_projects', 'sort')
  assert.ok(sort.description)
  assert.deepEqual(sort.choices, contractChoices('list_projects', 'sort'))
  assert.deepEqual(sort.choices, sdk.LIST_SORTS.projects)
  assert.throws(() => optionFromContract('list_projects', 'nope'))
})

test('targetsOf takes exactly one of an id and a list of ids', () => {
  assert.deepEqual(targetsOf('a', undefined, 'folderId', 'folderIds'), ['a'])
  assert.deepEqual(targetsOf(undefined, ['a', 'b'], 'folderId', 'folderIds'), ['a', 'b'])
  assert.deepEqual(targetsOf('a', [], 'folderId', 'folderIds'), ['a'])
  assert.equal(targetsOf('a', ['b'], 'folderId', 'folderIds'), 'Pass folderId or folderIds, not both.')
  assert.equal(targetsOf(undefined, undefined, 'cardId', 'cardIds'), 'Pass cardId, or cardIds for several.')
})
