import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ContentHero } from './client.js'
import {
  AuthenticationError,
  ContentHeroError,
  InsufficientCreditsError,
  LimitError,
  PlanLimitError,
  SpendCapReachedError,
  StorageFullError,
  ValidationError,
  GenerationFailedError,
  GenerationTimeoutError,
  GenerationInterruptedError,
  pendingOutputId,
  pendingJob,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from './errors.js'
import type { FetchLike } from './client.js'
import type { ListProjectsInput, OutputLayer } from './types.js'
import { LIST_SORTS, MEDIA_LIST_SOURCES, MEDIA_STOCK_COLLECTIONS, MEDIA_STOCK_ORIENTATIONS } from './types.js'

/** Build a fetch stub that replays a queue of [status, body] responses and records calls. */
function stubFetch(
  responses: Array<{ status: number; body: unknown }>,
): { fetch: FetchLike; calls: Array<{ url: string; init?: RequestInit }> } {
  const calls: Array<{ url: string; init?: RequestInit }> = []
  let i = 0
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, init })
    const next = responses[Math.min(i, responses.length - 1)]
    i++
    return new Response(JSON.stringify(next.body), {
      status: next.status,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  return { fetch, calls }
}

/**
 * A generation as the status route answers for it: `waitForGeneration` (behind every generate and import wait) reads
 * `GET /api/v1/status/{id}?kind=output`, whose `detail` is the generation and whose `state` is its `status`
 * (`settled` or `failed` ends the wait; `applying` does not).
 */
function asStatus(gen: { outputId: string; status: string; error?: string | null; appUrl?: string }) {
  return { kind: 'output', id: gen.outputId, state: gen.status, reason: gen.error ?? null, appUrl: gen.appUrl ?? null, progress: null, detail: gen }
}

test('constructor requires an api key', () => {
  assert.throws(() => new ContentHero({ apiKey: undefined, fetch: (async () => new Response()) as FetchLike }))
})

test('constructor refuses both an api key and an access token', () => {
  assert.throws(
    () => new ContentHero({ apiKey: 'ch_live_test', accessToken: 'tok', fetch: (async () => new Response()) as FetchLike }),
    /either/,
  )
})

test('an access token is sent as the bearer, and the environment key is ignored beside it', async () => {
  const previous = process.env.CONTENTHERO_API_KEY
  process.env.CONTENTHERO_API_KEY = 'ch_live_from_env'
  try {
    const { fetch, calls } = stubFetch([{ status: 200, body: { models: [] } }])
    const client = new ContentHero({ accessToken: 'oauth-token', fetch, baseUrl: 'https://example.test' })
    await client.listModels().catch(() => undefined)
    const headers = calls[0]?.init?.headers as Record<string, string>
    assert.equal(headers.Authorization, 'Bearer oauth-token')
  } finally {
    if (previous === undefined) delete process.env.CONTENTHERO_API_KEY
    else process.env.CONTENTHERO_API_KEY = previous
  }
})

test('generate posts to the right path with bearer auth', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { outputId: 'abc', status: 'processing', creditsEstimate: 4 } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test/' })
  const result = await client.generate({ modelId: 'nano-banana-2', prompt: 'a cat' })

  assert.equal(result.outputId, 'abc')
  assert.equal(result.status, 'processing')
  assert.equal(result.creditsEstimate, 4)
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/studio/generate')
  assert.equal(calls[0]?.init?.method, 'POST')
  const headers = calls[0]?.init?.headers as Record<string, string>
  assert.equal(headers.Authorization, 'Bearer ch_live_test')
})

test('402 maps each limit refusal to its typed error, with the message, numbers and ranked actions', async () => {
  const actions = [{ id: 'auto_top_up', label: 'Turn on auto top-up', url: 'https://app.contenthero.ai/billing#auto-topup' }]
  const { fetch } = stubFetch([
    { status: 402, body: { code: 'insufficient_credits', error: "You don't have enough credits for this one.", needed: 10, available: 2, balance: 2, held: 0, actions } },
    { status: 402, body: { code: 'spend_cap_reached', error: "You've reached your monthly spend cap.", needed: 10, cap: 500, spent: 495, resetsAt: '2026-11-01T00:00:00Z', actions: [] } },
    { status: 402, body: { code: 'storage_full', error: "You've run out of storage.", fileBytes: 10, remainingBytes: 1, actions: [] } },
    { status: 402, body: { code: 'plan_limit', error: 'Having more than 1 brand kit is part of the Hero plan.', feature: 'brand_kits', current: 1, limit: 1, plan: 'hero', actions: [] } },
    { status: 402, body: { error: 'Payment required' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  const call = () => client.generate({ modelId: 'veo-3', prompt: 'x' })

  await assert.rejects(call, (err: unknown) => {
    assert.ok(err instanceof InsufficientCreditsError && err instanceof LimitError)
    assert.equal(err.code, 'insufficient_credits')
    assert.equal(err.message, "You don't have enough credits for this one.")
    assert.equal(err.needed, 10)
    assert.equal(err.available, 2)
    assert.deepEqual(err.actions, actions)
    return true
  })
  await assert.rejects(call, (err: unknown) => err instanceof SpendCapReachedError && err.cap === 500 && err.spent === 495)
  await assert.rejects(call, (err: unknown) => err instanceof StorageFullError && err.remainingBytes === 1)
  await assert.rejects(call, (err: unknown) => err instanceof PlanLimitError && err.plan === 'hero' && err.limit === 1)
  // A 402 that is not a limit refusal is a plain error, never mistaken for one.
  await assert.rejects(call, (err: unknown) => err instanceof ContentHeroError && !(err instanceof LimitError))
})

test('401 maps to AuthenticationError, 400 to ValidationError', async () => {
  const auth = new ContentHero({ apiKey: 'bad', fetch: stubFetch([{ status: 401, body: { error: 'Invalid API key' } }]).fetch })
  await assert.rejects(() => auth.getAccount(), (e: unknown) => e instanceof AuthenticationError)

  const bad = new ContentHero({ apiKey: 'ch_live_test', fetch: stubFetch([{ status: 400, body: { error: 'unknown model' } }]).fetch })
  await assert.rejects(() => bad.generate({ modelId: 'nope' }), (e: unknown) => e instanceof ValidationError)
})

test('503 maps to ServiceUnavailableError, never to AuthenticationError', async () => {
  // A lookup that could not run is not a bad key: the API answers 503, and a caller must retry, not replace the key.
  const ch = new ContentHero({
    apiKey: 'ch_live_test',
    fetch: stubFetch([{ status: 503, body: { error: 'Authentication is temporarily unavailable. Try again in a few seconds.' } }]).fetch,
  })
  const err = await ch.getAccount().then(() => null, (e: unknown) => e)
  assert.ok(err instanceof ServiceUnavailableError)
  assert.ok(!(err instanceof AuthenticationError))
  assert.equal((err as ServiceUnavailableError).status, 503)
})

/** One raw response, as the platform sends it when no route handler answered: a page, with Vercel's request id. */
function rawFetch(status: number, text: string, headers: Record<string, string>): FetchLike {
  return async () => new Response(text, { status, headers })
}

const VERCEL_ID = 'iad1::iad1::k7xmp-1759600000000-0f3a9c2b1d4e'
const ERROR_PAGE = '<!DOCTYPE html><html><head><title>500: Internal Server Error</title></head><body><h1>500</h1></body></html>'

/**
 * A crashed route answers with Next's HTML error page, and that page used to become the error message whole. The
 * message names the status and the request id instead, the page stays on `body`, and the status still picks the type.
 * Break-verified with the two tests below: not flagging an unparsable body turns this and the third red (the page is
 * the message again), dropping the header read turns all three red, and not keeping `requestId` on the error turns
 * this and the second red.
 */
test('a non-JSON error body becomes its status and request id, never the page itself', async () => {
  const ch = new ContentHero({ apiKey: 'ch_live_test', fetch: rawFetch(500, ERROR_PAGE, { 'Content-Type': 'text/html', 'x-vercel-id': VERCEL_ID }) })
  const err = await ch.getAccount().then(() => null, (e: unknown) => e)
  assert.ok(err instanceof ContentHeroError)
  assert.equal(err.message, `ContentHero returned HTTP 500 with no readable error. Request id ${VERCEL_ID}.`)
  assert.equal(err.requestId, VERCEL_ID)
  assert.equal(err.status, 500)
  assert.equal(err.body, ERROR_PAGE)

  const busy = new ContentHero({ apiKey: 'ch_live_test', fetch: rawFetch(503, 'Service Unavailable', { 'Content-Type': 'text/plain', 'x-vercel-id': VERCEL_ID }) })
  const unavailable = await busy.getAccount().then(() => null, (e: unknown) => e)
  assert.ok(unavailable instanceof ServiceUnavailableError)
  assert.equal(unavailable.message, `ContentHero returned HTTP 503 with no readable error. Request id ${VERCEL_ID}.`)
})

test('a JSON error keeps the server message and still carries the request id', async () => {
  const ch = new ContentHero({
    apiKey: 'ch_live_test',
    fetch: rawFetch(400, JSON.stringify({ error: 'unknown model' }), { 'Content-Type': 'application/json', 'x-vercel-id': VERCEL_ID }),
  })
  const err = await ch.generate({ modelId: 'nope' }).then(() => null, (e: unknown) => e)
  assert.ok(err instanceof ValidationError)
  assert.equal(err.message, 'unknown model')
  assert.equal(err.requestId, VERCEL_ID)
})

test('without a request id the message says only the status', async () => {
  const ch = new ContentHero({ apiKey: 'ch_live_test', fetch: rawFetch(502, '<html>Bad Gateway</html>', { 'Content-Type': 'text/html' }) })
  const err = await ch.getAccount().then(() => null, (e: unknown) => e)
  assert.ok(err instanceof ContentHeroError)
  assert.equal(err.message, 'ContentHero returned HTTP 502 with no readable error.')
  assert.equal(err.requestId, undefined)

  const empty = new ContentHero({ apiKey: 'ch_live_test', fetch: rawFetch(500, '', { 'x-vercel-id': VERCEL_ID }) })
  const blank = await empty.getAccount().then(() => null, (e: unknown) => e)
  assert.ok(blank instanceof ContentHeroError)
  assert.equal(blank.message, `ContentHero returned HTTP 500 with no readable error. Request id ${VERCEL_ID}.`)
})

test('getAccount reads your own account', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { balance: 1234, tier: 'legend', autoTopupEnabled: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const account = await client.getAccount()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/account')
  assert.deepEqual(account, { balance: 1234, tier: 'legend', autoTopupEnabled: true })
})

test('updateAccount patches only the fields passed, null included, and returns the account', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { balance: 10, spendCap: { limit: 25000, remaining: 24000, resetsAt: '2026-10-01T00:00:00Z' } } },
    { status: 200, body: { balance: 10, spendCap: null } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const set = await client.updateAccount({ spendCap: 25000 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/account')
  assert.equal(calls[0]?.init?.method, 'PATCH')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { spendCap: 25000 })
  assert.equal(set.spendCap?.limit, 25000)
  await client.updateAccount({ spendCap: null })
  assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { spendCap: null })
})

test('transcribe posts the audio URL and returns the transcript', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { outputId: 'tr1', transcript: 'hello there', language: 'en', wordCount: 2, durationSeconds: 1.5 } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await client.transcribe({ audioUrl: 'https://cdn/clip.mp3', languageCode: 'en' })

  assert.equal(result.transcript, 'hello there')
  assert.equal(result.wordCount, 2)
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/studio/transcribe')
  assert.equal(calls[0]?.init?.method, 'POST')
})

test('transcribe names a tracked post (and a carousel slide), and a long one answers running', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { contentId: 'c1', slide: 2, status: 'running', charge: { credits: 0, held: 4, state: 'pending', balanceAfter: null } } },
    { status: 200, body: { contentId: 'c1', slide: 2, status: 'completed', transcript: 'hi there', language: 'en', wordCount: 2, durationSeconds: 3 } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const running = await client.transcribe({ contentId: 'c1', slide: 2 })
  assert.equal(running.status, 'running')
  const done = await client.transcribe({ contentId: 'c1', slide: 2 })
  assert.equal(done.status === 'completed' && done.transcript, 'hi there')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/studio/transcribe')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { contentId: 'c1', slide: 2 })
})

test('estimateTranscribeCost prices a post on the transcribe route', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { getCost: true, creditsEstimate: 5, contentId: 'c1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const est = await client.estimateTranscribeCost({ contentId: 'c1' })
  assert.equal(est.creditsEstimate, 5)
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { contentId: 'c1', getCost: true })
})

test('estimateTranscribeCost prices an audio file on the transcribe route', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { getCost: true, creditsEstimate: 3, audioUrl: 'https://cdn/a.mp3', durationSeconds: 61 } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const est = await client.estimateTranscribeCost({ audioUrl: 'https://cdn/a.mp3' })
  assert.equal(est.creditsEstimate, 3)
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { audioUrl: 'https://cdn/a.mp3', getCost: true })
})

test('transcribe reads a public video page by its link, and prices it on the same route', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { getCost: true, creditsEstimate: 4, videoUrl: 'https://youtu.be/x', platform: 'youtube' } },
    { status: 200, body: { videoUrl: 'https://youtu.be/x', platform: 'youtube', title: 'T', status: 'completed', transcript: 'words', charge: null } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const est = await client.estimateTranscribeCost({ videoUrl: 'https://youtu.be/x' })
  assert.equal(est.creditsEstimate, 4)
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { videoUrl: 'https://youtu.be/x', getCost: true })
  const done = await client.transcribe({ videoUrl: 'https://youtu.be/x' })
  assert.equal(done.transcript, 'words')
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/studio/transcribe')
  assert.deepEqual(JSON.parse(calls[1]?.init?.body as string), { videoUrl: 'https://youtu.be/x' })
})

test('download reads the save links an id names; 404 and 409 throw their typed errors', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { files: [{ mediaId: 'Abc12345-1', name: 'cat-1', url: 'https://app.test/api/media/k1?download=cat-1' }, { mediaId: 'Abc12345-2', name: 'cat-2', url: 'https://app.test/api/media/k2?download=cat-2' }] } },
    { status: 404, body: { error: "Nothing of yours is named 'nope'." } },
    { status: 409, body: { error: 'This export is rendering, not finished: follow it with get_export, then download it.' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const { files } = await client.download('Abc 12345')
  assert.equal(files.length, 2)
  assert.equal(files[1].name, 'cat-2')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/download/Abc%2012345')
  assert.equal(calls[0]?.init?.method, 'GET')
  await assert.rejects(client.download('nope'), NotFoundError)
  await assert.rejects(client.download('exp1'), ConflictError)
})

test('listAvatars returns the { avatars, nextCursor } page', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { avatars: [{ id: 'av1', name: 'A', imageUrl: null, defaultVoiceId: 'v1', isDefault: true, status: 'completed' }], nextCursor: null } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const { avatars } = await client.listAvatars()
  assert.equal(avatars.length, 1)
  assert.equal(avatars[0].id, 'av1')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/avatars')
})

test('getVoice requests the voice path and returns detail', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { voiceId: 'v1', name: 'Voice', provider: 'elevenlabs', isFavorited: false, previewUrl: null, lastUsedAt: null, accent: 'en-american', language: 'en', gender: null, age: null, description: null, useCase: null } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const voice = await client.getVoice('v1')
  assert.equal(voice.accent, 'en-american')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/voices/v1')
})

