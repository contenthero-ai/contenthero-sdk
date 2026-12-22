/**
 * CLI error model + exit-code mapping.
 *
 * Exit codes follow the HeyGen CLI convention so shell/agent callers can branch
 * on the result without parsing text:
 *   0  success
 *   1  general error (API / network / unexpected)
 *   2  usage error (bad flags or arguments)
 *   3  authentication error (missing / invalid / unauthorized key)
 *   4  timeout: the work was accepted but did not finish in time (an outputId
 *      is still emitted, so the caller can keep polling)
 *   5  limit: a limit refused it (credits, the monthly spend cap, storage, a plan limit); nothing ran and
 *      nothing was charged, and the message says the ways to continue
 *   6  outdated: the server answered in a shape this CLI could not format; the answer is on stdout as JSON and
 *      the message says to update
 *
 * SDK errors are mapped here; `CliError` carries an explicit code for problems
 * the CLI itself raises (e.g. no key configured).
 */

import {
  AuthenticationError,
  PermissionError,
  ValidationError,
  GenerationTimeoutError,
  GenerationInterruptedError,
  LimitError,
  describeLimit,
  describeDeviceBlocked,
  AnswerTally,
  ContentHeroError,
  ConflictError,
  type ContentHero,
} from '@contenthero/sdk'

/** How a command asks for the cloud after the user's computer did not do the work: its own flag. */
export const CLI_CLOUD_AGAIN = 'run again with --max-credits, the most credits they agree to'

export const EXIT = {
  OK: 0,
  GENERAL: 1,
  USAGE: 2,
  AUTH: 3,
  TIMEOUT: 4,
  LIMIT: 5,
  OUTDATED: 6,
} as const

/** What a CLI older than the server says when it could not format an answer. */
export const OLDER_CLI_LINE =
  'This CLI is older than the ContentHero server and could not format this answer. The full answer is below as JSON. ' +
  'Update it with `npm install -g @contenthero/cli`.'

/** The command's requests (one command per process), so a fault after the server answered is told apart. */
const tally = new AnswerTally()

/** Record a client's requests for this command (`AnswerTally`). */
export function observeAnswers(client: ContentHero): void {
  client.observeResponses((event) => tally.record(event))
}

/**
 * The server's answer when `err` is this CLI's own fault after the server answered everything it was asked: a newer
 * server's shape this CLI could not format. Null for the server's errors and failed requests.
 */
export function answerBehindFault(err: unknown): { body: unknown } | null {
  if (err instanceof ContentHeroError || err instanceof CliError) return null
  return tally.settledAnswer()
}

/** An error the CLI raises itself, carrying the exit code it should produce. */
export class CliError extends Error {
  readonly exitCode: number
  constructor(message: string, exitCode: number = EXIT.GENERAL) {
    super(message)
    this.name = 'CliError'
    this.exitCode = exitCode
  }
}

/** Map any thrown value onto a CLI exit code. */
export function exitCodeForError(err: unknown): number {
  if (err instanceof CliError) return err.exitCode
  if (err instanceof AuthenticationError || err instanceof PermissionError) return EXIT.AUTH
  if (err instanceof ValidationError) return EXIT.USAGE
  // Both mean the same thing to a caller: the job is SUBMITTED and still running, so
  // the correct response is to poll its outputId, never to resubmit.
  if (err instanceof GenerationTimeoutError) return EXIT.TIMEOUT
  if (err instanceof GenerationInterruptedError) return EXIT.TIMEOUT
  if (err instanceof LimitError) return EXIT.LIMIT
  return EXIT.GENERAL
}

/** A refusal because no computer could take the render: its reason code and the cloud's quote, or null for any other error. */
function deviceBlockedOf(err: unknown): { reason?: string; retryWith?: { maxCredits?: number }; cloud?: { credits: number; estimatedSeconds: number } } | null {
  if (!(err instanceof ContentHeroError) || err.status !== 409) return null
  const body = err.body as { code?: string; reason?: string; retryWith?: { maxCredits?: number }; cloud?: { credits: number; estimatedSeconds: number } } | null
  return body?.code === 'DEVICE_BLOCKED' ? { reason: body.reason, retryWith: body.retryWith, cloud: body.retryWith ? body.cloud : undefined } : null
}

/** A human-readable message for any thrown value. */
export function messageForError(err: unknown): string {
  if (err instanceof LimitError) return describeLimit(err)
  const blocked = deviceBlockedOf(err)
  if (blocked) {
    return describeDeviceBlocked({ message: (err as Error).message, partway: false, retryWith: blocked.retryWith, cloud: blocked.cloud }, CLI_CLOUD_AGAIN)
  }
  if (err instanceof ConflictError && err.conflict) return `${err.message}\n${JSON.stringify({ code: err.code, conflict: err.conflict })}`
  if (err instanceof Error) return err.message
  return String(err)
}

/** The fields a machine reads from an error in JSON output: a limit also names its code and ranked actions. */
export function errorFieldsFor(err: unknown): Record<string, unknown> {
  if (err instanceof ConflictError && err.conflict) return { code: err.code, conflict: err.conflict }
  const blocked = deviceBlockedOf(err)
  if (blocked) return { code: 'DEVICE_BLOCKED', reason: blocked.reason, ...(blocked.retryWith ? { retryWith: blocked.retryWith } : {}), ...(blocked.cloud ? { cloud: blocked.cloud } : {}) }
  return err instanceof LimitError ? { code: err.code, actions: err.actions } : {}
}
