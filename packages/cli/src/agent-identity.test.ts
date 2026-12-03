import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drivingAgentName } from './agent-identity.js'

test('only documented unambiguous markers identify the CLI driver', () => {
  assert.equal(drivingAgentName({}), undefined)
  assert.equal(drivingAgentName({ GEMINI_CLI: '1' }), 'gemini-cli')
  assert.equal(drivingAgentName({ CODEX_THREAD_ID: 'a-thread' }), 'codex')
  assert.equal(drivingAgentName({ GEMINI_CLI: '1', CODEX_THREAD_ID: 'a-thread' }), undefined)
  assert.equal(drivingAgentName({ GEMINI_CLI: '0', CODEX_THREAD_ID: ' ' }), undefined)
  assert.equal(drivingAgentName({ TERM_PROGRAM: 'vscode', CLAUDECODE: '1' }), undefined)
})