test('listBrandKits returns the { brandKits, nextCursor } page and getBrandKit hits the id path', async () => {
  const list = stubFetch([{ status: 200, body: { brandKits: [{ id: 'bk1', name: 'CH', isDefault: true, isActive: true, isFavorited: false, isArchived: false, createdAt: 't' }], nextCursor: null } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: list.fetch, baseUrl: 'https://example.test' })
  const { brandKits } = await c1.listBrandKits()
  assert.equal(brandKits[0].id, 'bk1')
  assert.equal(list.calls[0]?.url, 'https://example.test/api/v1/brand-kits')

  const get = stubFetch([{ status: 200, body: { id: 'bk1', name: 'CH', sections: [], brandAccounts: [], inspirationAccounts: [], knowledge: [] } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: get.fetch, baseUrl: 'https://example.test' })
  const kit = await c2.getBrandKit('bk1')
  assert.equal(kit.id, 'bk1')
  assert.equal(get.calls[0]?.url, 'https://example.test/api/v1/brand-kits/bk1')
})

test('getBrandKit reads three ways on one path, and updateBrandKit carries section writes', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { id: 'bk1', name: 'CH', sections: [{ key: 'about', charCount: 12, outline: ['Who We Are'] }] } },
    { status: 200, body: { id: 'bk1', name: 'CH', sections: [] } },
    { status: 200, body: { id: 'bk1', name: 'CH', sections: [] } },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })

  assert.deepEqual((await c.getBrandKit('bk1', { detail: 'summary' })).sections[0]?.outline, ['Who We Are'])
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/brand-kits/bk1?detail=summary')

  await c.getBrandKit('bk1', { tabs: ['voice'], roles: ['voice_and_tone', 'writing_style'], keys: [], history: true })
  // Lists are comma-joined; an empty list is left off rather than sent as an empty filter.
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/brand-kits/bk1?roles=voice_and_tone%2Cwriting_style&tabs=voice&history=true')

  await c.updateBrandKit('bk1', {
    sections: [{ key: 'about', body: '## Who We Are', expectedVersion: 1 }, { key: 'offer', revertTo: 2 }, { sectionName: 'Hooks', tab: 'voice' }],
  })
  assert.equal(calls[2]?.init?.method, 'PATCH')
  assert.deepEqual(JSON.parse(calls[2]?.init?.body as string), {
    sections: [{ key: 'about', body: '## Who We Are', expectedVersion: 1 }, { key: 'offer', revertTo: 2 }, { sectionName: 'Hooks', tab: 'voice' }],
  })
})

