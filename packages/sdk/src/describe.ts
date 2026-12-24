import { commentAuthor } from './comment-author.js'
import type { ComputerFile, ModelCapabilities, JobWait, AccountIdNotFound, EmptyReason, AudioFacts, PlanLimitRefusal, ApplyEditorOpsResult, AudioMapAnswer, AudioMapSound, AudioMapSummary, AudioMapWindow, EvidenceSheet, Charge, CodeDiagnostic, ContentAnalysisCostEstimate, ContentVideo, ContentSlide, ContentVideoCuts, ContentVideos, DocumentFinding, EditorOpResult, ExportLoudness, GenerationReference, JobKind, Loudness, MediaShare, PictureNotReady, PicturePart, ProjectPartName, ProjectPicturePart, ProjectReadScope, ModuleIndexEntry, ProjectStyleLibrary, CommentThread, ProjectShare, ProjectSourcePart, ResolvedMediaBatchItem, TranscribeCostEstimate, Transcription, LinkTranscription } from './types.js'
import { statusTarget } from './types.js'
import type { LevelsPart } from './types.js'
import type { LimitError } from './errors.js'

/**
 * The words every ContentHero surface uses for what a paid call cost and for a limit refusal, so the MCP and the CLI
 * say the same thing (one wording, not a copy each that drifts).
 */

const credits = (n: number) => `${n.toLocaleString('en-US')} credit${n === 1 ? '' : 's'}`

/**
 * What a paid call cost, labeled (approved 2026-09-30): the cost once charged, or the estimate while the work runs
 * (nothing is charged until it finishes, and only for what succeeds). Null when there is no receipt (an older server,
 * or a call that is not charged).
 *
 *   { label: 'Cost', text: '7 credits charged. Balance after: 93 credits.' }
 *   { label: 'Estimated cost', text: '120 credits, charged when it finishes (only for what succeeds).' }
 *   { label: 'Cost', text: 'Nothing was charged.' }
 */
export function describeCharge(charge: Charge | null | undefined): { label: 'Cost' | 'Estimated cost'; text: string } | null {
  if (!charge) return null
  if (charge.state === 'pending') {
    return { label: 'Estimated cost', text: `${credits(charge.held)}, charged when it finishes (only for what succeeds).` }
  }
  if (charge.state === 'free') return { label: 'Cost', text: 'Nothing was charged.' }
  const after = charge.balanceAfter != null ? ` Balance after: ${credits(charge.balanceAfter)}.` : ''
  return { label: 'Cost', text: `${credits(charge.credits)} charged.${after}` }
}

/**
 * What a generation was made FROM, one line per input ("Reference 1 (image): <url>"), so the MCP and the CLI list a
 * generation's inputs in the same words Studio labels them with. Empty when it had none or the server did not say.
 */
export function describeReferences(references: readonly GenerationReference[] | null | undefined): string[] {
  return (references ?? []).map((r) => `${r.label} (${r.type}): ${r.url}`)
}

/**
 * A model's input limits, one line per limit it declares (`capabilities.inputLimits`), so the MCP's get_model and the
 * CLI's `model get` state them in the same words (approved 2026-10-11). Empty when the model declares none. The numbers
 * are the registry's; only the words live here.
 */
export function describeInputLimits(capabilities: Record<string, unknown> | null | undefined): string[] {
  const l = (capabilities?.inputLimits ?? {}) as Record<string, number | undefined>
  const out: string[] = []
  if (l.imageMaxMB != null) out.push(`image files: up to ${l.imageMaxMB} MB each`)
  if (l.videoMaxMB != null) out.push(`video files: up to ${l.videoMaxMB} MB each`)
  if (l.videoMaxDurationSec != null) out.push(`input video: up to ${l.videoMaxDurationSec}s`)
  if (l.videoTrimMaxSec != null) out.push(`input video: the first ${l.videoTrimMaxSec}s are used`)
  if (l.audioMinDurationSec != null && l.audioMaxDurationSec != null) {
    out.push(`audio references: each ${l.audioMinDurationSec} to ${l.audioMaxDurationSec}s`)
  } else if (l.audioMinDurationSec != null) {
    out.push(`audio references: each at least ${l.audioMinDurationSec}s`)
  } else if (l.audioMaxDurationSec != null) {
    out.push(`audio references: each up to ${l.audioMaxDurationSec}s`)
  }
  if (l.audioTotalMaxSec != null) out.push(`audio references: up to ${l.audioTotalMaxSec}s together`)
  if (l.videoTotalMaxSec != null) out.push(`video references: up to ${l.videoTotalMaxSec}s together`)
  if (l.videoPlusOutputMaxSec != null) out.push(`video references plus output: up to ${l.videoPlusOutputMaxSec}s together`)
  const lim = (capabilities?.inputLimits ?? {}) as Record<string, unknown>
  if (typeof lim.videoInputsMax === 'number') out.push(`videos in all (reference videos and video subjects): up to ${lim.videoInputsMax}`)
  const ref = lim.referenceVideoSec as { min?: number; max?: number } | undefined
  if (ref && ref.min != null && ref.max != null) out.push(`reference videos: each ${ref.min} to ${ref.max}s`)
  const sub = lim.subjectVideo as { minSec?: number; maxSec?: number; minShortSidePx?: number } | undefined
  if (sub && sub.minSec != null && sub.maxSec != null) {
    out.push(
      `video subjects: a single shot of ${sub.minSec} to ${sub.maxSec}s${sub.minShortSidePx != null ? `, shortest side at least ${sub.minShortSidePx} px` : ''}`,
    )
  }
  return out
}

/**
 * The tags a model binds in the prompt, one entry per input that has one ("image @image_N (up to 10)"), read from
 * `promptReferences.inputs` as the registry declares them. Empty when no input has a tag. The MCP's get_model and the
 * CLI's `model get` share it, so a tag the registry adds shows on both without a copy.
 */
export function describePromptReferenceTags(inputs: ReadonlyArray<{ for: string; token: string | null; max: number }> | null | undefined): string[] {
  return (inputs ?? []).filter((i) => i.token).map((i) => `${i.token}${i.max > 1 ? ` (up to ${i.max})` : ''}`)
}

type InputModeCap = { id: string; label: string; inputTypes: string[]; shotKinds?: string[]; keepsInputLength?: boolean }

/**
 * A model's input modes, one line each (what it takes, the shots it narrows to, whether it keeps the source's length),
 * under a heading that says how a mode is chosen. When the registry marks the modes exclusive, one more line says a
 * request carries the inputs of one mode only. Empty for a model without modes. Every value is the registry's; the
 * MCP's get_model and the CLI's `model get` share these words.
 */
export function describeInputModes(capabilities: Record<string, unknown> | null | undefined): string[] {
  const block = capabilities?.inputModes as { modes?: InputModeCap[]; exclusive?: boolean } | undefined
  const modes = block?.modes
  if (!Array.isArray(modes) || !modes.length) return []
  return [
    'Input modes (inputMode on generate_video picks one; without it, the attached inputs decide):',
    ...(block?.exclusive ? ['  A request carries the inputs of one mode only; mixing modes is refused.'] : []),
    ...modes.map((md) => {
      const parts = [md.inputTypes.join(', ')]
      if (md.inputTypes.includes('singleVideo') && md.inputTypes.includes('videoRef')) {
        parts.push('the first video passed is the source video, any after it are reference videos')
      }
      if (md.shotKinds?.length) parts.push(`shots: ${md.shotKinds.join(', ')}`)
      if (md.keepsInputLength) parts.push("output keeps the source video's length")
      return `  ${md.id} (${md.label}): ${parts.join('; ')}`
    }),
  ]
}

/**
 * The input counts and rules a model declares beyond its reference buckets: keyframes, voices, video subjects, the
 * shared quota, the panels a sheet may hold, the frame count by duration, the rules a name must meet and the model's own settings. One line each,
 * empty for a model that declares none. The numbers and patterns are the registry's; only the words live here.
 */
