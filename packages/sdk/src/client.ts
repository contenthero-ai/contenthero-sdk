import { cleanCommentClientName } from './comment-author.js'
/**
 * The ContentHero client: a thin, typed wrapper over the /api/v1 surface.
 *
 * Identity is the API key. The key resolves the owning account server-side, so
 * the SDK never sends a user id. Generation is always-async on the wire; the
 * SDK offers both a fire-and-forget `generate` and a `generateAndWait` that
 * polls to a terminal state for you.
 */

import {
  ContentHeroError,
  errorFromResponse,
  GenerationFailedError,
  GenerationInterruptedError,
  GenerationTimeoutError,
  type SubmittedJob,
} from './errors.js'
import { AGENT_CONTRACT, type ContractApp, type DETAIL_LEVELS, type MEDIA_KINDS } from './contract.generated.js'
import { readCreateUpload, runUpload } from './upload.js'
import type {
  CropValue,
  Folder,
  FolderContents,
  GetFolderOptions,
  MediaListResult,
  PageOptions,
  ProjectListResult,
  SearchMediaPage,
  CreateFolderInput,
  UpdateFolderInput,
  BrandKitAccountInput,
  AddBrandKnowledgeInput,
  Avatar,
  CreateAvatarRequest,
  CreateAvatarResult,
  UpdateAvatarRequest,
  UpdateAvatarResult,
  AddAvatarLooksResult,
  AddAvatarSheetsResult,
  Account,
  AccountUpdate,
  BrandKit,
  BrandKitSummaryRead,
  BrandKitSectionFilter,
  BrandKitSectionsRead,
  BrandKnowledgeDetail,
  BrandKnowledgeItem,
  BrandKnowledgeListResult,
  BrandKnowledgeMatch,
  ConnectedAccount,
  ListTrackedAccountsOptions,
  AddTrackedAccountsInput,
  AddTrackedAccountsResult,
  ListContentOptions,
  GetContentOptions,
  ContentListResult,
  ContentDetail,
  ContentAnalysisResult,
  ContentAnalysisKind,
  ContentAnalysisCostEstimate,
  ContentVideoResolution,
  ContentScenesResult,
  ContentVideoResult,
  TrackedAccountDetail,
  SearchBrandKnowledgeOptions,
  CostEstimate,
  CreateCardInput,
  UpdateBrandKitInput,
  CreateBrandKitInput,
  BrandImportOutcome,
  GenerateReferenceSheetRequest,
  GenerateRequest,
  GenerateResult,
  Generation,
  EditAudioRequest,
  EditAudioResult,
  ListMediaOptions,
  ListVoicesOptions,
  ListBrandKitsOptions,
  ListCardsOptions,
  ListStagesOptions,
  FavoriteInput,
  UpdateMediaInput,
  ShareInput,
  ShareItemInput,
  ProjectShare,
  ShareMediaInput,
  MediaShare,
  ArchiveInput,
  TrashInput,
  ApplyEditorOpsInput,
  ApplyEditorOpsResult,
  ProjectDetail,
  ProjectParts,
  ViewResult,
  ViewInput,
  GetProjectOptions,
  ListProjectsInput,
  CreateProjectInput,
  ImportProjectInput,
  StartExportInput,
  StartAppExportInput,
  AppId,
  AppInputs,
  AppIndexEntry,
  AppSchema,
  AppItemTypes,
  AppItemListResult,
  ListAppItemsOptions,
  ExportJob,
  ExportQuote,
  ExportFormatCatalog,
  LinkFormats,
  CodeGuide,
  EffectList,
  EffectDetail,
  LayerTypeCatalog,
  TimelineTypeCatalog,
  TimelineSchemaIndex,
  TimelineSchemaEntry,
  EditorSchemaOptions,
  LayerSchemaIndex,
  LayerSchemaEntry,
  TypeCatalogOptions,
  TranscriptResult,
  MediaTranscriptResult,
  ProjectTranscriptOptions,
  TranscriptQuery,
  MediaItem,
  MediaSource,
  SearchMediaOptions,
  MediaBatchItem,
  MediaBatchResult,
  AbortUploadResult,
  CompletedUploadPart,
  CreateUploadInput,
  CreateUploadResult,
  SignedUploadPart,
  UploadOptions,
  UploadPartsListing,
  ImportInput,
  LocalImportEstimate,
  LocalImportInput,
  LocalImportStarted,
  ImportedMedia,
  ImportStarted,
  UploadedMedia,
  ModelInfo,
  PlatformSummary,
  PlatformSchema,
  KlingElement,
  CreateKlingElementRequest,
  Template,
  ListTemplatesOptions,
  TemplateListResult,
  TemplateFields,
  CreateTemplateRequest,
  TemplateWriteResult,
  Stage,
  Space,
  CardAsset,
  Post,
  CardDetail,
  CardListResult,
  StageListResult,
  PostPlatform,
  CardSummary,
  Tag,
  PublishResult,
  TranscribeRequest,
  TranscribeAudioRequest,
  TranscribeLinkRequest,
  LinkTranscription,
  TranscribePostRequest,
  Transcription,
  TranscribeCostEstimate,
  DownloadResult,
  UpdateCardInput,
  PostInput,
  CardAssetInput,
  Voice,
  WaitOptions,
  KlingElementListResult,
  ListTemplateCategoriesOptions,
  TemplateCategoryListResult,
  AvatarListResult,
  VoiceListResult,
  BrandKitListResult,
  FolderListResult,
  TagListResult,
  ListSpacesOptions,
  SpaceListResult,
  StyleLibrary,
  StyleLibraryDetail,
  StyleLibraryListResult,
  CommentListResult,
  CommentThread,
  ListCommentsOptions,
  CreateCommentRequest,
  ReplyToCommentRequest,
  ResolveCommentRequest,
  ListStyleLibrariesOptions,
  GetStyleLibraryOptions,
  CreateStyleLibraryRequest,
  UpdateStyleLibraryRequest,
  TrackedAccountListResult,
  ConnectedAccountListResult,
  UpdateProjectInput,
  ProjectWithSettings,
  ProjectVersionListResult,
  ExportListResult,
  CreatedProjectVersion,
  RestoredProjectVersion,
  UndoInput,
  RedoInput,
  UndoResult,
  SortOptions,
  ProjectSummary,
  Placement,
  JobKind,
  JobStatus,
  JobStatusResult,
  JobStatusUnanswered,
  JobTarget,
  RenderError,
} from './types.js'

/** Minimal fetch signature, so a custom implementation can be injected. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface ContentHeroOptions {
  /**
   * API key (`ch_live_...`). Falls back to the `CONTENTHERO_API_KEY`
   * environment variable when omitted.
   */
  apiKey?: string
  /**
   * An OAuth access token the caller already holds, sent as the Bearer in place of an API key. For a server acting on
   * behalf of a person who signed in with OAuth (the hosted MCP): the token is the credential, so no API key is
   * created or revealed. Exactly one of `apiKey` and `accessToken` may be given; the environment key is ignored when
   * a token is passed.
   */
  accessToken?: string
  /**
   * API base URL. Falls back to `CONTENTHERO_BASE_URL`, then the production
   * host. Override for self-hosted or preview environments.
   */
  baseUrl?: string
  /** Custom fetch implementation. Defaults to the global `fetch`. */
  fetch?: FetchLike
  /**
   * Which ContentHero client is calling, sent on every request: `channel` as `X-ContentHero-Channel` (it attributes
   * spends to the MCP or the CLI) and `channel/version` as `X-ContentHero-Client` (it tells the server which installed
   * clients are behind it). Omit for a direct SDK caller.
   */
  client?: ClientIdentity
}

/** A ContentHero client by surface and installed version. */
export interface ClientIdentity {
  channel: 'mcp' | 'cli'
  version: string
  reportedName?: string
}

/**
 * One request as a response listener hears it, in the caller's async context: `sent` as it leaves, then `answered`
 * with the parsed body once the server answered it successfully, or `failed` (an error response or no response). A
 * surface uses it to keep the server's answer for a call, so a formatting fault after the server answered can still
 * hand that answer over, and a failed request is never mistaken for one.
 */
export type ResponseEvent = { type: 'sent' } | { type: 'answered'; body: unknown } | { type: 'failed' }

export type ResponseListener = (event: ResponseEvent) => void

const DEFAULT_BASE_URL = 'https://app.contenthero.ai'
/** A job is over only in one of these. `applying` (the file exists, the placement has not landed) is still running. */
const OVER: ReadonlySet<string> = new Set(['settled', 'failed'])

/** The parts of a `view` answer a render fills, and so the ones that can be busy or pending. */
const RENDER_PARTS = ['rendered', 'renderedSound'] as const
/** Less than this left of the wait, a pending render is handed back for the caller to read by its id. */
const VIEW_CONTINUE_MIN_MS = 1000
/** The pause before a pending render is read again, so an answer that came back at once is not asked for in a loop. */
const VIEW_CONTINUE_PAUSE_MS = 500

/** How often a write that carries its own client id is sent again after a transport failure, and the first pause. */
const WRITE_RETRIES = 2
const WRITE_RETRY_BASE_MS = 250
/** The most a pause gains from jitter, so callers that failed together do not retry together. */
const JITTER_MS = 250

export class ContentHero {
  /** The Bearer credential: an API key, or an OAuth access token (`ContentHeroOptions.accessToken`). */
  private readonly credential: string
  /**
   * The resolved API base url: explicit option, then CONTENTHERO_BASE_URL, then the stored config, then
   * production.
   *
   * ⚠️ PUBLIC so callers can build links against the SAME server this client talks to. The MCP widget's
   * Open button needs it, and resolving it a second time from the environment would disagree the moment
   * someone is authenticated through the config file rather than an env var.
   */
  readonly baseUrl: string
  private readonly fetchImpl: FetchLike
  /** The identity headers every request carries (`ContentHeroOptions.client`), empty for a direct SDK caller. */
  private readonly identityHeaders: Record<string, string>
  private readonly responseListeners = new Set<ResponseListener>()
  /** Per-project last-touched timestamp (ms). Presence is lit SERVER-SIDE (every project-scoped route broadcasts
   *  the badge), so this no longer drives per-call pings; it records which projects this client operated on so
   *  releaseProjectActivity / flushRelease can clear their badges promptly on exit, and debounces any explicit
   *  touchProjectActivity ping. */
  private readonly activityPingedAt = new Map<string, number>()
  /** Min gap between explicit presence pings for the same project, so a burst does not spam. */
  private static readonly ACTIVITY_DEBOUNCE_MS = 10_000

  constructor(options: ContentHeroOptions = {}) {
    if (options.apiKey && options.accessToken) {
      throw new Error('Pass either { apiKey } or { accessToken }, not both.')
    }
    const credential = options.accessToken ?? options.apiKey ?? readEnv('CONTENTHERO_API_KEY')
    if (!credential) {
      throw new Error(
        'A ContentHero credential is required. Pass { apiKey } or { accessToken }, or set CONTENTHERO_API_KEY.',
      )
    }
    const fetchImpl = options.fetch ?? (globalThis.fetch as FetchLike | undefined)
    if (!fetchImpl) {
      throw new Error(
        'No fetch implementation found. Use Node 20+ or pass a custom fetch via { fetch }.',
      )
    }
    this.credential = credential
    this.baseUrl = (options.baseUrl ?? readEnv('CONTENTHERO_BASE_URL') ?? DEFAULT_BASE_URL).replace(
      /\/+$/,
      '',
    )
    this.fetchImpl = fetchImpl
    this.identityHeaders = options.client
      ? { 'X-ContentHero-Channel': options.client.channel, 'X-ContentHero-Client': `${options.client.channel}/${options.client.version}` }
      : {}
    this.setReportedClientName(options.client?.reportedName)
  }

  /** MCP initialize client name. Display attribution only; never a credential. */
  setReportedClientName(name: string | null | undefined): this {
    const clean = cleanCommentClientName(name)
    if (clean) this.identityHeaders['X-ContentHero-Agent'] = encodeURIComponent(clean)
    else delete this.identityHeaders['X-ContentHero-Agent']
    return this
  }

  /**
   * Hear each request: sent, then answered or failed (`ResponseEvent`). Returns the function that stops listening. A
   * listener that throws is ignored: observing an answer never fails the call that got it.
   */
  observeResponses(listener: ResponseListener): () => void {
    this.responseListeners.add(listener)
    return () => this.responseListeners.delete(listener)
  }

  /**
   * Explicitly signal PRESENCE for a project. Presence is normally lit SERVER-SIDE now (every project-scoped API
   * route broadcasts the "Editing via MCP/CLI" badge for the resolved project), so the SDK's own methods no longer
   * each call this. It remains for an external consumer that wants to signal presence ahead of working on a
   * project, and it records the project for prompt release on exit. Debounced + fire-and-forget: never throws,
   * never blocks, no-op without a projectId.
   */
  touchProjectActivity(projectId?: string | null): void {
    if (!projectId) return
    const now = Date.now()
    const last = this.activityPingedAt.get(projectId) ?? 0
    if (now - last < ContentHero.ACTIVITY_DEBOUNCE_MS) return
    this.activityPingedAt.set(projectId, now)
    void this.request('POST', '/api/v1/editor/activity', { projectId }).catch(() => {})
  }

  /**
   * Explicitly RELEASE presence so the badge clears promptly (no TTL lingering). Use in a `finally` when a
   * short-lived consumer (the CLI) finishes a command. Fire-and-forget.
   */
  releaseProjectActivity(projectId?: string | null): void {
    if (!projectId) return
    this.activityPingedAt.delete(projectId)
    void this.request('POST', '/api/v1/editor/activity', { projectId, release: true }).catch(() => {})
  }

  /**
   * AWAIT a presence release for every project this client pinged. The CLI calls this before the process exits
   * so the badge clears immediately (a short-lived process cannot rely on the sliding TTL). Best-effort:
   * resolves even if the releases fail.
   */
  async flushRelease(): Promise<void> {
    const ids = [...this.activityPingedAt.keys()]
    this.activityPingedAt.clear()
    await Promise.all(
      ids.map((projectId) =>
        this.request('POST', '/api/v1/editor/activity', { projectId, release: true }).catch(() => {}),
      ),
    )
  }

  /**
   * Submit a generation. Returns immediately. For image/video the result is
   * `status: 'processing'` (poll with `getStatus` or use `generateAndWait`);
   * audio returns `status: 'settled'` with `outputs` populated.
   *
   * The call carries one `outputId` (yours, or one made here), repeated on every retry after a transport failure, so a
   * retry returns the job already started (`idempotentReplay`) and never charges twice.
   */
  async generate(request: GenerateRequest): Promise<GenerateResult> {
    return this.requestWithRetry<GenerateResult>('POST', '/api/v1/studio/generate', withOutputId(request))
  }

  /** Fetch the current state of a generation by its id. */
  async getGeneration(outputId: string, init: { signal?: AbortSignal } = {}): Promise<Generation> {
    return this.request<Generation>(
      'GET',
      `/api/v1/studio/generate/${encodeURIComponent(outputId)}`,
      undefined,
      init,
    )
  }

  /**
   * Submit a generation and poll until it reaches a terminal state. Resolves
   * with the completed `Generation`, throws `GenerationFailedError` if it fails,
   * or `GenerationTimeoutError` if it does not finish within `timeoutMs` (the
   * server-side job may still complete; re-poll with `getStatus`).
   */
  async generateAndWait(request: GenerateRequest, options: WaitOptions = {}): Promise<Generation> {
    const submitted = await this.generate(request)
    const gen = await this.#waitAfterSubmit(submitted, options)
    // Carry the placement outcome (known at submit time) through to the completed record so the caller learns
    // where the asset landed + its id for chaining, without a separate lookup.
    return submitted.placement ? { ...gen, placement: submitted.placement } : gen
  }

  /**
   * Submit a Reference Sheet: a dense multi-panel reference sheet built from a
   * source image and/or a written description (one of them is required). A sheet
   * is a pipeline, not a registry model, so it has its own endpoint. Returns
   * immediately with `status: 'processing'`; poll with `getStatus` (sheets
   * are ordinary outputs) or use `generateReferenceSheetAndWait`.
   */
  async generateReferenceSheet(request: GenerateReferenceSheetRequest): Promise<GenerateResult> {
    return this.requestWithRetry<GenerateResult>('POST', '/api/v1/studio/reference-sheet', withOutputId(request))
  }

  /**
   * Submit a sheet and poll until it reaches a terminal state. Same semantics as
   * `generateAndWait`. Sheets render slowly (minutes), so size `timeoutMs`
   * accordingly or catch `GenerationTimeoutError` and re-poll with `getStatus`.
   */
  async generateReferenceSheetAndWait(
    request: GenerateReferenceSheetRequest,
    options: WaitOptions = {},
  ): Promise<Generation> {
    const submitted = await this.generateReferenceSheet(request)
    return this.#waitAfterSubmit(submitted, options)
  }

