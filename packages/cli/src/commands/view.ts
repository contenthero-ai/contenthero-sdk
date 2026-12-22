/**
 * `contenthero view` - see what the user is looking at, and see or hear your own work. The CLI twin of the MCP's
 * `view`.
 *
 *   view [--project <id>] [--capture] [--render] [--frame <n>] [--slide <id>] [--slide-index <n>]
 *        [--frames <list>] [--from-frame <n>] [--to-frame <n>] [--count <n>] [--per-second <n>]
 *        [--layout <frames|sheets>] [--sound] [--video] [--render-id <id>] [--page <n>] [--wait <seconds>]
 *        [--width <n>] [--region <x,y,w,h>] [--asset <id> | --media-url <url> | --content-id <id> [--slide <n>]]
 *        [--from-sec <n>] [--to-sec <n>] [--at-sec <list>] [--live] [--tracks <ids>] [--clips <ids>] [--save <path>]
 *        [--find <text> [--where]] [--picture] [--levels] [--limit <n>] [--cursor <cursor>]
 *
 * Returns the parts the view names: the live context (the most-recent-active session's surface + focus + selection,
 * plus the live participant set) for a view that renders nothing, a render, or a source. `--live` adds the live context
 * to a render; `--tracks` and `--clips` render only those tracks and clips, the project untouched.
 * Structured by default. `--capture` pings the live tab for a fresh viewport screenshot (the user's SCREEN).
 * `--render` renders the COMPOSED OUTPUT (the editor frames / canvas slide), ephemeral and stored nowhere;
 * `--sound` renders and measures a range's mix instead, and `--video` watches a range play: a terminal cannot take
 * video, so it comes back as the range's frames and its sound measured. A render is a job: what is not ready within
 * `--wait` is read with `--render-id` and `--page`. `--asset` or `--media-url` names a clip of the user's instead, and
 * `--content-id` a tracked post's video (with `--slide`, the carousel's video slide, which with a post names that
 * rather than a canvas slide: a source takes no canvas slide, and the edit no post's). A source is windowed by
 * `--from-sec` and `--to-sec`; its frames come spread across the window (`--count`), at named seconds (`--at-sec`) or
 * per second (`--per-second`), and `--sound` measures the window as it is, beside any frames. `--width` and `--region`
 * say what the MCP's `view` fields say (copied by hand until one source holds every field's description). `--save`
 * writes whichever images were produced (render preferred over snapshot: frames, contact sheets, a sound's picture,
 * or a source's keyframes, a post's evidence sheet and its sound's picture) to files. `--find`, `--where` and `--picture`
 * ask a source's window, or a project's window over `--from-frame` and `--to-frame`, of its picture analysis, in numbers.
 */
import { writeFileSync } from 'node:fs'
import type { Command } from 'commander'
import { optionFromContract, describeLevels, describePicturePart, describeProjectPicture, type LevelsPart, type CompositionRegion, type PicturePart, type ProjectPicturePart, type ViewDetector, type ViewResult, type ViewTrackInput } from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, moreLine } from '../output.js'
import { CLI_CLOUD_AGAIN, CliError, EXIT } from '../errors.js'
import { toPlacement } from '../args.js'
import {
  describeAudioMap,
  describeEvidenceSheet,
  describeClip,
  describeCodeWarnings,
  describeRenderFailure,
  describeRenderCredits,
  describeRenderProgress,
  describeAdjusted,
  describeSoundMeasurement,
  describeSourceSound,
  type AudioMapAnswer,
  type EvidenceSheet,
  type CodeDiagnostic,
} from '@contenthero/sdk'

/** Split a `data:<mime>;base64,<data>` URL into a Buffer. Returns null on any non-data-URL. */
function bufferFromDataUrl(dataUrl: unknown): Buffer | null {
  if (typeof dataUrl !== 'string') return null
  const m = /^data:[^;]+;base64,(.+)$/s.exec(dataUrl)
  const b64 = m?.[1]
  return b64 ? Buffer.from(b64, 'base64') : null
}