export function describeInputRules(capabilities: Record<string, unknown> | null | undefined): string[] {
  const c = (capabilities ?? {}) as Record<string, unknown>
  const out: string[] = []
  if (typeof c.maxKeyframes === 'number') out.push(`keyframes: up to ${c.maxKeyframes}`)
  if (typeof c.maxVoices === 'number') out.push(`voices: up to ${c.maxVoices}`)
  if (typeof c.maxVideoElements === 'number') out.push(`video subjects: up to ${c.maxVideoElements}`)
  const panels = c.panelCount as { min?: number; max?: number } | undefined
  if (panels && typeof panels.min === 'number' && typeof panels.max === 'number') out.push(`panels on a sheet: ${panels.min} to ${panels.max}`)
  const quota = c.inputQuota as { total?: number; costs?: Record<string, number> } | undefined
  if (quota && typeof quota.total === 'number') {
    const costs = Object.entries(quota.costs ?? {}).map(([k, v]) => `${k} ${v}`).join(', ')
    out.push(`shared input budget: ${quota.total} in all${costs ? ` (each counts: ${costs})` : ''}`)
  }
  const table = c.frameCountByDuration as Array<{ fromDuration: number; maxFrames: number }> | undefined
  if (Array.isArray(table) && table.length) {
    out.push(`frames (first, middle and last together) by duration: ${table.map((t) => `from ${t.fromDuration}s up to ${t.maxFrames}`).join(', ')}`)
  }
  const named = c.namedInputs as { nameRule?: string; nameMaxChars?: number; descriptionMaxChars?: number; reservedNamePatterns?: string[] } | undefined
  if (named) {
    const parts = [
      named.nameRule ? `a name is ${named.nameRule}` : null,
      named.nameMaxChars != null ? `up to ${named.nameMaxChars} characters` : null,
      named.descriptionMaxChars != null ? `a description up to ${named.descriptionMaxChars}` : null,
    ].filter(Boolean)
    if (parts.length) out.push(`names of subjects and voices (one namespace): ${parts.join('; ')}`)
    if (named.reservedNamePatterns?.length) out.push(`reserved names, taken by the model's own tags: ${named.reservedNamePatterns.join(', ')}`)
  }
  if (Array.isArray(c.inputTypes)) {
    out.push(`inputs: ${c.inputTypes.join(', ')}`)
    if (c.kind === 'lip-sync') {
      if (c.inputTypes.includes('singleImage')) out.push('visual source: imageUrl (portrait)')
      if (c.inputTypes.includes('singleVideo')) out.push('visual source: referenceVideos (video)')
    }
  }
  const upgrade = c.draftUpgrade as ModelCapabilities['draftUpgrade']
  if (upgrade) out.push(`draft upgrade: ${upgrade.resolution}; available for ${upgrade.validForSeconds}s after creation`)
  const settings = c.settings as ModelCapabilities['settings']
  if (Array.isArray(settings)) {
    for (const s of settings) {
      const when = s.appliesWhen === 'referenceVideo' ? ' (applies while a reference video is attached)' : s.appliesWhen === 'speech' ? ' (applies to spoken output)' : s.appliesWhen === 'gif' ? ' (applies to GIF output)' : s.appliesWhen === 'proVoiceClone' ? ' (applies to spoken output in a professional voice clone)' : s.appliesWhen ? ` (applies when ${s.appliesWhen})` : ''
      const choices = s.control === 'select' ? `; options: ${s.options.map(o => `${o.value} (${o.label})`).join(', ')}${s.allowCustom !== undefined ? `; custom values: ${s.allowCustom ? 'allowed' : 'refused'}` : ''}` : ''
      const range = s.control === 'slider' ? `; range: ${s.min} to ${s.max}; step: ${s.step}` : ''
      out.push(`setting ${s.key}${s.label ? ` (${s.label})` : ''}: ${s.control ?? 'value'}, default ${String(s.default)}${when}${choices}${range}${s.control === 'toggle' && s.resolutionWhenEnabled ? `; resolution when enabled: ${s.resolutionWhenEnabled}` : ''}`)
    }
  }
  for (const key of ['quality', 'outputFormat', 'background'] as const) {
    const choice = c[key] as ModelCapabilities[typeof key]
    if (choice) out.push(`${key}: ${choice.supported.join(', ')}${choice.default !== undefined ? ` (default ${choice.default})` : ''}${choice.locked ? `; locked${choice.lockedValue !== undefined ? ` to ${choice.lockedValue}` : ''}` : ''}`)
  }
  const image = c.imageOutput as ModelCapabilities['imageOutput']
  if (image) {
    out.push(`formats with reference images: ${image.editFormats.join(', ')}`)
    out.push(`formats with transparent background: ${image.transparentFormats.join(', ')}`)
    const gif = image.gif
    if (gif) {
      out.push(`GIF fields: frame count ${gif.frameCountKey}; frame duration ${gif.frameDurationKey}${gif.frameSizeKey ? `; frame size ${gif.frameSizeKey}` : ''}`)
      if (gif.sheet) {
        const sheet = gif.sheet
        out.push(`GIF sprite sheet: side at most ${sheet.maxSide} px; at most ${sheet.maxPixels} pixels; aspect at most ${sheet.maxAspect}; frame dimensions a multiple of ${sheet.multiple}`)
        out.push(`GIF sheet packings (columns and rows may swap): ${sheet.packings.map(p => `${p.min} to ${p.max} frames: ${p.columns} x ${p.rows}`).join('; ')}`)
      }
    }
  }
  if (c.modelParams) out.push(`model defaults: ${JSON.stringify(c.modelParams)}`)
  return out
}

/** The same, as one line ("Cost: 7 credits charged. ..."). */
export function chargeSentence(charge: Charge | null | undefined): string | null {
  const d = describeCharge(charge)
  return d ? `${d.label}: ${d.text}` : null
}

/** Credits set aside for work still running, for a balance (approved 2026-09-30). */
export function describeReserved(held: number): string {
  return `${credits(held)} reserved for work in progress`
}

/**
 * A limit refusal for a person: its message as written, then the ways to continue in the order to offer them.
 * Nothing ran and nothing was charged. Takes a thrown `LimitError`, or a refusal that came back beside results
 * (`PlanLimitRefusal`, whose message is its `error`).
 */
export function describeLimit(refusal: Pick<LimitError, 'message' | 'actions'> | Pick<PlanLimitRefusal, 'error' | 'actions'>): string {
  const err = 'error' in refusal ? { message: refusal.error, actions: refusal.actions } : refusal
  const ways = err.actions.map((a) => `- ${a.label}: ${a.url}`)
  return [err.message, ...(ways.length ? ['Ways to continue:', ...ways] : [])].join('\n')
}

/** What the cloud would cost to do what the user's computer did not: credits, and about how long. */
export interface DeviceBlockedCloud {
  credits: number
  estimatedSeconds: number
}

/**
 * Work kept on the user's own computer that it did not do, in words: why (the server's sentence), that nothing (or nothing
 * more, when it stopped partway) was rendered and nothing was spent, and when the cloud could do it (`retryWith`), what it
 * would cost there and how to ask for it. THE one wording, for work refused at once (`DEVICE_BLOCKED`) and for a render the
 * computer stopped partway (`device_blocked`).
 */
export function describeDeviceBlocked(blocked: { message: string; partway: boolean; retryWith?: unknown; cloud?: DeviceBlockedCloud | null }, again: string = DEVICE_BLOCKED_AGAIN): string {
  const head = `${blocked.message ? `${blocked.message} ` : ''}Nothing ${blocked.partway ? 'more ' : ''}was rendered and nothing was spent.`
  if (blocked.retryWith === undefined || blocked.retryWith === null) return head
  const cost = blocked.cloud ? ` In the cloud it would cost ${blocked.cloud.credits} credits and take about ${blocked.cloud.estimatedSeconds} s.` : ''
  return `${head}${cost} Ask the user, then ${again}.`
}

/** How a tool call asks for the cloud; a surface with its own words for it (a CLI flag) passes them instead. */
export const DEVICE_BLOCKED_AGAIN = 'call again with maxCredits, the most credits they agree to'

/** What a render answer says it cost the user; null when it says nothing. */
export function describeRenderCredits(rendered: Record<string, unknown> | null | undefined): string | null {
  const credits = (rendered?.cost as { credits?: unknown } | undefined)?.credits
  return typeof credits === 'number' ? `Credits spent on this render: ${credits}.` : null
}

/**
 * Why a view render produced no image, or some frames of a range, in words: the API's `rendered.error` and
 * `rendered.missingFrames`. Null when the render reported no error. An error the summary does not state reads as a
 * render that simply came back empty, which is what agents saw during the 2026-10-01 export outage.
 */
export function describeRenderFailure(rendered: Record<string, unknown> | null | undefined, again: string = DEVICE_BLOCKED_AGAIN): string | null {
  if (!rendered) return null
  const error = rendered.error
  if (!error || typeof error !== 'object' || Array.isArray(error)) return null
  const { code, message, retryAfterSeconds } = error as { code?: unknown; message?: unknown; retryAfterSeconds?: unknown }
  // Busy is a pause, not a failure: nothing was started, and the same request is worth sending after the wait it names.
  if (code === 'render_busy' && typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds)) {
    const secs = Math.max(1, Math.ceil(retryAfterSeconds))
    return `Rendering is busy and nothing was started. Ask again in ${secs} ${secs === 1 ? 'second' : 'seconds'}.`
  }
  const missing = Array.isArray(rendered.missingFrames) ? (rendered.missingFrames as unknown[]) : []
  // The user's computer did not draw it: not a failure, a choice to put to the user, in the words a refused view reads as.
  if (code === 'device_blocked') {
    const { retryWith, cloud } = error as { retryWith?: unknown; cloud?: DeviceBlockedCloud }
    const blocked = describeDeviceBlocked({ message: typeof message === 'string' ? message : '', partway: true, retryWith, cloud }, again)
    return missing.length > 0 ? `${missing.length} ${missing.length === 1 ? 'frame was' : 'frames were'} not drawn (frames ${missing.join(', ')}). ${blocked}` : blocked
  }
  const why = `${typeof code === 'string' ? code : 'render_failed'}${typeof message === 'string' && message ? `: ${message}` : ''}`
  if (missing.length > 0) {
    return `${missing.length} ${missing.length === 1 ? 'frame' : 'frames'} could not be rendered (frames ${missing.join(', ')}). ${why}`
  }
  if (rendered.kind === 'sound') return `The sound could not be rendered. ${why}`
  return `The render produced no image. ${why}`
}

/**
 * Where a view render job stands, in words: still rendering (how much is ready, and the id to read the rest
 * with), or done across several pages (which page this is). Null for a render that came back whole on one page, or
 * that is not a job. Without it, a render that outlasted its wait reads as a render that returned nothing.
 */