  /**
   * Poll a job that has ALREADY been submitted, converting any non-terminal failure into
   * an error that still carries the outputId.
   *
   * Once the POST succeeds the job is running and charged, so the outputId is the only
   * thing standing between a transient poll failure and a duplicate generation: a caller
   * that loses it has no way to resume and will almost certainly resubmit. A genuine
   * `GenerationFailedError` is terminal and passes through untouched.
   */
  async #waitAfterSubmit(submitted: { outputId: string } & SubmittedJob, options: WaitOptions): Promise<Generation> {
    return followSubmitted('generation', submitted.outputId, submitted, () => this.waitForGeneration(submitted.outputId, options))
  }

  /**
   * Estimate the credit cost of a generation without running it (the get_cost
   * preflight). Returns the same number the real generate would charge; it runs no
   * job and charges nothing. Audio covered by a BYO ElevenLabs key estimates 0.
   */
  async estimateCost(request: GenerateRequest): Promise<CostEstimate> {
    return this.request<CostEstimate>('POST', '/api/v1/studio/generate', { ...request, getCost: true })
  }

  /** Estimate the credit cost of a Reference Sheet without running it. */
  async estimateReferenceSheetCost(request: GenerateReferenceSheetRequest): Promise<CostEstimate> {
    return this.request<CostEstimate>('POST', '/api/v1/studio/reference-sheet', { ...request, getCost: true })
  }

  /**
   * Any background job's status by its id: a generation or an edit's output, an export, a brand kit read, an avatar,
   * a post's analysis or scene map, a transcript. The id alone names most jobs; pass `kind` for a full UUID, for the
   * kinds in `KINDS_NAMED_BY_KIND` (their id is the post or media they belong to), or when the server answers that the
   * id is ambiguous. Answers at once with where
   * the job is; `detail` is the kind's own resource (an output's is its `Generation`). `waitForStatus` waits.
   */
  async getStatus(id: string, options: { kind?: JobKind; signal?: AbortSignal } = {}): Promise<JobStatus> {
    const query = options.kind ? `?kind=${encodeURIComponent(options.kind)}` : ''
    return this.request<JobStatus>('GET', `/api/v1/status/${encodeURIComponent(id)}${query}`, undefined, {
      signal: options.signal,
    })
  }

  /**
   * Several jobs' statuses at once, with no waiting: each id answers on its own. An id the server cannot answer for
   * (it names nothing in your account, needs its kind, needs a scope the key lacks) comes back as `state:
   * 'unanswered'` with the server's reason, in its own place, so it never hides the others. Throws only for what
   * would fail every id alike: the key itself refused, the rate limit, or no answer at all.
   */
  async getStatuses(targets: JobTarget[], options: { signal?: AbortSignal } = {}): Promise<JobStatusResult[]> {
    return Promise.all(
      targets.map(async (target) => {
        const { id, kind } = jobTargetOf(target)
        try {
          return await this.getStatus(id, { kind, signal: options.signal })
        } catch (err) {
          return unansweredOrThrow(id, err)
        }
      }),
    )
  }

  /**
   * Wait for several jobs under ONE deadline. Each comes back finished (`settled` or `failed`), as last read when
   * the deadline came, or `unanswered` when the server cannot answer for its id (as in `getStatuses`), so one slow,
   * failed or unknown job never hides the others: read each `state`. Nothing throws for a failed job, an unknown id
   * or a timeout. A transient read error on one target falls back to a single snapshot within the same deadline.
   */
  async waitForStatus(targets: JobTarget[], options: Omit<WaitOptions, 'onPoll'> = {}): Promise<JobStatusResult[]> {
    const deadline = Date.now() + (options.timeoutMs ?? 600_000)
    return Promise.all(
      targets.map(async (target) => {
        const { id, kind } = jobTargetOf(target)
        try {
          return await this.#pollStatus(id, kind, { ...options, timeoutMs: Math.max(0, deadline - Date.now()) })
        } catch (err) {
          if (err instanceof StatusDeadline && err.last) return err.last
          // The server said this id names no job it can answer for: reading it again changes nothing.
          if (refusesTheId(err)) return unansweredOrThrow(id, err)
          const timer = deadlineSignal(deadline, options.signal)
          try {
            return await this.getStatus(id, { kind, signal: timer.signal })
          } catch (again) {
            return unansweredOrThrow(id, again)
          } finally {
            timer.release()
          }
        }
      }),
    )
  }

  /**
   * Poll an already-submitted generation to a terminal state. Pass an outputId
   * from a prior `generate` / `generateReferenceSheet` (e.g. one you got back when a
   * render was still in progress). Resolves with the completed `Generation` (or an
   * `abandoned` one, which is terminal without being a failure),
   * throws `GenerationFailedError` on failure, or `GenerationTimeoutError` if it
   * does not finish within `timeoutMs` (the server-side job may still complete;
   * re-poll). Also backs `generateAndWait` / `generateReferenceSheetAndWait`.
   *
   * The same wait as `waitForStatus`, read as an output: the server says when a generation is done (`settled`; the
   * window where its file exists but its placement has not landed reads `applying`), so this client holds no second
   * copy of that rule.
   */
  async waitForGeneration(
    outputId: string,
    options: WaitOptions = {},
  ): Promise<Generation> {
    const generationOf = (status: JobStatus | undefined): Generation | undefined =>
      status?.kind === 'output' ? status.detail : undefined
    let status: JobStatus
    try {
      status = await this.#pollStatus(outputId, 'output', options, (s) => {
        const gen = generationOf(s)
        if (gen) options.onPoll?.(gen)
      })
    } catch (err) {
      if (err instanceof StatusDeadline) throw new GenerationTimeoutError(outputId, undefined, generationOf(err.last))
      throw err
    }
    const generation = generationOf(status)
    if (!generation) throw new ContentHeroError(`${outputId} is not a generation (the server named it a ${status.kind}).`)
    if (status.state === 'failed') {
      throw new GenerationFailedError(generation.outputId, status.reason ?? generation.error ?? 'Generation failed', {
        generation,
      })
    }
    return generation
  }

  /**
   * One job, read until it is `settled` or `failed` (`applying` is still running), through `#pollWithin`. Running out of time throws a
   * `StatusDeadline` carrying the last status read, which each caller turns into its own answer.
   */
  async #pollStatus(
    id: string,
    kind: JobKind | undefined,
    options: Omit<WaitOptions, 'onPoll'>,
    onRead?: (status: JobStatus) => void,
  ): Promise<JobStatus> {
    return this.#pollWithin(
      (signal) => this.getStatus(id, { kind, signal }),
      (status) => {
        onRead?.(status)
        return OVER.has(status.state)
      },
      options,
      (last) => new StatusDeadline(id, last),
    )
  }

  /**
   * Read until `over` says the item is done, within ONE deadline nothing runs past: a read still in flight at the
   * deadline is cut, and the last pause is shortened to fit. The one poll loop behind every wait in this client.
   *
   * It used to check the deadline only after each read and then pause a full interval, with no limit on the read
   * itself, so a 50 second wait could run for a minute or more and an MCP call built on it ran past its host's 60
   * second ceiling (7.49). `timedOut` builds the error from the last value read, so the caller can show progress
   * without reading again.
   */
  async #pollWithin<T>(
    read: (signal: AbortSignal) => Promise<T>,
    over: (value: T) => boolean,
    options: WaitOptions,
    timedOut: (last: T | undefined) => Error,
  ): Promise<T> {
    const { pollIntervalMs = 3000, timeoutMs = 600_000, signal } = options
    const deadline = Date.now() + timeoutMs
    let last: T | undefined
    while (true) {
      if (Date.now() >= deadline) throw timedOut(last)
      const timer = deadlineSignal(deadline, signal)
      let value: T
      try {
        value = await read(timer.signal)
      } catch (err) {
        if (timer.expired()) throw timedOut(last)
        throw err
      } finally {
        timer.release()
      }
      last = value
      if (over(value)) return value
      const left = deadline - Date.now()
      if (left <= 0) throw timedOut(last)
      await sleep(Math.min(pollIntervalMs, left), signal)
    }
  }

  /**
   * Your ContentHero account: the credit balance, what is available, credits reserved for work in progress, this
   * month's spend and the monthly spend cap, the plan and auto top-up. Not a tracked social account
   * (`getTrackedAccount`).
   */
  async getAccount(): Promise<Account> {
    return this.request<Account>('GET', '/api/v1/account')
  }

  /**
   * Update your ContentHero account. Only the fields you pass change; a field the account does not have is refused.
   * `spendCap`: the monthly spend cap in credits, or `null` for no cap. Every credit spent counts toward it, and a
   * spend that would cross it is refused with `SpendCapReachedError`; it needs the `billing:write` scope (every key
   * has it) and the account's owner. Returns the account as it now is.
   */
  async updateAccount(fields: AccountUpdate): Promise<Account> {
    return this.request<Account>('PATCH', '/api/v1/account', fields)
  }

  /**
   * Transcribe speech to text, from one of three sources:
   *
   * - `audioUrl`: an audio file. Synchronous: the transcript comes back inline, with what it cost in `charge` (free
   *   only when the account's own ElevenLabs key covered it). Price it first with `estimateTranscribeCost`.
   * - `videoUrl`: a public video page (YouTube, Instagram, TikTok, X), read from its captions or audio. Answers a
   *   `LinkTranscription`: the words with the video's title, channel, view count and length where the platform gives
   *   them, and what it cost in `charge`. Priced flat by where the words come from, and free once they are held; an
   *   `unavailable` answer carries `reason` and charges nothing. Price it first with `estimateTranscribeCost`.
   * - `contentId`: a tracked post, read from its video page's captions with no download, priced and saved as a video
   *   link's are. With `wordTimed`, or `slide` for a carousel's video, the copy `analyzeContent` kind `video`
   *   downloaded is transcribed word by word: charged once, to whoever asks first, for what was heard, and free once
   *   its words exist or are being made. The post's one video becomes its live transcript, which `getContent` then
   *   reads; a carousel slide's stays with that slide. Price it first with `estimateTranscribeCost`. A long video can
   *   answer `status: 'running'`: call this again with the same inputs to follow it. A post that cannot be
   *   transcribed answers `failed` with why, or is refused (a 422 whose body carries its `code`).
   */
  async transcribe(request: TranscribeLinkRequest): Promise<LinkTranscription>
  async transcribe(request: TranscribeAudioRequest | TranscribePostRequest): Promise<Transcription>
  async transcribe(request: TranscribeRequest): Promise<Transcription | LinkTranscription>
  async transcribe(request: TranscribeRequest): Promise<Transcription | LinkTranscription> {
    return this.request<Transcription | LinkTranscription>('POST', '/api/v1/studio/transcribe', request)
  }

  /**
   * What `transcribe` would charge, running nothing. A tracked post's captions are a flat price (0 when saved), and
   * with `wordTimed` or `slide` its video is priced from the stored copy's length (0 when its words exist or are being
   * made); an audio file from its own length (0 on the account's own ElevenLabs
   * key). An audio file whose length cannot be read answers `creditsEstimate: null`: it is priced once transcribed.
   */
  async estimateTranscribeCost(
    request: Pick<TranscribePostRequest, 'contentId' | 'slide' | 'wordTimed'> | { audioUrl: string } | { videoUrl: string },
  ): Promise<TranscribeCostEstimate> {
    const source = 'audioUrl' in request
      ? { audioUrl: request.audioUrl }
      : 'videoUrl' in request
        ? { videoUrl: request.videoUrl }
        : { contentId: request.contentId, ...(request.slide !== undefined ? { slide: request.slide } : {}), ...(request.wordTimed ? { wordTimed: true } : {}) }
    return this.request<TranscribeCostEstimate>('POST', '/api/v1/studio/transcribe', { ...source, getCost: true })
  }

  /**
   * Any file of the caller's out of ContentHero, to keep. `id` is a media id (a generation, `-<n>` for one of its
   * outputs, an upload, an import, a library file) or an export id. Each file comes back as a save link that names
   * the file, needs no sign-in and does not expire; fetch it to get the bytes. Never spends. Throws `NotFoundError`
   * when the id names nothing of the caller's, and `ConflictError` when the file is not made yet: wait for it
   * with `getStatus`, then download it.
   */
  async download(id: string): Promise<DownloadResult> {
    return this.request<DownloadResult>('GET', `/api/v1/download/${encodeURIComponent(id)}`)
  }

  /**
   * Transform existing audio with an audio-processing model. Two shapes:
   *
   * FILE mode (`sourceUrl`): process a standalone file into a new library asset. Voice isolation is
   * synchronous and the processed URL comes back inline on `outputUrls`; enhancement is asynchronous and
   * returns an `outputId` to poll.
   *
   * IN-PLACE mode (`projectId` + `clipIds` / `inPlace`): enhance the audio OF EXISTING CLIPS on a
   * timeline. Returns one job per SOURCE on `outputs`, because the vendor estimates a noise profile per
   * production, so a source's clips are concatenated and enhanced together while separate recordings stay
   * separate jobs.
   */
  async editAudio(request: EditAudioRequest): Promise<EditAudioResult> {
    // FILE mode carries one `outputId` per call, repeated on every retry. In-place mode needs none: the server holds one
    // job per clip set, so the same call again returns the same job.
    const inPlace = request.inPlace === true || (request.clipIds?.length ?? 0) > 0
    return this.requestWithRetry<EditAudioResult>('POST', '/api/v1/studio/audio/edit', inPlace ? request : withOutputId(request))
  }

  /** Cost preview for `editAudio` (nothing runs, nothing is charged). */
  async estimateEditAudioCost(request: EditAudioRequest): Promise<CostEstimate> {
    return this.request<CostEstimate>('POST', '/api/v1/studio/audio/edit', { ...request, getCost: true })
  }

  /** List the account's avatars (the list half of the list+get pair), a page at a time. */
  async listAvatars(options: PageOptions = {}): Promise<AvatarListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<AvatarListResult>('GET', `/api/v1/avatars${queryOf(q)}`)
  }

  /** Get one avatar with its looks (the get half). Throws NotFoundError if absent. */
  async getAvatar(avatarId: string): Promise<Avatar> {
    return this.request<Avatar>('GET', `/api/v1/avatars/${encodeURIComponent(avatarId)}`)
  }

  /**
   * Create an avatar and start generating its first look.
   *
   * ⚠️ RESOLVES BEFORE THE AVATAR IS USABLE. The row lands at `status: 'processing'` with no image; its
   * default look and profile photo are set when the first look finishes. Poll `getAvatar` for
   * `status: 'completed'`.
   *
   * ⚠️ SPENDS CREDITS, charged when that look completes rather than here, so a failed generation does
   * not charge. Preview the price with `estimateAvatarCost()`.
   */
  async createAvatar(request: CreateAvatarRequest): Promise<CreateAvatarResult> {
    return this.request<CreateAvatarResult>('POST', '/api/v1/avatars', request)
  }

  /** What `createAvatar` will cost, in credits. Nothing runs and nothing is charged. */
  async estimateAvatarCost(): Promise<number> {
    const data = await this.request<{ creditsEstimate: number }>('POST', '/api/v1/avatars', {
      getCost: true,
    })
    return data.creditsEstimate
  }

  /**
   * Update an avatar's fields, and optionally add or remove looks in the same call.
   *
   * Ops are applied before the fields, so one call can add a look and make it the default.
   */
  async updateAvatar(avatarId: string, request: UpdateAvatarRequest): Promise<UpdateAvatarResult> {
    return this.request<UpdateAvatarResult>(
      'PATCH',
      `/api/v1/avatars/${encodeURIComponent(avatarId)}`,
      request,
    )
  }

  /**
   * Soft-delete an avatar.
   *
   * ⚠️ ITS LOOKS SURVIVE. They stay as library rows and can be reassigned to another avatar, which is
   * what makes consolidating duplicate avatars recoverable rather than destructive.
   */
  async deleteAvatar(avatarId: string): Promise<{ deleted: boolean; avatarId: string }> {
    return this.request('DELETE', `/api/v1/avatars/${encodeURIComponent(avatarId)}`)
  }

  /**
   * File images you already own onto an avatar as looks.
   *
   * ⚠️ THIS DOES NOT GENERATE ANYTHING. To make a NEW image and file it as a look, pass `avatarId` to
   * `generate`. This one costs nothing and only files what exists.
   *
   * Accepts any url the account owns: an upload, a studio creation, an editor export, another avatar's
   * look. Anything it cannot resolve as yours is reported in `skipped` rather than failing the call.
   */
  async addAvatarLooks(avatarId: string, imageUrls: string[]): Promise<AddAvatarLooksResult> {
    return this.request<AddAvatarLooksResult>(
      'POST',
      `/api/v1/avatars/${encodeURIComponent(avatarId)}/looks`,
      { imageUrls },
    )
  }

  /**
   * Attach images you already own to an avatar as sheets.
   *
   * Costs nothing. Accepts any url the account owns. An image that is already a slot of one of your sheets is
   * linked and keeps its id; any other becomes a new sheet that shows the same file. Each entry of `sheets`
   * carries the sheet as the sheets list returns it. Anything not yours is reported in `skipped`.
   */
  async addAvatarSheets(avatarId: string, imageUrls: string[]): Promise<AddAvatarSheetsResult> {
    return this.request<AddAvatarSheetsResult>(
      'POST',
      `/api/v1/avatars/${encodeURIComponent(avatarId)}/sheets`,
      { imageUrls },
    )
  }

  /**
   * Take one look off an avatar. The image stays in the library; nothing is trashed.
   *
   * If it was the avatar's default, the newest remaining look becomes the default. Sheets, and moving an image
   * between looks and sheets, go through `updateAvatar` ops.
   */
  async removeAvatarLook(
    avatarId: string,
    lookId: string,
  ): Promise<{ removed: boolean; lookId: string; message: string }> {
    return this.request(
      'DELETE',
      `/api/v1/avatars/${encodeURIComponent(avatarId)}/looks/${encodeURIComponent(lookId)}`,
    )
  }

  /** List the account's saved voices, or search the ElevenLabs Voice Library (`scope: 'library'`), a page at a time. */
  async listVoices(options: ListVoicesOptions = {}): Promise<VoiceListResult> {
    const q = new URLSearchParams()
    for (const key of ['scope', 'search', 'locale', 'sort', 'order'] as const) {
      const value = options[key]
      if (value) q.set(key, value)
    }
    for (const key of ['language', 'accent', 'gender', 'age', 'useCase', 'category', 'descriptive'] as const) {
      for (const value of options[key] ?? []) q.append(key, value)
    }
    if (options.favorited) q.set('favorited', 'true')
    if (options.featured) q.set('featured', 'true')
    setPage(q, options)
    return this.request<VoiceListResult>('GET', `/api/v1/voices${queryOf(q)}`)
  }

  /** Get one voice's detail (the get half). Throws NotFoundError if absent. */
  async getVoice(voiceId: string): Promise<Voice> {
    return this.request<Voice>('GET', `/api/v1/voices/${encodeURIComponent(voiceId)}`)
  }

  /** Save a voice to the account (any voice id, the library's included), or rename a saved one. */
  async saveVoice(voiceId: string, options: { name?: string } = {}): Promise<Voice> {
    return this.request<Voice>('PUT', `/api/v1/voices/${encodeURIComponent(voiceId)}`, options)
  }

  /** List the account's brand kits (the list half of the list+get pair), a page at a time. */
  async listBrandKits(options: ListBrandKitsOptions = {}): Promise<BrandKitListResult> {
    const q = new URLSearchParams()
    if (options.favorited) q.set('favorited', 'true')
    if (options.archived) q.set('archived', 'true')
    setPage(q, options)
    return this.request<BrandKitListResult>('GET', `/api/v1/brand-kits${queryOf(q)}`)
  }

  /**
   * Create a brand kit. Requires the `brand:write` scope.
   *
   * Three sources, and the input decides which: EMPTY (just a name), IMPORTED (`websiteUrls` and/or its own
   * accounts in `brandAccounts`, with `extract: true`), or A COPY (`duplicateFrom`).
   *
   * ⚠️ WITH `extract` IT RETURNS IMMEDIATELY, before the kit has any content. That empty kit is the HANDLE:
   * the thing to poll and the row the UI renders at once. Poll `extractionStatus` and `analysisStatus` via
   * `getBrandKit`.
   */
  async createBrandKit(
    input: CreateBrandKitInput & { duplicateFrom?: string },
  ): Promise<{ brandKit: BrandKit; import?: BrandImportOutcome }> {
    // A copy is a create with a source, so it shares this method rather than owning a verb of its own.
    if (input.duplicateFrom) {
      const { duplicateFrom, name } = input
      const data = await this.request<{ brandKit: BrandKit }>(
        'POST',
        `/api/v1/brand-kits/${encodeURIComponent(duplicateFrom)}/duplicate`,
        name ? { name } : {},
      )
      return { brandKit: data.brandKit }
    }
    return this.request<{ brandKit: BrandKit; import?: BrandImportOutcome }>(
      'POST',
      '/api/v1/brand-kits',
      input,
    )
  }

  /**
   * Refresh every website and own readable account. Empty fields fill, differing filled fields become suggestions,
   * and logos append. A run already active returns 409. Returns at once; poll `extractionStatus` and
   * `analysisStatus`. Needs a website or an own YouTube or Instagram account, and the `brand:write` scope.
   */
  async extractBrandKit(brandKitId: string): Promise<BrandImportOutcome> {
    const data = await this.request<{ import: BrandImportOutcome }>(
      'POST',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/extract`,
    )
    return data.import
  }

  /**
   * Get one brand kit, read three ways:
   * - `{ detail: 'summary' }`: every section with its key, role, version, length and outline (its own headings), and
   *   NO bodies. The cheap first read: decide what to load, then load just that.
   * - a section filter (`keys`, `roles`, `tabs`, combined with AND): just those sections with their bodies, and
   *   each one's earlier versions with `history: true`.
   * - nothing: the whole kit.
   * Contradictory combinations (summary with a filter, history without one) are refused with a ValidationError.
   */
  async getBrandKit(brandKitId: string, options?: { detail?: 'full' }): Promise<BrandKit>
  async getBrandKit(brandKitId: string, options: { detail: 'summary' }): Promise<BrandKitSummaryRead>
  async getBrandKit(brandKitId: string, options: BrandKitSectionFilter & { history?: boolean }): Promise<BrandKitSectionsRead>
  async getBrandKit(
    brandKitId: string,
    options: { detail?: (typeof DETAIL_LEVELS)[number]; history?: boolean } & BrandKitSectionFilter = {},
  ): Promise<BrandKit | BrandKitSummaryRead | BrandKitSectionsRead> {
    const q = new URLSearchParams()
    if (options.detail) q.set('detail', options.detail)
    for (const name of ['keys', 'roles', 'tabs'] as const) {
      const list = options[name]
      if (list && list.length > 0) q.set(name, list.join(','))
    }
    if (options.history) q.set('history', 'true')
    const qs = q.toString()
    return this.request<BrandKit | BrandKitSummaryRead | BrandKitSectionsRead>(
      'GET',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}${qs ? `?${qs}` : ''}`,
    )
  }

  /**
   * Update a brand kit: section content (`sections`, the sections you name, all or nothing), media, colors,
   * typography and linked accounts. A stale `expectedVersion` on any section throws a ConflictError whose
   * `conflicts` lists each stale section's current `{ key, version, body }`, and NOTHING in the patch is written.
   * Requires the `brand:write` scope. Returns the full updated kit.
   */
  async updateBrandKit(brandKitId: string, input: UpdateBrandKitInput & Placement): Promise<BrandKit> {
    return this.request<BrandKit>('PATCH', `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}`, input)
  }

  // -------------------------------------------------------------------------
  // Brand knowledge (a brand kit's knowledge base)
  // -------------------------------------------------------------------------

  /** The complete index of a brand kit's knowledge items, a page at a time. Requires `brand:read`. */
  async listBrandKnowledge(
    brandKitId: string,
    options: PageOptions = {},
  ): Promise<BrandKnowledgeListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    const qs = q.toString()
    return this.request<BrandKnowledgeListResult>(
      'GET',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge${qs ? `?${qs}` : ''}`,
    )
  }

  /** Get one knowledge item with its stored body. Requires `brand:read`. */
  async getBrandKnowledge(brandKitId: string, knowledgeId: string): Promise<BrandKnowledgeDetail> {
    const data = await this.request<{ item: BrandKnowledgeDetail }>(
      'GET',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge/${encodeURIComponent(knowledgeId)}`,
    )
    return data.item
  }

  /** Semantic search over a brand kit's knowledge base. Requires `brand:read`. */
  async searchBrandKnowledge(
    brandKitId: string,
    query: string,
    options: SearchBrandKnowledgeOptions = {},
  ): Promise<BrandKnowledgeMatch[]> {
    const q = new URLSearchParams({ query })
    if (options.limit != null) q.set('limit', String(options.limit))
    if (options.threshold != null) q.set('threshold', String(options.threshold))
    const data = await this.request<{ matches: BrandKnowledgeMatch[] }>(
      'GET',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge/search?${q.toString()}`,
    )
    return data.matches
  }

  /** Add an item to a brand kit's knowledge base (text/url/youtube/file). Requires `brand:write`. */
  /**
   * What `addBrandKnowledge` would charge for this item, without adding it. Text, links, YouTube and documents are
   * free; an image is one item; video and audio are measured (not processed) and priced per chunk.
   */
  async estimateBrandKnowledgeCost(brandKitId: string, input: AddBrandKnowledgeInput): Promise<CostEstimate> {
    return this.request<CostEstimate>('POST', `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge`, { ...input, getCost: true })
  }

  async addBrandKnowledge(brandKitId: string, input: AddBrandKnowledgeInput): Promise<BrandKnowledgeItem> {
    return this.request<BrandKnowledgeItem>('POST', `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge`, input)
  }

  /** Remove a knowledge item and its embedding chunks. Requires `brand:write`. */
  async removeBrandKnowledge(brandKitId: string, knowledgeId: string): Promise<{ id: string }> {
    return this.request<{ id: string }>(
      'DELETE',
      `/api/v1/brand-kits/${encodeURIComponent(brandKitId)}/knowledge/${encodeURIComponent(knowledgeId)}`,
    )
  }

  /**
   * List the library's files (the list half of the list+get pair), sorted by `sort` and `order`, a page at a time.
   * Every file by default; `source` reads one part of the library, or `stock` the stock catalog (with a `collection`
   * and optionally a `query`).
   */
  async listMedia(options: ListMediaOptions = {}): Promise<MediaListResult> {
    const q = new URLSearchParams()
    if (options.source) q.set('source', options.source)
    if (options.collection) q.set('collection', options.collection)
    if (options.query) q.set('query', options.query)
    if (options.orientation) q.set('orientation', options.orientation)
    if (options.contentType) {
      const types = Array.isArray(options.contentType) ? options.contentType : [options.contentType]
      q.set('contentType', types.join(','))
    }
    if (options.status) q.set('status', options.status)
    if (options.origin) q.set('origin', options.origin)
    if (options.favorited) q.set('favorited', 'true')
    if (options.archived) q.set('archived', 'true')
    if (options.tags && options.tags.length > 0) q.set('tags', options.tags.join(','))
    if (options.folder) q.set('folder', options.folder)
    if (options.path) q.set('path', options.path)
    if (options.computer) q.set('computer', options.computer)
    setSort(q, options)
    setPage(q, options)
    if (options.smallCopies) q.set('smallCopies', 'true')
    return this.request<MediaListResult>('GET', `/api/v1/media${queryOf(q)}`)
  }

  /**
   * Get one media item by id token (the get half). `source` selects the library the
   * id belongs to: 'creations' (default, a studio output; token may be the full id,
   * its short id or first 8 characters, any with a `-N` variation suffix), 'uploads' (an
   * editor Uploads-tab file; full id or short id, no variations), or 'stock' (a used
   * stock item; full id or short id, no variations). Pass the same source the item
   * reported in listMedia. Throws NotFoundError if absent.
   */
  async getMedia(idToken: string, options: { source?: MediaSource } = {}): Promise<MediaItem> {
    const qs = options.source ? `?source=${encodeURIComponent(options.source)}` : ''
    return this.request<MediaItem>('GET', `/api/v1/media/${encodeURIComponent(idToken)}${qs}`)
  }

  /**
   * Rename a stored file or give it a description, after upload (`PATCH /api/v1/media/{token}`). Pass `name`,
   * `description` or both; neither is refused. Only files in the library can be changed this way, never a
   * generated output or a stock item. Returns the updated item, shaped as `getMedia` returns it. Requires the
   * `library:write` scope.
   */
  async updateMedia(idToken: string, patch: UpdateMediaInput): Promise<MediaItem> {
    return this.request<MediaItem>('PATCH', `/api/v1/media/${encodeURIComponent(idToken)}`, patch)
  }

  /**
   * Semantically search the account's editable media library (creations, uploads, licensed stock, brand assets)
   * by describing the content in natural language. Returns matching assets ranked by relevance, each with a
   * description, keywords, the account's tags, and, for videos, the timestamps of the scenes that matched, so a precise moment can be
   * located. Searches only the account's own usable library, never inspiration, published posts, or knowledge.
   */
  async searchMedia(query: string, options: SearchMediaOptions = {}): Promise<SearchMediaPage> {
    const q = new URLSearchParams({ query })
    if (options.kinds && options.kinds.length > 0) q.set('kinds', options.kinds.join(','))
    if (options.tags && options.tags.length > 0) q.set('tags', options.tags.join(','))
    setPage(q, options)
    if (options.smallCopies) q.set('smallCopies', 'true')
    return this.request<SearchMediaPage>('GET', `/api/v1/media/search?${q.toString()}`)
  }

  // ─── Library folders (Unified Content Library, Phase D) ────────────────────

  /**
   * List the account's folders (manual + smart, with parent links), a page at a time, plus the built-in derived
   * folders (the same on every page).
   */
  async listFolders(options: PageOptions = {}): Promise<FolderListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<FolderListResult>('GET', `/api/v1/library/folders${queryOf(q)}`)
  }

  /**
   * A folder's contents, a page at a time. `folderId` is a folder id or a derived key
   * (recents|favorites|edits|canvas|posts). `smallCopies` gives each image its `smallUrl`, the smallest copy the
   * library keeps, for drawing it small.
   */
  async getFolder(folderId: string, options: GetFolderOptions = {}): Promise<FolderContents> {
    const q = new URLSearchParams()
    setPage(q, options)
    if (options.smallCopies) q.set('smallCopies', 'true')
    const qs = q.toString()
    const data = await this.request<FolderContents>(
      'GET',
      `/api/v1/library/folders/${encodeURIComponent(folderId)}${qs ? `?${qs}` : ''}`,
    )
    return { folder: data.folder, items: data.items, nextCursor: data.nextCursor }
  }

  async createFolder(input: CreateFolderInput): Promise<Folder> {
    const data = await this.request<{ folder: Folder }>('POST', '/api/v1/library/folders', input)
    return data.folder
  }

  /**
   * Update a folder: rename it, move it (`parentId`), re-query a smart folder, and file or unfile items.
   *
   * `addItems` / `removeItems` are DELTAS, because folder membership is many-to-many: an item lives in
   * several folders at once, so a declarative list would silently unfile everything absent from it.
   * `folderIds` applies the patch to several folders; attribute fields still need exactly one.
   */
  async updateFolder(folderId: string, patch: UpdateFolderInput): Promise<Folder> {
    const data = await this.request<{ folder: Folder }>('PATCH', `/api/v1/library/folders/${encodeURIComponent(folderId)}`, patch)
    return data.folder
  }

  /** Patch several folders at once (bulk moves and filing). Returns every folder that was found. */
  async updateFolders(folderIds: string[], patch: UpdateFolderInput): Promise<Folder[]> {
    const first = folderIds[0]
    if (!first) throw new Error('updateFolders needs at least one folder id')
    const data = await this.request<{ folders: Folder[] }>(
      'PATCH',
      // The path names one folder because the route is per-folder; `folderIds` in the body is what widens
      // it. The first id is as good as any for addressing.
      `/api/v1/library/folders/${encodeURIComponent(first)}`,
      { ...patch, folderIds },
    )
    return data.folders
  }

  async deleteFolder(folderId: string): Promise<void> {
    await this.request<{ ok: boolean }>('DELETE', `/api/v1/library/folders/${encodeURIComponent(folderId)}`)
  }


  /**
   * Resolve a batch of media references to vision-ready URLs + light metadata (the
   * micro drill-in behind view's macro screenshot). Each item is a raw
   * `{ url }` or an `{ mediaId }`, each with an optional zoom `region`; a mediaId for a
   * generation resolves to only its primary output (the others are listed in `otherVariations`), never a
   * whole generation. Returns one entry per item, in order; a bad item comes back
   * with `ok: false` rather than failing the batch. Up to 100 items per call (the SDK
   * returns URLs; the MCP layer is what turns them into image blocks for a model).
   */
  async getMediaBatch(items: MediaBatchItem[]): Promise<MediaBatchResult> {
    return this.request<MediaBatchResult>('POST', '/api/v1/media/batch', { items })
  }

  // -------------------------------------------------------------------------
  // Media upload (bring your own file or URL -> first-class media)
  // -------------------------------------------------------------------------

  /**
   * Begin an upload: pre-creates the media row and answers where the bytes go, as `upload`, a target with a `mode`.
   * `single`: PUT the whole file to its `url` with exactly its `headers`. `multipart`: the file goes in parts of the
   * stated `partSize` (`partCount` of them), each signed with `signUploadParts`. Then `completeUpload`. Prefer
   * `upload()`, which does all of it. `sizeBytes` is required: the store chooses the mode from it.
   */
  async createUpload(input: CreateUploadInput): Promise<CreateUploadResult> {
    return readCreateUpload(await this.request<unknown>('POST', '/api/v1/media/uploads', input))
  }

  /**
   * Sign the named parts of a multipart upload (numbered from 1, as many as the server allows in one request).
   * Idempotent: asking again for a part signs it again, so a slow or paused upload finds no dead URLs and an upload
   * resumes by asking for the parts it still needs. PUT each part's bytes to its `url` with its `headers`, and keep
   * the `ETag` header of the store's answer for `completeUpload`.
   */
  async signUploadParts(outputId: string, partNumbers: number[]): Promise<SignedUploadPart[]> {
    const data = await this.request<{ parts: SignedUploadPart[] }>(
      'POST',
      `/api/v1/media/uploads/${encodeURIComponent(outputId)}/parts`,
      { partNumbers },
    )
    return data.parts
  }

  /**
   * Ask the server which parts of a multipart upload the store already holds, from the store's own record. Answers
   * the plan (`partCount`, `partSize`) and the stored parts sorted by number, each with its ETag and size. Changes
   * nothing. Refused when the upload is not yours (404), has ended (410) or is a single upload with no parts (400).
   */
  async listUploadParts(outputId: string): Promise<UploadPartsListing> {
    return this.request<UploadPartsListing>('GET', `/api/v1/media/uploads/${encodeURIComponent(outputId)}/parts`)
  }

  /**
   * Finish an upload once its bytes were sent. A multipart upload needs `parts`: the number and ETag of every part.
   * Idempotent: completing twice answers the same media.
   */
  async completeUpload(outputId: string, parts?: CompletedUploadPart[]): Promise<UploadedMedia> {
    return this.request<UploadedMedia>(
      'POST',
      `/api/v1/media/uploads/${encodeURIComponent(outputId)}/complete`,
      parts ? { parts } : undefined,
    )
  }

  /** Abandon an upload that has not completed: the server aborts its session and removes the pending media. */
  async abortUpload(outputId: string): Promise<AbortUploadResult> {
    return this.request<AbortUploadResult>('DELETE', `/api/v1/media/uploads/${encodeURIComponent(outputId)}`)
  }

  /**
   * Upload a file as first-class media in one call, in whichever mode the server chooses: a single PUT, or parts
   * sent a few at a time, each retried on its own, each signed just before it is sent. Returns the new media
   * (referenceable by outputId in generations and post assets). `data` is the raw bytes (Blob, Buffer, Uint8Array,
   * or ArrayBuffer). A failure that cannot be recovered aborts the upload at the server (unless `abortOnFailure` is
   * false, which keeps a multipart upload for `resume`: set `resume` to the output id the failure carries, with the same
   * file, and only the parts the store does not hold are sent). A failure after the upload began is an
   * `UploadFailedError` carrying that output id. For a remote URL you already have, use `import` instead.
   */
  async upload(data: Blob | ArrayBuffer | ArrayBufferView, opts: UploadOptions): Promise<UploadedMedia> {
    return runUpload(
      {
        createUpload: (input) => this.createUpload(input),
        signUploadParts: (outputId, partNumbers) => this.signUploadParts(outputId, partNumbers),
        listUploadParts: (outputId) => this.listUploadParts(outputId),
        completeUpload: (outputId, parts) => this.completeUpload(outputId, parts),
        abortUpload: (outputId) => this.abortUpload(outputId),
        put: (url, headers, body, signal) => this.putToStore(url, headers, body, signal),
        failed: () => this.notifyResponse({ type: 'failed' }),
      },
      data,
      opts,
    )
  }

  /**
   * PUT bytes to the store with exactly the headers the server gave. The PUT goes straight to object storage, not
   * our API, so it is a bare fetch with none of our auth headers. The server dictates the headers rather than this
   * client assuming them: the presigned URL signs the owner in, and a PUT missing a header it signed is refused with
   * SignatureDoesNotMatch. Its failure is reported through `upload`, never mistaken for this client misreading an
   * answer.
   */
  private async putToStore(url: string, headers: Record<string, string>, body: BodyInit, signal?: AbortSignal): Promise<Response> {
    const put = await this.fetchImpl(url, { method: 'PUT', headers, body, ...(signal ? { signal } : {}) })
    if (!put.ok) {
      const detail = await put.text().catch(() => '')
      throw new ContentHeroError(`Upload PUT failed (HTTP ${put.status})${detail ? `: ${detail}` : ''}`, { status: put.status })
    }
    return put
  }

  /**
   * Import a remote URL as first-class media: the server fetches and re-hosts it.
   * Use when the file is already on a public URL (or from an environment that can't
   * read local files). A file address imports free. A supported page address (a YouTube
   * video, an Instagram post) downloads the page's video into the library: the most it
   * may cost is held and what arrived is charged, so price it with `estimateImportCost`.
   *
   * ⚠️ IDEMPOTENT. If the account already holds these exact bytes nothing is created and `alreadyExisted`
   * is true; `outputId` is then the item that already owns them, or NULL when the bytes belong to something
   * that is not a library item (an export from a project, an avatar look). A duplicate import is a
   * successful no-op, not an error, so check the flag rather than assuming a new row.
   *
   * The server fetches the url in a background job; this waits for it (`options` as `waitForGeneration`). Throws
   * `GenerationFailedError` when the url cannot be imported (not https, not a public address, not readable media),
   * or `GenerationTimeoutError` carrying the outputId when it has not finished yet: resume with `waitForGeneration`.
   */
  async import(input: ImportInput, options: WaitOptions = {}): Promise<ImportedMedia> {
    const started = await this.startImport(input)
    // A server from before imports ran as a job answers with the finished result.
    if ((started as { status?: string }).status !== 'processing') return started as unknown as ImportedMedia
    const gen = await this.#waitAfterSubmit(started, options)
    return importedMediaFrom(gen, started.shortId)
  }

  /** Start an import and return at once; follow it with `waitForGeneration` or `getStatus`. See `import`. */
  async startImport(input: ImportInput): Promise<ImportStarted> {
    return this.request<ImportStarted>('POST', '/api/v1/media/imports', input)
  }

  /**
   * Add a file or folder on the user's computer to the library while it stays there. The ContentHero app on that
   * computer does the adding, only from folders the user allowed in it, so the app must be open. Answers at once; wait
   * for it with `waitForStatus` (kind `'add'`). A refusal (no app open, a folder not allowed) is thrown with the
   * server's own words.
   */
  async startLocalImport(input: LocalImportInput): Promise<LocalImportStarted> {
    return this.request<LocalImportStarted>('POST', '/api/v1/media/imports', input)
  }

  /** How many files and how much storage adding a path would take, asked of the computer itself. Adds nothing. */
  async estimateLocalImport(input: LocalImportInput): Promise<LocalImportEstimate> {
    return this.request<LocalImportEstimate>('POST', '/api/v1/media/imports', { ...input, getCost: true })
  }

  /**
   * List the models available to this key (the discovery catalog): which models
   * exist, their content type and operation kind, and their capability surface.
   * The source of truth for building model selections instead of hardcoding ids.
   */
  async listModels(options: { contentType?: (typeof MEDIA_KINDS)[number] } = {}): Promise<ModelInfo[]> {
    const query = options.contentType ? `?contentType=${options.contentType}` : ''
    const data = await this.request<{ models: ModelInfo[] }>('GET', `/api/v1/models${query}`)
    return data.models
  }

  /**
   * Get one model's full request shape by id: the exact parameters it accepts
   * (input types, modes, duration range, resolutions, aspect ratios, max refs,
   * generation count, promptMode, promptMaxChars, features). Use this to ground
   * a generation against the model's real capabilities instead of guessing.
   * Throws NotFoundError for an unknown, disabled, or hidden model id.
   */
  async getModel(modelId: string): Promise<ModelInfo> {
    return this.request<ModelInfo>('GET', `/api/v1/models/${encodeURIComponent(modelId)}`)
  }

  // -------------------------------------------------------------------------
  // Publish platforms (what a post can target)
  // -------------------------------------------------------------------------

  /**
   * List the platforms this account can publish to (the discovery catalog):
   * their formats, and whether a connected account exists for each. The source
   * of truth for valid platforms/formats; call getPlatform for one platform's
   * full request shape before configuring a post.
   */
  async listPlatforms(): Promise<PlatformSummary[]> {
    const data = await this.request<{ platforms: PlatformSummary[] }>('GET', '/api/v1/platforms')
    return data.platforms
  }

  /**
   * Get one platform's full publishing shape: the fields, options (enums), and
   * character limits a post requires per format. Use this to construct a
   * post's platformSettings against the platform's real fields instead of
   * guessing. Optionally narrow to one format. Throws NotFoundError for an
   * unknown platform.
   */
  async getPlatform(platform: string, options: { format?: string } = {}): Promise<PlatformSchema> {
    const query = options.format ? `?format=${encodeURIComponent(options.format)}` : ''
    return this.request<PlatformSchema>(
      'GET',
      `/api/v1/platforms/${encodeURIComponent(platform)}${query}`,
    )
  }

  // -------------------------------------------------------------------------
  // Kling elements (Kling 3.0's reusable references)
  // -------------------------------------------------------------------------

  /** List the account's saved Kling elements (newest first), a page at a time. */
  async listKlingElements(options: PageOptions = {}): Promise<KlingElementListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<KlingElementListResult>('GET', `/api/v1/kling-elements${queryOf(q)}`)
  }

  /** Get one saved Kling element by id. */
  async getKlingElement(id: string): Promise<KlingElement> {
    return this.request<KlingElement>('GET', `/api/v1/kling-elements/${encodeURIComponent(id)}`)
  }

  /**
   * Create a reusable Kling element from 2-4 images (or 1 video). Inputs may
   * be URLs or output-id tokens (generate the angle shots first, then assemble).
   * Reference it later in a Kling generation via references.klingElements [{ klingElementId }].
   */
  async createKlingElement(request: CreateKlingElementRequest): Promise<KlingElement> {
    return this.request<KlingElement>('POST', '/api/v1/kling-elements', request)
  }

  /** Update a saved Kling element's name / description / category. */
  async updateKlingElement(
    id: string,
    patch: { name?: string; description?: string; category?: string },
  ): Promise<KlingElement> {
    return this.request<KlingElement>('PATCH', `/api/v1/kling-elements/${encodeURIComponent(id)}`, patch)
  }

  /** Delete a saved Kling element. */
  async deleteKlingElement(id: string): Promise<{ deleted: boolean; id: string }> {
    return this.request<{ deleted: boolean; id: string }>('DELETE', `/api/v1/kling-elements/${encodeURIComponent(id)}`)
  }

  // -------------------------------------------------------------------------
  // Templates (the editor's Elements: reusable code, shapes and animated emoji)
  // -------------------------------------------------------------------------

  /**
   * The templates the caller can see, ContentHero's and their own, without their code, a page at a time. Place one
   * with an `insert_template` op on `applyEditorOps`; read one whole with `getTemplate`.
   */
  async listTemplates(options: ListTemplatesOptions = {}): Promise<TemplateListResult> {
    const q = new URLSearchParams()
    if (options.scope) q.set('scope', options.scope)
    if (options.projectId) q.set('projectId', options.projectId)
    if (options.kind) q.set('kind', options.kind)
    for (const category of ([] as string[]).concat(options.category ?? [])) q.append('category', category)
    if (options.search) q.set('search', options.search)
    if (options.archived) q.set('archived', options.archived)
    setPage(q, options)
    const qs = q.toString()
    return this.request<TemplateListResult>('GET', `/api/v1/templates${qs ? `?${qs}` : ''}`)
  }

  /** The categories in use among the templates the caller can see, with how many each holds, a page at a time. */
  async listTemplateCategories(options: ListTemplateCategoriesOptions = {}): Promise<TemplateCategoryListResult> {
    const q = new URLSearchParams()
    if (options.scope) q.set('scope', options.scope)
    setPage(q, options)
    return this.request<TemplateCategoryListResult>('GET', `/api/v1/templates/categories${queryOf(q)}`)
  }

  /**
   * One template, with its code. Someone else's is not found, the same as a missing one. A style element's id reads
   * from the version `projectId` pins, else from the library's newest.
   */
  async getTemplate(id: string, options: { projectId?: string } = {}): Promise<Template> {
    const q = new URLSearchParams()
    if (options.projectId) q.set('projectId', options.projectId)
    const qs = q.toString()
    const data = await this.request<{ template: Template }>('GET', `/api/v1/templates/${encodeURIComponent(id)}${qs ? `?${qs}` : ''}`)
    return data.template
  }

  /**
   * Save one of the caller's own templates, from exactly one source (`CreateTemplateRequest`). Code that does not
   * compile, and a file addressed by its storage link, are refused.
   */
  async createTemplate(request: CreateTemplateRequest): Promise<TemplateWriteResult> {
    return this.request<TemplateWriteResult>('POST', '/api/v1/templates', request)
  }

  /**
   * Change one of the caller's own templates: only the fields given, and where it sits among the caller's templates
   * (`afterId`, `beforeId`, `position`; a placement alone is a move). Pass the `version` you read as `expectedVersion`
   * to refuse (409) a write over content that changed since. Placed copies keep what they had.
   */
  async updateTemplate(id: string, fields: TemplateFields & Placement, options: { expectedVersion?: number } = {}): Promise<TemplateWriteResult> {
    const body = options.expectedVersion != null ? { ...fields, expectedVersion: options.expectedVersion } : fields
    return this.request<TemplateWriteResult>('PATCH', `/api/v1/templates/${encodeURIComponent(id)}`, body)
  }

  /** Delete one of the caller's own templates. Placed copies keep everything. To hide one instead, archive it. */
  async deleteTemplate(id: string): Promise<{ deleted: boolean; id: string }> {
    return this.request<{ deleted: boolean; id: string }>('DELETE', `/api/v1/templates/${encodeURIComponent(id)}`)
  }

  // -------------------------------------------------------------------------
  // Content pipeline (posts)
  // -------------------------------------------------------------------------

  /**
   * List the account's cards, with optional filters, sorted by `sort` and `order`, a page at a time.
   *
   * ⚠️ SCOPED TO ONE SPACE. Without `spaceId` this is the account's DEFAULT
   * space, not every card you own, and the response says nothing about the ones
   * it excluded. `search` is scoped the same way, so a title that exists on
   * another board returns no results. Call `listSpaces()` first, or pass
   * `spaceId: 'all'` for every space.
   */
  async listCards(options: ListCardsOptions = {}): Promise<CardListResult> {
    const q = new URLSearchParams()
    if (options.spaceId) q.set('spaceId', options.spaceId)
    if (options.archived) q.set('archived', 'true')
    if (options.platform) q.set('platform', options.platform)
    if (options.stage) q.set('stage', options.stage)
    if (options.isFavorite) q.set('isFavorite', 'true')
    if (options.tag) q.set('tag', options.tag)
    if (options.search) q.set('search', options.search)
    setSort(q, options)
    setPage(q, options)
    return this.request<CardListResult>('GET', `/api/v1/cards${queryOf(q)}`)
  }

  /** Get one post with its assets and posts. Throws NotFoundError if absent. */
  async getCard(cardId: string): Promise<CardDetail> {
    const data = await this.request<{ post: CardDetail }>(
      'GET',
      `/api/v1/cards/${encodeURIComponent(cardId)}`,
    )
    return data.post
  }

  /** Create a post. `stage` accepts a stage id, slug, or name (defaults to the first stage). */
  async createCard(input: CreateCardInput): Promise<CardSummary> {
    const data = await this.request<{ post: CardSummary }>('POST', '/api/v1/cards', input)
    return data.post
  }

  /** Update a post's fields. `stage` accepts a stage id, slug, or name. */
  async updateCard(cardId: string, input: UpdateCardInput): Promise<CardSummary> {
    const data = await this.request<{ post: CardSummary }>(
      'PATCH',
      `/api/v1/cards/${encodeURIComponent(cardId)}`,
      input,
    )
    return data.post
  }

  /**
   * Patch several cards at once. The bulk half of `updateCard`.
   *
   * ⚠️ FIELDS THAT DESCRIBE ONE CARD STILL NEED EXACTLY ONE. You cannot retitle five cards to one title,
   * and the server refuses rather than doing it silently. `spaceId`, `stage`, `status`, `isFavorite` and
   * `tags` are the bulk-safe ones, because each is genuinely something a person means for a selection.
   *
   * ⭐ THIS EXISTS FOR THE MOVE. Sending twelve cards to another space per-card would resolve the same
   * target space and the same stage twelve times and interleave twelve advisory locks on the target
   * column. Same shape as `updateFolders`: the path names one card and `cardIds` in the body widens it.
   */
  async updateCards(cardIds: string[], input: UpdateCardInput): Promise<CardSummary[]> {
    const first = cardIds[0]
    if (!first) throw new Error('updateCards needs at least one card id')
    const data = await this.request<{ posts: CardSummary[] }>(
      'PATCH',
      `/api/v1/cards/${encodeURIComponent(first)}`,
      { ...input, cardIds },
    )
    return data.posts
  }

  /**
   * List the account's stages (sorted), seeding the defaults on first
   * access. Use this to resolve a stage before placing a post; stages are
   * per-account customizable.
   */
  async listStages(options: ListStagesOptions = {}): Promise<StageListResult> {
    const q = new URLSearchParams()
    if (options.spaceId) q.set('spaceId', options.spaceId)
    setPage(q, options)
    // ⭐ RETURNS `{ stages, space }` RATHER THAN A BARE ARRAY. Unwrapping to `data.stages` threw away the
    // only thing that says WHOSE stages these are, and this read falls back to the default space when none
    // is named. See `StageListResult`.
    return this.request<StageListResult>('GET', `/api/v1/stages${queryOf(q)}`)
  }

  /**
   * Create a stage (a column on a board).
   *
   * `spaceId` may be omitted, and only here: a new column goes to the account's
   * default board, the same answer `createCard` gives. Every other stage write
   * requires the board, because the stage id already determines it and a
   * default could only contradict it.
   *
   * The slug is DERIVED from the name and is not settable. A board cannot hold
   * two columns whose names derive the same slug, and the server refuses the
   * second rather than inventing `done-2`.
   *
   * A placement (`afterId`, `beforeId`, `position`) places the column; `top` is the first column. Name none and it
   * goes to the end.
   */
  async createStage(input: { name: string; spaceId?: string; color?: string } & Placement): Promise<Stage> {
    const data = await this.request<{ stage: Stage }>('POST', '/api/v1/stages', {
      name: input.name,
      spaceId: input.spaceId,
      color: input.color,
      afterId: input.afterId,
      beforeId: input.beforeId,
      position: input.position,
    })
    return data.stage
  }

  /**
   * Update a stage: rename it, recolor it, or move it.
   *
   * A PATCH, not a replace: a field you omit is left alone. Renaming
   * re-derives the slug, so a column called Done has the slug `done`; a rename
   * that would collide with another column on the same board is REFUSED.
   *
   * Moving names NEIGHBORS (`afterId`, `beforeId`) or an end (`position`,
   * `top` being the first column), never a number, because a number computed
   * against a list you fetched earlier is stale by the time it arrives. Name
   * none to leave it where it is.
   *
   * No position comes back: `listStages` returns the board in its order, so a
   * caller never holds a number a move could make stale.
   */
  async updateStage(
    stageId: string,
    input: { spaceId: string; name?: string; color?: string } & Placement,
  ): Promise<Stage> {
    const body: Record<string, unknown> = { spaceId: input.spaceId }
    if (input.name !== undefined) body.name = input.name
    if (input.color !== undefined) body.color = input.color
    if (input.afterId !== undefined) body.afterId = input.afterId
    if (input.beforeId !== undefined) body.beforeId = input.beforeId
    if (input.position !== undefined) body.position = input.position

    const data = await this.request<{ stage: Stage }>(
      'PATCH',
      `/api/v1/stages/${encodeURIComponent(stageId)}`,
      body,
    )
    return data.stage
  }

  /**
   * Delete a stage, moving its cards to `targetStageId`.
   *
   * The server REFUSES a column that still holds cards when you name no target,
   * and says how many there are. Cards are never destroyed by deleting a
   * column: the delete and the reassignment are one transaction.
   *
   * Returns the board as it stands afterwards, already counted, so you do not
   * have to re-list to find out what is left.
   */
  async deleteStage(
    stageId: string,
    input: { spaceId: string; targetStageId?: string | null },
  ): Promise<{ id: string; movedCards: number; stages: Stage[] }> {
    const data = await this.request<{ id: string; movedCards: number; stages: Stage[] }>(
      'DELETE',
      `/api/v1/stages/${encodeURIComponent(stageId)}`,
      { spaceId: input.spaceId, targetStageId: input.targetStageId ?? null },
    )
    return { id: data.id, movedCards: data.movedCards, stages: data.stages }
  }

  // -------------------------------------------------------------------------
  // Spaces (the planner's top-level container: Space > Stage > Card > Post)
  //
  // Favoriting and archiving a space are NOT here. They are cross-entity verbs
  // reached through `favorite()` and `archive()` with assetType 'space', the
  // same way they work for posts, projects and brand kits.
  // -------------------------------------------------------------------------

  /**
   * List the account's spaces, sorted by `sort` and `order`, a page at a time.
   *
   * Archived spaces are excluded by default, matching the grid in the app; `archived` lists only them. Each space
   * carries `cardCount`, its live card total.
   */
  async listSpaces(options: ListSpacesOptions = {}): Promise<SpaceListResult> {
    const q = new URLSearchParams()
    if (options.archived) q.set('archived', 'true')
    if (options.favorited) q.set('favorited', 'true')
    if (options.search) q.set('search', options.search)
    setSort(q, options)
    setPage(q, options)
    return this.request<SpaceListResult>('GET', `/api/v1/spaces${queryOf(q)}`)
  }

  /** One space, with its live card count. Throws 404 for a space in another account. */
  async getSpace(spaceId: string): Promise<Space> {
    const data = await this.request<{ space: Space }>(
      'GET',
      `/api/v1/spaces/${encodeURIComponent(spaceId)}`,
    )
    return data.space
  }

  /**
   * Create a space.
   *
   * `duplicateFrom` copies another space's STAGES, never its cards, so the new
   * board arrives with the columns and none of the work.
   */
  async createSpace(input: {
    name: string
    coverUrl?: string | null
    coverCrop?: CropValue | null
    duplicateFrom?: string
  }): Promise<Space> {
    const data = await this.request<{ space: Space }>('POST', '/api/v1/spaces', {
      name: input.name,
      coverUrl: input.coverUrl,
      coverCrop: input.coverCrop,
      duplicateFrom: input.duplicateFrom,
    })
    return data.space
  }

  /**
   * Update a space. Every field is optional and this is a PATCH, not a replace:
   * a field you omit is left alone.
   *
   * `coverUrl` distinguishes ABSENT from NULL. Omit it to keep the current
   * cover; pass `null` to remove it, which clears its framing too.
   */
  async updateSpace(
    spaceId: string,
    input: {
      name?: string
      coverUrl?: string | null
      coverCrop?: CropValue | null
    },
  ): Promise<Space> {
    const body: Record<string, unknown> = {}
    if (input.name !== undefined) body.name = input.name
    if (input.coverUrl !== undefined) body.coverUrl = input.coverUrl
    if (input.coverCrop !== undefined) body.coverCrop = input.coverCrop

    const data = await this.request<{ space: Space }>(
      'PATCH',
      `/api/v1/spaces/${encodeURIComponent(spaceId)}`,
      body,
    )
    return data.space
  }

  /**
   * Delete a space. The server REFUSES a space that still holds cards, naming
   * the count, because the delete cascades to every card in it along with their
   * covers, captions, posts and schedules.
   */
  async deleteSpace(spaceId: string): Promise<{ id: string }> {
    return this.request<{ id: string }>(
      'DELETE',
      `/api/v1/spaces/${encodeURIComponent(spaceId)}`,
    )
  }

  // -------------------------------------------------------------------------
  // Style libraries (shared code that projects pin and import, published in frozen versions)
  //
  // Archiving one is NOT here: it is the cross-entity `archive()` with assetType 'style_library'. There is no delete,
  // because a version is kept so that every project that pins it still renders. A project pins a version with a
  // `set_style_library` op on `applyEditorOps`.
  // -------------------------------------------------------------------------

  /** The account's style libraries, sorted by `sort` and `order`, a page at a time. Archived ones are left out unless `archived` is true. */
  async listStyleLibraries(options: ListStyleLibrariesOptions = {}): Promise<StyleLibraryListResult> {
    const q = new URLSearchParams()
    if (options.archived) q.set('archived', 'true')
    if (options.search) q.set('search', options.search)
    if (options.scope) q.set('scope', options.scope)
    setSort(q, options)
    setPage(q, options)
    return this.request<StyleLibraryListResult>('GET', `/api/v1/style-libraries${queryOf(q)}`)
  }

  /**
   * One style library by id, short id or name: its description, its versions (newest first, a page at a time, by
   * `limit` and `cursor`), the projects that pin it, and one version (the newest, or `version`) as a manifest with
   * each module's exports. Code comes back only for the module `module` names.
   */
  async getStyleLibrary(styleLibraryId: string, options: GetStyleLibraryOptions = {}): Promise<StyleLibraryDetail> {
    const q = new URLSearchParams()
    if (options.version !== undefined) q.set('version', String(options.version))
    if (options.module) q.set('module', options.module)
    setPage(q, options)
    const data = await this.request<{ styleLibrary: StyleLibraryDetail }>(
      'GET',
      `/api/v1/style-libraries/${encodeURIComponent(styleLibraryId)}${queryOf(q)}`,
    )
    return data.styleLibrary
  }

  /** Create a style library. With `modules`, `fromProject` or `elements` it also publishes version 1. The name is fixed once created. */
  async createStyleLibrary(request: CreateStyleLibraryRequest): Promise<StyleLibrary> {
    const data = await this.request<{ styleLibrary: StyleLibrary }>('POST', '/api/v1/style-libraries', request)
    return data.styleLibrary
  }

  /**
   * Edit a style library's description, publish its next version, or both: a PATCH, where a field left out is left
   * alone. A publish builds on `baseVersion`; the server refuses (409) one built on a version that is no longer the newest.
   */
  async updateStyleLibrary(styleLibraryId: string, request: UpdateStyleLibraryRequest): Promise<StyleLibrary> {
    const data = await this.request<{ styleLibrary: StyleLibrary }>(
      'PATCH',
      `/api/v1/style-libraries/${encodeURIComponent(styleLibraryId)}`,
      request,
    )
    return data.styleLibrary
  }

  // -------------------------------------------------------------------------
  // Comments (threads on a project or a card). A thread is named by the id of its first message. There is no delete:
  // a comment is someone's feedback, and resolving a thread is how work on it is marked done.
  // -------------------------------------------------------------------------

  /**
   * The comment threads on one project or card, a page at a time. Open threads by default. A project reads in timeline
   * order and a card newest first, unless `sort` and `order` say otherwise. Reading a project's threads requires the
   * `editor:read` scope; a card's needs none.
   */
  async listComments(options: ListCommentsOptions): Promise<CommentListResult> {
    const q = new URLSearchParams({ assetType: options.assetType, id: options.id })
    if (options.status) q.set('status', options.status)
    if (options.needsReply !== undefined) q.set('needsReply', String(options.needsReply))
    if (options.mentionsMe !== undefined) q.set('mentionsMe', String(options.mentionsMe))
    if (options.fromSec !== undefined) q.set('fromSec', String(options.fromSec))
    if (options.toSec !== undefined) q.set('toSec', String(options.toSec))
    if (options.slideId) q.set('slideId', options.slideId)
    setSort(q, options)
    setPage(q, options)
    return this.request<CommentListResult>('GET', `/api/v1/comments${queryOf(q)}`)
  }

  /** One thread by the id of its first message: every message, its anchor, and the clips the anchor covered then and covers now. */
  async getComment(commentId: string): Promise<CommentThread> {
    const data = await this.request<{ thread: CommentThread }>('GET', `/api/v1/comments/${encodeURIComponent(commentId)}`)
    return data.thread
  }

  /** Start a thread on a project or a card. A project's thread carries an anchor. Requires the `comments:write` scope. */
  async createComment(request: CreateCommentRequest): Promise<CommentThread> {
    const data = await this.request<{ thread: CommentThread }>('POST', '/api/v1/comments', request)
    return data.thread
  }

  /** Reply to a thread, by the id of its first message. Requires the `comments:write` scope. */
  async replyToComment(commentId: string, request: ReplyToCommentRequest): Promise<CommentThread> {
    const data = await this.request<{ thread: CommentThread }>('POST', `/api/v1/comments/${encodeURIComponent(commentId)}/replies`, request)
    return data.thread
  }

  /** Resolve a thread (`resolved: true`) or reopen it (`false`), with an optional closing note written as a reply. Requires the `comments:write` scope. */
  async resolveComment(commentId: string, request: ResolveCommentRequest): Promise<CommentThread> {
    const data = await this.request<{ thread: CommentThread }>('PATCH', `/api/v1/comments/${encodeURIComponent(commentId)}`, request)
    return data.thread
  }

  // -------------------------------------------------------------------------
  // Apps (tier lists, blind tests): four generic calls, `app` naming the app. Each app's fields are its own
  // (`getAppSchema`), and every route comes from the app catalog the contract carries. Staff only for now (the server
  // refuses everyone else with 403 `feature_unavailable`). Archiving and favoriting go through `archive()` and
  // `favorite()`.
  // -------------------------------------------------------------------------

  /** The apps the caller may use. */
  async listApps(): Promise<AppIndexEntry[]> {
    const data = await this.request<{ apps: AppIndexEntry[] }>('GET', '/api/v1/apps')
    return data.apps
  }

  /** One app's schema: what its list, read, create, change and export take. */
  async getAppSchema(app: AppId): Promise<AppSchema> {
    const data = await this.request<{ app: AppSchema }>('GET', `/api/v1/apps/${encodeURIComponent(app)}`)
    return data.app
  }

  /** An app's items, sorted by `sort` and `order`, a page at a time. Archived ones are left out unless `archived` is true. */
  async listAppItems<A extends AppId>(app: A, options: ListAppItemsOptions<A> = {}): Promise<AppItemListResult<A>> {
    const entry = appRoute(app)
    const q = new URLSearchParams()
    if (options.archived) q.set('archived', 'true')
    if (options.search) q.set('search', options.search)
    setSort(q, options)
    setPage(q, options)
    setFields(q, options.filters)
    const data = await this.request<Record<string, unknown>>('GET', `/api/v1/${entry.noun}${queryOf(q)}`)
    return { items: data[entry.listKey] as Array<AppItemTypes[A]['row']>, nextCursor: data.nextCursor as string | null }
  }

  /** One item of an app by id or short id. `options` are the app's read options. */
  async getAppItem<A extends AppId>(app: A, itemId: string, options?: AppInputs[A]['options']): Promise<AppItemTypes[A]['item']> {
    const q = new URLSearchParams()
    setFields(q, options)
    return this.appItemRequest<A>(app, 'GET', `/${encodeURIComponent(itemId)}${queryOf(q)}`)
  }

  /** Create an item of an app. */
  async createAppItem<A extends AppId>(app: A, item: AppInputs[A]['item']): Promise<AppItemTypes[A]['item']> {
    return this.appItemRequest<A>(app, 'POST', '', item)
  }

  /** Change an item of an app: a PATCH, where a field left out is left alone. The app's schema states the apply order. */
  async updateAppItem<A extends AppId>(app: A, itemId: string, changes: AppInputs[A]['changes']): Promise<AppItemTypes[A]['item']> {
    return this.appItemRequest<A>(app, 'PATCH', `/${encodeURIComponent(itemId)}`, changes)
  }

  private async appItemRequest<A extends AppId>(app: A, method: string, path: string, body?: unknown): Promise<AppItemTypes[A]['item']> {
    const entry = appRoute(app)
    const data = await this.request<Record<string, unknown>>(method, `/api/v1/${entry.noun}${path}`, body)
    return data[entry.itemKey] as AppItemTypes[A]['item']
  }

  // -------------------------------------------------------------------------
  // Tags (the organizational tag library; set a post's tags via the `tags`
  // field on createCard / updateCard)
  // -------------------------------------------------------------------------

  /** List the account's tags, by name, a page at a time. */
  async listTags(options: PageOptions = {}): Promise<TagListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<TagListResult>('GET', `/api/v1/tags${queryOf(q)}`)
  }

  /** Create a tag (the name is lowercased). Throws if it already exists. */
  async createTag(name: string): Promise<Tag> {
    const data = await this.request<{ tag: Tag }>('POST', '/api/v1/tags', { name })
    return data.tag
  }

  /** Rename a tag (preserves its post assignments). */
  async updateTag(id: string, name: string): Promise<Tag> {
    const data = await this.request<{ tag: Tag }>(
      'PATCH',
      `/api/v1/tags/${encodeURIComponent(id)}`,
      { name },
    )
    return data.tag
  }

  /** Delete a tag from the account (cascades off every post). */
  async deleteTag(id: string): Promise<{ id: string }> {
    return this.request<{ id: string }>('DELETE', `/api/v1/tags/${encodeURIComponent(id)}`)
  }


  /**
   * Publish a card's posts NOW: every post on the card, or only the named
   * platform's post when `platform` is given. Requires a key with the
   * `publish:write` scope. Each post publishes independently; check the
   * per-post results.
   */
  async publishPost(cardId: string, options: { platform?: PostPlatform } = {}): Promise<PublishResult> {
    return this.request<PublishResult>(
      'POST',
      `/api/v1/cards/${encodeURIComponent(cardId)}/publish`,
      options.platform ? { platform: options.platform } : {},
    )
  }

  // -------------------------------------------------------------------------
  // Inspiration / research reads
  // -------------------------------------------------------------------------

  /**
   * The social accounts the caller tracks, both tiers by default.
   *
   * `accountType` narrows to `inspiration` (creators and competitors they learn from) or `brand` (their own
   * profiles). Every row reports its own `accountType`, so one list answers both questions. This replaces
   * `listInspirationAccounts` and `listBrandAccounts`, which were one query with a different literal.
   */
  async listTrackedAccounts(options: ListTrackedAccountsOptions = {}): Promise<TrackedAccountListResult> {
    const q = new URLSearchParams()
    if (options.accountType) q.set('accountType', options.accountType)
    if (options.brandKitId) q.set('brandKitId', options.brandKitId)
    setPage(q, options)
    return this.request<TrackedAccountListResult>('GET', `/api/v1/accounts${queryOf(q)}`)
  }

  /**
   * One tracked account with its performance: content count, totals, averages, top and recent content.
   * Works for either tier; the tier is reported, not required. `accountId` is any reference to one of your tracked
   * accounts: its id or short id, its profile link, its handle, or the platform's own id for it.
   */
  async getTrackedAccount(accountId: string): Promise<TrackedAccountDetail> {
    return this.request<TrackedAccountDetail>('GET', `/api/v1/accounts/${encodeURIComponent(accountId)}`)
  }

  /**
   * Move a tracked account within its list (its kind's: the creators watched, or the owner's own profiles), after or
   * before another or to an end. Answers the account as `getTrackedAccount` does. Requires `inspiration:write`.
   */
  async updateTrackedAccount(accountId: string, placement: Placement): Promise<TrackedAccountDetail> {
    return this.request<TrackedAccountDetail>('PATCH', `/api/v1/accounts/${encodeURIComponent(accountId)}`, placement)
  }

  /**
   * Track social accounts by handle or profile URL, in the `inspiration` list (the default) or the owner's own
   * (`brand`). Inspiration accounts count toward the plan's limit: as many as fit are tracked, and the rest come back in
   * `refused` with the `refusal`. When none could be tracked, throws `PlanLimitError`. Each tracked account comes back
   * as `listTrackedAccounts` shows it, with its `outcome`. Requires `inspiration:write`.
   */
  async addTrackedAccounts(input: AddTrackedAccountsInput): Promise<AddTrackedAccountsResult> {
    return this.request<AddTrackedAccountsResult>('POST', '/api/v1/accounts', input)
  }

  /**
   * Stop tracking an account. Its posts and analyses are kept, and adding it again restores it. Requires
   * `inspiration:write`.
   */
  async removeTrackedAccount(accountId: string): Promise<{ id: string }> {
    return this.request<{ id: string }>('DELETE', `/api/v1/accounts/${encodeURIComponent(accountId)}`)
  }

  /**
   * The social content the caller tracks, ranked by outlier score by default.
   *
   * Spans the creators they watch AND their own posts (`scope`, default `all`).
   * Filter by platform, content type, a published window, and ranges over score, views, duration and
   * follower count.
   */
  async listContent(options: ListContentOptions = {}): Promise<ContentListResult> {
    const q = new URLSearchParams()
    if (options.scope) q.set('scope', options.scope)
    if (options.platform) q.set('platform', options.platform)
    if (options.contentType) q.set('contentType', options.contentType)
    if (options.outlierScoreMin != null) q.set('outlierScoreMin', String(options.outlierScoreMin))
    if (options.outlierScoreMax != null) q.set('outlierScoreMax', String(options.outlierScoreMax))
    if (options.viewsMin != null) q.set('viewsMin', String(options.viewsMin))
    if (options.viewsMax != null) q.set('viewsMax', String(options.viewsMax))
    if (options.durationMin != null) q.set('durationMin', String(options.durationMin))
    if (options.durationMax != null) q.set('durationMax', String(options.durationMax))
    if (options.subscribersMin != null) q.set('subscribersMin', String(options.subscribersMin))
    if (options.subscribersMax != null) q.set('subscribersMax', String(options.subscribersMax))
    if (options.publishedAfter) q.set('publishedAfter', options.publishedAfter)
    if (options.publishedBefore) q.set('publishedBefore', options.publishedBefore)
    if (options.publicationDate) q.set('publicationDate', options.publicationDate)
    if (options.search) q.set('search', options.search)
    if (options.accountIds?.length) q.set('accountIds', options.accountIds.join(','))
    if (options.addedByYou) q.set('addedByYou', 'true')
    if (options.brandKitId) q.set('brandKitId', options.brandKitId)
    if (options.favorited) q.set('favorited', 'true')
    setSort(q, options)
    setPage(q, options)
    return this.request<ContentListResult>('GET', `/api/v1/content${queryOf(q)}`)
  }

  /**
   * One tracked post in full: engagement, outlier score, hashtags, keywords, mentions, audio info.
   *
   * The transcript is OPT-IN and windowable, because a sixty-minute video is a large document: ask for
   * `text` or `segments`, and narrow segments with `startMs`/`endMs` or `transcriptSearch`. `contentId` is any
   * reference to the post: its id or short id, its link, or the platform's own id for it. Throws NotFoundError when no
   * tracked post matches it. Each of the post's
   * videos is reported with its state (`video`); once `analyzeContent` kind `video` has downloaded one, `cuts` adds
   * where its picture changes, and `audioMap` adds its audio map window to the summary each video reports.
   */
  async getContent(contentId: string, options: GetContentOptions = {}): Promise<ContentDetail> {
    const q = new URLSearchParams()
    if (options.transcript) q.set('transcript', options.transcript)
    if (options.startMs != null) q.set('startMs', String(options.startMs))
    if (options.endMs != null) q.set('endMs', String(options.endMs))
    if (options.transcriptSearch) q.set('transcriptSearch', options.transcriptSearch)
    if (options.analysis && options.analysis !== 'none') q.set('analysis', options.analysis)
    // camelCase on the wire, like the option. 0.4.11 and 0.4.12 sent `analysis_sections`, which the API now
    // refuses with a 400 naming this spelling (the app's check-wire-vocabulary rule).
    if (options.analysisSections?.length) q.set('analysisSections', options.analysisSections.join(','))
    if (options.scenes && options.scenes !== 'none') q.set('scenes', options.scenes)
    if (options.cuts) q.set('cuts', 'true')
    if (options.audioMap) q.set('audioMap', 'true')
    const qs = q.toString()
    return this.request<ContentDetail>(
      'GET',
      `/api/v1/content/${encodeURIComponent(contentId)}${qs ? `?${qs}` : ''}`,
    )
  }

  /**
   * Run Break It Down on a post. One analysis per post, read by everyone: when the post has one it is returned
   * at no charge. Otherwise this starts one and returns `analysis.status: 'running'`: wait for it with `getStatus`
   * (kind `'content'`, the post's id), then call this again, which starts nothing and charges nothing for a running
   * post and returns the analysis once it is stored, which is when the credits are charged, once. Price it first
   * with `estimateAnalysisCost`.
   *
   * `kind: 'scenes'` maps the post's scenes instead: each one's range, what happens and what is said in it, read
   * afterwards with `getContent` (a scene's frames come from `view`), priced per started minute of video. Same rules: free when it exists, charged once when
   * stored, safe to call again while it runs: wait for it with `getStatus` (kind `'scenes'`, the post's id). A post
   * with no video is refused with the reason.
   *
   * `kind: 'video'` downloads every video the post holds, its one video or each video slide of a carousel, into
   * shared, platform-owned analysis copies, which the reading tools use (frames, sound, the transcript). Nothing lands
   * in the caller's library and nothing counts against their storage. `videos` lists each, in slide order: stored
   * copies answer `ready` at no charge, each with its cut list (where it changes scene, measured once and free); ones
   * being made answer `pending`, also free; otherwise the most the downloads may cost is held and the missing copies
   * start, charged for what arrived. Call this again with the same kind to follow a pending copy, which is free
   * (`getStatus` has no kind for it). A post with no video is refused with the reason: its images are already stored
   * and readable. Each stored copy reports its detail; `resolution` asks for more: the best the platform offers up to
   * it is downloaded for everyone, charged for what arrives, and a copy already at or above it costs nothing. Sound is
   * not analyzed on download: `view` with sound, or a split, analyzes it (free).
   */
  async analyzeContent(contentId: string, options?: { kind?: 'breakdown' }): Promise<ContentAnalysisResult>
  async analyzeContent(contentId: string, options: { kind: 'scenes' }): Promise<ContentScenesResult>
  async analyzeContent(contentId: string, options: { kind: 'video'; resolution?: ContentVideoResolution }): Promise<ContentVideoResult>
  async analyzeContent(
    contentId: string,
    options: { kind?: ContentAnalysisKind; resolution?: ContentVideoResolution } = {},
  ): Promise<ContentAnalysisResult | ContentScenesResult | ContentVideoResult> {
    return this.request('POST', `/api/v1/content/${encodeURIComponent(contentId)}/analysis`, {
      ...(options.kind ? { kind: options.kind } : {}),
      ...(options.resolution ? { resolution: options.resolution } : {}),
    })
  }

  /**
   * The most importing this url may cost, running nothing, as `import` takes it: 0 for a file address. It is
   * charged for what arrives, never more. A project import (`importProject`) never spends.
   */
  async estimateImportCost(url: string, resolution?: number): Promise<CostEstimate> {
    return this.request<CostEstimate>('POST', '/api/v1/media/imports', { url, getCost: true, ...(resolution !== undefined ? { resolution } : {}) })
  }

  /**
   * What `analyzeContent` would charge for this post and kind: 0 when the result already exists (or, for `video`, is
   * being made). For `video` it is the most the downloads may cost; it is charged for what arrives. For `video` it also
   * reports each video's stored detail, the detail its platform offers, and the price of each resolution that would
   * bring more. Runs nothing.
   */
  async estimateAnalysisCost(
    contentId: string,
    options: { kind?: ContentAnalysisKind; resolution?: ContentVideoResolution } = {},
  ): Promise<ContentAnalysisCostEstimate> {
    return this.request<ContentAnalysisCostEstimate>('POST', `/api/v1/content/${encodeURIComponent(contentId)}/analysis`, {
      getCost: true,
      ...(options.kind ? { kind: options.kind } : {}),
      ...(options.resolution ? { resolution: options.resolution } : {}),
    })
  }

  // -------------------------------------------------------------------------
  // Connected accounts (publish targets)
  // -------------------------------------------------------------------------

  /** List the account's connected social accounts (publish targets), default first, a page at a time. */
  async listConnectedAccounts(options: PageOptions = {}): Promise<ConnectedAccountListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<ConnectedAccountListResult>('GET', `/api/v1/connected-accounts${queryOf(q)}`)
  }

  /** Get one connected account by id. Throws NotFoundError if absent. */
  async getConnectedAccount(accountId: string): Promise<ConnectedAccount> {
    const data = await this.request<{ account: ConnectedAccount }>(
      'GET',
      `/api/v1/connected-accounts/${encodeURIComponent(accountId)}`,
    )
    return data.account
  }

  // -------------------------------------------------------------------------
  // Favorites & archive (universal set/clear across asset types)
  // -------------------------------------------------------------------------

  /**
   * Mark an asset as favorited. Requires the `favorites:write` scope.
   *
   * Pass `{ assetType, id }` for a top-level asset (post, voice, brand_kit,
   * project, inspiration_content, gallery), or `{ id, variationIndex }` to
   * favorite a single studio output variation slot (id is a studio output id).
   *
   * `favorited` defaults to true; pass false to CLEAR it. That boolean is what replaced the separate
   * `unfavorite` method, which was this call with one value flipped. Idempotent in both directions.
   */
  async favorite(input: FavoriteInput): Promise<void> {
    await this.request<{ favorited: boolean }>('POST', '/api/v1/favorite', input)
  }

  /**
   * Make an item's public link, or stop sharing it with `shared: false` (a stopped link never opens again, and sharing
   * again makes a new one). One call for every shareable kind, as `favorite` is: the target names the kind.
   *
   * - Media made in Studio, by `mediaIds` (outputs of the caller's finished generations). One output is its
   *   generation's link, opened at that output (a generation keeps one link); several are a new link to them as a set,
   *   leaving out any that cannot be shared (`mediaIds` in the answer says which are in). To stop, name a generation by
   *   one media id or any media link by `shareUrl`. Requires `studio:write`.
   * - Anything else, by `assetType` and `id`: today a project's live link, which shows the project as it is now. A
   *   project has one link, so sharing a shared project returns it; `getProject` reads it too. Requires `editor:write`.
   */
  share(input: ShareMediaInput): Promise<MediaShare>
  share(input: ShareItemInput): Promise<ProjectShare>
  share(input: ShareInput): Promise<MediaShare | ProjectShare>
  async share(input: ShareInput): Promise<MediaShare | ProjectShare> {
    return this.request<MediaShare | ProjectShare>('POST', '/api/v1/share', input)
  }

  /**
   * Archive an asset. Requires the `favorites:write` scope.
   *
   * Pass `{ assetType, id }` for a top-level asset (post, brand_kit,
   * brand_kit_section, project), or `{ id, variationIndex }` to archive a single
   * studio output variation slot. Archiving a post sets its status to 'archived'.
   *
   * `archived` defaults to true; pass false to RESTORE (a post goes back to 'draft'). That boolean is what
   * replaced the separate `unarchive` method. Idempotent in both directions.
   */
  async archive(input: ArchiveInput): Promise<void> {
    await this.request<{ archived: boolean }>('POST', '/api/v1/archive', input)
  }

  /** Move a media file to the Trash, or restore it with `trashed: false`. */
  async trash(input: TrashInput): Promise<void> {
    await this.request<{ trashed: boolean }>('POST', '/api/v1/trash', input)
  }

  // -------------------------------------------------------------------------
  // Editor / canvas ops (programmatic parity with the manual UI + in-app agent)
  // -------------------------------------------------------------------------

  /**
   * List the caller's projects (both editor + canvas) as lightweight summaries. Filter by archived /
   * favorited state, by `type`, or by a title search, sorted by `sort` and `order`, a page at a time. Requires the
   * `editor:read` scope.
   */
  async listProjects(input: ListProjectsInput = {}): Promise<ProjectListResult> {
    const q = new URLSearchParams()
    if (input.filter) q.set('filter', input.filter)
    if (input.type) q.set('type', input.type)
    if (input.search) q.set('search', input.search)
    setSort(q, input)
    setPage(q, input)
    return this.request<ProjectListResult>('GET', `/api/v1/projects${queryOf(q)}`)
  }

  /**
   * Read a single project (metadata + composition `state` + `revision`), to read-before-write. Pass the returned
   * `revision` back as `applyEditorOps`'s `expectedRevision`. By DEFAULT `state` is a lightweight SUMMARY (per-clip
   * / per-layer structure, heavy payloads dropped); pass `detail:'full'` for the complete composition. For a
   * timeline, `fromFrame`/`toFrame` (+ `trackId`) scope the read to the clips overlapping that frame window; for a
   * canvas, `slideId` scopes it to a single slide, and applies to `detail:'full'` too so asking for one slide's
   * detail does not pay for the whole deck. A canvas summary echoes each text layer's `text` (truncated), which is
   * what identifies it. Requires the `editor:read` scope.
   */
  async getProject(projectId: string, options: GetProjectOptions & { clipIds: string[] }): Promise<ProjectParts>
  async getProject(projectId: string, options: GetProjectOptions & { moduleNames: string[] }): Promise<ProjectParts>
  async getProject(projectId: string, options: GetProjectOptions & { sourceAssetId: string }): Promise<ProjectParts>
  async getProject(projectId: string, options: GetProjectOptions & { modulesIndex: true }): Promise<ProjectParts>
  async getProject(projectId: string, options?: GetProjectOptions): Promise<ProjectDetail | ProjectParts>
  async getProject(projectId: string, options: GetProjectOptions = {}): Promise<ProjectDetail | ProjectParts> {
    const params = new URLSearchParams()
    if (options.detail === 'full') params.set('detail', 'full')
    if (typeof options.fromFrame === 'number') params.set('fromFrame', String(options.fromFrame))
    if (typeof options.toFrame === 'number') params.set('toFrame', String(options.toFrame))
    if (options.trackId) params.set('trackId', options.trackId)
    if (options.slideId) params.set('slideId', options.slideId)
    if (options.clipIds?.length) params.set('clipIds', options.clipIds.join(','))
    if (options.moduleNames?.length) params.set('moduleNames', options.moduleNames.join(','))
    if (options.sourceAssetId) params.set('sourceAssetId', options.sourceAssetId)
    if (options.atSec?.length) params.set('atSec', options.atSec.join(','))
    if (options.modulesIndex !== undefined) params.set('modulesIndex', String(options.modulesIndex))
    const qs = params.toString() ? `?${params.toString()}` : ''
    const { project } = await this.request<{ project: ProjectDetail | ProjectParts }>(
      'GET',
      `/api/v1/projects/${encodeURIComponent(projectId)}${qs}`,
    )
    return project
  }

  /**
   * See what the user is looking at, and see or hear your own work. With no render input it reads the LIVE context of
   * the open app: the active surface + focus + selection, so an agent can operate on "what the user is looking at"
   * like the internal assistant does. Fast and structured by default. Pass `capture: true` to also ping the live tab
   * for a fresh viewport screenshot (returned as a short-lived `snapshotUrl`) when you need the user's screen as
   * shown. To see the COMPOSED OUTPUT itself, pass `render: true` with the frames to draw, `sound: true` to measure a
   * range's mix, or `video: true` to watch a range play (`ViewInput`); the render is a job whose answer carries its
   * images inline as data URLs and a `renderId` to read the rest with. To see and hear a source rather than your
   * edit, name a clip of yours with `assetId` or `mediaUrl`, or a tracked post's video with `contentId` (and `slide`
   * for a carousel) once `analyzeContent` kind `video` has downloaded it, and window it with `fromSec` and `toSec`;
   * its frames come spread across the window, at the seconds `atSec` names, or `perSecond` across it, and `sound`
   * measures the window as it is. The answer holds the parts the request named (`ViewResult`): `live` for a view that
   * renders nothing and names no source (or adds `live: true`), `rendered` (and `renderedSound`) for a render, `clip`
   * for a source, its frames in pages. `find`, `where` and `picture` ask a source's window (on `clip.picture`) or a
   * project's window (`picture`) of its picture analysis. Renders are ephemeral and do not need a live tab. Optionally scope to one
   * project. Requires the `context:read` scope.
   */
  async view(input: ViewInput = {}): Promise<ViewResult> {
    // `wait` (seconds) is the caller's whole budget for this call: the server waits inside it, and what is left after an
    // answer is spent here, never past it. Without one the client waits for nothing and answers as the server did.
    const deadline = Date.now() + (typeof input.wait === 'number' ? input.wait * 1000 : 0)
    let answer = await this.#viewOnce(input)
    for (;;) {
      const left = deadline - Date.now()
      const busy = RENDER_PARTS.find((key) => busyRetryOf(answer[key]) !== null)
      if (busy) {
        // Busy: no job was started, so the same request is asked again once the server's pause has passed, if the budget
        // covers it. Otherwise the error goes back to the caller with `retryAfterSeconds` as the server gave it.
        const pause = (busyRetryOf(answer[busy]) as number) * 1000 + jitterMs()
        if (pause > left) return answer
        await sleep(pause, undefined)
        answer = await this.#viewOnce({ ...input, wait: Math.max(0, Math.floor((left - pause) / 1000)) })
        continue
      }
      const pending = RENDER_PARTS.find((key) => pendingReadOf(answer[key]) !== null)
      if (!pending || left < VIEW_CONTINUE_MIN_MS) return answer
      // Pending: the render exists. Read it by its id with what is left of the wait; never ask for it to be rendered again.
      const read = pendingReadOf(answer[pending]) as { renderId: string; page?: number }
      await sleep(Math.min(VIEW_CONTINUE_PAUSE_MS, left), undefined)
      const continued = await this.#viewOnce({
        // A comment's frames are drawn on again as they arrive: the read-back names the thread it belongs to.
        ...(input.commentId ? { commentId: input.commentId } : {}),
        renderId: read.renderId,
        ...(read.page !== undefined ? { page: read.page } : {}),
        wait: Math.max(0, Math.floor((deadline - Date.now()) / 1000)),
      })
      answer = { ...answer, [pending]: continued.rendered }
    }
  }

  async #viewOnce(input: ViewInput): Promise<ViewResult> {
    const params = new URLSearchParams()
    if (input.projectId) params.set('projectId', input.projectId)
    if (input.capture) params.set('capture', 'true')
    if (input.render) params.set('render', 'true')
    if (typeof input.frame === 'number') params.set('frame', String(input.frame))
    if (input.slideId) params.set('slideId', input.slideId)
    if (typeof input.slideIndex === 'number') params.set('slideIndex', String(input.slideIndex))
    if (input.live) params.set('live', 'true')
    if (input.trackIds?.length) params.set('trackIds', input.trackIds.join(','))
    if (input.clipIds?.length) params.set('clipIds', input.clipIds.join(','))
    if (typeof input.fromFrame === 'number') params.set('fromFrame', String(input.fromFrame))
    if (typeof input.toFrame === 'number') params.set('toFrame', String(input.toFrame))
    if (typeof input.count === 'number') params.set('count', String(input.count))
    if (input.frames?.length) params.set('frames', input.frames.join(','))
    if (typeof input.perSecond === 'number') params.set('perSecond', String(input.perSecond))
    if (input.placement) params.set('placement', input.placement)
    if (typeof input.maxCredits === 'number') params.set('maxCredits', String(input.maxCredits))
    if (input.layout) params.set('layout', input.layout)
    if (input.sound) params.set('sound', 'true')
    if (input.video) params.set('video', 'true')
    if (input.commentId) params.set('commentId', input.commentId)
    if (input.renderId) params.set('renderId', input.renderId)
    if (typeof input.page === 'number') params.set('page', String(input.page))
    if (typeof input.wait === 'number') params.set('wait', String(input.wait))
    if (typeof input.width === 'number') params.set('width', String(input.width))
    if (input.region) {
      const { x, y, width, height } = input.region
      params.set('region', `${x},${y},${width},${height}`)
    }
    if (input.assetId) params.set('assetId', input.assetId)
    if (input.mediaUrl) params.set('mediaUrl', input.mediaUrl)
    if (input.contentId) params.set('contentId', input.contentId)
    if (typeof input.slide === 'number') params.set('slide', String(input.slide))
    if (typeof input.fromSec === 'number') params.set('fromSec', String(input.fromSec))
    if (typeof input.toSec === 'number') params.set('toSec', String(input.toSec))
    if (input.atSec?.length) params.set('atSec', input.atSec.join(','))
    if (input.find) params.set('find', input.find)
    if (input.where) params.set('where', 'true')
    if (input.picture) params.set('picture', 'true')
    if (input.levels) params.set('levels', 'true')
    if (input.detector) params.set('detector', input.detector)
    // A candidate's id goes as it is; a seed given by hand goes as its JSON, which the server reads back into a time and a box.
    if (input.track) params.set('track', typeof input.track === 'string' ? input.track : JSON.stringify(input.track))
    if (typeof input.limit === 'number') params.set('limit', String(input.limit))
    if (input.cursor) params.set('cursor', input.cursor)
    // Canonical URI encoding: URLSearchParams renders a space as '+', which is x-www-form-urlencoded, not the
    // RFC-3986 query encoding; emit %20 so the URL is canonical (both decode to a space server-side).
    const query = params.toString().replace(/\+/g, '%20')
    const qs = query ? `?${query}` : ''
    return this.request<ViewResult>('GET', `/api/v1/view${qs}`)
  }

  /**
   * Create a project. All fields optional; the server applies the same defaults as the in-app new-project
   * flow (16:9 landscape, `editor` kind). A new canvas starts with one empty slide; a new editor starts with
   * an empty timeline. Returns the full detail (with its id + starting revision) so you can immediately apply
   * ops. Requires the `editor:write` scope.
   */
  async createProject(input: CreateProjectInput = {}): Promise<ProjectDetail> {
    const { project } = await this.request<{ project: ProjectDetail }>('POST', '/api/v1/projects', input)
    return project
  }

  /**
   * Import a PowerPoint / Google Slides file (by URL) or a Canva design (by id) into a NEW canvas project
   * with editable layers, returning the created project's full detail. The Canva source uses the caller's
   * Canva connection (a ConflictError-like 400 with code 'canva_not_connected' if not connected). Structured
   * import can take a while (export + convert + parse). Requires the `editor:write` scope.
   */
  async importProject(input: ImportProjectInput): Promise<ProjectDetail> {
    const { project } = await this.request<{ project: ProjectDetail }>('POST', '/api/v1/projects/import', input)
    return project
  }

  /**
   * PERMANENTLY delete a project (irreversible hard delete, distinct from the reversible archive). The
   * `?confirm=true` opt-in is sent for you. To reversibly hide a project instead, use `archive`. Requires
   * the `editor:write` scope.
   */
  async deleteProject(projectId: string): Promise<void> {
    await this.request<{ success: boolean }>(
      'DELETE',
      `/api/v1/projects/${encodeURIComponent(projectId)}?confirm=true`,
    )
  }

  /**
   * Change a project: rename it, choose its brand kit, choose or frame its cover, and change its settings: its canvas
   * size, and a video project's frame rate, delivery loudness, magnetic main track, linkage and linked tracks. A PATCH:
   * a field left out is left alone, and `brandKitId` / `coverPosition` take `null` to clear them. A setting belongs to
   * the project: changing one is an edit, so `undo` reverses it and every open editor shows it. Pass `expectedRevision`
   * (the contract `applyEditorOps` shares) to guard the settings against a concurrent change: a conflict throws a
   * ConflictError with `currentRevision` and `overlap`, and nothing is written. Returns the
   * project and its settings as they now stand. Requires the `editor:write` scope.
   */
  async updateProject(projectId: string, input: UpdateProjectInput): Promise<ProjectWithSettings> {
    const { project } = await this.request<{ project: ProjectWithSettings }>(
      'PATCH',
      `/api/v1/projects/${encodeURIComponent(projectId)}`,
      input,
    )
    return project
  }

  /**
   * Copy a project: the same type, size, composition and brand kit, titled as the editor titles a copy. Pass
   * `versionId` to make the copy from one of its saved versions (from `listProjectVersions`; premium, as version
   * history is) instead of the project as it is now. Returns the new project. Requires the `editor:write` scope.
   */
  async duplicateProject(projectId: string, options: { versionId?: string } = {}): Promise<ProjectSummary> {
    const { project } = await this.request<{ project: ProjectSummary }>(
      'POST',
      `/api/v1/projects/${encodeURIComponent(projectId)}/duplicate`,
      options.versionId !== undefined ? { versionId: options.versionId } : undefined,
    )
    return project
  }

  // ─── Version history (premium, as in the editor) ───────────────────────────

  /** A project's saved versions, newest first, a page at a time. Requires `editor:read`. */
  async listProjectVersions(projectId: string, options: PageOptions = {}): Promise<ProjectVersionListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<ProjectVersionListResult>(
      'GET',
      `/api/v1/projects/${encodeURIComponent(projectId)}/versions${queryOf(q)}`,
    )
  }

  /** Save the project's current state as a new version, optionally named. Requires `editor:write`. */
  async createProjectVersion(projectId: string, options: { label?: string } = {}): Promise<CreatedProjectVersion> {
    const { version } = await this.request<{ version: CreatedProjectVersion }>(
      'POST',
      `/api/v1/projects/${encodeURIComponent(projectId)}/versions`,
      options.label !== undefined ? { label: options.label } : {},
    )
    return version
  }

  /**
   * Put a version back into its project. The current state is saved as a version first, so the restore can itself be
   * restored. Returns the project's new revision. Requires `editor:write`.
   */
  async restoreProjectVersion(projectId: string, versionId: string): Promise<RestoredProjectVersion> {
    return this.request<RestoredProjectVersion>('POST', versionPath(projectId, versionId))
  }

  /** Name a version; an empty label clears its name. Requires `editor:write`. */
  async updateProjectVersion(
    projectId: string,
    versionId: string,
    change: { label: string },
  ): Promise<{ id: string; label: string | null }> {
    const { version } = await this.request<{ version: { id: string; label: string | null } }>(
      'PATCH',
      versionPath(projectId, versionId),
      { label: change.label },
    )
    return version
  }

  /** Remove a version. Requires `editor:write`. */
  async deleteProjectVersion(projectId: string, versionId: string): Promise<void> {
    await this.request<{ deleted: boolean }>('DELETE', versionPath(projectId, versionId))
  }

  // ─── Undo and redo (the editor's own) ──────────────────────────────────────

  /**
   * Reverse the project's most recent edit, or `revision`. An undo is itself an edit with its own revision; pass
   * `expectedRevision` to be refused with a 409 ConflictError when the project has moved since. Requires
   * `editor:write`.
   */
  async undo(projectId: string, input: UndoInput = {}): Promise<UndoResult> {
    return this.request<UndoResult>('POST', `/api/v1/projects/${encodeURIComponent(projectId)}/undo`, input)
  }

  /** Re-apply the edit most recently undone. Same concurrency check as `undo`. Requires `editor:write`. */
  async redo(projectId: string, input: RedoInput = {}): Promise<UndoResult> {
    return this.request<UndoResult>('POST', `/api/v1/projects/${encodeURIComponent(projectId)}/redo`, input)
  }

  /**
   * Apply a batch of ops to a project's composition (canvas slides or editor timeline) and persist
   * atomically. The project's `type` selects the op vocabulary; the ops run through the same reducers the manual
   * UI and in-app agent use. Requires the `editor:write` scope.
   *
   * Optimistic concurrency: pass `expectedRevision` (from `getProject`), the one contract `updateProject` shares. An
   * edit built on an older revision applies when no change since touched what it touches (the result's `rebased` says
   * so), and otherwise throws a 409 ConflictError carrying `currentRevision` and `overlap`, with nothing written. The
   * client does not retry it: read the project again and redo the edit. Returns the new revision and the per-op
   * results (a bad op is reported, never throws).
   *
   * Each op is given a client-generated `opId` (uuid) here if it does not already have one, once for this call, so
   * the op has a stable identity from the point of intent: the same ids go out on every retry after a transport
   * failure, resending the same batch is idempotent (the server dedupes by opId and a replay returns the committed
   * revision, with the handle of any job an op started), and a live editor sees the edit as an attributed collaborator
   * change keyed by that id. The assigned id is echoed back on each result's `opId`.
   */
  async applyEditorOps(input: ApplyEditorOpsInput): Promise<ApplyEditorOpsResult> {
    const ops = input.ops.map((op) => (typeof op.opId === 'string' && op.opId ? op : { ...op, opId: newClientId() }))
    return this.requestWithRetry<ApplyEditorOpsResult>('POST', '/api/v1/editor/ops', { ...input, ops })
  }

  /**
   * Start an export (render) of a project's saved composition. `mp4` returns a job with status 'rendering'
   * (wait for it with getStatus, kind 'export', or use exportProjectAndWait); canvas still/document formats
   * (png/jpg/pdf/pptx) run synchronously and return 'completed' with the outputUrl. Requires the `editor:write` scope.
   */
  async startExport(projectId: string, input: StartExportInput = {}): Promise<ExportJob> {
    return this.request<ExportJob>('POST', `/api/v1/projects/${encodeURIComponent(projectId)}/export`, input)
  }

  /**
   * What a video, sound, picture or document export would cost on each place it can run: the user's computer (free, about how long, or why it cannot
   * take it now) and the cloud (credits, about how long). Runs nothing and spends nothing. Requires the `editor:write` scope.
   */
  async getExportCost(projectId: string, input: Omit<StartExportInput, 'getCost' | 'placement'> = {}): Promise<ExportQuote> {
    return this.request<ExportQuote>('POST', `/api/v1/projects/${encodeURIComponent(projectId)}/export`, { ...input, getCost: true })
  }

  /**
   * Export parts of an app item as pictures in the library, one per part, drawn as the app shows it when presented.
   * Returns the export to wait on, as `startExport` does. Only an app whose schema says it is exportable. Staff only.
   */
  async exportAppItem(app: AppId, itemId: string, input: StartAppExportInput = {}): Promise<ExportJob> {
    return this.request<ExportJob>('POST', appExportPath(app, itemId), input)
  }

  /** What an app item's pictures would cost on each place they can be drawn. Runs nothing and spends nothing. */
  async getAppItemExportCost(app: AppId, itemId: string, input: Omit<StartAppExportInput, 'getCost' | 'placement'> = {}): Promise<ExportQuote> {
    return this.request<ExportQuote>('POST', appExportPath(app, itemId), { ...input, getCost: true })
  }

  /**
   * A project's exports, newest first, a page at a time: every finished one with its file and share page (or where it was saved on the user's computer), and the ones
   * still running, each with its `status` (wait for one with `getStatus`, kind `'export'`). A failed export is not
   * listed. Requires `editor:read`.
   */
  async listExports(projectId: string, options: PageOptions = {}): Promise<ExportListResult> {
    const q = new URLSearchParams()
    setPage(q, options)
    return this.request<ExportListResult>(
      'GET',
      `/api/v1/projects/${encodeURIComponent(projectId)}/exports${queryOf(q)}`,
    )
  }

  /**
   * Read one export by id: its file, state and details, with the download URL and share page once it finishes. To
   * wait for one still running, use `getStatus` with kind `'export'`. Requires the `editor:read` scope.
   */
  async getExport(exportId: string, init: { signal?: AbortSignal } = {}): Promise<ExportJob> {
    return this.request<ExportJob>('GET', `/api/v1/exports/${encodeURIComponent(exportId)}`, undefined, init)
  }

  /**
   * PERMANENTLY delete one export: its file is removed and its share page stops working. Irreversible; the project is
   * unchanged. One still running is refused, so wait for it with `getStatus` (kind `'export'`) first. The
   * `?confirm=true` opt-in is sent for you. Requires the `editor:write` scope.
   */
  async deleteExport(exportId: string): Promise<void> {
    await this.request<{ success: boolean }>('DELETE', `/api/v1/exports/${encodeURIComponent(exportId)}?confirm=true`)
  }

  /**
   * The authoring guide for a clip's code: what the sandbox has, the composition's units, the brand prop names, the
   * size limit, the workflow and examples, built by the app from the sandbox's own manifest. Read it before writing
   * code. Requires the `editor:read` scope.
   */
  async getCodeGuide(): Promise<CodeGuide> {
    return this.request<CodeGuide>('GET', '/api/v1/editor/code-guide')
  }

  /**
   * Every effect code or a video or image clip can use, by group: what it does, where code imports it, and
   * whether a clip can carry it. Requires the `editor:read` scope.
   */
  async listEffects(): Promise<EffectList> {
    return this.request<EffectList>('GET', '/api/v1/editor/effects')
  }

  /**
   * One effect in full: its parameters with their ranges and defaults, and which of them keyframe on a clip. Requires the
   * `editor:read` scope.
   */
  async getEffect(name: string): Promise<EffectDetail> {
    return this.request<EffectDetail>('GET', `/api/v1/editor/effects?name=${encodeURIComponent(name)}`)
  }

  /** The link contract: the grammar, nouns and sections of app addresses, and the origin. Any valid key reads it. */
  async getLinkFormats(): Promise<LinkFormats> {
    return this.request<LinkFormats>('GET', '/api/v1/link-formats')
  }

  /** The kind-aware catalog of export formats + their options. Requires the `editor:read` scope. */
  async getExportFormats(): Promise<ExportFormatCatalog> {
    return this.request<ExportFormatCatalog>('GET', '/api/v1/export-formats')
  }

  /**
   * Start an export and poll until it completes. Resolves with the completed job (outputUrl set), throws
   * `GenerationFailedError` on failure, or `GenerationTimeoutError` if it does not finish within `timeoutMs`
   * (the server job may still complete; wait for it with getStatus, kind 'export'). A status read that fails throws
   * `GenerationInterruptedError` with the export's id: the export is running, so follow it rather than exporting again.
   */
  async exportProjectAndWait(
    projectId: string,
    input: StartExportInput = {},
    options: WaitOptions = {},
  ): Promise<ExportJob> {
    const job = await this.startExport(projectId, input)
    if (job.status === 'completed' || job.status === 'failed') {
      if (job.status === 'failed') throw new GenerationFailedError(job.exportId, job.errorMessage ?? 'Export failed')
      return job
    }
    return followSubmitted('export', job.exportId, job, () => this.waitForExport(job.exportId, options))
  }

  /** `exportAppItem`, then wait for the pictures, resolved like `exportProjectAndWait`. */
  async exportAppItemAndWait(app: AppId, itemId: string, input: StartAppExportInput = {}, options: WaitOptions = {}): Promise<ExportJob> {
    const job = await this.exportAppItem(app, itemId, input)
    if (job.status === 'completed' || job.status === 'failed') {
      if (job.status === 'failed') throw new GenerationFailedError(job.exportId, job.errorMessage ?? 'Export failed')
      return job
    }
    return followSubmitted('export', job.exportId, job, () => this.waitForExport(job.exportId, options))
  }

  /**
   * Wait for an export to finish and answer with it, resolved like `exportProjectAndWait`. The same wait as
   * `waitForStatus`, read as an export: the status route's `detail` is the export as `getExport` returns it, so a
   * finished one needs no second read.
   */
  async waitForExport(exportId: string, options: WaitOptions = {}): Promise<ExportJob> {
    const exportOf = (status: JobStatus): ExportJob => {
      if (status.kind !== 'export') throw new ContentHeroError(`${exportId} is not an export (the server named it a ${status.kind}).`)
      return status.detail
    }
    let status: JobStatus
    try {
      status = await this.#pollStatus(exportId, 'export', options)
    } catch (err) {
      if (err instanceof StatusDeadline) throw exportTimeout(exportId, err.last?.kind === 'export' ? err.last.detail : {})
      throw err
    }
    const job = exportOf(status)
    if (status.state === 'failed') {
      throw new GenerationFailedError(exportId, status.reason ?? job.errorMessage ?? 'Export failed')
    }
    return job
  }

  /**
   * The canvas schema, so you know what `update_canvas` ops can create and edit, in two steps, as the timeline's. With no
   * name, the index: every op with its shape, every layer type, and the rules every op follows. With `name`, one entry in
   * full: an op, or a layer type with its fields and the shared groups it has (`jsonSchema` adds its JSON Schema). With
   * `detail: 'full'`, the whole schema in one read. Requires the `editor:read` scope.
   */
  async getLayerTypes(options: EditorSchemaOptions & { detail: 'full' }): Promise<LayerTypeCatalog>
  async getLayerTypes(options: EditorSchemaOptions & { name: string }): Promise<LayerSchemaEntry>
  async getLayerTypes(options?: TypeCatalogOptions): Promise<LayerSchemaIndex>
  async getLayerTypes(options: EditorSchemaOptions): Promise<LayerSchemaIndex | LayerSchemaEntry | LayerTypeCatalog>
  async getLayerTypes(options: EditorSchemaOptions = {}): Promise<LayerSchemaIndex | LayerSchemaEntry | LayerTypeCatalog> {
    return this.request('GET', `/api/v1/editor/layer-types${schemaQuery(options)}`)
  }

  /**
   * The editor timeline schema, so you know what `update_timeline` ops can create and edit, in two steps. With no name,
   * the index: every op with its shape, every clip and track type, and the rules every op follows. With `name`, one entry in full: an op, a clip
   * type with its fields and the shared groups it has (`jsonSchema` adds its JSON Schema), or `animations`, the
   * presets. With `detail: 'full'`, the whole schema in one read. Requires the `editor:read` scope.
   */
  async getTimelineTypes(options: EditorSchemaOptions & { detail: 'full' }): Promise<TimelineTypeCatalog>
  async getTimelineTypes(options: EditorSchemaOptions & { name: string }): Promise<TimelineSchemaEntry>
  async getTimelineTypes(options?: TypeCatalogOptions): Promise<TimelineSchemaIndex>
  async getTimelineTypes(options: EditorSchemaOptions): Promise<TimelineSchemaIndex | TimelineSchemaEntry | TimelineTypeCatalog>
  async getTimelineTypes(options: EditorSchemaOptions = {}): Promise<TimelineSchemaIndex | TimelineSchemaEntry | TimelineTypeCatalog> {
    return this.request('GET', `/api/v1/editor/timeline-types${schemaQuery(options)}`)
  }

  /**
   * Read the words of a recording (`mediaId`, with an optional window in the recording's own seconds, including spans no
   * timeline plays) or of an editor project (`projectId`); pass exactly one, and a mix of the two's options is refused before
   * any request. A recording's answer is `MediaTranscriptResult`, in the recording's own clock. A project's transcript is mapped to its timeline clips. Returns one segment per transcribable
   * primary-track clip, in timeline order, carrying the words spoken within it plus its current enabled/disabled
   * state, so you can read what is said, see which parts are already cut, and target exact clipIds with
   * update_timeline (disable_ranges / set_disabled / delete_ranges). Scope with `search` (substring) or
   * `startMs`/`endMs` (source-media time) to fetch only the part you need. Pass `granularity: 'word'` for
   * word-level timing (with absolute timeline frames), per-word confidence + speaker, derived silence gaps, and
   * non-speech audio events, each a row of values in the order `fields` names. `paceThresholdMs` (minimum pause to
   * report as silence) and `paddingStartMs` / `paddingEndMs` (breathing room kept around speech; negative tightens)
   * tune the silence detection and default to the project's saved pace/padding. Segments come a page at a time:
   * pass `nextCursor` back as `cursor` for the next; `limit` sets the page size. Requires the `editor:read` scope.
   */
  async getTranscript(projectId: string, options?: ProjectTranscriptOptions): Promise<TranscriptResult>
  async getTranscript(query: TranscriptQuery & { mediaId: string; projectId?: undefined }): Promise<MediaTranscriptResult>
  async getTranscript(query: TranscriptQuery & { projectId: string; mediaId?: undefined }): Promise<TranscriptResult>
  async getTranscript(query: TranscriptQuery): Promise<TranscriptResult | MediaTranscriptResult>
  async getTranscript(
    first: string | TranscriptQuery,
    options: ProjectTranscriptOptions = {},
  ): Promise<TranscriptResult | MediaTranscriptResult> {
    const q: TranscriptQuery = typeof first === 'string' ? { ...options, projectId: first } : first
    const params = new URLSearchParams()
    if (q.projectId && q.mediaId) throw new ContentHeroError('Pass exactly one of projectId (the words on a timeline) or mediaId (the words of a recording), not both.')
    if (!q.projectId && !q.mediaId) throw new ContentHeroError('Pass exactly one of projectId (the words on a timeline) or mediaId (the words of a recording).')
    if (q.mediaId) {
      // A recording is windowed in its own seconds; the timeline's ms window, search and silence tuning do not apply.
      for (const name of ['startMs', 'endMs', 'search', 'paceThresholdMs', 'paddingStartMs', 'paddingEndMs'] as const) {
        if (q[name] !== undefined && q[name] !== '') throw new ContentHeroError(`${name} applies to a project's timeline; with mediaId use startSeconds and endSeconds.`)
      }
      for (const name of ['startSeconds', 'endSeconds'] as const) {
        const v = q[name]
        if (v !== undefined && (!Number.isFinite(v) || v < 0)) throw new ContentHeroError(`${name} must be a non-negative number.`)
      }
      if (q.startSeconds !== undefined && q.endSeconds !== undefined && q.endSeconds <= q.startSeconds) {
        throw new ContentHeroError('endSeconds must be greater than startSeconds.')
      }
      params.set('mediaId', q.mediaId)
      if (q.startSeconds !== undefined) params.set('startSeconds', String(q.startSeconds))
      if (q.endSeconds !== undefined) params.set('endSeconds', String(q.endSeconds))
    } else {
      for (const name of ['startSeconds', 'endSeconds'] as const) {
        if (q[name] !== undefined) throw new ContentHeroError(`${name} addresses a recording; with projectId use startMs and endMs.`)
      }
      params.set('projectId', q.projectId as string)
      if (q.search) params.set('search', q.search)
      if (q.startMs !== undefined) params.set('startMs', String(q.startMs))
      if (q.endMs !== undefined) params.set('endMs', String(q.endMs))
      if (q.paceThresholdMs !== undefined) params.set('paceThresholdMs', String(q.paceThresholdMs))
      if (q.paddingStartMs !== undefined) params.set('paddingStartMs', String(q.paddingStartMs))
      if (q.paddingEndMs !== undefined) params.set('paddingEndMs', String(q.paddingEndMs))
    }
    if (q.granularity) params.set('granularity', q.granularity)
    if (q.limit !== undefined) params.set('limit', String(q.limit))
    if (q.cursor) params.set('cursor', q.cursor)
    return this.request<TranscriptResult | MediaTranscriptResult>('GET', `/api/v1/editor/transcript?${params.toString()}`)
  }

  /** Issue an authenticated request and map non-2xx responses to typed errors. `signal` cuts it (a wait's deadline). */
  /**
   * A write that carries its own client id (`opId`, `outputId`), sent again after a transport failure: a thrown fetch or a
   * 5xx answer, never the caller's own abort. The body is built ONCE by the caller and the very same body goes out on
   * every attempt, so the server sees one logical call however many times it arrives: it answers a repeat with the work
   * already started instead of starting (and charging) it again. A refusal (4xx) is final and is not repeated.
   */
  private async requestWithRetry<T>(method: string, path: string, body: unknown, init: { signal?: AbortSignal } = {}): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.request<T>(method, path, body, init)
      } catch (err) {
        if (attempt >= WRITE_RETRIES || init.signal?.aborted || !isTransportFailure(err)) throw err
        await sleep(WRITE_RETRY_BASE_MS * 2 ** attempt + jitterMs(), init.signal)
      }
    }
  }

  private async request<T>(method: string, path: string, body?: unknown, init: { signal?: AbortSignal } = {}): Promise<T> {
    const headers: Record<string, string> = {
      ...this.identityHeaders,
      Authorization: `Bearer ${this.credential}`,
      Accept: 'application/json',
    }
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    // Release tracking (NOT a presence ping): presence is lit server-side, but the CLI still needs to clear its
    // badge promptly on exit, so record any project this client mutates by id. Local only, no extra request; the
    // activity endpoint manages its own lease and is skipped.
    if (body && typeof body === 'object' && !Array.isArray(body) && path !== '/api/v1/editor/activity') {
      const pid = (body as { projectId?: unknown }).projectId
      if (typeof pid === 'string' && pid) this.activityPingedAt.set(pid, Date.now())
    }

    this.notifyResponse({ type: 'sent' })
    let response: Response
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        ...(init.signal ? { signal: init.signal } : {}),
      })
    } catch (err) {
      this.notifyResponse({ type: 'failed' })
      throw err
    }

    let text: string
    try {
      text = await response.text()
    } catch (err) {
      this.notifyResponse({ type: 'failed' })
      throw err
    }
    let data: unknown = undefined
    let nonJson = false
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
        nonJson = true
      }
    }

    if (!response.ok) {
      this.notifyResponse({ type: 'failed' })
      throw errorFromResponse(response.status, data, { requestId: response.headers.get('x-vercel-id') ?? undefined, nonJson })
    }
    this.notifyResponse({ type: 'answered', body: data })
    return data as T
  }

  /** Tell every response listener; one that throws is ignored, so observing never fails the call. */
  private notifyResponse(event: ResponseEvent): void {
    for (const listener of this.responseListeners) {
      try {
        listener(event)
      } catch {
        // Observing an answer never fails the call that got it.
      }
    }
  }
}