test('a 409 is a ConflictError carrying each stale section', async () => {
  const { fetch } = stubFetch([
    { status: 409, body: { error: 'stale', conflicts: [{ key: 'about', version: 4, body: 'current' }] } },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await assert.rejects(c.updateBrandKit('bk1', { sections: [{ key: 'about', body: 'x', expectedVersion: 3 }] }), (err: unknown) => {
    assert.ok(err instanceof ConflictError)
    assert.deepEqual(err.conflicts, [{ key: 'about', version: 4, body: 'current' }])
    return true
  })
})

test('a revision conflict surfaces the current revision and the overlap, and is never retried', async () => {
  const body = {
    error: 'The project moved on. Nothing was written.',
    code: 'revision_conflict',
    expectedRevision: 3,
    currentRevision: 7,
    overlap: [{ kind: 'clip', ids: ['c1'], revisions: [5, 6] }],
  }
  const { fetch, calls } = stubFetch([{ status: 409, body }, { status: 200, body: { project: { id: 'p1' } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await assert.rejects(client.updateProject('p1', { fps: 30, expectedRevision: 3 }), (err: unknown) => {
    assert.ok(err instanceof ConflictError)
    assert.equal(err.code, 'revision_conflict')
    assert.equal(err.expectedRevision, 3)
    assert.equal(err.currentRevision, 7)
    assert.deepEqual(err.overlap, [{ kind: 'clip', ids: ['c1'], revisions: [5, 6] }])
    return true
  })
  // A real overlap is the caller's to resolve: one request went out, and the queued success was never reached.
  assert.equal(calls.length, 1)
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), { fps: 30, expectedRevision: 3 })
})

test('listMedia builds the query string and getMedia encodes the token', async () => {
  const list = stubFetch([{ status: 200, body: { media: [{ id: 'o1', kind: 'image', model: 'nb2', prompt: null, status: 'completed', createdAt: 't', variant: 0, url: null, generationSize: 1, isFavorited: false }], nextCursor: null } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: list.fetch, baseUrl: 'https://example.test' })
  const page = await c1.listMedia({ contentType: 'image', limit: 5 })
  assert.equal(page.media[0]?.id, 'o1')
  assert.equal(list.calls[0]?.url, 'https://example.test/api/v1/media?contentType=image&limit=5')

  const get = stubFetch([{ status: 200, body: { id: 'o1', type: 'image', model: 'nb2', prompt: null, status: 'completed', createdAt: 't', variant: 1, url: null, generationSize: 2, isFavorited: false, script: null, aspectRatio: null, resolution: null, duration: null, creditsUsed: null, variations: [], selectedVariation: 2, thumbnailUrl: null } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: get.fetch, baseUrl: 'https://example.test' })
  const item = await c2.getMedia('abcd1234-2')
  assert.equal(item.selectedVariation, 2)
  assert.equal(get.calls[0]?.url, 'https://example.test/api/v1/media/abcd1234-2')
})

test('getMediaBatch POSTs the items to /api/v1/media/batch', async () => {
  const batch = stubFetch([
    {
      status: 200,
      body: {
        items: [
          { ok: true, input: { mediaId: 'abcd1234' }, url: 'https://cdn/1.png', imageUrl: 'https://cdn/1.png', kind: 'image', model: 'nb2', prompt: null, mediaId: 'abcd1234-1', otherMediaIds: ['abcd1234-2'] },
          { ok: true, input: { url: 'https://cdn/x.png' }, url: 'https://cdn/x.png', imageUrl: 'https://cdn/x.png', kind: 'image', model: null, prompt: null, mediaId: null, otherMediaIds: [] },
        ],
      },
    },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch: batch.fetch, baseUrl: 'https://example.test' })
  const items = [{ mediaId: 'abcd1234' }, { url: 'https://cdn/x.png' }]
  const res = await c.getMediaBatch(items)
  assert.equal(res.items.length, 2)
  assert.equal(res.items[0].mediaId, 'abcd1234-1')
  assert.deepEqual(res.items[0].otherMediaIds, ['abcd1234-2'])
  assert.equal(batch.calls[0]?.url, 'https://example.test/api/v1/media/batch')
  assert.equal(batch.calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(String(batch.calls[0]?.init?.body)), { items })
})

test('generateAndWait polls until completed', async () => {
  const { fetch } = stubFetch([
    { status: 202, body: { outputId: 'gen1', status: 'processing' } },
    { status: 200, body: asStatus({ outputId: 'gen1', status: 'processing', contentType: 'image', modelId: 'nano-banana-2', outputs: [], error: null, createdAt: 't', completedAt: null }) },
    { status: 200, body: asStatus({ outputId: 'gen1', status: 'settled', contentType: 'image', modelId: 'nano-banana-2', outputs: [{ mediaId: 'Gen00001', status: 'succeeded', url: 'https://cdn/x.png', appUrl: 'https://app/media/Gen00001' }], error: null, createdAt: 't', completedAt: 't2' }) },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  const gen = await client.generateAndWait({ modelId: 'nano-banana-2', prompt: 'a cat' }, { pollIntervalMs: 1 })
  assert.equal(gen.status, 'settled')
  assert.deepEqual(gen.outputs.map((o) => o.url), ['https://cdn/x.png'])
})

test('a layer separation output carries its place on the output', async () => {
  const layer: OutputLayer = { z: 1, name: 'part', size: { width: 4, height: 4 }, box: { x: 1, y: 2, width: 3, height: 4 } }
  const { fetch } = stubFetch([
    { status: 200, body: { outputId: 'gen9', status: 'settled', contentType: 'image', modelId: 'm', outputs: [{ mediaId: 'Gen00009-2', status: 'succeeded', url: 'https://cdn/y.png', appUrl: 'https://app/media/Gen00009-2', layer }], error: null, createdAt: 't', completedAt: 't2' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  const gen = await client.getGeneration('gen9')
  assert.deepEqual(gen.outputs[0]?.layer, layer)
})

test('generateAndWait throws GenerationFailedError on a failed terminal state', async () => {
  const { fetch } = stubFetch([
    { status: 202, body: { outputId: 'gen2', status: 'processing' } },
    { status: 200, body: asStatus({ outputId: 'gen2', status: 'failed', contentType: 'video', modelId: 'veo-3', outputs: [], error: 'provider error', createdAt: 't', completedAt: 't2' }) },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  await assert.rejects(
    () => client.generateAndWait({ modelId: 'veo-3', prompt: 'x' }, { pollIntervalMs: 1 }),
    (err: unknown) => err instanceof GenerationFailedError && err.outputId === 'gen2',
  )
})

test('generateAndWait throws GenerationTimeoutError past the deadline', async () => {
  const { fetch } = stubFetch([
    { status: 202, body: { outputId: 'gen3', status: 'processing' } },
    { status: 200, body: asStatus({ outputId: 'gen3', status: 'processing', contentType: 'video', modelId: 'veo-3', outputs: [], error: null, createdAt: 't', completedAt: null }) },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  await assert.rejects(
    () => client.generateAndWait({ modelId: 'veo-3', prompt: 'x' }, { pollIntervalMs: 1, timeoutMs: 0 }),
    (err: unknown) => err instanceof GenerationTimeoutError,
  )
})

test('import waits for the import job and returns the new item', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { outputId: 'imp1', status: 'processing', shortId: 'Imp00001', appUrl: 'https://app/media/Imp00001', url: null, alreadyExisted: false } },
    { status: 200, body: asStatus({ outputId: 'imp1', appUrl: 'https://app/media/Imp00001', status: 'processing', contentType: 'image', modelId: 'import', outputs: [], error: null, createdAt: 't', completedAt: null }) },
    { status: 200, body: asStatus({ outputId: 'imp1', appUrl: 'https://app/media/Imp00001', status: 'settled', contentType: 'video', modelId: 'import', outputs: [{ mediaId: 'Imp00001', status: 'succeeded', url: 'https://cdn/a.mp4', appUrl: 'https://app/media/Imp00001' }], error: null, createdAt: 't', completedAt: 't2' }) },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  const m = await client.import({ url: 'https://example.com/a.mp4' }, { pollIntervalMs: 1 })
  assert.deepEqual(m, { outputId: 'imp1', url: 'https://cdn/a.mp4', appUrl: 'https://app/media/Imp00001', shortId: 'Imp00001', alreadyExisted: false, contentType: 'video' })
  assert.ok(calls[0].url.endsWith('/api/v1/media/imports'))
  assert.ok(calls[1].url.endsWith('/api/v1/status/imp1?kind=output'))
})

test('import: a finished import names the file it brought in, by the file\'s own ids, not the import\'s handle', async () => {
  const { fetch } = stubFetch([
    { status: 202, body: { outputId: 'imp4', status: 'processing', shortId: 'Imp00004', appUrl: 'https://app/media/Imp00004', url: null, alreadyExisted: false } },
    { status: 200, body: asStatus({ outputId: 'file4', shortId: 'F1le0004', appUrl: 'https://app/media/F1le0004', status: 'settled', contentType: 'audio', modelId: null, outputs: [{ mediaId: 'F1le0004', status: 'completed', url: 'https://cdn/a.mp3', appUrl: 'https://app/media/F1le0004' }], error: null, createdAt: 't', completedAt: 't2' }) },
  ])
  const m = await new ContentHero({ apiKey: 'ch_live_test', fetch }).import({ url: 'https://example.com/a.mp3' }, { pollIntervalMs: 1 })
  assert.deepEqual(m, { outputId: 'file4', url: 'https://cdn/a.mp3', appUrl: 'https://app/media/F1le0004', shortId: 'F1le0004', alreadyExisted: false, contentType: 'audio' })
})

test('import: an import whose bytes were already there settles and names the item holding them', async () => {
  const dup = { outputId: 'old1', shortId: 'Old00001', appUrl: 'https://app/media/Old00001', url: 'https://cdn/old.png', objectName: 'u/old.png', role: 'original', ownedBy: 'studio_outputs' }
  const { fetch } = stubFetch([
    { status: 202, body: { outputId: 'imp2', status: 'processing', shortId: 'Imp00002', appUrl: 'https://app/media/Imp00002', url: null, alreadyExisted: false } },
    { status: 200, body: asStatus({ outputId: 'imp2', appUrl: 'https://app/media/Imp00002', status: 'settled', contentType: 'image', modelId: 'import', outputs: [], error: null, alreadyExisted: dup, createdAt: 't', completedAt: null }) },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch })
  const m = await client.import({ url: 'https://example.com/old.png' }, { pollIntervalMs: 1 })
  assert.deepEqual(m, {
    outputId: 'old1', url: 'https://cdn/old.png', appUrl: 'https://app/media/Old00001', shortId: 'Old00001', alreadyExisted: true,
    existing: { objectName: 'u/old.png', role: 'original', ownedBy: 'studio_outputs' },
  })
})

test('import: a refused url fails, and an unfinished one times out carrying its outputId', async () => {
  const started = { status: 202, body: { outputId: 'imp3', status: 'processing', shortId: 'Imp00003', appUrl: 'a', url: null, alreadyExisted: false } }
  const failed = stubFetch([started, { status: 200, body: asStatus({ outputId: 'imp3', status: 'failed', contentType: 'image', modelId: 'import', outputs: [], error: 'Import failed: not a public address', createdAt: 't', completedAt: 't2' }) }])
  await assert.rejects(
    () => new ContentHero({ apiKey: 'ch_live_test', fetch: failed.fetch }).import({ url: 'https://x' }, { pollIntervalMs: 1 }),
    (err: unknown) => err instanceof GenerationFailedError && /public address/.test(err.message),
  )
  const slow = stubFetch([started, { status: 200, body: asStatus({ outputId: 'imp3', status: 'processing', contentType: 'image', modelId: 'import', outputs: [], error: null, createdAt: 't', completedAt: null }) }])
  await assert.rejects(
    () => new ContentHero({ apiKey: 'ch_live_test', fetch: slow.fetch }).import({ url: 'https://x' }, { pollIntervalMs: 1, timeoutMs: 0 }),
    (err: unknown) => err instanceof GenerationTimeoutError && err.outputId === 'imp3',
  )
})

test('import returns an older server\'s finished answer as is', async () => {
  const finished = { outputId: 'imp4', url: 'https://cdn/b.png', appUrl: 'a', shortId: 'Imp00004', alreadyExisted: false, contentType: 'image' }
  const { fetch, calls } = stubFetch([{ status: 200, body: finished }])
  assert.deepEqual(await new ContentHero({ apiKey: 'ch_live_test', fetch }).import({ url: 'https://x' }), finished)
  assert.equal(calls.length, 1)
})

test('analyzeContent with kind video POSTs to the post\'s analysis route and returns where its copy stands', async () => {
  const answer = { contentId: 'c1', shortId: 'Con00001', appUrl: 'https://app/c/Con00001', kind: 'video', copy: { status: 'pending' }, charge: { creditsCharged: 0 } }
  const { fetch, calls } = stubFetch([{ status: 202, body: answer }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await client.analyzeContent('c1', { kind: 'video' })
  assert.deepEqual(result, answer)
  assert.equal(result.copy.status, 'pending')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/content/c1/analysis')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { kind: 'video' })
})

test('analyzeContent and its price check send a resolution only when one is asked for', async () => {
  const answer = { contentId: 'c1', kind: 'video', copy: { status: 'ready', resolution: 360 }, videos: [], charge: null }
  const { fetch, calls } = stubFetch([
    { status: 202, body: answer },
    { status: 200, body: { getCost: true, creditsEstimate: 27, upgrades: [{ resolution: 1080, creditsEstimate: 27 }] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.analyzeContent('c1', { kind: 'video', resolution: '1080p' })
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { kind: 'video', resolution: '1080p' })
  const cost = await client.estimateAnalysisCost('c1', { kind: 'video', resolution: '1080p' })
  assert.deepEqual(JSON.parse(calls[1]?.init?.body as string), { getCost: true, kind: 'video', resolution: '1080p' })
  assert.deepEqual(cost.upgrades, [{ resolution: 1080, creditsEstimate: 27 }])
})

test('estimateAnalysisCost prices a post\'s video on its analysis route; estimateImportCost prices a url', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { getCost: true, creditsEstimate: 12, contentId: 'c1', kind: 'video' } },
    { status: 200, body: { getCost: true, creditsEstimate: 0 } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.equal((await client.estimateAnalysisCost('c1', { kind: 'video' })).creditsEstimate, 12)
  assert.equal((await client.estimateImportCost('https://x/a.png')).creditsEstimate, 0)
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/content/c1/analysis')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { getCost: true, kind: 'video' })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/media/imports')
  assert.deepEqual(JSON.parse(calls[1]?.init?.body as string), { url: 'https://x/a.png', getCost: true })
})

test('favorite posts to /api/v1/favorite with the asset target', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { favorited: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.favorite({ assetType: 'brand_kit', id: 'bk1' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/favorite')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { assetType: 'brand_kit', id: 'bk1' })
})

test('favorite names one output by its media reference', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { favorited: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.favorite({ mediaId: 'Abc12345-2' })
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { mediaId: 'Abc12345-2' })
})

test('favorite and archive carry their direction in the body, not the route', async () => {
  // /api/v1/unfavorite and /api/v1/unarchive are gone. They were their positive twins with one boolean
  // flipped, so the direction lived in the URL and every layer carried two of everything for one operation.
  const unfav = stubFetch([{ status: 200, body: { favorited: false } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: unfav.fetch, baseUrl: 'https://example.test' })
  await c1.favorite({ assetType: 'post', id: 'p1', favorited: false })
  assert.equal(unfav.calls[0]?.url, 'https://example.test/api/v1/favorite')
  assert.deepEqual(JSON.parse(unfav.calls[0]?.init?.body as string), { assetType: 'post', id: 'p1', favorited: false })

  const arch = stubFetch([{ status: 200, body: { archived: true } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: arch.fetch, baseUrl: 'https://example.test' })
  await c2.archive({ assetType: 'brand_kit_section', id: 's1' })
  assert.equal(arch.calls[0]?.url, 'https://example.test/api/v1/archive')
  // No `archived` in the body: the server defaults it to true, so omitting it still archives.
  assert.deepEqual(JSON.parse(arch.calls[0]?.init?.body as string), { assetType: 'brand_kit_section', id: 's1' })

  const unarch = stubFetch([{ status: 200, body: { archived: false } }])
  const c3 = new ContentHero({ apiKey: 'ch_live_test', fetch: unarch.fetch, baseUrl: 'https://example.test' })
  await c3.archive({ assetType: 'project', id: 'pr1', archived: false })
  assert.equal(unarch.calls[0]?.url, 'https://example.test/api/v1/archive')
  assert.deepEqual(JSON.parse(unarch.calls[0]?.init?.body as string), { assetType: 'project', id: 'pr1', archived: false })
})

test('list filters append favorited and archived query params', async () => {
  const media = stubFetch([{ status: 200, body: { media: [] } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: media.fetch, baseUrl: 'https://example.test' })
  await c1.listMedia({ favorited: true })
  assert.equal(media.calls[0]?.url, 'https://example.test/api/v1/media?favorited=true')

  const kits = stubFetch([{ status: 200, body: { brandKits: [] } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: kits.fetch, baseUrl: 'https://example.test' })
  await c2.listBrandKits({ archived: true })
  assert.equal(kits.calls[0]?.url, 'https://example.test/api/v1/brand-kits?archived=true')

  const voices = stubFetch([{ status: 200, body: { voices: [] } }])
  const c3 = new ContentHero({ apiKey: 'ch_live_test', fetch: voices.fetch, baseUrl: 'https://example.test' })
  await c3.listVoices({ favorited: true })
  assert.equal(voices.calls[0]?.url, 'https://example.test/api/v1/voices?favorited=true')
})

/**
 * The defect this guards: `/api/v1/cards` and `/api/v1/stages` have always accepted
 * `space_id`, and the SDK never sent it. `listCards` is `.eq('space_id', ...)`
 * server-side, so it silently returned ONE space's cards while looking like the
 * whole account, and `search` missed every other board. Nothing failed; the answer
 * was just quietly incomplete.
 *
 * Asserting the URL is the only thing that catches this class, because a response
 * shape test passes whether or not the param was ever sent.
 */
test('spaceId reaches the wire for cards and stages, under its camelCase name', async () => {
  const cards = stubFetch([{ status: 200, body: { cards: [], total: 0, nextCursor: null } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: cards.fetch, baseUrl: 'https://example.test' })
  await c1.listCards({ spaceId: 'sp1', search: 'lesson' })
  const sent = new URL(cards.calls[0]!.url).searchParams
  assert.equal(sent.get('spaceId'), 'sp1', 'listCards must send spaceId')
  // The API refuses the old spelling with a 400, so it must never go out.
  assert.equal(sent.has('space_id'), false)
  assert.equal(sent.get('search'), 'lesson', 'listCards must keep its other filters')

  const stages = stubFetch([{ status: 200, body: { stages: [] } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: stages.fetch, baseUrl: 'https://example.test' })
  await c2.listStages({ spaceId: 'sp 2' })
  assert.equal(stages.calls[0]?.url, 'https://example.test/api/v1/stages?spaceId=sp+2')
})

test('listCards sends every filter under the name the API reads, and its sort', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { cards: [], total: 0, nextCursor: null, space: null } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await client.listCards({ spaceId: 'all', isFavorite: true, tag: 'launch', archived: true, sort: 'scheduledAt', order: 'asc' })
  const sent = new URL(calls[0]!.url).searchParams
  assert.deepEqual(Object.fromEntries(sent), { spaceId: 'all', archived: 'true', isFavorite: 'true', tag: 'launch', sort: 'scheduledAt', order: 'asc' })
  // Every space was asked for, so no one space answered.
  assert.equal(result.space, null)
})

test('omitting spaceId sends no spaceId, so the server picks the default space', async () => {
  const cards = stubFetch([{ status: 200, body: { cards: [], total: 0, nextCursor: null } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: cards.fetch, baseUrl: 'https://example.test' })
  await c1.listCards()
  assert.equal(cards.calls[0]?.url, 'https://example.test/api/v1/cards')

  const stages = stubFetch([{ status: 200, body: { stages: [] } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: stages.fetch, baseUrl: 'https://example.test' })
  await c2.listStages()
  assert.equal(stages.calls[0]?.url, 'https://example.test/api/v1/stages')
})

test('applyEditorOps posts ops to /api/v1/editor/ops and returns the result', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { surface: 'editor', revision: 4, results: [{ op: 'delete_clip', ok: true }] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const out = await client.applyEditorOps({
    projectId: 'p1',
    ops: [{ op: 'delete_clip', clipIds: ['a'] }],
    userIntent: 'remove intro',
    expectedRevision: 3,
  })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/ops')
  assert.equal(calls[0]?.init?.method, 'POST')
  const sent = JSON.parse(calls[0]?.init?.body as string)
  assert.equal(sent.projectId, 'p1')
  assert.equal(sent.userIntent, 'remove intro')
  assert.equal(sent.expectedRevision, 3)
  assert.equal(sent.ops.length, 1)
  assert.equal(sent.ops[0].op, 'delete_clip')
  assert.deepEqual(sent.ops[0].clipIds, ['a'])
  // A client opId (uuid) is generated for the op when the caller does not supply one; the API refuses op_id by name.
  assert.equal(sent.ops[0].op_id, undefined)
  assert.match(sent.ops[0].opId, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)
  assert.equal(out.surface, 'editor')
  assert.equal(out.revision, 4)
  assert.equal(out.results[0]?.ok, true)
})

test('applyEditorOps preserves a caller-supplied opId (idempotency key)', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { surface: 'editor', revision: 4, results: [{ op: 'delete_clip', opId: 'mine-1', ok: true }] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.applyEditorOps({ projectId: 'p1', ops: [{ op: 'delete_clip', opId: 'mine-1', clipIds: ['a'] }] })
  const sent = JSON.parse(calls[0]?.init?.body as string)
  assert.equal(sent.ops[0].opId, 'mine-1')
})

test('getProject GETs the encoded /api/v1/projects path and unwraps { project }', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { project: { id: 'p 1', kind: 'canvas', title: 'X', orientation: '16:9', width: 1920, height: 1080, thumbnailUrl: null, isArchived: false, isFavorited: false, createdAt: null, updatedAt: null, surface: 'canvas', revision: 2, state: { slides: [] }, assetReferences: [], brandKitId: null, exportedPostId: null, exportedUrl: null, shareId: null, favoritedAt: null, archivedAt: null } } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const p = await client.getProject('p 1')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects/p%201')
  assert.equal(calls[0]?.init?.method, 'GET')
  assert.equal(p.surface, 'canvas')
  assert.equal(p.revision, 2)
})

test('view GETs /api/v1/view and returns the envelope', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: { surface: 'canvas', focusedSlideId: 's1', snapshotUrl: 'https://x/s.webp' }, participant: { userId: 'u1', sessionId: 'sess', surface: 'canvas', projectId: 'p1', cardId: null, updatedAt: '2026-07-12T00:00:00Z' }, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const r = await client.view()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view')
  assert.equal(calls[0]?.init?.method, 'GET')
  assert.equal((r.context as Record<string, unknown>)?.surface, 'canvas')
  assert.equal(r.participant?.userId, 'u1')
})

test('view with projectId appends the query param', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p 1' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p%201')
})

test('view with render options appends render/frame/slide query params', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', render: true, frame: 34 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p1&render=true&frame=34')
  await client.view({ projectId: 'p1', render: true, slideIndex: 2 })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/view?projectId=p1&render=true&slideIndex=2')
})

test('view forwards an explicit render width', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { context: null, participant: null, participants: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', render: true, slideIndex: 1, width: 273 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p1&render=true&slideIndex=1&width=273')
})

// A render is a job with an id (the review loop). Break-verified: dropping any of the new params from view turns
// this red.
test('view sends the frames, the rate, the layout, a sound, a render to read and how long to wait', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', render: true, frames: [30, 5, 90], layout: 'sheets', wait: 20 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p1&render=true&frames=30%2C5%2C90&layout=sheets&wait=20')
  await client.view({ projectId: 'p1', sound: true, fromFrame: 0, toFrame: 300, perSecond: 4 })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/view?projectId=p1&fromFrame=0&toFrame=300&perSecond=4&sound=true')
  await client.view({ renderId: 'r1', page: 3 })
  assert.equal(calls[2]?.url, 'https://example.test/api/v1/view?renderId=r1&page=3')
})

// A comment thread is seen by its id. Break-verified: dropping commentId from the query, or from the continue read, turns this red.
test('view sends a comment id, and keeps it on the read of a render still running', async () => {
  const pending = { comment: { id: 'c1' }, rendered: { status: 'pending', readWith: { renderId: 'r1', commentId: 'c1' } } }
  const done = { comment: { id: 'c1' }, rendered: { status: 'ready', frames: [] } }
  const { fetch, calls } = stubFetch([
    { status: 200, body: pending },
    { status: 200, body: done },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const answer = await client.view({ commentId: 'c1', width: 640, wait: 5 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?commentId=c1&wait=5&width=640')
  assert.match(calls[1]?.url ?? '', /commentId=c1&renderId=r1/)
  assert.equal((answer.rendered as { status: string }).status, 'ready')
  assert.equal((answer.comment as { id: string }).id, 'c1')
})

// Break-verified: dropping the region block from view turns this red.
test('view sends a region as x,y,width,height', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { context: null, participant: null, participants: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', render: true, width: 1920, region: { x: 480, y: 270, width: 240, height: 135 } })
  assert.equal(
    calls[0]?.url,
    'https://example.test/api/v1/view?projectId=p1&render=true&width=1920&region=480%2C270%2C240%2C135',
  )
})

test('view sends a track as a candidate id or as its seed in JSON, and a detector as its name', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ assetId: 'a1', track: 'cand_AQAAAAAAAAAAAAAA' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?assetId=a1&track=cand_AQAAAAAAAAAAAAAA')
  await client.view({ assetId: 'a1', where: true, detector: 'pointer', track: { atSec: 2, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } } })
  const url = new URL(calls[1]?.url ?? '')
  assert.equal(url.searchParams.get('detector'), 'pointer')
  assert.deepEqual(JSON.parse(url.searchParams.get('track') ?? ''), { atSec: 2, box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } })
})

// Break-verified: dropping the video line or the clip block from view turns this red.
test('view sends video, and a raw clip by asset id or media URL with its window', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', video: true, fromFrame: 0, toFrame: 90 })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p1&fromFrame=0&toFrame=90&video=true')
  await client.view({ assetId: 'a1', fromSec: 1.5, toSec: 4, count: 6, width: 480 })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/view?count=6&width=480&assetId=a1&fromSec=1.5&toSec=4')
  await client.view({ mediaUrl: 'https://media.test/a b.mp4', fromSec: 0 })
  assert.equal(calls[2]?.url, 'https://example.test/api/v1/view?mediaUrl=https%3A%2F%2Fmedia.test%2Fa%20b.mp4&fromSec=0')
})

// A tracked post's video is a source too, named by contentId and slide, and frames come at named seconds.
// Break-verified: dropping the contentId, slide or atSec line from view turns this red.
test('view sends a tracked post by contentId and slide, frames at named seconds, and sound on a source', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { context: null, participant: null, participants: [] } },
    { status: 200, body: { context: null, participant: null, participants: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ contentId: 'post-1', slide: 0, atSec: [1, 3.5, 7], sound: true })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?sound=true&contentId=post-1&slide=0&atSec=1%2C3.5%2C7')
  await client.view({ assetId: 'a1', fromSec: 2, toSec: 4, perSecond: 2 })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/view?perSecond=2&assetId=a1&fromSec=2&toSec=4')
})

// The server honors `sound` on its own (it no longer needs `render`), so the SDK sends what it is given.
test('view sends sound without render', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { context: null, participant: null, participants: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.view({ projectId: 'p1', sound: true })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/view?projectId=p1&sound=true')
})

// `includeRenderUrl` was retired (a read must not render and save a cover). A JavaScript caller still passing it
// must not make the read render. Break-verified: restoring the `params.set('includeRenderUrl', ...)` line turns this red.
test('getProject never asks the server to render, even when an old caller passes includeRenderUrl', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { project: { id: 'p1' } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getProject('p1', { includeRenderUrl: true, detail: 'full' } as never)
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects/p1?detail=full')
})

test('listProjects GETs /api/v1/projects with filters and returns its page', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { projects: [{ id: 'p1', type: 'editor', surface: 'editor', kind: 'editor', title: 'A', orientation: '16:9', width: 1920, height: 1080, thumbnailUrl: null, isArchived: false, isFavorited: false, createdAt: null, updatedAt: null }] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listProjects({ type: 'editor', search: 'A' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects?type=editor&search=A')
  assert.equal(page.projects.length, 1)
  assert.equal(page.projects[0]?.id, 'p1')
})

test('createProject POSTs to /api/v1/projects and unwraps { project }', async () => {
  const { fetch, calls } = stubFetch([{ status: 201, body: { project: { id: 'new1', type: 'editor', kind: 'editor', title: 'Untitled', orientation: '16:9', width: 1920, height: 1080, thumbnailUrl: null, isArchived: false, isFavorited: false, createdAt: null, updatedAt: null, surface: 'editor', revision: 0, state: {}, assetReferences: [], brandKitId: null, exportedPostId: null, exportedUrl: null, shareId: null, favoritedAt: null, archivedAt: null } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const p = await client.createProject({ type: 'editor' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.equal(p.id, 'new1')
})

test('deleteProject DELETEs with the confirm=true opt-in', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { success: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.deleteProject('p 1')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects/p%201?confirm=true')
  assert.equal(calls[0]?.init?.method, 'DELETE')
})

test('deleteExport DELETEs the export with the confirm=true opt-in', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { success: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.deleteExport('e 1')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/exports/e%201?confirm=true')
  assert.equal(calls[0]?.init?.method, 'DELETE')
})

test('importProject POSTs the source to /api/v1/projects/import and unwraps { project }', async () => {
  const { fetch, calls } = stubFetch([{ status: 201, body: { project: { id: 'imp1', kind: 'canvas', title: 'Imported deck', orientation: '16:9', width: 1920, height: 1080, thumbnailUrl: null, isArchived: false, isFavorited: false, createdAt: null, updatedAt: null, surface: 'canvas', revision: 0, state: { slides: [] }, assetReferences: [], brandKitId: null, exportedPostId: null, exportedUrl: null, shareId: null, favoritedAt: null, archivedAt: null } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const p = await client.importProject({ source: { type: 'pptx', fileUrl: 'https://x/deck.pptx' } })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects/import')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { source: { type: 'pptx', fileUrl: 'https://x/deck.pptx' } })
  assert.equal(p.id, 'imp1')
})

test('startExport POSTs to /api/v1/projects/:id/export', async () => {
  const { fetch, calls } = stubFetch([{ status: 202, body: { exportId: 'exp1', status: 'rendering' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const job = await client.startExport('p 1', { format: 'mp4', resolution: '1080p', loudness: 'off' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/projects/p%201/export')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { format: 'mp4', resolution: '1080p', loudness: 'off' })
  assert.equal(job.status, 'rendering')
})

test('exportAppItem POSTs the parts to the app route the catalog names', async () => {
  const { fetch, calls } = stubFetch([{ status: 202, body: { exportId: 'exp1', status: 'rendering' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const job = await client.exportAppItem('tier-list', 't 1', { parts: ['a', 'standings'], folderId: 'f1' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/tier-lists/t%201/export')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { parts: ['a', 'standings'], folderId: 'f1' })
  assert.equal(job.status, 'rendering')
})

test('exportAppItemAndWait returns immediately when the pictures are already done', async () => {
  const { fetch } = stubFetch([{ status: 202, body: { exportId: 'exp1', status: 'completed', outputUrl: 'https://x/o.png' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const job = await client.exportAppItemAndWait('tier-list', 't1')
  assert.equal(job.outputUrl, 'https://x/o.png')
})

test('an app that does not export is refused before any request', async () => {
  const { fetch, calls } = stubFetch([])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await assert.rejects(client.exportAppItem('blind-test', 'b1'), /tier-list/)
  assert.equal(calls.length, 0)
})

test('listAppItems sends filters as query fields and reads the app\'s list key', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { blindTests: [{ id: 'b1' }], nextCursor: 'c' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listAppItems('blind-test', { search: 'x', limit: 5, sort: 'name', order: 'asc' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/blind-tests?search=x&sort=name&order=asc&limit=5')
  assert.deepEqual(page, { items: [{ id: 'b1' }], nextCursor: 'c' })
})

test('getAppItem, createAppItem and updateAppItem use the app route and unwrap the item', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { tierList: { id: 't1' } } },
    { status: 201, body: { tierList: { id: 't2' } } },
    { status: 200, body: { blindTest: { id: 'b1' } } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await client.getAppItem('tier-list', 't1', { include: ['items:all'] }), { id: 't1' })
  assert.deepEqual(await client.createAppItem('tier-list', { name: 'n' }), { id: 't2' })
  assert.deepEqual(await client.updateAppItem('blind-test', 'b1', { name: 'm' }), { id: 'b1' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/tier-lists/t1?include=items%3Aall')
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/tier-lists')
  assert.equal(calls[2]?.init?.method, 'PATCH')
})

test('getExport GETs /api/v1/exports/:id', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { exportId: 'exp1', status: 'completed', outputUrl: 'https://x/o.mp4' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const job = await client.getExport('exp1')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/exports/exp1')
  assert.equal(job.outputUrl, 'https://x/o.mp4')
})

test('exportProjectAndWait returns immediately when the job is already completed', async () => {
  const { fetch } = stubFetch([{ status: 202, body: { exportId: 'exp1', status: 'completed', outputUrl: 'https://x/o.zip' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const job = await client.exportProjectAndWait('p1', { format: 'png' })
  assert.equal(job.status, 'completed')
  assert.equal(job.outputUrl, 'https://x/o.zip')
})

test('getExportFormats GETs /api/v1/export-formats', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { formats: [], resolutions: [], qualities: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getExportFormats()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/export-formats')
})

test('getLayerTypes GETs the canvas schema index', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { projectType: 'canvas', surface: 'canvas', description: 'd', rules: [], layerTypes: [], ops: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const cat = await client.getLayerTypes()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/layer-types')
  assert.equal(cat.surface, 'canvas')
})

test('getTimelineTypes GETs the timeline schema index', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { projectType: 'editor', surface: 'editor', description: 'd', rules: [], clipTypes: [], trackTypes: [], ops: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const cat = await client.getTimelineTypes()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/timeline-types')
  assert.equal(cat.surface, 'editor')
})

test('getCodeGuide GETs the code authoring guide', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { version: 'abc12345', markdown: "# Writing a clip's code\n" } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const guide = await client.getCodeGuide()
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/code-guide')
  assert.equal(calls[0]?.init?.method ?? 'GET', 'GET')
  assert.equal(guide.version, 'abc12345')
})

test('listEffects and getEffect read the effect catalog, one effect by its name', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { effects: [{ name: 'glow', group: 'Blur & Shadow', description: 'd', importPath: '@remotion/effects/glow', onClips: true }], codeHosts: ['Solid'] } },
    { status: 200, body: { name: 'light leak', params: {} } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const list = await client.listEffects()
  await client.getEffect('light leak')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/effects')
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/editor/effects?name=light%20leak')
  assert.equal(list.effects[0]?.name, 'glow')
})

// The timeline schema reads in two steps (2026-10-09), and the canvas schema the same way (2026-10-10): the index by
// default, one entry by name, or the whole on request.
test('getTimelineTypes and getLayerTypes read the index, one entry by name, or the whole schema', async () => {
  for (const [read, path, op, type] of [
    ['getTimelineTypes', 'timeline-types', 'update_clip', 'video'],
    ['getLayerTypes', 'layer-types', 'create_layer', 'text'],
  ] as const) {
    const { fetch, calls } = stubFetch([{ status: 200, body: {} }, { status: 200, body: {} }, { status: 200, body: {} }, { status: 200, body: {} }])
    const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
    await client[read]()
    await client[read]({ name: op })
    await client[read]({ name: type, jsonSchema: true })
    await client[read]({ detail: 'full' })
    assert.deepEqual(calls.map((c) => c.url), [
      `https://example.test/api/v1/editor/${path}`,
      `https://example.test/api/v1/editor/${path}?name=${op}`,
      `https://example.test/api/v1/editor/${path}?include=jsonSchema&name=${type}`,
      `https://example.test/api/v1/editor/${path}?detail=full`,
    ])
  }
})

// The JSON Schema is opt-in on the server (most of the catalog's size), so the SDK asks for it only when told to.
test('a type catalog asks for the JSON Schema only when told to', async () => {
  const body = { surface: 'editor', description: 'd', sharedProps: { base: [], transform: [], decoration: [], adjust: [] }, clipTypes: [], trackTypes: [], layerTypes: [] }
  const { fetch, calls } = stubFetch([{ status: 200, body }, { status: 200, body }, { status: 200, body }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getTimelineTypes({ jsonSchema: true })
  await client.getLayerTypes({ jsonSchema: true })
  await client.getTimelineTypes({ jsonSchema: false })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/editor/timeline-types?include=jsonSchema')
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/editor/layer-types?include=jsonSchema')
  assert.equal(calls[2]?.url, 'https://example.test/api/v1/editor/timeline-types')
})

test('listMedia forwards source=uploads to the query', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { media: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({ source: 'uploads' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media?source=uploads')
  assert.equal(calls[0]?.init?.method, 'GET')
})

test('listMedia forwards a computer path, and a folder ref the way it always did', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { media: [], computerItems: [] } }, { status: 200, body: { media: [], computerItems: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({ source: 'computer', path: '~/Movies/My Footage' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media?source=computer&path=%7E%2FMovies%2FMy+Footage')
  await client.listMedia({ source: 'computer', folder: 'ref-1' })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/media?source=computer&folder=ref-1')
})

test('listMedia omits source when defaulting to creations', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { media: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({})
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media')
})

test('getMedia forwards source=uploads to the query', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 'u1', type: 'video', source: 'uploads' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getMedia('u1', { source: 'uploads' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media/u1?source=uploads')
})

test('listMedia forwards source=all and source=stock to the query (P2e)', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { media: [] } },
    { status: 200, body: { media: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({ source: 'all' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media?source=all')
  await client.listMedia({ source: 'stock' })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/media?source=stock')
})

test('listMedia sends a stock read: its collection and query, and omits them otherwise', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { media: [] } },
    { status: 200, body: { media: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({ source: 'stock', collection: 'photos', query: 'red car', limit: 5 })
  const sent = new URL(calls[0]!.url).searchParams
  assert.equal(sent.get('source'), 'stock')
  assert.equal(sent.get('collection'), 'photos')
  assert.equal(sent.get('query'), 'red car')
  await client.listMedia({ source: 'stock', collection: 'sounds' })
  const bare = new URL(calls[1]!.url).searchParams
  assert.equal(bare.get('collection'), 'sounds')
  assert.equal(bare.has('query'), false)
  assert.deepEqual([...MEDIA_STOCK_COLLECTIONS], ['photos', 'videos', 'gifs', 'stickers', 'sounds'])
  assert.ok((MEDIA_LIST_SOURCES as readonly string[]).includes('stock'))
})

test('listMedia sends orientation for a stock read and omits it otherwise', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { media: [] } },
    { status: 200, body: { media: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.listMedia({ source: 'stock', collection: 'videos', orientation: 'portrait' })
  assert.equal(new URL(calls[0]!.url).searchParams.get('orientation'), 'portrait')
  await client.listMedia({ source: 'stock', collection: 'videos' })
  assert.equal(new URL(calls[1]!.url).searchParams.has('orientation'), false)
  assert.deepEqual([...MEDIA_STOCK_ORIENTATIONS], ['landscape', 'portrait', 'square'])
})

test('getMedia forwards source=stock to the query (P2e)', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 's1', type: 'video', source: 'stock' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getMedia('s1', { source: 'stock' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media/s1?source=stock')
})

test('searchMedia forwards query, kinds, and limit (P5)', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { results: [] } },
    { status: 200, body: { results: [] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.searchMedia('a red car at sunset')
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/media/search?query=a+red+car+at+sunset')
  assert.equal(calls[0]?.init?.method, 'GET')
  await client.searchMedia('waves', { kinds: ['video', 'image'], limit: 5 })
  assert.equal(calls[1]?.url, 'https://example.test/api/v1/media/search?query=waves&kinds=video%2Cimage&limit=5')
})

test('searchMedia returns a page of results and the next cursor', async () => {
  const { fetch } = stubFetch([
    { status: 200, body: { results: [{ id: 'x1', sourceTable: 'studio_outputs', kind: 'video', url: 'u', summary: 's', tags: [], relevance: 0.9, scenes: [] }], nextCursor: 'n1' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.searchMedia('x')
  assert.equal(page.results.length, 1)
  assert.equal(page.results[0]?.id, 'x1')
  assert.equal(page.nextCursor, 'n1')
})

/**
 * ONE paging shape for every paged listing (9.7b): `limit` and `cursor` go out, `offset` never does, and the page
 * comes back with its items key and `nextCursor`. Table-driven, so a listing that drifts back to its own shape fails
 * here by name.
 */
test('every paged listing sends limit and cursor, never offset, and returns nextCursor', async () => {
  const page = { limit: 7, cursor: 'c-1' }
  const listings: Array<{ name: string; path: string; body: Record<string, unknown>; call: (c: ContentHero) => Promise<{ nextCursor: string | null }> }> = [
    { name: 'listMedia', path: '/api/v1/media', body: { media: [] }, call: (c) => c.listMedia(page) },
    { name: 'searchMedia', path: '/api/v1/media/search', body: { results: [] }, call: (c) => c.searchMedia('q', page) },
    { name: 'getFolder', path: '/api/v1/library/folders/f1', body: { folder: null, items: [] }, call: (c) => c.getFolder('f1', page) },
    { name: 'listCards', path: '/api/v1/cards', body: { cards: [], total: 0, space: { id: 's', name: 'S' } }, call: (c) => c.listCards(page) },
    { name: 'listStyleLibraries', path: '/api/v1/style-libraries', body: { styleLibraries: [] }, call: (c) => c.listStyleLibraries(page) },
    { name: 'listComments', path: '/api/v1/comments', body: { threads: [] }, call: (c) => c.listComments({ assetType: 'card', id: 'k1', ...page }) },
    { name: 'listContent', path: '/api/v1/content', body: { content: [], total: 0 }, call: (c) => c.listContent(page) },
    { name: 'listBrandKnowledge', path: '/api/v1/brand-kits/k1/knowledge', body: { items: [], total: 0 }, call: (c) => c.listBrandKnowledge('k1', page) },
    { name: 'listTemplates', path: '/api/v1/templates', body: { templates: [] }, call: (c) => c.listTemplates(page) },
    { name: 'listProjects', path: '/api/v1/projects', body: { projects: [] }, call: (c) => c.listProjects(page) },
    // Paged in 9.9 (every growable list pages).
    { name: 'listTags', path: '/api/v1/tags', body: { tags: [] }, call: (c) => c.listTags(page) },
    { name: 'listAvatars', path: '/api/v1/avatars', body: { avatars: [] }, call: (c) => c.listAvatars(page) },
    { name: 'listVoices', path: '/api/v1/voices', body: { voices: [] }, call: (c) => c.listVoices(page) },
    { name: 'listBrandKits', path: '/api/v1/brand-kits', body: { brandKits: [] }, call: (c) => c.listBrandKits(page) },
    { name: 'listTrackedAccounts', path: '/api/v1/accounts', body: { trackedAccounts: [] }, call: (c) => c.listTrackedAccounts(page) },
    { name: 'listConnectedAccounts', path: '/api/v1/connected-accounts', body: { connectedAccounts: [] }, call: (c) => c.listConnectedAccounts(page) },
    { name: 'listKlingElements', path: '/api/v1/kling-elements', body: { klingElements: [] }, call: (c) => c.listKlingElements(page) },
    { name: 'listStages', path: '/api/v1/stages', body: { stages: [], space: { id: 's', name: 'S' } }, call: (c) => c.listStages(page) },
    { name: 'listSpaces', path: '/api/v1/spaces', body: { spaces: [] }, call: (c) => c.listSpaces(page) },
    { name: 'listFolders', path: '/api/v1/library/folders', body: { folders: [], derived: [] }, call: (c) => c.listFolders(page) },
    { name: 'listTemplateCategories', path: '/api/v1/templates/categories', body: { categories: [] }, call: (c) => c.listTemplateCategories(page) },
    { name: 'listProjectVersions', path: '/api/v1/projects/p1/versions', body: { versions: [] }, call: (c) => c.listProjectVersions('p1', page) },
  ]
  for (const l of listings) {
    const { fetch, calls } = stubFetch([{ status: 200, body: { ...l.body, nextCursor: 'next-1' } }])
    const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
    const result = await l.call(client)
    const url = new URL(calls[0]!.url)
    assert.equal(url.pathname, l.path, l.name)
    assert.equal(url.searchParams.get('limit'), '7', `${l.name} must send limit`)
    assert.equal(url.searchParams.get('cursor'), 'c-1', `${l.name} must send cursor`)
    assert.equal(url.searchParams.has('offset'), false, `${l.name} must not send offset`)
    assert.equal(result.nextCursor, 'next-1', `${l.name} must return nextCursor`)
  }
})

// --- A submitted generation must never lose its outputId -------------------------
// Once the POST succeeds the job is running and CHARGED. If a poll then fails, dropping
// the id leaves the caller no way to resume, and the natural retry pays for the same
// generation twice. This is what turned a transient dev-server 404 into a "failed"
// reference sheet that had in fact rendered.

test('generateAndWait surfaces the outputId when polling fails transiently', async () => {
  const { fetch } = stubFetch([
    { status: 200, body: { outputId: 'out_1', status: 'processing' } }, // submit OK
    { status: 500, body: { error: 'upstream blip' } },                  // poll blows up
  ])
  const client = new ContentHero({ apiKey: 'k', fetch })
  await assert.rejects(
    () => client.generateAndWait({ modelId: 'gpt-image-2', prompt: 'x' }, { timeoutMs: 5_000 }),
    (err: unknown) => {
      assert.ok(err instanceof GenerationInterruptedError)
      assert.equal(err.outputId, 'out_1')
      return true
    },
  )
})

test('generateReferenceSheetAndWait surfaces the outputId too', async () => {
  const { fetch } = stubFetch([
    { status: 200, body: { outputId: 'sheet_1', status: 'processing' } },
    { status: 404, body: { error: 'not found' } },
  ])
  const client = new ContentHero({ apiKey: 'k', fetch })
  await assert.rejects(
    () => client.generateReferenceSheetAndWait({ sheetType: 'object', prompt: 'mug' }, { timeoutMs: 5_000 }),
    (err: unknown) => err instanceof GenerationInterruptedError && err.outputId === 'sheet_1',
  )
})

/** 2026-12-22: a 503 on a status read lost export OZcrVJ8W's id, the caller tried again, and the film rendered twice. */
test('an export whose status read fails keeps its id, whether the server or the network failed', async () => {
  const started = { status: 200, body: { exportId: 'exp-uuid', shortId: 'Exp12345', appUrl: 'https://app/exports/Exp12345', status: 'rendering' } }
  const waits: Array<(c: ContentHero) => Promise<unknown>> = [
    (c) => c.exportProjectAndWait('p1', { format: 'mp4' }, { timeoutMs: 5_000 }),
    (c) => c.exportAppItemAndWait('tier-list', 'i1', {}, { timeoutMs: 5_000 }),
  ]
  for (const wait of waits) {
    for (const cut of ['server', 'network']) {
      const { fetch, calls } = stubFetch([started, { status: 503, body: { error: 'Authentication is temporarily unavailable. Try again in a few seconds.' } }])
      const client = new ContentHero({ apiKey: 'k', fetch: async (url, init) => { if (cut === 'network' && calls.length === 1) throw new TypeError('fetch failed'); return fetch(url, init) } })
      const err = await wait(client).then(() => null, (e: unknown) => e)
      assert.ok(err instanceof GenerationInterruptedError, cut)
      assert.deepEqual(pendingJob(err), { outputId: 'exp-uuid', shortId: 'Exp12345', appUrl: 'https://app/exports/Exp12345' })
      assert.match(err.message, /Export Exp12345 started/)
    }
  }
})

test('a genuinely FAILED generation stays terminal, not interrupted', async () => {
  const { fetch } = stubFetch([
    { status: 200, body: asStatus({ outputId: 'out_2', status: 'processing' }) },
    { status: 200, body: asStatus({ outputId: 'out_2', status: 'failed', error: 'model rejected it' }) },
  ])
  const client = new ContentHero({ apiKey: 'k', fetch })
  await assert.rejects(
    () => client.generateAndWait({ modelId: 'gpt-image-2', prompt: 'x' }, { timeoutMs: 5_000 }),
    (err: unknown) => err instanceof GenerationFailedError,
  )
})

test('pendingOutputId marks resumable errors and only those', () => {
  assert.equal(pendingOutputId(new GenerationTimeoutError('a')), 'a')
  assert.equal(pendingOutputId(new GenerationInterruptedError('b', new Error('blip'))), 'b')
  // Terminal: the generation failed, so resuming is wrong and retrying is the caller's call.
  assert.equal(pendingOutputId(new GenerationFailedError('c', 'nope')), undefined)
  assert.equal(pendingOutputId(new Error('unrelated')), undefined)
})

/**
 * Stage WRITES. `/api/v1/stages` was read-only until now: an agent could see a board's columns and
 * never change them, so it could file a card into Review but could not create Review.
 */
test('createStage posts the camelCase body the v1 route reads', async () => {
  const { fetch, calls } = stubFetch([
    { status: 201, body: { stage: { id: 'st1', name: 'In Review', slug: 'in-review', color: null } } },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const stage = await c.createStage({ name: 'In Review', spaceId: 'sp1', afterId: 'st0' })

  assert.equal(calls[0]?.url, 'https://example.test/api/v1/stages')
  assert.equal(calls[0]?.init?.method, 'POST')
  const body = JSON.parse(String(calls[0]?.init?.body))
  assert.equal(body.name, 'In Review')
  assert.equal(body.spaceId, 'sp1')
  // The route refuses the old snake_case names with a 400, so only the camelCase ones may go out.
  assert.equal(body.afterId, 'st0')
  assert.equal('after_id' in body || 'space_id' in body, false)
  assert.equal(stage.slug, 'in-review')
})

test('createStage may omit the space, and every other stage write may not', async () => {
  const { fetch, calls } = stubFetch([{ status: 201, body: { stage: { id: 'st1', name: 'X', slug: 'x', color: null } } }])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await c.createStage({ name: 'X' })
  const body = JSON.parse(String(calls[0]?.init?.body))
  assert.equal(body.spaceId, undefined, 'an absent space means the account default, deliberately')
})

/**
 * A rename must never move the column: a placement that is not named is not sent. An end is `position`, never a null
 * neighbor (the ordering contract).
 */
test('updateStage sends only the fields given, and moves only when a placement is named', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { stage: { id: 'st1', name: 'Done', slug: 'done', color: null } } },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await c.updateStage('st1', { spaceId: 'sp1', name: 'Done' })

  assert.equal(calls[0]?.url, 'https://example.test/api/v1/stages/st1')
  assert.equal(calls[0]?.init?.method, 'PATCH')
  const body = JSON.parse(String(calls[0]?.init?.body))
  assert.equal(body.name, 'Done')
  assert.equal(body.spaceId, 'sp1')
  assert.ok(!('afterId' in body), 'omitting the anchors must not move the column')
  assert.ok(!('color' in body), 'a PATCH leaves an omitted field alone')

  const edge = stubFetch([{ status: 200, body: { stage: { id: 'st1', name: 'Done', slug: 'done', color: null } } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: edge.fetch, baseUrl: 'https://example.test' })
  const moved = await c2.updateStage('st1', { spaceId: 'sp1', position: 'top' })
  const edgeBody = JSON.parse(String(edge.calls[0]?.init?.body))
  assert.deepEqual(edgeBody, { spaceId: 'sp1', position: 'top' })
  // The stage itself comes back, with no position: the list is the board's order.
  assert.equal(moved.id, 'st1')
  assert.equal('sortOrder' in moved, false)
})

test('updateStage encodes the id, so a stage id is never pasted raw into the path', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { stage: { id: 'a/b', name: 'X', slug: 'x', color: null } } }])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await c.updateStage('a/b', { spaceId: 'sp1', name: 'X' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/stages/a%2Fb')
})

test('deleteStage sends the board and the target in its body, and reads movedCards', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { success: true, id: 'st1', movedCards: 4, stages: [{ id: 'st2', name: 'Ideation', slug: 'ideation', color: null }] } },
  ])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await c.deleteStage('st1', { spaceId: 'sp1', targetStageId: 'st2' })

  assert.equal(calls[0]?.init?.method, 'DELETE')
  const body = JSON.parse(String(calls[0]?.init?.body))
  assert.equal(body.spaceId, 'sp1')
  assert.equal(body.targetStageId, 'st2')
  assert.equal(result.movedCards, 4)
  assert.equal(result.stages.length, 1)
})

test('deleteStage sends an explicit null target, so the server can refuse a non-empty column', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { success: true, id: 'st1', movedCards: 0, stages: [] } }])
  const c = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await c.deleteStage('st1', { spaceId: 'sp1' })
  const body = JSON.parse(String(calls[0]?.init?.body))
  assert.equal(body.targetStageId, null)
})

test('getContent sends analysisSections camelCase, the one spelling the API accepts', async () => {
  // 🚨 0.4.11 and 0.4.12 sent `analysis_sections`, the API's one snake_case newcomer, and the app's wire check
  // failed CI for a day over it. The API now refuses that spelling, so this is the name that must go out.
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 'c1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test/' })
  await client.getContent('c1', { analysisSections: ['hook', 'structure'] })
  const url = new URL(calls[0]!.url)
  assert.equal(url.searchParams.get('analysisSections'), 'hook,structure')
  assert.equal(url.searchParams.has('analysis_sections'), false)
})

test('analyzeContent posts to the analysis route, and its price check sends getCost', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { contentId: 'c1', analysis: { status: 'running' } } },
    { status: 200, body: { getCost: true, creditsEstimate: 10, contentId: 'c1' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const started = await client.analyzeContent('c1')
  assert.equal(started.analysis.status, 'running')
  const cost = await client.estimateAnalysisCost('c1')
  assert.equal(cost.creditsEstimate, 10)
  assert.equal(new URL(calls[0]!.url).pathname, '/api/v1/content/c1/analysis')
  assert.equal(calls[0]!.init?.method, 'POST')
  assert.deepEqual(JSON.parse(String(calls[1]!.init?.body)), { getCost: true })
})

test('analyzeContent and its price check carry kind scenes when asked, and nothing when not', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { contentId: 'c1', kind: 'scenes', scenes: { status: 'running' } } },
    { status: 200, body: { getCost: true, creditsEstimate: 5, contentId: 'c1', kind: 'scenes' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const started = await client.analyzeContent('c1', { kind: 'scenes' })
  assert.equal(started.scenes.status, 'running')
  await client.estimateAnalysisCost('c1', { kind: 'scenes' })
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), { kind: 'scenes' })
  assert.deepEqual(JSON.parse(String(calls[1]!.init?.body)), { getCost: true, kind: 'scenes' })
})

test('getContent asks for scenes on the wire only when a grain is named', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: {} }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getContent('c1', { scenes: 'map', startMs: 2000 })
  await client.getContent('c1', { scenes: 'none' })
  assert.equal(new URL(calls[0]!.url).search, '?startMs=2000&scenes=map')
  assert.equal(new URL(calls[1]!.url).search, '')
})

test('getContent asks for the audio map window on the wire only when asked', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: {} }, { status: 200, body: {} }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getContent('c1', { audioMap: true, startMs: 2000 })
  await client.getContent('c1', { audioMap: false })
  assert.equal(new URL(calls[0]!.url).search, '?startMs=2000&audioMap=true')
  assert.equal(new URL(calls[1]!.url).search, '')
})

test('every listProjects filter reaches the request', async () => {
  // `Required<>` makes a new ListProjectsInput field a compile error here until it is covered. Until sdk 0.4.16 the
  // client sent only `kind`, so `surface` (the documented field) was silently dropped and every caller got both
  // project types back (found by a Cowork test, 2026-09-27).
  const every: Required<ListProjectsInput> = { filter: 'archived', type: 'canvas', search: 'deck', sort: 'title', order: 'asc', limit: 10, cursor: 'c9' }
  for (const key of Object.keys(every) as Array<keyof ListProjectsInput>) {
    const { fetch, calls } = stubFetch([{ status: 200, body: { projects: [] } }])
    const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
    await client.listProjects({ [key]: every[key] } as ListProjectsInput)
    const params = new URL(calls[0]!.url).searchParams
    const sent = [...params.values()]
    assert.ok(sent.includes(String(every[key])), `${key} did not reach the request: ${calls[0]!.url}`)
  }
})

const KLING_ELEMENT = {
  id: '11111111-1111-4111-8111-111111111111',
  shortId: 'Kling001',
  appUrl: 'https://app.contenthero.ai/kling-element/Kling001',
  name: 'hero',
  category: 'character',
  description: 'the subject',
  inputUrls: ['https://media.contenthero.ai/a.jpg', 'https://media.contenthero.ai/b.jpg'],
  inputVideoUrl: null,
  previewUrl: 'https://media.contenthero.ai/a.jpg',
  createdAt: 't',
}

test('Kling elements live at /api/v1/kling-elements, and the list reads klingElements', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { klingElements: [KLING_ELEMENT], nextCursor: null } },
    { status: 200, body: KLING_ELEMENT },
    { status: 201, body: KLING_ELEMENT },
    { status: 200, body: KLING_ELEMENT },
    { status: 200, body: { deleted: true, id: KLING_ELEMENT.id } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await client.listKlingElements(), { klingElements: [KLING_ELEMENT], nextCursor: null })
  assert.deepEqual(await client.getKlingElement('Kling 001'), KLING_ELEMENT)
  await client.createKlingElement({ name: 'hero', description: 'the subject', images: KLING_ELEMENT.inputUrls })
  await client.updateKlingElement('Kling001', { name: 'villain' })
  assert.deepEqual(await client.deleteKlingElement('Kling001'), { deleted: true, id: KLING_ELEMENT.id })
  assert.deepEqual(
    calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname}`),
    [
      'GET /api/v1/kling-elements',
      'GET /api/v1/kling-elements/Kling%20001',
      'POST /api/v1/kling-elements',
      'PATCH /api/v1/kling-elements/Kling001',
      'DELETE /api/v1/kling-elements/Kling001',
    ],
  )
  assert.deepEqual(JSON.parse(String(calls[3]?.init?.body)), { name: 'villain' })
})

test('the pre-rename element methods are gone: only the Kling-named ones exist', () => {
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch: stubFetch([{ status: 500, body: {} }]).fetch }) as unknown as Record<string, unknown>
  for (const name of ['listElements', 'getElement', 'createElement', 'updateElement', 'deleteElement']) {
    assert.equal(client[name], undefined, name)
  }
  for (const name of ['listKlingElements', 'getKlingElement', 'createKlingElement', 'updateKlingElement', 'deleteKlingElement']) {
    assert.equal(typeof client[name], 'function', name)
  }
})

test('templates live at /api/v1/templates: a list pages with a cursor, reads unwrap template, writes keep their warnings', async () => {
  const TEMPLATE = { id: '22222222-2222-4222-8222-222222222222', name: 'Lower third', version: 3, code: 'export default () => null' }
  const { fetch, calls } = stubFetch([
    { status: 200, body: { templates: [TEMPLATE], nextCursor: 'eyJvZmZzZXQiOjF9' } },
    { status: 200, body: { categories: [{ category: 'lower-thirds', count: 4 }], nextCursor: null } },
    { status: 200, body: { template: TEMPLATE } },
    { status: 201, body: { template: TEMPLATE, warnings: ['interpolate needs two different keyframes'] } },
    { status: 200, body: { template: TEMPLATE, warnings: [] } },
    { status: 200, body: { deleted: true, id: TEMPLATE.id } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listTemplates({ scope: 'user', kind: 'code', category: ['lower-thirds', 'cta'], search: '100% sale', cursor: 'c1', limit: 50 })
  assert.deepEqual(page, { templates: [TEMPLATE], nextCursor: 'eyJvZmZzZXQiOjF9' })
  assert.deepEqual(await client.listTemplateCategories({ scope: 'all' }), { categories: [{ category: 'lower-thirds', count: 4 }], nextCursor: null })
  assert.deepEqual(await client.getTemplate(TEMPLATE.id), TEMPLATE)
  const created = await client.createTemplate({ fromItem: { projectId: 'p1', itemId: 'g1' }, category: 'lower-thirds' })
  assert.deepEqual(created.warnings, ['interpolate needs two different keyframes'])
  await client.updateTemplate(TEMPLATE.id, { props: { title: 'Hi' } }, { expectedVersion: 3 })
  assert.deepEqual(await client.deleteTemplate(TEMPLATE.id), { deleted: true, id: TEMPLATE.id })

  assert.deepEqual(
    calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname}`),
    [
      'GET /api/v1/templates',
      'GET /api/v1/templates/categories',
      `GET /api/v1/templates/${TEMPLATE.id}`,
      'POST /api/v1/templates',
      `PATCH /api/v1/templates/${TEMPLATE.id}`,
      `DELETE /api/v1/templates/${TEMPLATE.id}`,
    ],
  )
  const params = new URL(calls[0]!.url).searchParams
  assert.deepEqual(
    { scope: params.get('scope'), kind: params.get('kind'), category: params.getAll('category'), search: params.get('search'), cursor: params.get('cursor'), limit: params.get('limit') },
    { scope: 'user', kind: 'code', category: ['lower-thirds', 'cta'], search: '100% sale', cursor: 'c1', limit: '50' },
  )
  assert.deepEqual(JSON.parse(String(calls[3]?.init?.body)), { fromItem: { projectId: 'p1', itemId: 'g1' }, category: 'lower-thirds' })
  // The version read rides the body, where the route reads it.
  assert.deepEqual(JSON.parse(String(calls[4]?.init?.body)), { props: { title: 'Hi' }, expectedVersion: 3 })
})

/**
 * ONE sort shape for every sortable listing (9.9, the app's "API Lists"): `sort` names a field of that list and `order`
 * is asc or desc. Table-driven over `LIST_SORTS`, so a listing that drifts to its own spelling (content's retired
 * `sort_by` / `sort_order`) fails here by name.
 */
test('every sortable listing sends sort and order, and only those names', async () => {
  const listings: Array<{ name: string; path: string; body: Record<string, unknown>; call: (c: ContentHero) => Promise<unknown> }> = [
    { name: 'listCards', path: '/api/v1/cards', body: { cards: [], total: 0, space: null }, call: (c) => c.listCards({ sort: LIST_SORTS.cards[3], order: 'asc' }) },
    { name: 'listProjects', path: '/api/v1/projects', body: { projects: [] }, call: (c) => c.listProjects({ sort: LIST_SORTS.projects[2], order: 'asc' }) },
    { name: 'listSpaces', path: '/api/v1/spaces', body: { spaces: [] }, call: (c) => c.listSpaces({ sort: LIST_SORTS.spaces[2], order: 'asc' }) },
    { name: 'listStyleLibraries', path: '/api/v1/style-libraries', body: { styleLibraries: [] }, call: (c) => c.listStyleLibraries({ sort: LIST_SORTS.styleLibraries[1], order: 'asc' }) },
    { name: 'listComments', path: '/api/v1/comments', body: { threads: [] }, call: (c) => c.listComments({ assetType: 'card', id: 'k1', sort: LIST_SORTS.comments[1], order: 'asc' }) },
    { name: 'listContent', path: '/api/v1/content', body: { content: [], total: 0 }, call: (c) => c.listContent({ sort: LIST_SORTS.content[2], order: 'asc' }) },
    { name: 'listMedia', path: '/api/v1/media', body: { media: [] }, call: (c) => c.listMedia({ sort: LIST_SORTS.media[2], order: 'asc' }) },
  ]
  const expected: Record<string, string> = { listCards: 'title', listProjects: 'title', listSpaces: 'cardCount', listStyleLibraries: 'name', listComments: LIST_SORTS.comments[1], listContent: 'publishedAt', listMedia: 'sizeBytes' }
  for (const l of listings) {
    const { fetch, calls } = stubFetch([{ status: 200, body: { ...l.body, nextCursor: null } }])
    await l.call(new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' }))
    const url = new URL(calls[0]!.url)
    assert.equal(url.pathname, l.path, l.name)
    assert.equal(url.searchParams.get('sort'), expected[l.name], `${l.name} must send sort`)
    assert.equal(url.searchParams.get('order'), 'asc', `${l.name} must send order`)
    for (const old of ['sort_by', 'sort_order', 'sortBy', 'sortOrder']) assert.equal(url.searchParams.has(old), false, `${l.name} sent ${old}`)
  }
})

test('listContent sends every filter camelCase and reads its items under content', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { content: [{ id: 'c1' }], total: 1, nextCursor: null } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await client.listContent({
    contentType: 'short', outlierScoreMin: 1, outlierScoreMax: 2, viewsMin: 3, viewsMax: 4, durationMin: 5, durationMax: 6,
    subscribersMin: 7, subscribersMax: 8, publishedAfter: 'a', publishedBefore: 'b', publicationDate: 'month',
    accountIds: ['x', 'y'], addedByYou: true, brandKitId: 'bk', favorited: true, search: 'hooks', sort: 'relevance',
  })
  assert.deepEqual(Object.fromEntries(new URL(calls[0]!.url).searchParams), {
    contentType: 'short', outlierScoreMin: '1', outlierScoreMax: '2', viewsMin: '3', viewsMax: '4', durationMin: '5', durationMax: '6',
    subscribersMin: '7', subscribersMax: '8', publishedAfter: 'a', publishedBefore: 'b', publicationDate: 'month', search: 'hooks',
    accountIds: 'x,y', addedByYou: 'true', brandKitId: 'bk', favorited: 'true', sort: 'relevance',
  })
  assert.equal(result.content[0]?.id, 'c1')
})

test('getContent sends the transcript window and search camelCase', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 'c1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getContent('c1', { startMs: 1, endMs: 2, transcriptSearch: 'hook' })
  assert.deepEqual(Object.fromEntries(new URL(calls[0]!.url).searchParams), { startMs: '1', endMs: '2', transcriptSearch: 'hook' })
})

test('listSpaces sends its filters, and spaces carry cardCount', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { spaces: [{ id: 's1', cardCount: 3 }], nextCursor: null } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const { spaces } = await client.listSpaces({ archived: true, favorited: true, search: 'client', sort: 'name', order: 'asc' })
  assert.deepEqual(Object.fromEntries(new URL(calls[0]!.url).searchParams), { archived: 'true', favorited: 'true', search: 'client', sort: 'name', order: 'asc' })
  assert.equal(spaces[0]?.cardCount, 3)
})

test('space writes send camelCase bodies', async () => {
  const { fetch, calls } = stubFetch([{ status: 201, body: { space: { id: 's1' } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.createSpace({ name: 'N', coverUrl: 'u', coverCrop: { v: 1, x: 0.1, y: 0.2, width: 0.5, height: 0.5, rotation: 0 }, duplicateFrom: 's0' })
  await client.updateSpace('s1', { coverUrl: null, coverCrop: null })
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), { name: 'N', coverUrl: 'u', coverCrop: { v: 1, x: 0.1, y: 0.2, width: 0.5, height: 0.5, rotation: 0 }, duplicateFrom: 's0' })
  assert.deepEqual(JSON.parse(String(calls[1]!.init?.body)), { coverUrl: null, coverCrop: null })
})

test('listTrackedAccounts sends camelCase filters and reads trackedAccounts; listConnectedAccounts reads connectedAccounts', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { trackedAccounts: [{ id: 't1' }], nextCursor: null } },
    { status: 200, body: { connectedAccounts: [{ id: 'c1' }], nextCursor: null } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const tracked = await client.listTrackedAccounts({ accountType: 'brand', brandKitId: 'bk' })
  assert.deepEqual(Object.fromEntries(new URL(calls[0]!.url).searchParams), { accountType: 'brand', brandKitId: 'bk' })
  assert.equal(tracked.trackedAccounts[0]?.id, 't1')
  const connected = await client.listConnectedAccounts()
  assert.equal(connected.connectedAccounts[0]?.id, 'c1')
})

test("a project's fields and settings are read by getProject and changed by updateProject, copies by duplicateProject", async () => {
  const settings = { fps: 30, loudness: -14, magneticTrack: false, linkage: true, linkedTracks: { media: true, audio: false, text: true } }
  const { fetch, calls } = stubFetch([
    { status: 200, body: { project: { id: 'p1', title: 'T', width: 1080, height: 1920, orientation: '9:16', ...settings } } },
    { status: 200, body: { project: { id: 'p1', title: 'T', revision: 3, state: {}, ...settings } } },
    { status: 201, body: { project: { id: 'p2' } } },
    { status: 201, body: { project: { id: 'p3' } } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const updated = await client.updateProject('p1', {
    title: 'T', brandKitId: null, coverPosition: { x: 50, y: 40 }, cover: { frame: 12 },
    orientation: '9:16', fps: 30, loudness: -14, magneticTrack: false, linkedTracks: { audio: false },
  })
  // The answer carries the settings as they now stand, read the same way get_project reads them.
  assert.equal(updated.id, 'p1')
  assert.equal(updated.magneticTrack, false)
  assert.deepEqual(updated.linkedTracks, { media: true, audio: false, text: true })
  const read = await client.getProject('p1')
  assert.equal(read.loudness, -14)
  assert.equal(read.magneticTrack, false)
  assert.equal((await client.duplicateProject('p1')).id, 'p2')
  assert.equal((await client.duplicateProject('p1', { versionId: 'v1' })).id, 'p3')
  assert.deepEqual(
    calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname}`),
    ['PATCH /api/v1/projects/p1', 'GET /api/v1/projects/p1', 'POST /api/v1/projects/p1/duplicate', 'POST /api/v1/projects/p1/duplicate'],
  )
  // A plain copy sends no body; a copy from a saved version names it. Break-verified: dropping the versionId body turns
  // this red.
  assert.equal(calls[2]!.init?.body, undefined)
  assert.deepEqual(JSON.parse(String(calls[3]!.init?.body)), { versionId: 'v1' })
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), {
    title: 'T', brandKitId: null, coverPosition: { x: 50, y: 40 }, cover: { frame: 12 },
    orientation: '9:16', fps: 30, loudness: -14, magneticTrack: false, linkedTracks: { audio: false },
  })
  // The timeline settings are gone: a project setting has one reader and one writer.
  assert.equal('getTimelineSettings' in client, false)
  assert.equal('updateTimelineSettings' in client, false)
})


test("a project's exports are read a page at a time", async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { exports: [{ exportId: 'e1', status: 'completed' }], nextCursor: 'n' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listExports('p 1', { limit: 5, cursor: 'c' })
  assert.equal(page.exports[0]?.exportId, 'e1')
  assert.equal(page.nextCursor, 'n')
  const url = new URL(calls[0]!.url)
  assert.equal(`${calls[0]!.init?.method} ${url.pathname}`, 'GET /api/v1/projects/p%201/exports')
  assert.equal(url.searchParams.get('limit'), '5')
  assert.equal(url.searchParams.get('cursor'), 'c')
})

test('share reaches one route: a project by its kind and id, media by their media ids', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { shared: true, shareUrl: 'https://share.example/p' } },
    { status: 200, body: { shared: false, shareUrl: null } },
    { status: 200, body: { shareUrl: 'https://pages.example/s', mediaIds: ['m-1', 'm-2'] } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await client.share({ assetType: 'project', id: 'p 1' }), { shared: true, shareUrl: 'https://share.example/p' })
  assert.equal((await client.share({ assetType: 'project', id: 'p 1', shared: false })).shareUrl, null)
  assert.deepEqual((await client.share({ mediaIds: ['m-1', 'm-2'], title: 'Set' })).mediaIds, ['m-1', 'm-2'])
  assert.deepEqual(
    calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname}`),
    ['POST /api/v1/share', 'POST /api/v1/share', 'POST /api/v1/share'],
  )
  // No `shared` when sharing: the server defaults it to true.
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), { assetType: 'project', id: 'p 1' })
  assert.deepEqual(JSON.parse(String(calls[1]!.init?.body)), { assetType: 'project', id: 'p 1', shared: false })
  // The two old methods are gone: one call shares every kind.
  assert.equal('shareProject' in client, false)
  assert.equal('shareMedia' in client, false)
  assert.deepEqual(JSON.parse(String(calls[2]!.init?.body)), { mediaIds: ['m-1', 'm-2'], title: 'Set' })
})

test('version history, undo and redo reach their routes with the bodies the API reads', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { versions: [{ id: 'v1' }], nextCursor: null } },
    { status: 201, body: { version: { id: 'v2', label: 'Before' } } },
    { status: 200, body: { revision: 9, kind: 'tracks' } },
    { status: 200, body: { version: { id: 'v1', label: 'Final' } } },
    { status: 200, body: { deleted: true } },
    { status: 200, body: { revision: 10, undidRevision: 8, label: 'Undid revision 8' } },
    { status: 200, body: { revision: 11, undidRevision: 10, label: 'Undid revision 10' } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.equal((await client.listProjectVersions('p1')).versions[0]?.id, 'v1')
  assert.equal((await client.createProjectVersion('p1', { label: 'Before' })).id, 'v2')
  assert.deepEqual(await client.restoreProjectVersion('p1', 'v1'), { revision: 9, kind: 'tracks' })
  assert.deepEqual(await client.updateProjectVersion('p1', 'v1', { label: 'Final' }), { id: 'v1', label: 'Final' })
  await client.deleteProjectVersion('p1', 'v1')
  assert.equal((await client.undo('p1', { expectedRevision: 9 })).undidRevision, 8)
  assert.equal((await client.redo('p1', { expectedRevision: 10 })).revision, 11)
  assert.deepEqual(
    calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname} ${c.init?.body ?? ''}`.trim()),
    [
      'GET /api/v1/projects/p1/versions',
      'POST /api/v1/projects/p1/versions {"label":"Before"}',
      'POST /api/v1/projects/p1/versions/v1',
      'PATCH /api/v1/projects/p1/versions/v1 {"label":"Final"}',
      'DELETE /api/v1/projects/p1/versions/v1',
      'POST /api/v1/projects/p1/undo {"expectedRevision":9}',
      'POST /api/v1/projects/p1/redo {"expectedRevision":10}',
    ],
  )
})

test('listMedia sends the library contract: a source partition, several types, and only completed', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { media: [{ mediaId: 'm1', fileName: 'a.mp4', sizeBytes: 2048, assetId: 'as1' }], nextCursor: null } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listMedia({ source: 'exports', contentType: ['video', 'doc'], status: 'completed', favorited: true, sort: 'fileName', order: 'asc' })
  assert.deepEqual(Object.fromEntries(new URL(calls[0]!.url).searchParams), {
    source: 'exports', contentType: 'video,doc', status: 'completed', favorited: 'true', sort: 'fileName', order: 'asc',
  })
  assert.equal(page.media[0]?.sizeBytes, 2048)
  assert.equal(page.media[0]?.assetId, 'as1')
})

test('responses are read camelCase: templates, brand kit media, versions', async () => {
  const { fetch } = stubFetch([
    { status: 200, body: { template: { id: 't1', propsSchema: null, durationFrames: 90, artboard: { width: 1920, height: 1080, content: { x: 0, y: 0, width: 960, height: 540 } }, codeMd5: 'abc' } } },
    { status: 200, body: { id: 'bk1', logos: [{ url: 'u', isPrimary: true, aspectRatio: '1:1' }], assets: [{ url: 'a', aspectRatio: '16:9' }], socialAccounts: [{ platform: 'instagram', avatarUrl: 'p' }] } },
    { status: 201, body: { version: { id: 'v1', kind: 'tracks', createdBy: 'u', authorName: 'T', label: null, triggerReason: 'manual', sizeBytes: 1, revision: 2, createdAt: 't' } } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const t = await client.getTemplate('t1')
  assert.equal(t.artboard?.content.width, 960)
  assert.equal(t.durationFrames, 90)
  const kit = await client.getBrandKit('bk1')
  assert.equal(kit.logos[0]?.isPrimary, true)
  assert.equal(kit.socialAccounts[0]?.avatarUrl, 'p')
  const v = await client.createProjectVersion('p1')
  assert.equal(v.triggerReason, 'manual')
})

/** The ordering contract: every hand-arranged list moves by neighbor or end, with the same three names. */
test('every hand-arranged list takes afterId, beforeId and position, on the route that moves it', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { post: { id: 'c' }, stage: { id: 's' }, template: { id: 't' }, warnings: [], account: { id: 'a' }, folder: { id: 'f' } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.createCard({ title: 'T', platform: 'youtube', position: 'top' })
  await client.updateCard('c1', { stage: 'Review', afterId: 'c2' })
  await client.createStage({ name: 'S', position: 'bottom' })
  await client.updateBrandKit('bk1', { beforeId: 'bk2' })
  await client.updateBrandKit('bk1', { sections: [{ key: 'about', afterId: 's2' }] })
  await client.updateAvatar('av1', { position: 'top' })
  await client.updateTrackedAccount('ta1', { afterId: 'ta2' })
  await client.updateFolder('f1', { moveItem: { item: { mediaId: 'm1' }, after: { cardId: 'c1' } } })
  await client.createTemplate({ name: 'N', category: 'c', code: 'x', position: 'top' })
  await client.updateTemplate('t1', { beforeId: 't2' })
  const sent = calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname} ${c.init?.body}`)
  assert.deepEqual(sent, [
    'POST /api/v1/cards {"title":"T","platform":"youtube","position":"top"}',
    'PATCH /api/v1/cards/c1 {"stage":"Review","afterId":"c2"}',
    'POST /api/v1/stages {"name":"S","position":"bottom"}',
    'PATCH /api/v1/brand-kits/bk1 {"beforeId":"bk2"}',
    'PATCH /api/v1/brand-kits/bk1 {"sections":[{"key":"about","afterId":"s2"}]}',
    'PATCH /api/v1/avatars/av1 {"position":"top"}',
    'PATCH /api/v1/accounts/ta1 {"afterId":"ta2"}',
    'PATCH /api/v1/library/folders/f1 {"moveItem":{"item":{"mediaId":"m1"},"after":{"cardId":"c1"}}}',
    'POST /api/v1/templates {"name":"N","category":"c","code":"x","position":"top"}',
    'PATCH /api/v1/templates/t1 {"beforeId":"t2"}',
  ])
  // The whole-list reorder is retired: no method sends orderedIds.
  assert.equal('reorderBrandKits' in client, false)
})

// Tracked accounts (plan tracked-accounts-api-v1): add takes a list on POST /api/v1/accounts, remove is a DELETE by id.
test('addTrackedAccounts posts the list; removeTrackedAccount deletes by id', async () => {
  const added = {
    trackedAccounts: [{ id: 'ta1', shortId: 'abcd1234', appUrl: 'u', platform: 'youtube', accountId: 'UC1', handle: 'mrbeast', name: 'MrBeast', avatarUrl: null, followerCount: 1, lastSyncedAt: null, syncStatus: 'pending', accountType: 'inspiration', outcome: 'added' }],
    refused: [{ platform: 'instagram', handleOrUrl: 'rival' }],
    refusal: { code: 'plan_limit', error: 'Tracking more than 3 accounts is part of the Hero plan. Upgrade to unlock it.', feature: 'inspiration_accounts', current: 3, limit: 3, plan: 'hero', actions: [] },
  }
  const { fetch, calls } = stubFetch([{ status: 201, body: added }, { status: 200, body: { id: 'ta1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const result = await client.addTrackedAccounts({
    accounts: [{ handleOrUrl: 'https://youtube.com/@mrbeast' }, { platform: 'instagram', handleOrUrl: 'rival' }],
    brandKitId: 'bk1',
  })
  assert.equal(result.trackedAccounts[0].outcome, 'added')
  assert.equal(result.refusal?.limit, 3)
  assert.deepEqual(await client.removeTrackedAccount('ta1'), { id: 'ta1' })
  const sent = calls.map((c) => `${c.init?.method} ${new URL(c.url).pathname} ${c.init?.body ?? ''}`)
  assert.deepEqual(sent, [
    'POST /api/v1/accounts {"accounts":[{"handleOrUrl":"https://youtube.com/@mrbeast"},{"platform":"instagram","handleOrUrl":"rival"}],"brandKitId":"bk1"}',
    'DELETE /api/v1/accounts/ta1 ',
  ])
})

test('addTrackedAccounts throws PlanLimitError when none could be tracked', async () => {
  const { fetch } = stubFetch([{ status: 402, body: { code: 'plan_limit', error: 'Tracking more than 3 accounts is part of the Hero plan. Upgrade to unlock it.', feature: 'inspiration_accounts', current: 3, limit: 3, plan: 'hero', actions: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await assert.rejects(
    client.addTrackedAccounts({ accounts: [{ platform: 'instagram', handleOrUrl: 'rival' }] }),
    (err: unknown) => err instanceof PlanLimitError && err.feature === 'inspiration_accounts' && err.limit === 3,
  )
})

/**
 * A surface's identity rides every request, and response listeners hear each request: sent, then answered with the
 * body or failed (an error response or none). This is what lets the MCP and the CLI tell their own formatting fault
 * from a failed request. Break-verified: dropping the failed notice on an error response makes the second tally settle.
 */
test('client identity headers and response events', async () => {
  const { AnswerTally } = await import('./answers.js')
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 'a' } }, { status: 500, body: { error: 'down' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, client: { channel: 'mcp', version: '9.9.9' } })
  const events: unknown[] = []
  const tally = new AnswerTally()
  const stop = client.observeResponses((e) => {
    events.push(e)
    tally.record(e)
  })
  await client.getStatus('x').catch(() => {})
  const headers = calls[0]!.init!.headers as Record<string, string>
  assert.equal(headers['X-ContentHero-Channel'], 'mcp')
  assert.equal(headers['X-ContentHero-Client'], 'mcp/9.9.9')
  assert.deepEqual(events, [{ type: 'sent' }, { type: 'answered', body: { id: 'a' } }])
  assert.deepEqual(tally.settledAnswer(), { body: { id: 'a' } })

  await assert.rejects(client.getStatus('y'))
  assert.deepEqual(events.slice(2), [{ type: 'sent' }, { type: 'failed' }])
  assert.equal(tally.settledAnswer(), null)

  const offline = new ContentHero({ apiKey: 'ch_live_test', fetch: (async () => { throw new TypeError('fetch failed') }) as FetchLike })
  const offlineTally = new AnswerTally()
  offline.observeResponses((e) => offlineTally.record(e))
  await assert.rejects(offline.getStatus('z'))
  assert.equal(offlineTally.settledAnswer(), null)

  stop()
  await client.getStatus('w').catch(() => {})
  assert.equal(events.length, 4)

  const plain = stubFetch([{ status: 200, body: {} }])
  await new ContentHero({ apiKey: 'ch_live_test', fetch: plain.fetch }).getStatus('v').catch(() => {})
  assert.equal((plain.calls[0]!.init!.headers as Record<string, string>)['X-ContentHero-Client'], undefined)
})

// ---------------------------------------------------------------------------
// Style libraries
// ---------------------------------------------------------------------------

const LIBRARY = { id: 'l1', shortId: 'sl_ab12cd', elementCount: 0, name: 'brand-motion', description: null, latestVersion: 2, archivedAt: null, createdAt: 'a', updatedAt: 'b' }

test('listStyleLibraries sends its filters, sort and paging, and reads the items under styleLibraries', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { styleLibraries: [LIBRARY], nextCursor: 'n1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listStyleLibraries({ archived: true, search: 'motion', sort: 'name', order: 'desc', limit: 10, cursor: 'c0' })
  assert.deepEqual(page, { styleLibraries: [LIBRARY], nextCursor: 'n1' })
  assert.equal(calls[0]?.init?.method, 'GET')
  const url = new URL(calls[0]!.url)
  assert.equal(url.pathname, '/api/v1/style-libraries')
  assert.deepEqual(Object.fromEntries(url.searchParams), { archived: 'true', search: 'motion', sort: 'name', order: 'desc', limit: '10', cursor: 'c0' })
  // Nothing is sent that was not asked for.
  const bare = stubFetch([{ status: 200, body: { styleLibraries: [], nextCursor: null } }])
  await new ContentHero({ apiKey: 'ch_live_test', fetch: bare.fetch, baseUrl: 'https://example.test' }).listStyleLibraries()
  assert.equal(bare.calls[0]?.url, 'https://example.test/api/v1/style-libraries')
})

test('getStyleLibrary pages the versions, or reads one version with its code', async () => {
  const detail = { ...LIBRARY, versions: [], versionsNextCursor: null, pinnedBy: [], version: null }
  const paged = stubFetch([{ status: 200, body: { styleLibrary: detail } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch: paged.fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await client.getStyleLibrary('brand motion', { limit: 5, cursor: 'c1' }), detail)
  assert.equal(paged.calls[0]?.url, 'https://example.test/api/v1/style-libraries/brand%20motion?limit=5&cursor=c1')

  const withVersion = { ...LIBRARY, version: { version: 2, notes: null, modules: [{ name: 'tokens', bytes: 18, exports: [{ name: 'a', kind: 'const' }] }], elements: [], code: { tokens: 'export const a = 1' } } }
  const one = stubFetch([{ status: 200, body: { styleLibrary: withVersion } }])
  const result = await new ContentHero({ apiKey: 'ch_live_test', fetch: one.fetch, baseUrl: 'https://example.test' }).getStyleLibrary('brand-motion', { version: 2, module: 'tokens' })
  assert.equal(result.version?.code?.tokens, 'export const a = 1')
  assert.equal(one.calls[0]?.url, 'https://example.test/api/v1/style-libraries/brand-motion?version=2&module=tokens')
})

test('createStyleLibrary and updateStyleLibrary send only the fields given', async () => {
  const created = stubFetch([{ status: 201, body: { styleLibrary: LIBRARY } }])
  const c1 = new ContentHero({ apiKey: 'ch_live_test', fetch: created.fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await c1.createStyleLibrary({ name: 'brand-motion', modules: { tokens: { code: 'x' } }, fromProject: { projectId: 'p1', modules: ['a'], revision: 4 } }), LIBRARY)
  assert.equal(`${created.calls[0]?.init?.method} ${created.calls[0]?.url}`, 'POST https://example.test/api/v1/style-libraries')
  assert.deepEqual(JSON.parse(created.calls[0]?.init?.body as string), { name: 'brand-motion', modules: { tokens: { code: 'x' } }, fromProject: { projectId: 'p1', modules: ['a'], revision: 4 } })

  const updated = stubFetch([{ status: 200, body: { styleLibrary: LIBRARY } }])
  const c2 = new ContentHero({ apiKey: 'ch_live_test', fetch: updated.fetch, baseUrl: 'https://example.test' })
  await c2.updateStyleLibrary('brand-motion', { description: null, baseVersion: 2, notes: 'n', modules: { tokens: { edits: [{ find: 'a', replace: 'b' }] }, old: null } })
  assert.equal(`${updated.calls[0]?.init?.method} ${updated.calls[0]?.url}`, 'PATCH https://example.test/api/v1/style-libraries/brand-motion')
  assert.deepEqual(JSON.parse(updated.calls[0]?.init?.body as string), {
    description: null, baseVersion: 2, notes: 'n', modules: { tokens: { edits: [{ find: 'a', replace: 'b' }] }, old: null },
  })
})

test('a style library is archived through archive with its own asset type, and has no delete', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { archived: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.archive({ assetType: 'style_library', id: 'l1' })
  assert.equal(calls[0]?.url, 'https://example.test/api/v1/archive')
  assert.deepEqual(JSON.parse(calls[0]?.init?.body as string), { assetType: 'style_library', id: 'l1' })
  assert.equal('deleteStyleLibrary' in client, false)
})

test('the style library tool texts are free of dashes', async () => {
  const { toolDescription, AGENT_CONTRACT } = await import('./contract.generated.js')
  for (const name of ['list_style_libraries', 'get_style_library', 'create_style_library', 'update_style_library'] as const) {
    assert.doesNotMatch(toolDescription(name), /[\u2013\u2014]/)
    assert.doesNotMatch(JSON.stringify(AGENT_CONTRACT.tools.find((t) => t.name === name)!.inputSchema), /[\u2013\u2014]/)
  }
})

test('getMedia returns an audio variation with its recorded facts, and one without any as it came', async () => {
  const { fetch } = stubFetch([
    {
      status: 200,
      body: {
        mediaId: 'Abc12345',
        type: 'audio',
        variations: [
          { mediaId: 'Abc12345-1', url: 'u1', status: 'completed', isFavorited: false, isArchived: false, audio: { sizeBytes: 480000, mimeType: 'audio/mpeg', durationSeconds: 30, derivedBitrateKbps: 128 } },
          { mediaId: 'Abc12345-2', url: 'u2', status: 'completed', isFavorited: false, isArchived: false, audio: { mimeType: 'audio/wav' } },
          { mediaId: 'Abc12345-3', url: 'u3', status: 'completed', isFavorited: false, isArchived: false },
        ],
      },
    },
  ])
  const client = new ContentHero({ apiKey: 'k', baseUrl: 'https://x.test', fetch })
  const item = await client.getMedia('Abc12345')
  assert.deepEqual(item.variations[0]!.audio, { sizeBytes: 480000, mimeType: 'audio/mpeg', durationSeconds: 30, derivedBitrateKbps: 128 })
  assert.deepEqual(item.variations[1]!.audio, { mimeType: 'audio/wav' })
  assert.equal(item.variations[2]!.audio, undefined)
})

test('getMedia returns an audio variation with its recorded facts, and one without any as it came', async () => {
  const v = { status: 'completed', isFavorited: false, isArchived: false }
  const { fetch } = stubFetch([
    {
      status: 200,
      body: {
        mediaId: 'Abc12345',
        type: 'audio',
        variations: [
          { mediaId: 'Abc12345-1', url: 'u1', ...v, audio: { sizeBytes: 480000, mimeType: 'audio/mpeg', durationSeconds: 30, derivedBitrateKbps: 128 } },
          { mediaId: 'Abc12345-2', url: 'u2', ...v, audio: { mimeType: 'audio/wav' } },
          { mediaId: 'Abc12345-3', url: 'u3', ...v },
        ],
      },
    },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test/' })
  const item = await client.getMedia('Abc12345')
  assert.deepEqual(item.variations[0]!.audio, { sizeBytes: 480000, mimeType: 'audio/mpeg', durationSeconds: 30, derivedBitrateKbps: 128 })
  assert.deepEqual(item.variations[1]!.audio, { mimeType: 'audio/wav' })
  assert.equal(item.variations[2]!.audio, undefined)
})

test('getTranscript by mediaId sends the recording and its window in its own seconds, and returns the media shape', async () => {
  const result = { mediaId: 'm1', mediaTranscribed: true, startMs: 1500, endMs: 4000, wordCount: 2, text: 'hello there', nextCursor: null }
  const { fetch, calls } = stubFetch([{ status: 200, body: result }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const r = await client.getTranscript({ mediaId: 'm1', startSeconds: 1.5, endSeconds: 4, granularity: 'word', limit: 50, cursor: 'C' })
  const url = new URL(calls[0]?.url ?? '')
  assert.equal(url.pathname, '/api/v1/editor/transcript')
  assert.equal(url.searchParams.get('mediaId'), 'm1')
  assert.equal(url.searchParams.get('projectId'), null)
  assert.equal(url.searchParams.get('startSeconds'), '1.5')
  assert.equal(url.searchParams.get('endSeconds'), '4')
  assert.equal(url.searchParams.get('granularity'), 'word')
  assert.equal(url.searchParams.get('limit'), '50')
  assert.equal(url.searchParams.get('cursor'), 'C')
  assert.equal('mediaId' in r && r.mediaId, 'm1')
})

test('getTranscript by projectId keeps the positional form and sends the project alone', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { projectId: 'p1', segments: [], segmentCount: 0, mediaTranscribed: true } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.getTranscript('p1', { startMs: 100, endMs: 900, search: 'hi' })
  const url = new URL(calls[0]?.url ?? '')
  assert.equal(url.searchParams.get('projectId'), 'p1')
  assert.equal(url.searchParams.get('mediaId'), null)
  assert.equal(url.searchParams.get('startMs'), '100')
  assert.equal(url.searchParams.get('search'), 'hi')
})

test('getTranscript refuses a bad address or window before any request', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: {} }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const bad: Array<Record<string, unknown>> = [
    {},
    { projectId: 'p1', mediaId: 'm1' },
    { mediaId: 'm1', startMs: 5 },
    { mediaId: 'm1', search: 'x' },
    { projectId: 'p1', startSeconds: 1 },
    { mediaId: 'm1', startSeconds: -1 },
    { mediaId: 'm1', startSeconds: 5, endSeconds: 5 },
    { mediaId: 'm1', endSeconds: Number.NaN },
  ]
  for (const q of bad) await assert.rejects(client.getTranscript(q as never), ContentHeroError)
  assert.equal(calls.length, 0)
})

test('getProject asks for the modules index alone and reads it back', async () => {
  const index = [{ name: 'intro', usedBy: 2, unused: false, bytes: 1234 }]
  const { fetch, calls } = stubFetch([{ status: 200, body: { project: { id: 'p1', parts: ['modulesIndex'], modulesIndex: index } } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const r = await client.getProject('p1', { modulesIndex: true })
  assert.equal(new URL(calls[0]?.url ?? '').searchParams.get('modulesIndex'), 'true')
  assert.deepEqual(r.modulesIndex, index)
})

test('updateMedia patches the media route with name and description and returns the item', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { mediaId: 'a1B2c3D4', name: 'New', description: 'About' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const item = await client.updateMedia('a1B2c3D4', { name: 'New', description: 'About' })
  assert.equal(calls[0]?.init?.method, 'PATCH')
  assert.equal(new URL(calls[0]!.url).pathname, '/api/v1/media/a1B2c3D4')
  assert.equal(calls[0]?.init?.body, '{"name":"New","description":"About"}')
  assert.equal(item.name, 'New')
  assert.equal(item.description, 'About')
})

test('searchBrandKnowledge sends the query under the name the route reads', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { results: [] } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  await client.searchBrandKnowledge('kit-1', 'tone of voice').catch(() => undefined)
  const url = new URL(calls[0]?.url ?? '')
  assert.equal(url.searchParams.get('query'), 'tone of voice')
  assert.equal(url.searchParams.has('q'), false)
})

test('image controls serialize without changing names or values', async () => {
  const { fetch, calls } = stubFetch([{ status: 202, body: { outputId: 'image', status: 'processing' } }])
  const client = new ContentHero({ apiKey: 'k', fetch })
  for (const frameCount of [9, 'auto', '16']) {
    const request = { modelId: 'image-model', quality: 'medium', outputFormat: 'gif', parameters: { background: 'auto' }, frameCount, frameDurationMs: 200, frameSize: '512x512' }
    await client.generate(request)
    const { outputId, ...body } = JSON.parse(String(calls.at(-1)?.init?.body))
    assert.ok(outputId)
    assert.deepEqual(body, request)
  }
})

test('image validation refusals preserve the server message', async () => {
  const messages = [
    'Output format GIF is unavailable with reference images',
    'Output format SVG is unavailable with reference images',
    'Transparent background is unavailable for JPEG; choose an output format that supports transparency',
    'GIF frame size and frame count exceed the sprite sheet limits',
    'frameCount is available only for GIF output',
    'frameSize must be a string',
    'Frame duration must be from 20 to 2000 in steps of 10',
    "Quality 'auto' is not supported by 'image-model'",
    "model 'image-model' does not support frameSize",
  ]
  const { fetch } = stubFetch(messages.map(error => ({ status: 400, body: { error } })))
  const client = new ContentHero({ apiKey: 'k', fetch })
  for (const message of messages) {
    await assert.rejects(client.generate({ modelId: 'image-model' }), (err: unknown) => {
      assert.ok(err instanceof ValidationError)
      assert.equal(err.message, message)
      return true
    })
  }
})

test('existing image requests retain their body without image control defaults', async () => {
  const { fetch, calls } = stubFetch([{ status: 202, body: { outputId: 'image', status: 'processing' } }])
  const client = new ContentHero({ apiKey: 'k', fetch })
  for (const modelId of ['gpt-image-1.5', 'gpt-image-2', 'gpt-image-2.5-sunburst', 'nano-banana-2']) {
    const request = { modelId, prompt: 'a cat', resolution: '1K', references: { images: ['https://cdn.test/ref.png'] } }
    await client.generate(request)
    const { outputId, ...body } = JSON.parse(String(calls.at(-1)?.init?.body))
    assert.deepEqual(body, request)
  }
})

test('video controls serialize through submission and cost preview without defaults', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { creditsEstimate: 1 } }])
  const client = new ContentHero({ apiKey: 'k', fetch })
  const requests: import('./types.js').GenerateRequest[] = [
    { modelId: 'video', parameters: { draft: true } },
    { modelId: 'video', parameters: { draft: false } },
    { modelId: 'video', upgradeFromOutputId: 'draft', upgradeSlot: 0, parameters: { outputFormat: 'mov', returnLastFrame: true } },
    { modelId: 'video', upgradeFromOutputId: 'draft', upgradeSlot: 1, parameters: { returnLastFrame: false } },
    { modelId: 'video', prompt: 'a bird', duration: 4, references: { startFrame: 'image' } },
  ]
  for (const request of requests) {
    for (const cost of [false, true]) {
      if (cost) await client.estimateCost(request)
      else await client.generate(request)
      const { outputId, getCost, ...body } = JSON.parse(String(calls.at(-1)?.init?.body))
      assert.equal(getCost, cost ? true : undefined)
      assert.deepEqual(body, request)
    }
  }
})

test('lip sync sources and voice fields serialize unchanged for submission and preview', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { creditsEstimate: 1 } }])
  const client = new ContentHero({ apiKey: 'k', fetch })
  for (const source of [{ images: ['portrait'] }, { videos: ['source-video'] }]) {
    for (const voice of [{ references: { ...source, audio: ['speech'] }, durationSeconds: 4.2 }, { references: source, text: 'Hello', voiceId: 'voice', voiceName: 'Speaker' }]) {
      const request: import('./types.js').GenerateRequest = { modelId: 'declared-model', contentType: 'video', kind: 'lip-sync', prompt: 'Smile', resolution: '720p', ...voice }
      for (const cost of [false, true]) {
        if (cost) await client.estimateCost(request)
        else await client.generate(request)
        const { outputId, getCost, ...body } = JSON.parse(String(calls.at(-1)?.init?.body))
        assert.equal(getCost, cost ? true : undefined)
        assert.deepEqual(body, request)
      }
    }
  }
})

test('lip sync missing and wrong source refusals preserve server text on both paths', async () => {
  const cases = [
    { references: undefined, message: "model 'video-model' requires a base video in references.videos" },
    { references: { images: ['portrait'] }, message: "model 'video-model' dubs a video and does not accept an image; pass a video URL in references.videos" },
  ]
  for (const { references, message } of cases) {
    const { fetch } = stubFetch([{ status: 400, body: { error: message } }])
    const client = new ContentHero({ apiKey: 'k', fetch })
    const request = { modelId: 'video-model', kind: 'lip-sync' as const, references, text: 'Hello', voiceId: 'voice' }
    for (const cost of [false, true]) {
      await assert.rejects(cost ? client.estimateCost(request) : client.generate(request), (err: unknown) => {
        assert.ok(err instanceof ValidationError)
        assert.equal(err.message, message)
        return true
      })
    }
  }
})

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

const THREAD = { id: 'm1', assetType: 'project', targetId: 'p1', resolved: false, needsReply: true, addressedTo: [], anchor: null, messages: [], createdAt: 'a' }

test('listComments sends the target, its filters, sort and paging, and nothing it was not asked for', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: { threads: [THREAD], nextCursor: 'n1' } }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  const page = await client.listComments({ assetType: 'project', id: 'p1', status: 'all', needsReply: true, mentionsMe: false, fromSec: 1.5, toSec: 9, slideId: 's1', sort: LIST_SORTS.comments[0], order: 'desc', limit: 10, cursor: 'c0' })
  assert.deepEqual(page, { threads: [THREAD], nextCursor: 'n1' })
  const url = new URL(calls[0]!.url)
  assert.equal(url.pathname, '/api/v1/comments')
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    assetType: 'project', id: 'p1', status: 'all', needsReply: 'true', mentionsMe: 'false', fromSec: '1.5', toSec: '9', slideId: 's1', sort: LIST_SORTS.comments[0], order: 'desc', limit: '10', cursor: 'c0',
  })
  const bare = stubFetch([{ status: 200, body: { threads: [], nextCursor: null } }])
  await new ContentHero({ apiKey: 'ch_live_test', fetch: bare.fetch, baseUrl: 'https://example.test' }).listComments({ assetType: 'card', id: 'k1' })
  assert.equal(bare.calls[0]?.url, 'https://example.test/api/v1/comments?assetType=card&id=k1')
})

test('the comment writes send their bodies to their routes and return the thread', async () => {
  const { fetch, calls } = stubFetch([
    { status: 200, body: { thread: THREAD } },
    { status: 200, body: { thread: THREAD } },
    { status: 200, body: { thread: THREAD } },
    { status: 200, body: { thread: THREAD } },
  ])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, baseUrl: 'https://example.test' })
  assert.deepEqual(await client.getComment('m 1'), THREAD)
  assert.deepEqual(await client.createComment({ assetType: 'project', id: 'p1', body: 'Too dark', anchor: { target: 'picture', startSec: 2, x: 0.5, y: 0.5 }, expectedRevision: 3 }), THREAD)
  assert.deepEqual(await client.replyToComment('m1', { body: 'Brightened', mentions: ['u1'] }), THREAD)
  assert.deepEqual(await client.resolveComment('m1', { resolved: true, note: 'Done' }), THREAD)
  const seen = calls.map((c) => ({ method: c.init?.method, path: new URL(c.url).pathname, body: c.init?.body ? JSON.parse(String(c.init.body)) : null }))
  assert.deepEqual(seen, [
    { method: 'GET', path: '/api/v1/comments/m%201', body: null },
    { method: 'POST', path: '/api/v1/comments', body: { assetType: 'project', id: 'p1', body: 'Too dark', anchor: { target: 'picture', startSec: 2, x: 0.5, y: 0.5 }, expectedRevision: 3 } },
    { method: 'POST', path: '/api/v1/comments/m1/replies', body: { body: 'Brightened', mentions: ['u1'] } },
    { method: 'PATCH', path: '/api/v1/comments/m1', body: { resolved: true, note: 'Done' } },
  ])
})


test('reported client identity is sanitized and encoded without changing credentials', async () => {
  const { fetch, calls } = stubFetch([{ status: 200, body: {} }, { status: 200, body: {} }])
  const client = new ContentHero({ apiKey: 'ch_live_test', fetch, client: { channel: 'mcp', version: '1', reportedName: 'claude-code\r\n' } })
  await client.getStatus('one')
  assert.equal((calls[0]!.init!.headers as Record<string, string>)['X-ContentHero-Agent'], 'claude-code')
  client.setReportedClientName('AI 🤖')
  await client.getStatus('two')
  assert.equal(decodeURIComponent((calls[1]!.init!.headers as Record<string, string>)['X-ContentHero-Agent']!), 'AI 🤖')
})

test('brand kit suggestions survive every read mode and edited decisions reach PATCH', async () => {
  const suggestions = [{ id: 's1', target: 'section', sectionId: 'section', proposed: 'New', current: 'Old', currentVersion: 2, createdAt: 't' }]
  const { fetch, calls } = stubFetch([{ status: 200, body: { id: 'kit', name: 'Kit', sections: [], suggestions } }])
  const client = new ContentHero({ apiKey: 'key', fetch })
  assert.deepEqual((await client.getBrandKit('kit')).suggestions, suggestions)
  assert.deepEqual((await client.getBrandKit('kit', { detail: 'summary' })).suggestions, suggestions)
  assert.deepEqual((await client.getBrandKit('kit', { tabs: ['voice'] })).suggestions, suggestions)
  const resolveSuggestions = [{ id: 's1', action: 'approve' as const, value: '' }, { id: 's2', action: 'reject' as const }]
  await client.updateBrandKit('kit', { resolveSuggestions })
  assert.deepEqual(JSON.parse(calls[3].init?.body as string), { resolveSuggestions })
})

test('suggestion resolution exposes the typed conflict without retrying PATCH', async () => {
  const conflict = { id: 's1', status: 'stale', current: 'Concurrent body', currentVersion: 3 }
  const { fetch, calls } = stubFetch([{ status: 409, body: { error: 'Suggestion changed', code: 'brand_kit_suggestion_conflict', conflict } }])
  const client = new ContentHero({ apiKey: 'key', fetch })
  await assert.rejects(client.updateBrandKit('kit', { resolveSuggestions: [{ id: 's1', action: 'approve' }] }), (error: unknown) => {
    assert.ok(error instanceof ConflictError)
    assert.equal(error.code, 'brand_kit_suggestion_conflict')
    assert.deepEqual(error.conflict, conflict)
    return true
  })
  assert.equal(calls.length, 1)
})

test('extractBrandKit refresh uses the existing extract route and preserves running conflicts', async () => {
  const { fetch, calls } = stubFetch([
    { status: 202, body: { import: { extract: { status: 'enqueued' }, synthesis: null } } },
    { status: 409, body: { error: 'Already running' } },
  ])
  const client = new ContentHero({ apiKey: 'key', fetch })
  assert.deepEqual(await client.extractBrandKit('kit'), { extract: { status: 'enqueued' }, synthesis: null })
  assert.ok(calls[0].url.endsWith('/api/v1/brand-kits/kit/extract'))
  assert.equal(calls[0].init?.method, 'POST')
  await assert.rejects(client.extractBrandKit('kit'), ConflictError)
  assert.equal(calls.length, 2)
})