export function describeRenderProgress(rendered: Record<string, unknown> | null | undefined): string | null {
  if (!rendered || typeof rendered.renderId !== 'string') return null
  const id = rendered.renderId
  const pages = typeof rendered.pages === 'number' ? rendered.pages : 1
  const page = typeof rendered.page === 'number' ? rendered.page : 1
  if (rendered.status === 'pending') {
    const readWith = readWithText(rendered.readWith) ?? `renderId ${id}`
    if (rendered.kind === 'sound') return `The sound is still rendering. Read it with ${readWith}.`
    const ready = Array.isArray(rendered.readyPages) ? (rendered.readyPages as unknown[]) : []
    const drawn = typeof rendered.renderedFrameCount === 'number' ? rendered.renderedFrameCount : 0
    const total = typeof rendered.frameCount === 'number' ? rendered.frameCount : null
    const progress = total !== null ? `${drawn} of ${total} frames are rendered` : 'Frames are still rendering'
    const readyText = ready.length ? `; ready: ${ready.length === 1 ? 'page' : 'pages'} ${ready.join(', ')} of ${pages}` : ''
    return `Still rendering: ${progress}${readyText}. Read this page with ${readWith}, and the rest with renderId ${id} and a page number.`
  }
  if (pages > 1) return `Page ${page} of ${pages}. Read another page with renderId ${id} and its page number.`
  return null
}

/** The inputs a pending part names to read it again, in words, or null when it names none. */
function readWithText(readWith: unknown): string | null {
  if (!readWith || typeof readWith !== 'object') return null
  const { renderId, page } = readWith as { renderId?: unknown; page?: unknown }
  if (typeof renderId !== 'string') return null
  return `renderId ${renderId}${typeof page === 'number' ? ` and page ${page}` : ''}`
}

/**
 * Something not ready yet, in one line (gap closure D3): what it is, since when, by when it is expected, how to read it
 * again (its `readWith`, else `fallback`), and why it has not ended when it is blocked or late. The one wording for a
 * pending analysis, evidence sheet or render part on every surface.
 */
export function describePending(
  what: string,
  part: { since?: string; expectedBy?: string; readWith?: unknown; reason?: string; price?: { credits: number } },
  fallback: string,
): string {
  const when = [part.since ? `since ${part.since}` : null, part.expectedBy ? `expected by ${part.expectedBy}` : null].filter(Boolean).join(', ')
  const readWith = readWithText(part.readWith)
  const how = readWith ? `read it again with ${readWith}` : fallback
  const why = part.reason ? ` ${part.reason.trim().replace(/\.+$/, '')}.` : ''
  const price = part.price ? ` It costs ${credits(part.price.credits)}, charged when it is done.` : ''
  return `${what} is still being made${when ? ` (${when})` : ''}: ${how}.${why}${price}`
}

/**
 * What the server changed in a request (gap closure D2), one line per change: the field, what was asked, what was used
 * and why. Empty when it ran as asked.
 */
export function describeAdjusted(adjusted: unknown): string[] {
  if (!Array.isArray(adjusted)) return []
  return adjusted.flatMap((a) => {
    if (!a || typeof a !== 'object') return []
    const { field, asked, used, reason } = a as { field?: unknown; asked?: unknown; used?: unknown; reason?: unknown }
    if (typeof field !== 'string') return []
    const show = (v: unknown) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v))
    return [`adjusted ${field}: asked ${show(asked)}, used ${show(used)}${typeof reason === 'string' && reason ? ` (${reason})` : ''}.`]
  })
}

/**
 * A region cut from a file, in words: what was cut and how its pixels map back to the file, so a point can be placed on
 * the source, or why it could not be cut. Null when no region was asked for. The one wording for an image get_media
 * zoomed and for a clip view cut.
 */
export function describeCrop(
  crop: ResolvedMediaBatchItem['crop'] | null,
  cropError: string | null | undefined,
): string | null {
  if (crop) {
    return `zoom: ${crop.region.width}x${crop.region.height} at (${crop.region.x}, ${crop.region.y}) in the file's pixels, shown at ${crop.width}x${crop.height} (${crop.pixelsPerSourcePixel} px per file px)`
  }
  return cropError ? `zoom not shown: ${cropError}` : null
}

/**
 * A source a view read (`context.clip`), in words: what it is (a clip of yours by its url, or a tracked post's video by
 * its contentId and slide, whose copy's address is never handed out), how long, which window was read, the region each
 * frame was cut to, then why its keyframes, the region or the source itself could not be read. Empty for no source.
 * The keyframes themselves are images, so each surface says how it shows them; its sound reads with
 * `describeSourceSound`.
 */
export function describeClip(clip: Record<string, unknown> | null | undefined): string[] {
  if (!clip) return []
  const from = typeof clip.fromSec === 'number' ? clip.fromSec : null
  const to = typeof clip.toSec === 'number' ? clip.toSec : null
  const window = from !== null || to !== null ? `, from ${from ?? 0}s to ${to !== null ? `${to}s` : 'its end'}` : ''
  const length = typeof clip.durationSeconds === 'number' ? ` (${clip.durationSeconds.toFixed(2)}s long)` : ''
  const post = typeof clip.contentId === 'string' ? clip.contentId : null
  const slide = typeof clip.slide === 'number' ? ` (slide ${clip.slide})` : ''
  // An image slide is read whole, so there is no window to say.
  const image = post !== null && clip.type === 'image'
  const lines = [
    image
      ? `Tracked post ${post}, its image${slide}`
      : post !== null
      ? `Tracked post ${post}, its video${slide}${length}${window}`
      : `Raw source clip${typeof clip.type === 'string' ? ` (${clip.type})` : ''}${length}${window}: ${String(clip.url ?? '')}`,
  ]
  // How the frames map to the source: a region's cut, read from `pixels` (gap closure D2).
  const pixels = clip.pixels && typeof clip.pixels === 'object' && !Array.isArray(clip.pixels) ? (clip.pixels as Record<string, unknown>) : null
  const crop = pixels?.region ? (pixels as unknown as ResolvedMediaBatchItem['crop']) : null
  const zoom = describeCrop(crop, null)
  if (zoom) lines.push(`${zoom[0]!.toUpperCase()}${zoom.slice(1)}`)
  if (typeof clip.keyframeError === 'string' && clip.keyframeError) lines.push(`Keyframes not shown: ${clip.keyframeError}`)
  const missing = Array.isArray(clip.missingAtSec) ? (clip.missingAtSec as unknown[]) : []
  if (missing.length) lines.push(`No frame came back at ${missing.map((t) => `${String(t)}s`).join(', ')}: a moment the source holds no picture at.`)
  lines.push(...describeAdjusted(clip.adjusted))
  // A source's frames come in pages: which one this is, and how to read the next, so nothing past it is lost silently.
  const page = typeof clip.page === 'number' ? clip.page : null
  const pages = typeof clip.pages === 'number' ? clip.pages : null
  if (page !== null && pages !== null && pages > 1) {
    lines.push(page < pages ? `Page ${page} of ${pages}: ask for page ${page + 1} for the next frames.` : `Page ${page} of ${pages}.`)
  }
  const error = clip.error
  if (error && typeof error === 'object' && !Array.isArray(error)) {
    const { code, message } = error as { code?: unknown; message?: unknown }
    lines.push(
      `${image ? "The post's image" : post !== null ? "The post's video" : 'The clip'} could not be read. ${typeof code === 'string' ? code : 'clip_failed'}${typeof message === 'string' && message ? `: ${message}` : ''}`,
    )
  }
  return lines
}

/**
 * Where an unfinished post analysis or scenes job stands, in words: queued or processing, how many jobs are ahead
 * (approximate), what a deferred job waits for, and the typical time when the kind has finished jobs on record. Null
 * when the server sent no wait (an older server), so a surface prints nothing for it.
 */
export function describeJobWait(wait: JobWait | null | undefined): string | null {
  if (!wait) return null
  const parts: string[] = [wait.phase === 'queued' ? 'queued, no worker has it yet' : 'processing, a worker has it']
  if (wait.jobsAhead !== undefined) parts.push(`${wait.jobsAhead} job${wait.jobsAhead === 1 ? '' : 's'} ahead (approximate)`)
  if (wait.waitingFor) parts.push(`waiting for ${wait.waitingFor}`)
  if (wait.typicalSeconds !== undefined) parts.push(`typical time ${wait.typicalSeconds}s`)
  return parts.join(', ')
}

/**
 * A post's slides in words, one line each: the position `view` takes as `slide`, the type and the media id. Empty for a
 * post that stores none (or an older server), so a surface prints nothing for it.
 */
export function describeContentSlides(slides: ContentSlide[] | undefined): string[] {
  if (!slides?.length) return []
  return [
    'slides (view reads an image slide with contentId and slide):',
    ...slides.map((s) => `  slide ${s.order}: ${s.type}${s.mediaId ? `, media ${s.mediaId}` : ''}`),
  ]
}

/**
 * A source's sound a view heard (`context.clip.sound`), in words: the window it measured and its measurement (the
 * edit's sound render's wording, `describeSoundMeasurement`), then where its sounds start, in the source's own seconds
 * so they line up with its frames; or why it could not be heard. Empty for no sound. Its picture is an image and its
 * audio a link, so each surface says how it shows them.
 */