/** A fresh client id (a UUID) for one logical call: made once per call and repeated on every retry of it. */
function newClientId(): string {
  return globalThis.crypto.randomUUID()
}

/** A request given its own `outputId` when the caller named none, so a retry of the call is a replay and not a second job. */
function withOutputId<R extends { outputId?: string }>(request: R): R & { outputId: string } {
  return { ...request, outputId: request.outputId || newClientId() }
}

/** Extra pause so callers that waited on the same thing do not all ask again at the same moment. */
function jitterMs(): number {
  return Math.floor(Math.random() * JITTER_MS)
}

/**
 * Whether a failed write may have been lost in transit and is safe to send again with the same ids: no answer at all
 * (the fetch threw), or the server failing (5xx). A 4xx is the server's answer to this request and is final.
 */
function isTransportFailure(err: unknown): boolean {
  if (err instanceof ContentHeroError) return typeof err.status === 'number' && err.status >= 500
  return true
}

/** The seconds after which a busy render is worth asking again, or null when the part is not a busy answer. */
function busyRetryOf(part: unknown): number | null {
  const error = (part as { error?: Partial<RenderError> } | undefined)?.error
  if (error?.code !== 'render_busy') return null
  const seconds = error.retryAfterSeconds
  return typeof seconds === 'number' && Number.isFinite(seconds) ? Math.max(1, seconds) : null
}

