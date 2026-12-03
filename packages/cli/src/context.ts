/**
 * Per-invocation context: resolve global options, the API key, and the SDK client.
 *
 * Auth ladder (highest priority first):
 *   1. --api-key flag
 *   2. CONTENTHERO_API_KEY env
 *   3. the stored credential file (written by `contenthero login`)
 *
 * Base URL ladder: --base-url flag, then CONTENTHERO_BASE_URL env, then the
 * stored config, then the SDK default. The SDK reads the same env vars itself,
 * but resolving here keeps the precedence explicit and lets us report the key
 * source in `auth status` / `config list`.
 */

import { ContentHero } from '@contenthero/sdk'
import type { Command } from 'commander'
import { readConfig, readCredential } from './config.js'
import { CliError, EXIT, observeAnswers } from './errors.js'
import { drivingAgentName } from './agent-identity.js'
import { CLI_VERSION } from './version.js'

/** Where the active key came from (for diagnostics, never the key itself). */
export type KeySource = 'flag' | 'env' | 'file' | 'none'

/** Global options merged onto every command. */
export interface GlobalOptions {
  json: boolean
  human: boolean
  apiKey?: string
  baseUrl?: string
}

/** The resolved invocation context. */
export interface Context {
  /** True when output should be raw JSON (the default). */
  json: boolean
  apiKey?: string
  keySource: KeySource
  baseUrl?: string
}

/** Read the merged global options off any command in the tree. */
export function globalsOf(command: Command): GlobalOptions {
  const o = command.optsWithGlobals() as Record<string, unknown>
  return {
    // JSON is the default; --human turns it off; an explicit --json forces it back on.
    json: o.json === true || o.human !== true,
    human: o.human === true,
    apiKey: typeof o.apiKey === 'string' ? o.apiKey : undefined,
    baseUrl: typeof o.baseUrl === 'string' ? o.baseUrl : undefined,
  }
}

/** Resolve the API key and where it came from, without constructing a client. */
export function resolveContext(command: Command): Context {
  const g = globalsOf(command)

  let apiKey: string | undefined
  let keySource: KeySource = 'none'
  if (g.apiKey) {
    apiKey = g.apiKey
    keySource = 'flag'
  } else if (process.env.CONTENTHERO_API_KEY) {
    apiKey = process.env.CONTENTHERO_API_KEY
    keySource = 'env'
  } else {
    const stored = readCredential()
    if (stored?.apiKey) {
      apiKey = stored.apiKey
      keySource = 'file'
    }
  }

  const baseUrl =
    g.baseUrl || process.env.CONTENTHERO_BASE_URL || readConfig().baseUrl || undefined

  return { json: g.json, apiKey, keySource, baseUrl }
}

/**
 * Build an authenticated SDK client for this command, or throw a CliError with
 * the auth exit code when no key is configured anywhere in the ladder.
 */
/** Clients created during this CLI invocation, so `releaseCliPresence()` can clear their editor badges on exit. */
const activeClients: ContentHero[] = []

/** Await a presence RELEASE for every client this CLI invocation created (called once before the process exits,
 *  so an open editor's "Editing via CLI" badge clears immediately rather than lingering on the TTL). */
export async function releaseCliPresence(): Promise<void> {
  await Promise.all(activeClients.map((c) => c.flushRelease().catch(() => {})))
}

export function makeClient(command: Command): { client: ContentHero; ctx: Context } {
  const ctx = resolveContext(command)
  if (!ctx.apiKey) {
    throw new CliError(
      'No API key found. Run `contenthero login`, set CONTENTHERO_API_KEY, or pass --api-key.',
      EXIT.AUTH,
    )
  }
  const client = new ContentHero({
    apiKey: ctx.apiKey,
    baseUrl: ctx.baseUrl,
    // Tag spends from the CLI as the 'cli' transport channel (the CLI spends through an api key, so the channel is
    // what distinguishes it from raw api), and name this installed version so the server knows who is behind it.
    client: { channel: 'cli', version: CLI_VERSION, reportedName: drivingAgentName() },
  })
  observeAnswers(client)
  activeClients.push(client)
  return { client, ctx }
}