export function describeSourceSound(sound: Record<string, unknown> | null | undefined): string[] {
  if (!sound) return []
  const error = sound.error
  if (error && typeof error === 'object' && !Array.isArray(error)) {
    const { code, message } = error as { code?: unknown; message?: unknown }
    return [`The sound could not be heard. ${typeof code === 'string' ? code : 'sound_failed'}${typeof message === 'string' && message ? `: ${message}` : ''}`]
  }
  const window = typeof sound.fromSec === 'number' && typeof sound.toSec === 'number' ? ` from ${sound.fromSec}s to ${sound.toSec}s` : ''
  const measurement = describeSoundMeasurement(sound)
  const lines = [`Its sound${window}, as it is: ${measurement ?? 'nothing measurable.'}`]
  const onsets = Array.isArray(sound.onsets)
    ? (sound.onsets as unknown[]).flatMap((o) => (o && typeof o === 'object' && typeof (o as { seconds?: unknown }).seconds === 'number' ? [(o as { seconds: number }).seconds] : []))
    : []
  if (onsets.length > 0) lines.push(`Sounds start at ${onsets.map((t) => `${t}s`).join(', ')}, in the source's own seconds.`)
  return lines
}

/** One measure's value with its unit, or that there was nothing to measure. */
const measured = (value: unknown, unit: string) => (typeof value === 'number' ? `${value} ${unit}` : 'nothing measurable')

/**
 * A sound's measurement in one paragraph, for a person reading a summary: loudness, peaks, range, how many sounds
 * start in it, and its stereo width. The same reading for a finished sound render of your edit and for a source's
 * sound (which is not a job, so it carries no state). Null for anything else, a render still running, or a sound that
 * could not be measured. Every value is also in the sound's own fields.
 */
export function describeSoundMeasurement(rendered: Record<string, unknown> | null | undefined): string | null {
  if (!rendered || rendered.kind !== 'sound' || rendered.error) return null
  if (rendered.state !== undefined && rendered.state !== 'done') return null
  const loudness = (rendered.loudness ?? {}) as Record<string, unknown>
  const onsets = Array.isArray(rendered.onsets) ? rendered.onsets.length : 0
  const stereo = rendered.stereo as { sideToMid?: unknown; correlation?: unknown } | null | undefined
  const width = stereo
    ? ` Stereo: side to mid ${typeof stereo.sideToMid === 'number' ? stereo.sideToMid : 'not measurable (no mid)'}, correlation ${typeof stereo.correlation === 'number' ? stereo.correlation : 'not measurable'}.`
    : ' Mono.'
  return (
    `Integrated loudness ${measured(loudness.integratedLufs, 'LUFS')}, true peak ${measured(loudness.truePeakDbtp, 'dBTP')}, ` +
    `loudness range ${measured(loudness.loudnessRangeLu, 'LU')}, sample peak ${measured(loudness.samplePeakDbfs, 'dBFS')}. ` +
    `${onsets} ${onsets === 1 ? 'sound starts' : 'sounds start'} in it.${width}`
  )
}

/**
 * What a scoped project read contains, in one sentence: its timeline window and track, or its slide
 * (`ProjectDetail.scope`). A full read of one beat looks exactly like a full read of a short timeline, and writing it
 * back as the whole would drop everything outside the window, so a scoped read says so in words.
 */
export function describeScope(scope: ProjectReadScope): string {
  const parts: string[] = []
  if (scope.fromFrame !== undefined || scope.toFrame !== undefined) {
    parts.push(`frames ${scope.fromFrame ?? 'start'} to ${scope.toFrame ?? 'end'}`)
  }
  if (scope.trackId) parts.push(`track ${scope.trackId}`)
  if (scope.slideId) parts.push(`slide ${scope.slideId}`)
  return `Scoped read (${parts.join(', ')}): the state is that part of the project, not all of it.`
}

/**
 * EXPOSURE GUARD for EditorOpResult. A surface prints only what this function writes, so a field it skips is invisible
 * to the agent or the person reading it, while every build and test stays green. `satisfies` makes each skipped field
 * a decision tsc checks. `diagnostics` would otherwise have arrived exactly that way.
 */
const EDITOR_OP_RESULT_EXPOSURE = {
  op: 'rendered (on a failure)',
  ok: 'rendered (the applied count, and the failure list)',
  error: 'rendered',
  warnings: 'rendered',
  createdIds: 'rendered',
  generatingOutputId: 'rendered',
  generatingAppUrl: 'rendered',
  diagnostics: 'rendered',
  copiedModules: 'rendered',
  refusedModules: 'rendered',
  removedWith: 'rendered',
  removedTracks: 'rendered',
  opId: 'omitted: the SDK mints it per call, and nothing the reader does next takes it',
} satisfies Record<keyof EditorOpResult, string>
void EDITOR_OP_RESULT_EXPOSURE

/**
 * One compiler finding about a clip's code, printed the way a compiler prints one: where, what, then the author's line
 * with a caret under the column (approved message 27, 2026-10-05). The line is printed without its indentation, and
 * the caret moves with it; a column past the end of what was sent gets no caret.
 */
function codeDiagnosticLines(d: CodeDiagnostic): string[] {
  const where = d.line != null ? `, line ${d.line}${d.column != null ? `, column ${d.column}` : ''}` : ''
  const head = `  - code in ${d.itemId}${where}: ${d.severity} (${d.code}): ${d.message}`
  if (!d.snippet || d.line == null) return [head]
  const code = d.snippet.trimStart()
  const gutter = `      ${d.line} | `
  const at = d.column != null ? d.column - 1 - (d.snippet.length - code.length) : -1
  if (at < 0 || at > code.length) return [head, `${gutter}${code}`]
  // Under each character before the column, a space, or a tab where the line has one, so the caret lines up.
  const pad = code.slice(0, at).replace(/[^\t]/g, ' ')
  return [head, `${gutter}${code}`, `${' '.repeat(gutter.length - 2)}| ${pad}^`]
}

/**
 * What the code warned about in a render or an export, in the words an op result uses for a finding. A warning
 * stopped nothing: the code drew, though perhaps not as its author meant. Null when there are none.
 */
export function describeCodeWarnings(warnings: readonly CodeDiagnostic[] | null | undefined): string | null {
  if (!warnings?.length) return null
  return ['Code warnings:', ...warnings.flatMap(codeDiagnosticLines)].join('\n')
}

/** A result's text, then what the code warned about, when anything did. */
export function withCodeWarnings(prose: string, warnings: readonly CodeDiagnostic[] | null | undefined): string {
  const warned = describeCodeWarnings(warnings)
  return warned ? `${prose}\n${warned}` : prose
}

/**
 * An applyEditorOps batch, for the MCP's tool result and the CLI's output alike: what applied, the new revision, what
 * was created, jobs to poll, each failure with its reason, warnings, and every compiler finding with its line
 * (the error on refused code names only the first, and a warning on code that applied appears nowhere else).
 */
/**
 * How a surface writes the call that waits on jobs, given their ids and the kind they need: the MCP prints its
 * `get_status` call, the CLI its `contenthero status` command. Without one, the SDK's own method is named.
 */
export type WaitCall = (target: { ids: string[]; kind?: JobKind }) => string

export function describeEditorOps(r: ApplyEditorOpsResult, options: { waitCall?: WaitCall } = {}): string {
  const okCount = r.results.filter((x) => x.ok).length
  const failures = r.results.filter((x) => !x.ok)
  const created = r.results.flatMap((x) => x.createdIds ?? [])
  // A batch applies whole or not at all (the server's rule since 2026-10-09), so any failure means nothing was stored.
  // Draft wording, for Taylan's review.
  const lines = [
    r.dryRun
      ? failures.length
        ? `Dry run, nothing saved: this batch would be refused whole. Revision ${r.revision}, unchanged.`
        : `Dry run, nothing saved: ${okCount}/${r.results.length} op(s) would apply. Revision ${r.revision}, unchanged.`
      : failures.length
        ? `Nothing was applied: a batch applies whole or not at all. Revision ${r.revision}, unchanged.`
        : `Applied ${okCount}/${r.results.length} op(s). New revision: ${r.revision}.`,
  ]
  if (r.rebased) lines.push(`Built on revision ${r.rebased.fromRevision} and applied over revision ${r.rebased.overRevision}: nothing since touched what this edit touches.`)
  if (created.length) lines.push(`Created: ${created.join(', ')}.`)
  // Async effect ops (remove_background, separate_layers) start a job and return its output's id, a UUID until the job
  // writes its record, so the wait names it with its kind (`statusTarget`), and each job's link beside it.
  const generating = r.results.filter((x): x is EditorOpResult & { generatingOutputId: string } => !!x.generatingOutputId)
  if (generating.length) {
    const targets = generating.map((x) => statusTarget({ id: x.generatingOutputId, kind: 'output' }))
    const kind = targets[0]?.kind
    const ids = targets.map((t) => t.id)
    const wait = options.waitCall ? options.waitCall({ ids, kind }) : `getStatus (kind '${kind ?? 'output'}') on each`
    lines.push(`Started ${generating.length} background job(s); wait with ${wait}:`)
    for (const x of generating) lines.push(`  - ${x.generatingOutputId}${x.generatingAppUrl ? ` (appUrl ${x.generatingAppUrl})` : ''}`)
  }
  if (failures.length) {
    lines.push('Failed ops:')
    for (const f of failures) lines.push(`  - ${f.op}: ${f.error ?? 'unknown error'}`)
  }
  // `copy_project_modules`: what came across and what did not, each refusal with its reason.
  const copied = r.results.flatMap((x) => x.copiedModules ?? [])
  if (copied.length) lines.push(`Copied modules: ${copied.join(', ')}.`)
  const refused = r.results.flatMap((x) => x.refusedModules ?? [])
  if (refused.length) {
    lines.push('Modules not copied:')
    for (const m of refused) lines.push(`  - ${m.name}: ${m.reason}`)
  }
  // What went beyond the clips the ops named, each with why, so no removal is silent.
  const removedWith = r.results.flatMap((x) => x.removedWith ?? [])
  if (removedWith.length) {
    lines.push(r.dryRun ? 'Would also remove:' : 'Also removed:')
    for (const x of removedWith) lines.push(`  - ${x.clipId} on track ${x.trackId}: ${REMOVED_WITH_WORDS[x.reason] ?? x.reason}`)
  }
  const removedTracks = r.results.flatMap((x) => x.removedTracks ?? [])
  if (removedTracks.length) lines.push(`${r.dryRun ? 'Would remove tracks' : 'Removed tracks'}, left empty: ${removedTracks.join(', ')}.`)
  const warnings = r.results.flatMap((x) => x.warnings ?? [])
  // Each warning is a sentence of its own; joined, its closing period is the line's, so none is doubled.
  if (warnings.length) lines.push(`Warnings: ${warnings.map((w) => w.trim().replace(/\.+$/, '')).join('; ')}.`)
  const diagnostics = r.results.flatMap((x) => x.diagnostics ?? [])
  if (diagnostics.length) {
    lines.push('Code:')
    for (const d of diagnostics) lines.push(...codeDiagnosticLines(d))
  }
  // Wording approved 2026-10-13 (gap closure W14).
  lines.push(...describeDocumentFindings(r.documentWarnings, 'Left in the project by this edit:'))
  return lines.join('\n')
}