/** What reads a render that is not ready (its `readWith`), or null when the part is ready, failed or not a render. */
function pendingReadOf(part: unknown): { renderId: string; page?: number } | null {
  const p = part as { status?: unknown; readWith?: { renderId?: unknown; page?: unknown } } | undefined
  if (p?.status !== 'pending' || typeof p.readWith?.renderId !== 'string') return null
  return { renderId: p.readWith.renderId, ...(typeof p.readWith.page === 'number' ? { page: p.readWith.page } : {}) }
}

/** Read an env var without assuming `process` exists (keeps non-Node bundles happy). */
/** A page's two parameters on a listing's query: the ONE place every paged listing writes them. */
function setPage(q: URLSearchParams, page: PageOptions): void {
  if (page.limit != null) q.set('limit', String(page.limit))
  if (page.cursor) q.set('cursor', page.cursor)
}

/** A sort's two parameters on a listing's query: the ONE place every sortable listing writes them. */
function setSort(q: URLSearchParams, sort: SortOptions<string>): void {
  if (sort.sort) q.set('sort', sort.sort)
  if (sort.order) q.set('order', sort.order)
}

/** One saved version's path. */
function versionPath(projectId: string, versionId: string): string {
  return `/api/v1/projects/${encodeURIComponent(projectId)}/versions/${encodeURIComponent(versionId)}`
}