/** `x,y,w,h` in composition units, or a source clip's own pixels: the same four numbers the API's `region` takes. */
function parseRegion(value: string): CompositionRegion {
  const parts = value.split(',').map((v) => Number(v.trim()))
  const [x, y, width, height] = parts
  if (parts.length !== 4 || !parts.every(Number.isFinite) || x === undefined || y === undefined || width === undefined || height === undefined) {
    throw new CliError("--region takes four numbers: x,y,width,height (composition units, or a source clip's own pixels).", EXIT.USAGE)
  }
  return { x, y, width, height }
}

/** A candidate's id as it is, or a seed as JSON ({ atSec, box: { x, y, w, h } }, the box normalized to the frame): what the API's `track` takes. */
function parseTrack(value: string): ViewTrackInput {
  const text = value.trim()
  if (!text.startsWith('{')) return text
  try {
    const seed = JSON.parse(text) as ViewTrackInput
    if (seed && typeof seed === 'object') return seed
  } catch {
    // Fall through to the usage error.
  }
  throw new CliError('--track takes a candidate id, or a seed as JSON: {"atSec":<seconds>,"box":{"x":..,"y":..,"w":..,"h":..}}.', EXIT.USAGE)
}

/** A comma-separated list of seconds of a source, as the API's `atSec` takes them. */
function parseSeconds(value: string): number[] {
  const seconds = value.split(',').map((v) => Number(v.trim()))
  if (seconds.length === 0 || !seconds.every((t) => Number.isFinite(t) && t >= 0)) {
    throw new CliError("--at-sec takes seconds of the source, zero or more, separated by commas.", EXIT.USAGE)
  }
  return seconds
}

/** A comma-separated list of ids, as the API's `trackIds` and `clipIds` take them. */
function parseIds(value: string): string[] {
  const ids = value.split(',').map((v) => v.trim()).filter(Boolean)
  if (!ids.length) throw new CliError('--tracks and --clips take ids separated by commas.', EXIT.USAGE)
  return ids
}

/** A comma-separated list of whole frame numbers, as the API's `frames` takes them. */
function parseFrames(value: string): number[] {
  const frames = value.split(',').map((v) => Number(v.trim()))
  if (frames.length === 0 || !frames.every((f) => Number.isInteger(f) && f >= 0)) {
    throw new CliError('--frames takes whole timeline frame numbers, separated by commas.', EXIT.USAGE)
  }
  return frames
}

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null

/** Every image a render returned, in order: one frame or slide, frames one by one, contact sheets, or a sound's picture or its evidence sheet. */
function renderedImages(rendered: Record<string, unknown> | null): Buffer[] {
  if (!rendered) return []
  const listed = [rendered.frames, rendered.sheets].flatMap((list) =>
    Array.isArray(list) ? (list as Array<Record<string, unknown>>).map((item) => bufferFromDataUrl(item.dataUrl)) : [],
  )
  const picture = record(rendered.picture) ? bufferFromDataUrl((rendered.picture as Record<string, unknown>).dataUrl) : null
  const sheet = record(rendered.sheet) ? bufferFromDataUrl((rendered.sheet as Record<string, unknown>).dataUrl) : null
  return [bufferFromDataUrl(rendered.dataUrl), ...listed, picture, sheet].filter((b): b is Buffer => b !== null)
}

/** Every image a view returned, in order: the render and the range's sound beside it, or a source's page of keyframes or contact sheets, its evidence sheet and its sound's picture. */
function viewImages(result: ViewResult): Buffer[] {
  if (result.clip) {
    const clip = record(result.clip)
    const pictures = [clip?.keyframes, clip?.sheets].flatMap((list) =>
      Array.isArray(list) ? (list as Array<Record<string, unknown>>).map((item) => bufferFromDataUrl(item.dataUrl)) : [],
    )
    const sheet = record(clip?.sheet)
    return [...pictures, sheet ? bufferFromDataUrl(sheet.dataUrl) : null, ...renderedImages(record(clip?.sound))].filter((b): b is Buffer => b !== null)
  }
  return [...renderedImages(record(result.rendered)), ...renderedImages(record(result.renderedSound))]
}

/** A source's sound in lines: its measurement and where its sounds start, or why it could not be heard, and its audio. */
function sourceSoundLines(sound: Record<string, unknown> | null): string[] {
  const audio = sound && typeof sound.audioUrl === 'string' ? [`The audio, for a short while: ${sound.audioUrl}`] : []
  return [...describeSourceSound(sound), ...audio]
}