const REMOVED_WITH_WORDS: Record<string, string> = {
  anchored: 'anchored to a moment that was cut',
  group: 'in the group of a removed clip',
  caption: 'the caption of a removed clip',
  linked: 'on a linked track, taken by linkage with a removed main-track clip',
}

/** The reminder every read of a project prints, whole or in parts, since an edit that follows it needs the revision. */
export const PASS_REVISION_LINE = 'Pass this revision back as expectedRevision when you edit.'

const PART_WORDS: Record<ProjectPartName, string> = { clips: 'the clips', modules: 'the modules', sourceTimes: 'where the seconds play', modulesIndex: "the modules' index" }

/** The parts a read of named parts returned, in words, and that nothing else of the project came with them. */
export function describePartsAsked(parts: readonly ProjectPartName[]): string {
  return `Only what was asked for: ${parts.map((p) => PART_WORDS[p] ?? p).join(', ')}. Nothing else of the project.`
}

/**
 * A project's modules index as lines, one module each: its name, how many clips draw it (directly or through other
 * modules), whether none does, and the size of its source. Empty when the project has no modules. The one wording the MCP and
 * the CLI share.
 */
export function describeModulesIndex(index: readonly ModuleIndexEntry[] | null | undefined): string[] {
  if (!index) return []
  if (!index.length) return ['The project has no modules.']
  return [
    'Modules:',
    ...index.map((m) => `  ${m.name}: ${m.unused ? 'no clip draws it' : `${m.usedBy} clip${m.usedBy === 1 ? '' : 's'} draw${m.usedBy === 1 ? 's' : ''} it`}, ${m.bytes} bytes`),
  ]
}

/** A finding as one line: its subject, its place, and what it says (the app's own form, `describeFinding`). */
export function describeFinding(f: DocumentFinding): string {
  const s = f.subject
  const subject = 'clipId' in s ? s.clipId : 'module' in s ? `@project/${s.module}` : 'styleLibrary' in s ? `@style/${s.styleLibrary}` : s.trackId
  return `${f.severity} in ${subject}${f.line != null ? `, line ${f.line}` : ''}: ${f.message}`
}

/** Findings under a heading, a line each; nothing when there are none. */
export function describeDocumentFindings(findings: readonly DocumentFinding[] | null | undefined, heading: string): string[] {
  return findings?.length ? [heading, ...findings.map((f) => `  - ${describeFinding(f)}`)] : []
}

/**
 * The style libraries a project pins, as `getProject` reports them: each pin with the newest version, and the notes of
 * the versions after the pinned one, so a reader sees what moving the pin would bring. Nothing when it pins none.
 */
export function describeStyleLibraryPins(pins: readonly ProjectStyleLibrary[] | null | undefined): string[] {
  if (!pins?.length) return []
  return [
    'Style libraries pinned:',
    ...pins.flatMap((p) => [
      `  - ${p.name}, version ${p.version}${p.latestVersion === null ? ', no longer readable' : p.latestVersion > p.version ? `, newest ${p.latestVersion}` : ''}`,
      ...p.newerVersions.map((n) => `      version ${n.version}${n.notes ? `: ${n.notes}` : ''}`),
    ]),
  ]
}

/**
 * The `accountIds` a content list could not match, one line each in the server's words, so a surface says every id
 * that named nothing beside the rows the others matched. Nothing when every id named an account.
 */
export function describeAccountIdsNotFound(notFound: readonly AccountIdNotFound[] | null | undefined): string[] {
  return (notFound ?? []).map((n) => `Not matched: ${n.reason}`)
}

/**
 * The server's reason a content search came back empty, as one line, or nothing when it gave none. A surface says it so
 * an empty page is never read as "no such content" when the judge was only unavailable.
 */
export function describeEmptyReason(reason: EmptyReason | null | undefined): string[] {
  return reason ? [`Why empty: ${reason.message}`] : []
}

/** A project's live link after `share`: where anyone sees it, or that its old link is dead. */
export function describeProjectShare(share: ProjectShare): string {
  return share.shared && share.shareUrl
    ? `Shared. Anyone with this link sees the project as it is now: ${share.shareUrl}`
    : 'Not shared. A link made before no longer opens it.'
}

/** A project's live link as a read reports it, or null when it is not shared. */
export function describeProjectShareLink(shareUrl: string | null | undefined): string | null {
  return shareUrl ? `Shared at ${shareUrl} (anyone with the link sees the project as it is now).` : null
}

/** An export's public share page, or null before the export completes. */
export function describeExportShareLink(shareUrl: string | null | undefined): string | null {
  return shareUrl ? `Share page: ${shareUrl}` : null
}

/** A delivery loudness as a setting reads: its target in LUFS, or off. */
export function describeLoudness(loudness: Loudness): string {
  return loudness === 'off' ? 'off' : `${loudness} LUFS`
}

/** How an export's loudness came out, as the one line the app shows people, or null when there is none to show. */
export function describeExportLoudness(loudness: ExportLoudness | null | undefined): string | null {
  return loudness?.summary || null
}

/** An export's text, then how its loudness came out, when there is a line to show. */
export function withExportLoudness(prose: string, loudness: ExportLoudness | null | undefined): string {
  const line = describeExportLoudness(loudness)
  return line ? `${prose}\n${line}` : prose
}

/** Media shared as one link: the page, and any media named that it leaves out. */
export function describeMediaShare(share: MediaShare, asked: readonly string[]): string {
  if (!share.shared) return 'Stopped sharing. The link no longer opens.'
  const left = asked.filter((id) => !share.mediaIds.includes(id))
  return left.length
    ? `Shared ${share.mediaIds.length} of ${asked.length} media: ${share.shareUrl}\nLeft out, as they cannot be shared: ${left.join(', ')}.`
    : `Shared: ${share.shareUrl}`
}

/** A file size as the app shows one: binary units, one decimal above KB. */
export function describeFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

/**
 * Where a file that stays on a person's computer is, and what to do when it cannot be read there. The one wording the MCP
 * and the CLI share; null for a file in the cloud.
 */
export function describeComputerFile(file: ComputerFile | undefined | null): string | null {
  if (!file) return null
  const computer = file.computer ?? 'the computer that holds it'
  const drive = file.drive ? `, drive ${file.drive}` : ''
  switch (file.state) {
    case 'available':
      return `on ${computer}${drive}, available there`
    case 'drive_offline':
      return `on ${computer}${drive}: that drive is not connected`
    case 'missing':
      return `MISSING on ${computer}${drive}: it was moved, deleted or changed. Import it from its new path to reconnect this item`
    case 'needs_access':
      return `on ${computer}${drive}: the ContentHero app there has not been allowed to read it`
    case 'offline':
      return `on ${computer}${drive}: that computer has not answered lately, so whether the file is still there is not known`
  }
}

/**
 * The recorded facts of an audio file as one line: its size, container type and duration, the mean bitrate labeled
 * as derived from size and duration, and the stream facts the file states (codec, sample rate, channels). Only what is known is said; null when nothing is. The one wording the MCP and the
 * CLI share.
 */
