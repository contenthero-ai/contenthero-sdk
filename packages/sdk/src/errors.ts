import type { Generation } from './types.js'
/**
 * Typed error hierarchy for the ContentHero SDK.
 *
 * Every non-2xx response from the API is mapped to one of these so callers can
 * branch on `instanceof` rather than poking at status codes. `ContentHeroError`
 * is the base; catch it to handle anything the SDK throws from a request.
 */

export interface ContentHeroErrorOptions {
  status?: number
  /** The parsed response body (object or string), when there was one. */
  body?: unknown
  /** The platform's id for the request (the `x-vercel-id` response header), when the response carried one. */
  requestId?: string
}

/** Base class for every error thrown by the SDK. */
export class ContentHeroError extends Error {
  /** HTTP status code, when the error came from an API response. */
  readonly status?: number
  /** The parsed response body, when available. */
  readonly body?: unknown
  /**
   * The platform's id for the failed request (the `x-vercel-id` response header), when the response carried one.
   * Quote it when reporting a failure: it finds the request in the server's logs.
   */
  readonly requestId?: string

  constructor(message: string, options?: ContentHeroErrorOptions) {
    super(message)
    this.name = 'ContentHeroError'
    this.status = options?.status
    this.body = options?.body
    this.requestId = options?.requestId
    // Preserve the prototype chain when compiled down to ES targets.
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

/**
 * An upload that began and then failed. It carries the output id of the upload, so a caller can resume it: when
 * `resumable` is true the session was kept at the server, and `upload` with `resume` set to `outputId` sends only the
 * parts the store does not hold. `cause` is the failure itself; `status`, `body` and `requestId` are its own.
 */
export class UploadFailedError extends ContentHeroError {
  readonly outputId: string
  readonly resumable: boolean

  constructor(cause: unknown, info: { outputId: string; resumable: boolean }) {
    const base = cause instanceof Error ? cause.message : String(cause)
    const inner = cause instanceof ContentHeroError ? cause : undefined
    const next = info.resumable
      ? `The upload (id ${info.outputId}) was kept at the server: upload the same file again with resume set to that id, and only the parts the store does not hold are sent.`
      : `The upload (id ${info.outputId}) was ended at the server.`
    super(`${base} ${next}`, { status: inner?.status, body: inner?.body, requestId: inner?.requestId })
    this.name = 'UploadFailedError'
    this.outputId = info.outputId
    this.resumable = info.resumable
    ;(this as { cause?: unknown }).cause = cause
  }
}

/** 401: the API key is missing, malformed, revoked, or expired. */
export class AuthenticationError extends ContentHeroError {
  constructor(message = 'Authentication failed', options?: ContentHeroErrorOptions) {
    super(message, options)
    this.name = 'AuthenticationError'
  }
}

/** 403: the key is valid but lacks the scope required for this operation. */
export class PermissionError extends ContentHeroError {
  constructor(message = 'Permission denied', options?: ContentHeroErrorOptions) {
    super(message, options)
    this.name = 'PermissionError'
  }
}

/** 400: the request was rejected as malformed or unsupported by the model. */
export class ValidationError extends ContentHeroError {
  constructor(message = 'Invalid request', options?: ContentHeroErrorOptions) {
    super(message, options)
    this.name = 'ValidationError'
  }
}

/**
 * 409: what you tried to change has moved on. Ordered suggestion decisions may already have resolved earlier entries.
 *
 * `conflicts` is set when the server names each stale item with its current state (brand kit section writes send
 * `{ key, version, body }` per section); re-read, reapply your change, and send the new `expectedVersion`. Other
 * 409s carry their current state in `body`.
 */
export class ConflictError extends ContentHeroError {
  readonly conflicts?: Array<Record<string, unknown>>
  /** Current state of a suggestion refused during resolution. */
  readonly conflict?: { id: string; status: string; current?: unknown; currentVersion?: number }
  /** Set on a revision conflict (`code` is `revision_conflict`): the revision the edit was built on. */
  readonly expectedRevision?: number
  /** Set on a revision conflict: the revision the project is at now. Read the project again, redo the edit on it. */
  readonly currentRevision?: number
  /**
   * Set on a revision conflict: what the changes since touched that the edit also touches, by kind and ids, with the
   * revisions that touched it. Empty when the edit was refused without a comparison (a revision the project has not
   * reached, or a race that ended the retries).
   */
  readonly overlap?: RevisionOverlap[]
  /** The machine-readable cause, when the server named one: `revision_conflict`. */
  readonly code?: string

  constructor(
    message = 'Conflict',
    options?: ContentHeroErrorOptions & {
      conflicts?: Array<Record<string, unknown>>
      conflict?: ConflictError['conflict']
      code?: string
      expectedRevision?: number
      currentRevision?: number
      overlap?: RevisionOverlap[]
    },
  ) {
    super(message, options)
    this.name = 'ConflictError'
    this.conflicts = options?.conflicts
    this.conflict = options?.conflict
    this.code = options?.code
    this.expectedRevision = options?.expectedRevision
    this.currentRevision = options?.currentRevision
    this.overlap = options?.overlap
  }
}

/** One group of what an edit and the changes since it was built on both touched. */
export interface RevisionOverlap {
  /** What kind of thing: a clip, track, layer, slide, module, or a project setting such as `fps`. */
  kind: string
  /** Which ones, for a kind that has many; absent for a kind that is one thing per project. */
  ids?: string[]
  /** The revisions since that touched them. */
  revisions: number[]
}

/** 404: the referenced generation does not exist (or is not owned by this key). */
export class NotFoundError extends ContentHeroError {
  constructor(message = 'Not found', options?: ContentHeroErrorOptions) {
    super(message, options)
    this.name = 'NotFoundError'
  }
}

/** Why a request was refused for a limit (the `code` of every 402). */
export type LimitCode = 'insufficient_credits' | 'spend_cap_reached' | 'storage_full' | 'plan_limit'

/** A way out of a limit, ranked: what to show a person, and where it happens in the app. */
export interface LimitAction {
  id: 'upgrade' | 'auto_top_up' | 'top_up' | 'update_payment_method' | 'raise_cap' | 'manage_storage' | 'request_limit'
  label: string
  url: string
}

/**
 * 402: a limit refused the request, and nothing ran or was charged. `message` is written for a person (relay it as
 * is), `actions` are the ways out in the order to offer them, and the numbers say how far off it was. Catch this for
 * every limit, or one of its four kinds below.
 */
export class LimitError extends ContentHeroError {
  readonly code: LimitCode
  readonly actions: LimitAction[]

  constructor(code: LimitCode, message: string, options?: ContentHeroErrorOptions & { actions?: LimitAction[] }) {
    super(message, options)
    this.name = 'LimitError'
    this.code = code
    this.actions = options?.actions ?? []
  }
}

interface CreditNumbers {
  /** Credits this needed. */
  needed?: number
  /** What could be spent (the balance less what is held for running work). */
  available?: number
  balance?: number
  held?: number
}

/** 402 `insufficient_credits`: not enough credits for this. */
export class InsufficientCreditsError extends LimitError {
  readonly needed?: number
  readonly available?: number
  readonly balance?: number
  readonly held?: number

  constructor(message = 'Insufficient credits', options?: ContentHeroErrorOptions & { actions?: LimitAction[] } & CreditNumbers) {
    super('insufficient_credits', message, options)
    this.name = 'InsufficientCreditsError'
    this.needed = options?.needed
    this.available = options?.available
    this.balance = options?.balance
    this.held = options?.held
  }
}

/** 402 `spend_cap_reached`: this would cross the account's monthly spend cap. Topping up does not pass it. */
export class SpendCapReachedError extends LimitError {
  readonly needed?: number
  readonly cap?: number
  readonly spent?: number
  /** When the cap resets (the start of next month, UTC). */
  readonly resetsAt?: string

  constructor(
    message = 'Monthly spend cap reached',
    options?: ContentHeroErrorOptions & { actions?: LimitAction[]; needed?: number; cap?: number; spent?: number; resetsAt?: string },
  ) {
    super('spend_cap_reached', message, options)
    this.name = 'SpendCapReachedError'
    this.needed = options?.needed
    this.cap = options?.cap
    this.spent = options?.spent
    this.resetsAt = options?.resetsAt
  }
}

/** 402 `storage_full`: the plan's storage is used up. */
export class StorageFullError extends LimitError {
  readonly fileBytes?: number
  readonly remainingBytes?: number

  constructor(message = 'Storage full', options?: ContentHeroErrorOptions & { actions?: LimitAction[]; fileBytes?: number; remainingBytes?: number }) {
    super('storage_full', message, options)
    this.name = 'StorageFullError'
    this.fileBytes = options?.fileBytes
    this.remainingBytes = options?.remainingBytes
  }
}

/** 402 `plan_limit`: a count the plan allows is reached (tracked accounts, connected accounts, brand kits). */
export class PlanLimitError extends LimitError {
  readonly feature?: string
  readonly current?: number
  readonly limit?: number
  /** The first plan that raises this limit; null at the top plan (the action is then `request_limit`). */
  readonly plan?: string | null

  constructor(
    message = 'Plan limit reached',
    options?: ContentHeroErrorOptions & { actions?: LimitAction[]; feature?: string; current?: number; limit?: number; plan?: string | null },
  ) {
    super('plan_limit', message, options)
    this.name = 'PlanLimitError'
    this.feature = options?.feature
    this.current = options?.current
    this.limit = options?.limit
    this.plan = options?.plan
  }
}

/** The limit error a 402 body describes, by its `code`; a plain error when the body is not a limit refusal. */
function limitErrorFrom(message: string, record: Record<string, unknown> | undefined, options: ContentHeroErrorOptions): ContentHeroError {
  const num = (k: string) => (typeof record?.[k] === 'number' ? (record[k] as number) : undefined)
  const str = (k: string) => (typeof record?.[k] === 'string' ? (record[k] as string) : undefined)
  const actions = Array.isArray(record?.actions) ? (record.actions as LimitAction[]) : []
  switch (record?.code) {
    case 'insufficient_credits':
      return new InsufficientCreditsError(message, { ...options, actions, needed: num('needed'), available: num('available'), balance: num('balance'), held: num('held') })
    case 'spend_cap_reached':
      return new SpendCapReachedError(message, { ...options, actions, needed: num('needed'), cap: num('cap'), spent: num('spent'), resetsAt: str('resetsAt') })
    case 'storage_full':
      return new StorageFullError(message, { ...options, actions, fileBytes: num('fileBytes'), remainingBytes: num('remainingBytes') })
    case 'plan_limit':
      return new PlanLimitError(message, {
        ...options,
        actions,
        feature: str('feature'),
        current: num('current'),
        limit: num('limit'),
        plan: typeof record?.plan === 'string' ? record.plan : null,
      })
    default:
      return new ContentHeroError(message, options)
  }
}

/**
 * 429: the API key exceeded its per-minute request limit. `retryAfter` is the
 * suggested wait in seconds when the API reports it, so callers can back off
 * before retrying.
 */
export class RateLimitError extends ContentHeroError {
  readonly retryAfter?: number

  constructor(
    message = 'Rate limit exceeded',
    options?: ContentHeroErrorOptions & { retryAfter?: number },
  ) {
    super(message, options)
    this.name = 'RateLimitError'
    this.retryAfter = options?.retryAfter
  }
}

/**
 * 503: the service could not do its part right now, most often because it could not CHECK the caller's identity
 * (its database or auth server was unavailable). Nothing about the request or the key was judged wrong, so the
 * correct response is to retry the same call shortly, never to replace the key. `retryAfter` is the suggested
 * wait in seconds when the API reports it.
 */
export class ServiceUnavailableError extends ContentHeroError {
  readonly retryAfter?: number

  constructor(
    message = 'The service is temporarily unavailable',
    options?: ContentHeroErrorOptions & { retryAfter?: number },
  ) {
    super(message, options)
    this.name = 'ServiceUnavailableError'
    this.retryAfter = options?.retryAfter
  }
}

/**
 * Thrown by `generateAndWait` when the generation reaches a terminal `failed`
 * state. `outputId` lets the caller re-fetch the record for the error detail.
 */
export class GenerationFailedError extends ContentHeroError {
  readonly outputId: string
  /** The failed generation as the wait last read it, when a wait threw this. */
  readonly generation?: Generation

  constructor(outputId: string, message = 'Generation failed', options?: ContentHeroErrorOptions & { generation?: Generation }) {
    super(message, options)
    this.name = 'GenerationFailedError'
    this.outputId = outputId
    this.generation = options?.generation
  }
}

/**
 * What the call that started a job returned to follow it by, beside its full id: its short id (which `getStatus`
 * follows with no kind) and its page in the app. Carried by the errors a still-running job ends a wait with, so the
 * answer to "it is still going" names the job as the start did.
 */
export interface SubmittedJob {
  shortId?: string | null
  appUrl?: string | null
}

/**
 * Thrown by `generateAndWait` (and the other waits) when the job does not reach a terminal state before the
 * configured timeout. The job may still complete server-side; `outputId` (with `shortId` and `appUrl` when the start
 * returned them) lets the caller keep waiting with `getStatus`.
 */
export class GenerationTimeoutError extends ContentHeroError {
  readonly outputId: string
  /** The job's short id, when the call that started it returned one. */
  readonly shortId?: string
  /** The job's page in the app, when known. */
  readonly appUrl?: string
  /**
   * The generation as last read before the deadline: what has landed so far, so a caller can show progress and
   * hand back without reading it again. Absent when no read finished in time (or for an export).
   */
  readonly lastStatus?: Generation

  constructor(outputId: string, message = 'Timed out waiting for generation to finish', lastStatus?: Generation, job: SubmittedJob = {}) {
    super(message)
    this.name = 'GenerationTimeoutError'
    this.outputId = outputId
    this.lastStatus = lastStatus
    this.shortId = job.shortId ?? lastStatus?.shortId ?? undefined
    this.appUrl = job.appUrl ?? lastStatus?.appUrl ?? undefined
  }
}

/**
 * A generation was SUBMITTED (accepted, running, and charged) but the client could not
 * follow it to a terminal state: a poll returned a transient error, the network dropped,
 * the process lost connectivity.
 *
 * The distinction that matters: this is NOT a failed generation. Discarding the outputId
 * here turns a recoverable blip into a lost job, and the caller's natural response is to
 * retry, which submits a SECOND generation and charges for it again. The id lets the
 * caller resume with `getStatus` instead.
 */
export class GenerationInterruptedError extends ContentHeroError {
  readonly outputId: string
  /** The job's short id, when the call that started it returned one. */
  readonly shortId?: string
  /** The job's page in the app, when known. */
  readonly appUrl?: string

  /** What actually went wrong while polling, kept for diagnosis. */
  readonly reason: unknown

  constructor(outputId: string, reason: unknown, message?: string, job: SubmittedJob = {}) {
    super(
      message ??
        `Submitted, but polling was interrupted: ${reason instanceof Error ? reason.message : String(reason)}. ` +
          `The generation may still be running; poll outputId ${job.shortId ?? outputId}.`,
    )
    this.name = 'GenerationInterruptedError'
    this.outputId = outputId
    this.shortId = job.shortId ?? undefined
    this.appUrl = job.appUrl ?? undefined
    this.reason = reason
  }
}

/**
 * The outputId of a generation that is still RUNNING despite the error, so the caller
 * can resume rather than resubmit. Undefined when the error is terminal (the generation
 * genuinely failed) or unrelated to a submitted job.
 */
export function pendingOutputId(err: unknown): string | undefined {
  return pendingJob(err)?.outputId
}

/**
 * The job that is still RUNNING despite the error, as the call that started it named it: its full id, and its short
 * id and app link when the start returned them. Undefined exactly when `pendingOutputId` is.
 */
export function pendingJob(err: unknown): { outputId: string; shortId?: string; appUrl?: string } | undefined {
  if (err instanceof GenerationFailedError) return undefined
  if (err instanceof GenerationTimeoutError || err instanceof GenerationInterruptedError) {
    return { outputId: err.outputId, ...(err.shortId ? { shortId: err.shortId } : {}), ...(err.appUrl ? { appUrl: err.appUrl } : {}) }
  }
  return undefined
}

/** What a response said about itself beyond its status and body. */
export interface ResponseMeta {
  /** The `x-vercel-id` response header. */
  requestId?: string
  /** The body did not parse as JSON: the HTML error page a crashed route serves, or a proxy's plain text. */
  nonJson?: boolean
}

/**
 * Map an HTTP status + parsed body onto the right typed error.
 *
 * The message is the server's own when the body carries one. A body that is not JSON (the HTML page a crashed route
 * serves, a proxy's plain text) is never the message, since a page of markup says nothing a caller can act on. That
 * response, and one with no message of its own, says so in one sentence (approved message 15, 2026-10-05): the status,
 * and the request id that finds the request in the server's logs. The page itself stays on `body`.
 */
export function errorFromResponse(status: number, body: unknown, meta: ResponseMeta = {}): ContentHeroError {
  const record = (body && typeof body === 'object' ? (body as Record<string, unknown>) : undefined)
  const served = (record && typeof record.error === 'string' && record.error) || (!meta.nonJson && typeof body === 'string' && body)
  const message =
    served ||
    `ContentHero returned HTTP ${status} with no readable error.${meta.requestId ? ` Request id ${meta.requestId}.` : ''}`
  const options: ContentHeroErrorOptions = { status, body, requestId: meta.requestId }

  switch (status) {
    case 400:
      return new ValidationError(message, options)
    case 401:
      return new AuthenticationError(message, options)
    case 402:
      return limitErrorFrom(message, record, options)
    case 403:
      return new PermissionError(message, options)
    case 404:
      return new NotFoundError(message, options)
    case 409:
      return new ConflictError(message, {
        ...options,
        code: typeof record?.code === 'string' ? record.code : undefined,
        conflict: record?.code === 'brand_kit_suggestion_conflict' ? record.conflict as ConflictError['conflict'] : undefined,
        conflicts: Array.isArray(record?.conflicts) ? (record.conflicts as Array<Record<string, unknown>>) : undefined,
        ...(record?.code === 'revision_conflict'
          ? {
              code: 'revision_conflict',
              expectedRevision: typeof record.expectedRevision === 'number' ? record.expectedRevision : undefined,
              currentRevision: typeof record.currentRevision === 'number' ? record.currentRevision : undefined,
              overlap: Array.isArray(record.overlap) ? (record.overlap as RevisionOverlap[]) : undefined,
            }
          : {}),
      })
    case 429:
      return new RateLimitError(message, {
        ...options,
        retryAfter: typeof record?.retryAfter === 'number' ? record.retryAfter : undefined,
      })
    case 503:
      return new ServiceUnavailableError(message, {
        ...options,
        retryAfter: typeof record?.retryAfter === 'number' ? record.retryAfter : undefined,
      })
    default:
      return new ContentHeroError(message, options)
  }
}