/** The catalog entry an app's routes are built from: the contract's `apps`, so a new app needs no code here. */
function appRoute(app: string): ContractApp {
  const apps = AGENT_CONTRACT.apps ?? []
  const entry = apps.find((a) => a.id === app)
  if (!entry) throw new ContentHeroError(`There is no app named "${app}". The apps are: ${apps.map((a) => a.id).join(', ')}.`)
  return entry
}

/** The path that exports one item of an app, refused for an app that does not export. */
function appExportPath(app: string, itemId: string): string {
  const entry = appRoute(app)
  if (!entry.exportable) {
    const exportable = (AGENT_CONTRACT.apps ?? []).filter((a) => a.exportable).map((a) => a.id)
    throw new ContentHeroError(`The ${entry.id} app does not export. The apps that do: ${exportable.join(', ')}.`)
  }
  return `/api/v1/${entry.noun}/${encodeURIComponent(itemId)}/export`
}

/** An app's own query fields: a list joins with commas, the way the route splits it. */
function setFields(q: URLSearchParams, fields: object | undefined): void {
  for (const [name, value] of Object.entries(fields ?? {})) {
    if (value === undefined || value === null) continue
    q.set(name, Array.isArray(value) ? value.join(',') : String(value))
  }
}

/** A listing's query string, with its `?`, or nothing when it has no parameters. */
function queryOf(q: URLSearchParams): string {
  const qs = q.toString()
  return qs ? `?${qs}` : ''
}