export function describeAudioFacts(audio: AudioFacts | undefined | null): string | null {
  if (!audio) return null
  const parts: string[] = []
  if (audio.mimeType) parts.push(audio.mimeType)
  if (audio.sizeBytes != null) parts.push(describeFileSize(audio.sizeBytes))
  if (audio.durationSeconds != null) parts.push(`${audio.durationSeconds.toFixed(2)}s`)
  if (audio.derivedBitrateKbps != null) parts.push(`${audio.derivedBitrateKbps} kbps mean (derived from size and duration)`)
  if (audio.codec) parts.push(audio.codec)
  if (audio.sampleRate != null) parts.push(`${audio.sampleRate} Hz`)
  if (audio.channels != null) parts.push(audio.channels === 1 ? 'mono' : audio.channels === 2 ? 'stereo' : `${audio.channels} channels`)
  return parts.length ? parts.join(', ') : null
}

/**
 * Which video of a post this is: the post's one video, or a carousel slide counted from 1 with the 0-based `slide`
 * that `view` and the API take for it, so the number to pass is never worked out by hand.
 */
export function contentVideoLabel(video: ContentVideo): string {
  return video.slide === undefined ? 'Video' : `Slide ${video.slide + 1} (slide: ${video.slide})`
}

/** A video's cut list: how many cuts in how long, and where. */
export function describeContentVideoCuts(cuts: ContentVideoCuts): string {
  const length = `${cuts.durationSec.toFixed(1)}s`
  if (!cuts.boundaries.length) return `cut list: no cuts in ${length}`
  const n = cuts.boundaries.length
  return `cut list: ${n} cut${n === 1 ? '' : 's'} in ${length}, at ${cuts.boundaries.map((b) => `${b.toFixed(2)}s`).join(', ')}`
}

/** Seconds to a tenth and decibels whole: the audio map's precision in words, finer than any ear or edit needs. */
const sec1 = (s: number) => `${s.toFixed(1)}s`
const db = (v: number) => `${Math.round(v)} dB`
const signedDb = (v: number) => {
  const r = Math.round(v)
  return r > 0 ? `+${r}` : `${r}`
}

/** Music in words: its tempo and key when known, and how far it drops under speech when it does. */
function audioMapMusicWords(music: { tempoBpm: number | null; key: string | null; mode: 'major' | 'minor' | null }, dropDb: number | null): string[] {
  const parts: string[] = []
  if (music.tempoBpm !== null) parts.push(`${Math.round(music.tempoBpm)} BPM`)
  if (music.key) parts.push(music.mode ? `${music.key} ${music.mode}` : music.key)
  if (dropDb !== null) parts.push(`drops ${Math.round(dropDb)} dB under speech`)
  return parts
}

/** The voice over its bed in a window's line: its level while speaking and how far it sits over everything else. */
function voiceOverBedLine(v: AudioMapWindow['voiceOverBed']): string {
  if (!v) return '  voice: not measured'
  if (v.bedUnderSpeechDb === null || v.voiceOverBedDb == null) return `  voice: ${db(v.voiceUnderSpeechDb)} while speaking, nothing under it`
  return `  voice: ${db(v.voiceUnderSpeechDb)} while speaking, bed ${db(v.bedUnderSpeechDb)}, ${db(v.voiceOverBedDb)} over it`
}

/** Loudness in LUFS, or that the stretch is silent. */
const lufs = (v: number | null) => (v === null ? 'silent' : `${Math.round(v * 10) / 10} LUFS`)

/**
 * A video's audio map in one line: how much speech in how long, how many sound candidates, its music, how far the
 * voice sits over the bed while speaking (when measured) and loudness.
 */
export function describeAudioMapSummary(summary: AudioMapSummary): string {
  const n = summary.soundCount
  const sounds = n === 0 ? 'no sound candidates' : `${n} sound candidate${n === 1 ? '' : 's'}`
  const words = audioMapMusicWords(summary.music, summary.duckingDropDb)
  const music = !summary.music.present ? 'no music' : words.length ? `music ${words.join(', ')}` : 'music'
  const voice = summary.voiceOverBedDb != null ? `, voice ${db(summary.voiceOverBedDb)} over the bed while speaking` : ''
  return `audio map: ${sec1(summary.speechSec)} of speech in ${sec1(summary.durationSec)}, ${sounds}, ${music}${voice}, mix ${lufs(summary.integratedLufs)}`
}

const hz = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : `${Math.round(v)}`)
const share = (v: number) => `${Math.round(v * 100)}%`

/**
 * One sound candidate in a line, numbered as the evidence sheet marks it: when and on which stem, how loud (alone,
 * over its stem's floor, against the voice), where it falls against the beat and which repetition pattern it belongs
 * to (when it has either), and what was measured of it. Never a name: the reader decides what it is.
 */
export function describeAudioMapSound(sound: AudioMapSound, n: number): string {
  const d = sound.descriptors
  const beatMs = sound.beatOffsetMs != null ? Math.round(sound.beatOffsetMs) || 0 : null
  const beat = beatMs != null ? `, ${beatMs > 0 ? `+${beatMs}` : beatMs} ms off the beat` : ''
  const pattern = sound.pattern != null ? `, pattern ${sound.pattern}` : ''
  const level = `${db(sound.levelDb)}, +${Math.round(sound.riseDb)} over its floor${sound.vsVoiceDb !== null ? `, ${signedDb(sound.vsVoiceDb)} vs voice` : ''}${beat}${pattern}`
  const pitched = d.pitchHz?.filter((p): p is number => p !== null) ?? []
  const pitch = pitched.length ? `pitch ${hz(pitched[0]!)}${pitched.length > 1 ? ` to ${hz(pitched[pitched.length - 1]!)}` : ''} Hz` : 'unpitched'
  const shape = [
    `attack ${Math.round(d.attackMs)} ms`,
    `decay ${d.decayMs === null ? 'past its end' : `${Math.round(d.decayMs)} ms`}`,
    `peak ${db(d.peakDb)}`,
    `centroid ${hz(d.centroidHz.start)}/${hz(d.centroidHz.peak)}/${hz(d.centroidHz.end)} Hz (start/peak/end)`,
    `bandwidth ${hz(d.bandwidthHz)} Hz`,
    `flatness ${Math.round(d.flatness * 100) / 100}`,
    pitch,
    `low band ${share(d.lowBandShare)}`,
    `width ${d.stereoWidth === null ? 'mono' : Math.round(d.stereoWidth * 100) / 100}`,
  ].join(', ')
  return `${n}. ${sec1(sound.atSec)} to ${sec1(sound.endSec)} on ${sound.stem}: ${level}; ${shape}`
}

/**
 * A stretch of a video's audio map in lines, in the video's own seconds: where speech is, each sound candidate (numbered
 * as an evidence sheet marks it, with what was measured of it), the music with how many beats fall in the stretch, the
 * voice over its bed while speaking, the mix's loudness, and each stem's level across the whole video.
 */
export function describeAudioMapWindow(window: AudioMapWindow): string[] {
  const speech = window.speech.length ? window.speech.map((s) => `${s.fromSec.toFixed(1)}-${sec1(s.toSec)}`).join(', ') : 'none'
  const m = window.music
  const beats = m.beatsSec.length
  const music = m.present
    ? [...audioMapMusicWords(m, window.ducking ? window.ducking.dropDb : null), `${beats} beat${beats === 1 ? '' : 's'} in this window`].join(', ')
    : 'none'
  const shortTerm = window.loudness.shortTerm.flatMap((p) => (p.lufs === null ? [] : [p.lufs]))
  const loudness =
    `mix ${lufs(window.loudness.integratedLufs)} over the video` +
    (shortTerm.length ? `; short-term ${Math.round(Math.min(...shortTerm))} to ${Math.round(Math.max(...shortTerm))} LUFS in this window` : '')
  const level = (v: number | null) => (v === null ? 'silent' : db(v))
  const l = window.levels
  return [
    `audio map, ${sec1(window.fromSec)} to ${sec1(window.toSec)}:`,
    `  speech: ${speech}`,
    window.sounds.length
      ? `  sound candidates (measured, not identified): ${window.sounds.length}`
      : '  sound candidates (measured, not identified): none',
    ...window.sounds.map((s, i) => `    ${describeAudioMapSound(s, i + 1)}`),
    `  music: ${music}`,
    voiceOverBedLine(window.voiceOverBed),
    `  loudness: ${loudness}`,
    `  levels: vocals ${level(l.vocalsDb)}, drums ${level(l.drumsDb)}, bass ${level(l.bassDb)}, other ${level(l.otherDb)}`,
  ]
}

/**
 * A post window's evidence sheet in lines: what the attached picture holds and how to read it, or why there is none
 * yet. The picture itself rides as an image beside these lines.
 */
export function describeEvidenceSheet(sheet: EvidenceSheet | null | undefined): string[] {
  if (!sheet) return []
  if (sheet.status === 'pending') return [describePending('evidence sheet', { ...sheet, reason: undefined }, sheet.reason.trim().replace(/\.+$/, ''))]
  if (sheet.status !== 'ready') return [`evidence sheet: unavailable (${sheet.reason.trim().replace(/\.+$/, '')})`]
  const marked = sheet.soundsMarked === 0 ? 'no sound candidates in this window' : `its ${sheet.soundsMarked} sound candidate${sheet.soundsMarked === 1 ? '' : 's'} marked on the stem each is loudest in, numbered as listed under sound candidates`
  return [
    `evidence sheet, ${sec1(sheet.fromSec)} to ${sec1(sheet.toSec)}: frames along the top, the spoken words under them, then one spectrogram ` +
      `strip per stem (${sheet.stems.join(', ')}; log frequency ${hz(sheet.frequencyHz.min)} Hz to ${hz(sheet.frequencyHz.max)} Hz, low at the bottom), ` +
      `on one time axis in the file's seconds (a rendered range's from the start of the range); ${marked}.`,
    ...(sheet.wordsNote ? [`  words: ${sheet.wordsNote}`] : []),
  ]
}