/** Insert `-N` before a path's extension, so multi-frame renders save as file-1.jpg, file-2.jpg, ... */
function numberedPath(base: string, i: number): string {
  const dot = base.lastIndexOf('.')
  return dot > 0 ? `${base.slice(0, dot)}-${i}${base.slice(dot)}` : `${base}-${i}`
}

/**
 * One render answer's lines, the same for the picture and the sound beside it: measurement, audio, a heard range's
 * audio map and evidence sheet, progress, failure.
 */
function renderedLines(rendered: Record<string, unknown> | null): string[] {
  if (!rendered) return []
  const sound = describeSoundMeasurement(rendered)
  const audio = typeof rendered.audioUrl === 'string' ? `The audio, until ${String(rendered.audioExpiresAt)}: ${rendered.audioUrl}` : null
  const heard = [
    ...describeAudioMap(record(rendered.audioMap) as AudioMapAnswer | null),
    ...describeEvidenceSheet(record(rendered.sheet) as EvidenceSheet | null),
  ]
  const progress = describeRenderProgress(rendered)
  const failure = describeRenderFailure(rendered, CLI_CLOUD_AGAIN)
  const spent = describeRenderCredits(rendered)
  const warned = describeCodeWarnings(Array.isArray(rendered.warnings) ? (rendered.warnings as CodeDiagnostic[]) : null)
  return [sound, audio, ...heard, progress, ...describeAdjusted(rendered.adjusted), failure, spent, warned].filter((line): line is string => Boolean(line))
}

/**
 * The human summary of a view: who is viewing, what a render measured or why it has no image, a clip with its sound and
 * a post's audio map for the window and its evidence sheet, and what was saved.
 */
/** A source's picture answer in lines, and the next page when there is one. */
function pictureLines(part: PicturePart | null): string[] {
  if (!part) return []
  return [...describePicturePart(part), ...[moreLine(part.status === 'ready' ? part.nextCursor : null)].filter((l): l is string => l !== null)]
}

/** A comment thread read by `view --comment`: who said what, and what the drawn images show. */
function commentLines(thread: Record<string, unknown>): string[] {
  const messages = Array.isArray(thread.messages) ? (thread.messages as Record<string, unknown>[]) : []
  const shown = record(thread.shown)
  const lines = [`Comment ${String(thread.id)} (${thread.resolved ? 'resolved' : 'open'}), ${messages.length} message(s).`]
  for (const m of messages) {
    lines.push(`  ${String(m.authorName ?? 'unknown')}: ${String(m.body ?? '')}`)
  }
  if (shown) {
    const kind = String(shown.kind)
    lines.push(kind === 'text' ? `No picture: ${String(shown.note ?? 'this thread has no moment on the picture')}` : `Pictured: ${kind}, drawn ${(Array.isArray(shown.drawn) ? shown.drawn : []).join(', ') || 'nothing'}.`)
  }
  return lines
}

export function viewSummary(result: ViewResult, saved: { count: number; path: string }): string {
  const savedLine = saved.count > 0 ? [`${saved.count} image(s) saved to ${saved.path}${saved.count > 1 ? ' (-1, -2, ...)' : ''}`] : []
  // A source read is the source alone, never the live context.
  if (result.clip) {
    const clip = record(result.clip)
    return [
      ...describeClip(clip),
      ...sourceSoundLines(record(clip?.sound)),
      ...describeAudioMap(record(clip?.audioMap) as AudioMapAnswer | null),
      ...describeEvidenceSheet(record(clip?.sheet) as EvidenceSheet | null),
      ...pictureLines(record(clip?.picture) as PicturePart | null),
      ...savedLine,
    ].join('\n')
  }
  const live = result.live
  const rendered = record(result.rendered)
  const renderedSound = record(result.renderedSound)
  const projectPicture = record(result.picture)
  const projectLevels = record(result.levels)
  // A project window asked of its picture analysis or its levels: its numbers are the structured output.
  if ((projectPicture || projectLevels) && !rendered && !renderedSound && !live) {
    const part = projectPicture as unknown as ProjectPicturePart | null
    return [
      ...describeProjectPicture(part),
      ...describeLevels(projectLevels as unknown as LevelsPart | null),
      'Its numbers are in the structured output.',
      ...[moreLine(part?.status === 'ready' ? part.nextCursor : null)].filter((l): l is string => l !== null),
    ].join('\n')
  }
  // A comment thread: its text, what was drawn on its frames, then the render's own lines.
  const comment = record(result.comment)
  if (comment) return [...commentLines(comment), ...renderedLines(rendered), ...savedLine].join('\n')
  // The parts the view named: a render alone, the live context alone, or both.
  if (!rendered && !renderedSound && !live?.context) {
    return 'No live context: no one is currently viewing this in the app.'
  }
  const head =
    live?.participant && live.context
      ? [`Live context on the ${String(live.context.surface)} surface (updated ${live.participant.updatedAt}).`, `${live.participants.length} live participant(s).`]
      : live
        ? ['No one is viewing this in the app right now.']
        : []
  return [...head, ...renderedLines(rendered), ...renderedLines(renderedSound), ...savedLine].join('\n')
}