function readEnv(name: string): string | undefined {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env
  return env?.[name]
}

/**
 * A job wait ran out of time. Internal: `waitForStatus` answers with `last`, and `waitForGeneration` and
 * `waitForExport` turn it into a `GenerationTimeoutError`, so no caller ever sees this class.
 */
class StatusDeadline extends Error {
  constructor(
    readonly id: string,
    readonly last: JobStatus | undefined,
  ) {
    super(`Timed out waiting for ${id}`)
    this.name = 'StatusDeadline'
  }
}

/**
 * Wait for a job that was ALREADY started, so that whatever ends the wait still names the job. Every start-then-wait in this
 * client goes through here: a started job runs and may be paid for, and a caller that loses its id starts it again. A job
 * that failed is over and its error passes through; a wait that ran out, and a read that failed, carry the job's id, short
 * id and link as the start gave them.
 */
async function followSubmitted<T>(noun: 'generation' | 'export', id: string, submitted: SubmittedJob, wait: () => Promise<T>): Promise<T> {
  try {
    return await wait()
  } catch (err) {
    if (err instanceof GenerationFailedError) throw err
    if (err instanceof GenerationTimeoutError) {
      const job: SubmittedJob = { shortId: submitted.shortId ?? err.shortId, appUrl: submitted.appUrl ?? err.appUrl }
      throw noun === 'export' ? exportTimeout(id, job) : new GenerationTimeoutError(id, err.message, err.lastStatus, job)
    }
    const job: SubmittedJob = { shortId: submitted.shortId, appUrl: submitted.appUrl }
    const message = noun === 'export'
      ? `Export ${job.shortId ?? id} started, but reading its status failed: ${err instanceof Error ? err.message : String(err)} It is still running: follow it with getStatus, kind 'export'.`
      : undefined
    throw new GenerationInterruptedError(id, err, message, job)
  }
}