/**
 * A segment's words at their exact times (`getContent` with transcript `words`), as one line every surface prints under
 * the segment: each word with its start and end in seconds, unrounded. Null for a segment that carries none.
 */
export function describeSegmentWords(words: ReadonlyArray<{ startMs: number; endMs: number; text: string }> | null | undefined): string | null {
  if (!words?.length) return null
  return words.map((w) => `${w.text}@${w.startMs / 1000}s-${w.endMs / 1000}s`).join(' ')
}

/** Why a transcript asked for at the `words` grain has none: its segments are timed, its words are not. Null otherwise. */
export function describeWordTiming(transcript: { wordTimed?: boolean } | null | undefined): string | null {
  return transcript?.wordTimed === false ? "This post's transcript has no word timing: its segments are timed, its words are not." : null
}

/**
 * What a reader is told of an answer in a format newer than this client reads, after the answer's own name. Every
 * surface (the MCP and the CLI) prints it, so it names both.
 */
export const NEWER_FORMAT_LINE = 'in a newer format than this version of ContentHero reads; update the connector or CLI to read it'

/** The audio map format this client reads (MAP v2). */
export const KNOWN_AUDIO_MAP_VERSION = 2

const AUDIO_MAP_STATUSES: ReadonlySet<string> = new Set(['ready', 'pending', 'failed', 'unavailable'])

/**
 * Whether an audio map answer is in a format newer than this client reads: a status it does not know, or a declared
 * version other than the one it reads. A ready answer with no version is the current format (servers before the
 * version was declared). The ONE check every audio map reader goes through, so an older client says to update
 * instead of reading a shape it was never built for.
 */
export function isNewerAudioMap(answer: AudioMapAnswer): boolean {
  const status: unknown = (answer as { status?: unknown }).status
  if (typeof status !== 'string' || !AUDIO_MAP_STATUSES.has(status)) return true
  const version: unknown = (answer as { version?: unknown }).version
  return status === 'ready' && version !== undefined && version !== KNOWN_AUDIO_MAP_VERSION
}

/**
 * A video's audio map as a reader got it, in lines: being measured (asking again starts nothing), why it is
 * unavailable, or its summary and the window read, whichever came back; in a newer format, that the client needs
 * updating.
 */
export function describeAudioMap(answer: AudioMapAnswer | null | undefined): string[] {
  if (!answer) return []
  if (isNewerAudioMap(answer)) return [`audio map: ${NEWER_FORMAT_LINE}`]
  if (answer.status === 'pending') return [describePending('audio map: the sound analysis', answer, 'read it again with the same inputs')]
  if (answer.status === 'failed') return [`audio map: the sound analysis failed (${answer.reason.trim().replace(/\.+$/, '')})`]
  if (answer.status === 'unavailable') return [`audio map: unavailable (${answer.reason.trim().replace(/\.+$/, '')})`]
  return [
    ...(answer.summary ? [describeAudioMapSummary(answer.summary)] : []),
    ...(answer.window ? describeAudioMapWindow(answer.window) : []),
    ...(answer.cost ? [`The sound analysis was charged ${credits(answer.cost.credits)}.`] : []),
  ]
}

/**
 * A post video's audio map window as lines of their own, under the video's line (`describeContentVideo` carries its
 * summary): empty when no window was read, or when the map is newer than this client reads (that line says so).
 */
export function describeContentVideoWindow(video: Pick<ContentVideo, 'audioMap'>): string[] {
  const map = video.audioMap
  return map?.status === 'ready' && !isNewerAudioMap(map) && map.window ? describeAudioMapWindow(map.window) : []
}

/**
 * One video of `analyzeContent` kind `video`: where its copy stands and, once stored, its cut list and its audio map
 * summary (or that the map is being measured, or why it cannot be), as one sentence that every surface prints after
 * `contentVideoLabel`. The map's window is lines of its own (`describeAudioMapWindow`).
 */
export function describeContentVideo(video: ContentVideo): string {
  const c = video.copy
  const state =
    c.status === 'ready'
      ? c.resolution
        ? c.upgrading
          ? `ready at ${c.resolution}p; a ${c.upgrading.resolution}p copy is downloading; the ${c.resolution}p copy stays readable until it lands`
          : `ready at ${c.resolution}p`
        : 'ready'
      : c.status === 'pending'
        ? 'still downloading'
        : c.status === 'failed'
          ? `the download failed: ${c.error.trim().replace(/\.+$/, '')}`
          : c.status === 'unavailable'
            ? `unavailable: ${c.reason.trim().replace(/\.+$/, '')}`
            : 'not downloaded yet'
  const map = video.audioMap
  const mapLine = !map ? null : map.status === 'ready' && !isNewerAudioMap(map) ? (map.summary ? describeAudioMapSummary(map.summary) : null) : describeAudioMap(map)[0]!
  return `${state}${video.cuts ? `; ${describeContentVideoCuts(video.cuts)}` : ''}${mapLine ? `; ${mapLine}` : ''}.`
}

/**
 * Whether a post's videos are still being fetched: a copy being made, or a stored one being replaced with more detail.
 * Asking again with kind `video` follows either, free.
 */
export function contentVideosPending(r: ContentVideos): boolean {
  return r.copy.status === 'pending' || r.videos.some((v) => v.copy.status === 'ready' && v.copy.upgrading !== undefined)
}

/**
 * What a post's video copies are and could be, from `estimateAnalysisCost` kind `video`, in lines: each video's stored
 * detail and the detail its platform offers, then the price of each resolution that would bring more. Empty for an
 * older server that reports none of it.
 */
export function describeVideoCostDetail(est: ContentAnalysisCostEstimate): string[] {
  const out: string[] = []
  for (const v of est.videos ?? []) {
    const label = v.slide === undefined || (est.videos?.length ?? 0) < 2 ? '' : `${contentVideoLabel({ slide: v.slide } as ContentVideo)}: `
    const stored = v.stored ? `Stored copy: ${v.stored}p.` : 'Not downloaded yet.'
    const offered = v.offered.length ? ` The platform offers: ${v.offered.map((o) => `${o}p`).join(', ')}.` : ''
    out.push(`${label}${stored}${offered}`)
  }
  if (est.upgrades) {
    if (est.upgrades.length) for (const u of est.upgrades) out.push(`Upgrade to ${u.resolution}p: about ${credits(u.creditsEstimate)}.`)
    else if (est.videos?.some((v) => v.stored)) out.push('No higher resolution is offered.')
  }
  return out
}

/**
 * An item as every answer names it: its short id (the one `get_status` and every tool take), else its id, with its page
 * in the app when known. The one handle formatter: the MCP's `jobName` and the CLI print through it.
 */
export function itemHandle(item: { id: string; shortId?: string | null; appUrl?: string | null }): string {
  return `${item.shortId || item.id}${item.appUrl ? ` (appUrl ${item.appUrl})` : ''}`
}

/**
 * The post a transcription (or its price) names, by its handle, with the carousel slide when there is one; null for an
 * audio file. A server older than the handle sends only `contentId`, which is named instead.
 */
export function transcriptionSource(t: { contentId?: string; shortId?: string; appUrl?: string; slide?: number }): string | null {
  if (!t.contentId) return null
  return `post ${itemHandle({ id: t.contentId, shortId: t.shortId, appUrl: t.appUrl })}${t.slide !== undefined ? `, slide ${t.slide}` : ''}`
}

/** What transcribing a post's video or an audio file costs, with nothing run or charged. */
export function describeTranscribeCost(est: TranscribeCostEstimate): string {
  if (est.audioUrl !== undefined) {
    if (est.creditsEstimate === null) return `${est.note ?? "This file's length could not be read, so its price is known only after it is transcribed."} Nothing ran and nothing was charged.`
    if (est.creditsEstimate === 0) return "Transcribing this audio file costs 0 credits: the account's own ElevenLabs key runs it. Nothing ran and nothing was charged."
    const length = est.durationSeconds ? ` (${Math.round(est.durationSeconds)} s)` : ''
    return `Transcribing this audio file${length} costs ${credits(est.creditsEstimate)}, priced from its length and charged for what is heard. Nothing ran and nothing was charged.`
  }
  if (est.videoUrl !== undefined) {
    return est.creditsEstimate === 0
      ? 'The words of this video are already held: transcribing it costs 0 credits. Nothing ran and nothing was charged.'
      : `Transcribing this video costs ${credits(est.creditsEstimate ?? 0)}, a flat price set by where its words come from. Nothing ran and nothing was charged.`
  }
  const what = transcriptionSource(est) ?? 'this post'
  if (est.wordTimed === false) {
    return est.creditsEstimate === 0
      ? `The words of ${what} are already saved: transcribing it costs 0 credits. Nothing ran and nothing was charged.`
      : `Reading the captions of ${what} costs ${credits(est.creditsEstimate ?? 0)}, a flat price set by where its words come from. Nothing ran and nothing was charged.`
  }
  return est.creditsEstimate === 0
    ? `The words of ${what} already exist or are being made: transcribing it costs 0 credits. Nothing ran and nothing was charged.`
    : `Transcribing ${what} costs ${credits(est.creditsEstimate ?? 0)}, priced from its video's length and charged for what is heard. Nothing ran and nothing was charged.`
}