export function registerView(program: Command): void {
  program
    .command('view')
    .description('See what the user is looking at, and see or hear your own work (requires context:read)')
    .option('--project <id>', 'scope to a specific project (editor/canvas)')
    .option('--capture', "also capture a fresh screenshot of the live viewport (the user's screen; slower)")
    .option('--render', 'also render your work (images); ephemeral. Name several frames with --frames, --per-second or --count. Frames across a range are how you judge motion, timing and pacing: the closer together they are, the finer the motion they show.')
    // ⛔ NO `--mode`. The render takes no mode on any layer: `--sound` and `--video` name what else to render.
    .option('--frame <n>', 'image: which single timeline frame (omit for the current playhead)', (v) => parseInt(v, 10))
    .option('--slide <id|n>', "image (canvas): which slide id (omit for the focused slide). With --content-id: which video of a carousel post, by the slide content analyze reports for it")
    .option('--slide-index <n>', 'image (canvas): 1-based slide index (alternative to --slide)', (v) => parseInt(v, 10))
    .option('--frames <list>', 'image (editor): exactly these timeline frames, in this order, separated by commas', parseFrames)
    .option('--from-frame <n>', 'start timeline frame of the range (several frames, sound or video)', (v) => parseInt(v, 10))
    .option('--to-frame <n>', 'end timeline frame of the range', (v) => parseInt(v, 10))
    .option('--count <n>', "how many frames to spread from the first frame of the range, or of a source's window, to its last, both included (omit for one at the focus point, or about one a second of a range)", (v) => parseInt(v, 10))
    .option('--per-second <n>', "how many frames to take per second of the range, or of a source's window, stepping from its first frame; never more than the footage has", (v) => Number(v))
    .option('--layout <layout>', "'frames' returns each frame as its own image; 'sheets' tiles them into contact sheets, an edit's frames numbered and a source's labeled with its second under each tile (omit to choose by how many fit one response)")
    .option('--sound', "hear and measure sound: your edit's range mixed as an export mixes it, instead of its picture, by --from-frame and --to-frame; or a source's window as it is, by --from-sec and --to-sec, beside any frames asked for")
    .option('--video', "watch the range play with its sound, to judge motion, timing, transitions and pacing; a terminal cannot take video, so it returns frames across the range and the sound measured. Takes --from-frame and --to-frame, or a source's window")
    .option('--comment <id>', optionFromContract('view', 'commentId').description)
    .option('--render-id <id>', 'read a render already started, by the renderId it returned')
    .option('--page <n>', "which page of the render, or of a source's frames, to read, starting at 1", (v) => parseInt(v, 10))
    .option('--wait <seconds>', 'how long to wait for results before answering; what is not ready is read later with --render-id', (v) => Number(v))
    .option('--width <n>', "image: the width in pixels of each image returned, the crop's when a region is named, to check legibility at the size it will be seen. Height follows the aspect ratio. Anything the server changed is listed in adjusted.", (v) => parseInt(v, 10))
    .option('--region <x,y,w,h>', "image: render only this rectangle, x,y,width,height in composition units (get_project's compositionSpace), to inspect detail. Without --width it comes back at native pixels. For a source, the rectangle is in its own pixels.", parseRegion)
    .option('--asset <id>', "a clip of the user's to see and hear, by its asset id: the id get_project reports in a clip's source (or --media-url or --content-id)")
    .option('--media-url <url>', "a clip of the user's to see and hear, by its media URL, rather than your edit (or --asset or --content-id)")
    .option('--content-id <id>', "a tracked post's video to see and hear, by its id or short id, its link, or the platform's own id for it, once content analyze --kind video has downloaded it (or --asset or --media-url); --slide names a carousel's video")
    .option('--from-sec <n>', "start of a source's window, in its own seconds (omit to start at its beginning)", (v) => Number(v))
    .option('--to-sec <n>', "end of a source's window, in its own seconds (omit to run to its end)", (v) => Number(v))
    .option('--at-sec <list>', 'frames at exactly these seconds of a source, instead of spread across a window, separated by commas', parseSeconds)
    .option('--placement <where>', optionFromContract('view', 'placement').description, toPlacement)
    .option('--max-credits <credits>', optionFromContract('view', 'maxCredits').description, (v) => Number(v))
    .option('--live', 'also return what the user is looking at beside a render')
    .option('--tracks <ids>', "render only these tracks, every clip on them, picture and sound, on the timeline's own frame numbers; the project is untouched (separated by commas)", parseIds)
    .option('--clips <ids>', "render only these clips, picture and sound, on the timeline's own frame numbers; the project is untouched (separated by commas)", parseIds)
    .option('--find <text>', optionFromContract('view', 'find').description)
    .option('--where', optionFromContract('view', 'where').description)
    .option('--picture', optionFromContract('view', 'picture').description)
    .option('--levels', optionFromContract('view', 'levels').description)
    .option('--detector <class>', `${optionFromContract('view', 'detector').description} One of: pointer, face.`)
    .option('--track <id-or-seed>', `${optionFromContract('view', 'track').description} Pass a candidate's id, or a seed as JSON: {"atSec":<seconds>,"box":{"x":..,"y":..,"w":..,"h":..}}.`, parseTrack)
    .option('--limit <n>', optionFromContract('view', 'limit').description, (v) => parseInt(v, 10))
    .option('--cursor <cursor>', optionFromContract('view', 'cursor').description)
    .option('--save <path>', "write the produced image(s), a render's (with a heard range's evidence sheet), or a source's keyframes, its evidence sheet and its sound's picture, to this file (several append -1, -2, ...)")
    .action(async (opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const sound = Boolean(opts.sound)
      const video = Boolean(opts.video)
      const post = opts.contentId != null
      const clip = opts.asset != null || opts.mediaUrl != null || post
      // With a post, --slide is the carousel's video slide, a 0-based order; otherwise it is a canvas slide's id.
      let postSlide: number | undefined
      if (post && opts.slide != null) {
        postSlide = Number(opts.slide)
        if (!Number.isInteger(postSlide) || postSlide < 0) {
          throw new CliError("--slide with --content-id is a carousel slide's 0-based order, as content analyze reports it.", EXIT.USAGE)
        }
      }
      // A view asked of its picture analysis renders nothing, so its window (--from-frame, --to-frame) implies no render.
      const asksPicture = opts.find != null || Boolean(opts.where) || Boolean(opts.picture) || opts.detector != null || opts.track != null
      // So does a view asked of its levels, which reads --tracks and --clips as its scope rather than as a render's.
      const asksLevels = Boolean(opts.levels)
      // A picture flag implies a render, unless it shapes a sound, a video or a clip, which are renders of their own.
      // A comment's frames come with it: its width and read-back flags shape them, and name no render of their own.
      const comment = opts.comment != null
      const render =
        !comment && (Boolean(opts.render) ||
        (!sound && !video && !clip &&
          (opts.frame != null || (opts.slide != null && !post) || opts.slideIndex != null ||
            (!asksPicture && !asksLevels && (opts.fromFrame != null || opts.toFrame != null)) || opts.width != null || opts.region != null ||
            opts.frames != null || opts.perSecond != null || opts.layout != null || opts.count != null ||
            (!asksLevels && (opts.tracks != null || opts.clips != null)))))
      if (opts.layout != null && opts.layout !== 'frames' && opts.layout !== 'sheets') {
        throw new CliError("--layout takes 'frames' or 'sheets'.", EXIT.USAGE)
      }
      if (opts.detector != null && opts.detector !== 'pointer' && opts.detector !== 'face') {
        throw new CliError("--detector takes 'pointer' or 'face'.", EXIT.USAGE)
      }
      const reading = opts.renderId != null
      const renders = render || sound || video || reading || comment
      // --save needs an image; imply --capture only when nothing else produces one.
      const capture = Boolean(opts.capture) || (Boolean(opts.save) && !renders && !clip)
      const result = await client.view({
        projectId: opts.project as string | undefined,
        capture,
        // A render read by its id is a render too; the request names which.
        render: (render && !reading) || undefined,
        frame: opts.frame as number | undefined,
        slideId: post ? undefined : (opts.slide as string | undefined),
        slideIndex: opts.slideIndex as number | undefined,
        frames: opts.frames as number[] | undefined,
        fromFrame: opts.fromFrame as number | undefined,
        toFrame: opts.toFrame as number | undefined,
        count: opts.count as number | undefined,
        perSecond: opts.perSecond as number | undefined,
        layout: opts.layout as 'frames' | 'sheets' | undefined,
        sound: sound || undefined,
        video: video || undefined,
        commentId: opts.comment as string | undefined,
        renderId: opts.renderId as string | undefined,
        page: opts.page as number | undefined,
        wait: opts.wait as number | undefined,
        width: opts.width as number | undefined,
        region: opts.region as CompositionRegion | undefined,
        assetId: opts.asset as string | undefined,
        mediaUrl: opts.mediaUrl as string | undefined,
        contentId: opts.contentId as string | undefined,
        slide: postSlide,
        fromSec: opts.fromSec as number | undefined,
        toSec: opts.toSec as number | undefined,
        atSec: opts.atSec as number[] | undefined,
        live: Boolean(opts.live) || undefined,
        placement: opts.placement as 'device' | 'cloud' | undefined,
        maxCredits: opts.maxCredits as number | undefined,
        trackIds: opts.tracks as string[] | undefined,
        clipIds: opts.clips as string[] | undefined,
        find: opts.find as string | undefined,
        where: Boolean(opts.where) || undefined,
        picture: Boolean(opts.picture) || undefined,
        levels: asksLevels || undefined,
        detector: opts.detector as ViewDetector | undefined,
        track: opts.track as ViewTrackInput | undefined,
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
      })

      const rendered = record(result.rendered)
      const failure = describeRenderFailure(rendered, CLI_CLOUD_AGAIN) ?? describeRenderFailure(record(result.renderedSound), CLI_CLOUD_AGAIN)
      let savedCount = 0
      if (opts.save) {
        const images = viewImages(result)
        if (images.length > 1) {
          images.forEach((buf, i) => {
            writeFileSync(numberedPath(opts.save as string, i + 1), buf)
            savedCount++
          })
        } else if (images.length === 1) {
          writeFileSync(opts.save as string, images[0] as Buffer)
          savedCount = 1
        } else if (renders && rendered?.status === 'pending') {
          // Still rendering: the summary says how to read it, and there is nothing to save yet.
        } else if (renders && failure && !comment) {
          // The render was asked for and said why it has no image: that is the answer, not a missing snapshot.
          throw new CliError(failure, EXIT.GENERAL)
        } else if (clip) {
          // A source with no keyframes and no sound picture: the summary says why, and there is nothing to save.
        } else {
          const url = typeof result.live?.context?.snapshotUrl === 'string' ? result.live.context.snapshotUrl : null
          if (!url) throw new CliError('No image available for the current context (try --render or --capture).', EXIT.USAGE)
          const res = await fetch(url)
          if (!res.ok) throw new CliError(`Failed to download snapshot (HTTP ${res.status}).`, EXIT.GENERAL)
          writeFileSync(opts.save as string, Buffer.from(await res.arrayBuffer()))
          savedCount = 1
        }
      }

      emit(result, ctx, () => viewSummary(result, { count: savedCount, path: String(opts.save) }))
    })
}