/** An export still running when its wait ended, named by what is known of it: its short id and link when read. */
function exportTimeout(exportId: string, job: SubmittedJob): GenerationTimeoutError {
  return new GenerationTimeoutError(exportId, `Timed out waiting for export ${job.shortId ?? exportId} to finish; it is still running.`, undefined, job)
}

/** A job target as its id and the kind it was named with, if any. */
function jobTargetOf(target: JobTarget): { id: string; kind: JobKind | undefined } {
  return typeof target === 'string' ? { id: target, kind: undefined } : { id: target.id, kind: target.kind }
}

/**
 * Whether the server refused the id itself (it names nothing of the caller's, needs its kind, needs a scope), as
 * opposed to the caller as a whole (401, 429) or the read (5xx). A refusal is that id's answer and is final.
 */
function refusesTheId(err: unknown): err is ContentHeroError & { status: number } {
  return err instanceof ContentHeroError && typeof err.status === 'number' && err.status >= 400 && err.status < 500 && !CALLER_STATUSES.has(err.status)
}

/** Statuses that are about the caller, not one id: every id in the same read would get the same answer. */
const CALLER_STATUSES = new Set([401, 429])

/**
 * One id's error as its own answer in a read of several, or the error itself when it would fail every id alike: the
 * key refused, the rate limit, or no answer from the server at all. The one rule `getStatuses` and `waitForStatus`
 * share.
 */