/**
 * Where a transcription stands when it has no transcript to show: still running (each surface then says how to follow
 * it, by asking again with the same post, which is free) or failed. Null once it completed.
 */
export function describeTranscriptionState(t: Transcription): string | null {
  const what = transcriptionSource(t) ?? 'the audio'
  if (t.status === 'running') return `Still transcribing ${what}.`
  if (t.status === 'failed') return `${t.error.trim()} Nothing was charged for it.`
  return null
}

/** A part of a picture answer that is not there, in a line: being made, failed, or why it cannot be. */
function pictureNotReadyLine(what: string, part: PictureNotReady): string {
  if (part.status === 'pending') return describePending(what, part, 'read it again with the same inputs')
  return `${what}: ${part.status === 'failed' ? 'failed' : 'unavailable'} (${part.reason.trim().replace(/\.+$/, '')})`
}

/**
 * A source's picture answer (`view`'s `find`, `where`, `picture`) in lines: whether it is coarse while the full analysis
 * is made, which of its parts are not ready and why, and what the user was charged for answering it. Its numbers are in the answer
 * itself, said once; whether more pages follow is each surface's own line (`moreLine`).
 */
export function describePicturePart(part: PicturePart | null | undefined, what = 'the picture analysis'): string[] {
  if (!part) return []
  if (part.status !== 'ready') return [pictureNotReadyLine(what, part)]
  const lines: string[] = []
  if (part.tier === 'shots') {
    lines.push(
      part.remeasuring
        ? `${what} is coarse (one picture per shot; no text, faces or motion yet). ${part.remeasuring.status === 'pending' ? describePending('The full one', part.remeasuring, 'read it again with the same inputs') : `The full one failed (${part.remeasuring.reason.trim().replace(/\.+$/, '')}).`}`
        : `${what} is coarse (one picture per shot; no text, faces or motion).`,
    )
  }
  if (part.find && 'status' in part.find) lines.push(pictureNotReadyLine('find', part.find))
  if (part.where && 'status' in part.where) lines.push(pictureNotReadyLine('where', part.where))
  if (part.track && 'status' in part.track) lines.push(pictureNotReadyLine('track', part.track))
  if (part.cost) lines.push(`Answering it was charged ${credits(part.cost.credits)}.`)
  return lines
}

/**
 * A project window's picture answer in lines: why there is none, each source not ready, the clips it does not see (they
 * are listed in `unseen`, with why), and what the user was charged for answering it. More pages are each surface's own line.
 */
export function describeProjectPicture(part: ProjectPicturePart | null | undefined): string[] {
  if (!part) return []
  if (part.status !== 'ready') return [`The picture analysis of the project's window: unavailable (${part.reason.trim().replace(/\.+$/, '')})`]
  const lines = [`The picture analysis of the project's window, frames ${part.fromFrame} to ${part.toFrame}, read from its clips' sources.`]
  for (const source of part.sources ?? []) {
    const { cost: _cost, ...withoutCost } = source.part as ProjectSourcePart & { cost?: unknown }
    lines.push(...describePicturePart(withoutCost as PicturePart, `source ${source.assetId}`))
  }
  // Read as a list that may be absent: an answer from a server before the list existed carries none.
  const unseen = part.unseen ?? []
  if (unseen.length) lines.push(`${unseen.length} clip${unseen.length === 1 ? '' : 's'} on this page ${unseen.length === 1 ? 'is' : 'are'} not seen by it (code, text or a shape; a still image; a file not stored here), listed in unseen with why.`)
  if (part.cost) lines.push(`Answering it was charged ${credits(part.cost.credits)}.`)
  return lines
}

/** A loudness for a line: one decimal and its unit, or silence. */
const lufsLabel = (lufs: number | null) => (lufs === null ? 'silent' : `${lufs.toFixed(1)} LUFS`)

/**
 * A project window's level reading in lines: the window, where anyone speaks, and each sounding clip with its mean while
 * anyone speaks and while no one does, or why its level is not known. Each clip's stretches are the structured output.
 */
export function describeLevels(part: LevelsPart | null | undefined): string[] {
  if (!part) return []
  if (part.status !== 'ready') return [`The levels of the project's window: unavailable (${part.reason.trim().replace(/\.+$/, '')})`]
  const { fromFrame, toFrame } = part.window
  const lines = [`The levels of the project's window, frames ${fromFrame} to ${toFrame} at ${part.fps} fps, as heard after each clip's volume, keyframes, fades and mute.`]
  lines.push(part.speech.length ? `Speech: ${part.speech.map(([s, e]) => `${s}-${e}`).join(', ')}.` : 'No one speaks in this window, as far as the transcripts know.')
  if (!part.clips.length) lines.push('No clip sounds in this window.')
  for (const clip of part.clips) {
    const head = `${clip.clipId} (${clip.type}${clip.voice ? ', voice' : ''}, track ${clip.trackId}) frames ${clip.span[0]}-${clip.span[1]}`
    const known = clip.level ? `${clip.level.length} stretch${clip.level.length === 1 ? '' : 'es'}; while speech ${lufsLabel(clip.whileSpeech)}, without speech ${lufsLabel(clip.withoutSpeech)}` : 'level unknown'
    lines.push(`${head}: ${known}.${clip.unknown ? ` ${clip.unknown}` : ''}`)
  }
  return lines
}

/** A video link's answer: where the video is and, when read, its facts; or why no words could be read. */
export function describeLinkTranscription(t: LinkTranscription): string {
  const facts = [t.title, t.channel, t.viewCount !== undefined ? `${t.viewCount} views` : null, t.duration].filter((f) => f !== undefined && f !== null && f !== '')
  const head = `${t.platform} video ${t.videoUrl}${facts.length ? ` (${facts.join(', ')})` : ''}`
  if (t.status === 'unavailable') return `No transcript for ${head}: ${t.reason ?? 'no words could be read'} Nothing was charged for it.`
  return `Transcript of ${head}:\n\n${t.transcript ?? ''}`
}

// -- comment threads (shared by the MCP and the CLI) ---------------------------------------------------------------

function secondsLabel(sec: number | null): string {
  if (sec === null) return ''
  const whole = Math.floor(sec)
  const frac = sec - whole
  const mm = Math.floor(whole / 60)
  const ss = String(whole % 60).padStart(2, '0')
  return `${mm}:${ss}${frac >= 0.005 ? `.${String(Math.round(frac * 100)).padStart(2, '0')}` : ''}`
}

/** Where a thread points, in one line: the target, the moment or slide, the spot, the track and the clips then and now. */
export function describeCommentAnchor(anchor: NonNullable<CommentThread['anchor']>): string {
  const bits: string[] = [anchor.target]
  if (anchor.slideId) bits.push(`slide ${anchor.slideId}`)
  if (anchor.startSec !== null) {
    const span = anchor.endSec !== null && anchor.endSec !== anchor.startSec ? `${secondsLabel(anchor.startSec)} to ${secondsLabel(anchor.endSec)}` : secondsLabel(anchor.startSec)
    const frames = anchor.startFrame !== null ? ` (frame ${anchor.startFrame}${anchor.endFrame !== null && anchor.endFrame !== anchor.startFrame ? ` to ${anchor.endFrame}` : ''})` : ''
    bits.push(`at ${span}${frames}`)
  }
  if (anchor.x !== null && anchor.y !== null) {
    const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
    bits.push(anchor.w || anchor.h ? `box from ${pct(anchor.x)}, ${pct(anchor.y)} sized ${pct(anchor.w ?? 0)} by ${pct(anchor.h ?? 0)}` : `pin at ${pct(anchor.x)}, ${pct(anchor.y)}`)
  }
  if (anchor.trackId) bits.push(`track ${anchor.trackId}`)
  bits.push(`clips then: ${anchor.clipIdsThen.join(', ') || 'none'}`)
  bits.push(`clips now: ${anchor.clipIdsNow.join(', ') || 'none'}`)
  bits.push(`placed at revision ${anchor.revisionThen}`)
  return bits.join('; ')
}

/** One thread as lines: its state, what it points at, and every message with who wrote it. */
export function describeCommentThread(thread: CommentThread): string[] {
  const state = thread.resolved ? 'resolved' : thread.needsReply ? 'open, needs a reply' : 'open, answered'
  const lines = [`Thread ${thread.id} on ${thread.assetType} ${thread.targetId} (${state})`]
  if (thread.addressedTo.length) lines.push(`  addressed to: ${thread.addressedTo.join(', ')}`)
  if (thread.anchor) lines.push(`  points at: ${describeCommentAnchor(thread.anchor)}`)
  for (const m of thread.messages) {
    const who = m.authorIdentity?.tooltipLabel ?? m.authorName
    const named = m.mentions.length ? ` [names ${m.mentions.join(', ')}]` : ''
    const principal = commentAuthor(m, { user: (id) => `user ${id}`, apiKey: (id) => `API key ${id}`, formerMember: () => 'former member' })
    lines.push(`  - ${who} (${principal}, ${m.createdAt})${named}: ${m.deleted ? '(deleted)' : m.body}`)
  }
  return lines
}