function unansweredOrThrow(id: string, err: unknown): JobStatusUnanswered {
  if (!(err instanceof ContentHeroError) || typeof err.status !== 'number' || CALLER_STATUSES.has(err.status)) throw err
  return { kind: null, id, state: 'unanswered', reason: err.message, httpStatus: err.status, appUrl: null, progress: null, detail: null }
}

/**
 * A signal that aborts at `deadline` or when `outer` does, whichever is first. `expired` says the deadline was the
 * cause; `release` clears the timer. Written out rather than `AbortSignal.any`, which Node 20.0 to 20.2 lack.
 */
function deadlineSignal(deadline: number, outer?: AbortSignal): { signal: AbortSignal; expired: () => boolean; release: () => void } {
  const controller = new AbortController()
  let expired = false
  const timer = setTimeout(() => {
    expired = true
    controller.abort()
  }, Math.max(0, deadline - Date.now()))
  const onOuter = () => controller.abort()
  if (outer?.aborted) controller.abort()
  else outer?.addEventListener('abort', onOuter, { once: true })
  return {
    signal: controller.signal,
    expired: () => expired,
    release: () => {
      clearTimeout(timer)
      outer?.removeEventListener('abort', onOuter)
    },
  }
}

/** Promise-based delay that rejects if the provided signal aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(new Error('Aborted'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/**
 * The finished import a settled generation describes: the new item, or the one that already held these bytes when
 * `alreadyExisted` names it. `shortId` is the import's own, from `startImport`, since a generation
 * carries only its link. The one mapping, so `import` and anything reading an import's status agree.
 */
export function importedMediaFrom(gen: Generation, shortId: string | null): ImportedMedia {
  const dup = gen.alreadyExisted
  if (dup) {
    return {
      outputId: dup.outputId,
      url: dup.url,
      appUrl: dup.appUrl,
      shortId: dup.shortId,
      alreadyExisted: true,
      existing: { objectName: dup.objectName, role: dup.role, ownedBy: dup.ownedBy },
    }
  }
  return {
    outputId: gen.outputId,
    url: gen.outputs[0]?.url ?? '',
    appUrl: gen.appUrl,
    // The finished import names its item: the file it brought in, whose id is its own, not the import's handle.
    shortId: gen.shortId ?? shortId,
    alreadyExisted: false,
    contentType: gen.contentType,
    // A page address spends: what its download moved is charged when it lands. A file address carries no charge.
    ...(gen.charge ? { charge: gen.charge } : {}),
  }
}

/** A schema read's query, timeline or canvas: the catalog's own option, then the entry or the whole schema. */
function schemaQuery(options: EditorSchemaOptions): string {
  const parts = [
    ...(options.jsonSchema ? ['include=jsonSchema'] : []),
    ...(options.name !== undefined ? [`name=${encodeURIComponent(options.name)}`] : []),
    ...(options.detail !== undefined ? [`detail=${encodeURIComponent(options.detail)}`] : []),
  ]
  return parts.length ? `?${parts.join('&')}` : ''
}
