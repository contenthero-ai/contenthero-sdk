/**
 * `contenthero transcribe [audioUrl]` - speech-to-text, from one source:
 *
 * - an audio URL: synchronous, and saved as a studio output referenceable by its outputId (see
 *   `contenthero media`). Metered by the length heard, and `--cost` prices it first from the file's own length; only
 *   a user on their own ElevenLabs key is charged nothing.
 * - a public video page (`--video-url`: YouTube, Instagram, TikTok, X), read from its captions or audio. Priced flat by
 *   where the words come from and free once held; `--cost` prices it first.
 * - a tracked post (`--content-id`), read from its captions with no download. With `--word-timed`, or `--slide` for a
 *   carousel's video, the video `content analyze --kind video` downloaded is transcribed word by word. `--cost` prices
 *   it first. A long video runs past one request: this waits by asking again with the same post, which is charged
 *   once, and exits 4 when it is still running at the end of the wait.
 */

import type { Command } from 'commander'
import { describeTranscribeCost, describeLinkTranscription, describeTranscriptionState, transcriptionSource, type LinkTranscription, type TranscribeCostEstimate, type Transcription } from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { costRows, displayId, emit, keyValues, linkRow } from '../output.js'
import { CliError, EXIT } from '../errors.js'
import { toInt } from '../args.js'

/** How long to follow a post's transcription by default, in seconds. Each ask itself waits on the server. */
const TRANSCRIBE_TIMEOUT_SEC = 600

export function registerTranscribe(program: Command): void {
  program
    .command('transcribe')
    .description("Transcribe speech to text: an audio URL, a public video page with --video-url, or a tracked post with --content-id (spends credits; price it first with --cost)")
    .argument('[audioUrl]', 'public URL of the audio to transcribe (or name a video page with --video-url, or a post with --content-id)')
    .option('--video-url <url>', 'link to a public video page (YouTube, Instagram, TikTok, X) whose spoken words to transcribe')
    .option('--content-id <id>', "the tracked post whose video's words to read: its id or short id, its link, or the platform's own id for it")
    .option('--word-timed', "time each word, from the post's downloaded video (content analyze --kind video) instead of its captions (with --content-id)")
    .option('--slide <n>', "which video of a carousel post, by the 0-based slide content analyze reports (with --content-id)", toInt)
    .option('--cost', 'show what transcribing costs instead of transcribing (nothing runs, nothing is charged)')
    .option('--language <code>', 'ISO language hint for an audio file (auto-detected when omitted)')
    .option('--diarize', 'label each speaker (diarization), for an audio file')
    .option('--no-wait', "return at once while a post's transcription is still running")
    .option('--timeout <sec>', `how long to follow a post's transcription (default ${TRANSCRIBE_TIMEOUT_SEC})`, toInt)
    .action(async (audioUrl: string | undefined, opts: Record<string, unknown>, command: Command) => {
      const contentId = (opts.contentId as string | undefined)?.trim()
      const videoUrl = (opts.videoUrl as string | undefined)?.trim()
      if ([audioUrl, videoUrl, contentId].filter(Boolean).length !== 1) {
        throw new CliError('Pass exactly one source: an audio URL, --video-url for a public video page, or --content-id for a tracked post.', EXIT.USAGE)
      }
      if (!contentId && opts.slide !== undefined) throw new CliError("--slide picks a carousel post's video: name the post with --content-id.", EXIT.USAGE)
      if (!contentId && opts.wordTimed) throw new CliError("--word-timed times a tracked post's video: name the post with --content-id.", EXIT.USAGE)
      if (!audioUrl && (opts.language !== undefined || opts.diarize)) {
        throw new CliError("--language and --diarize apply to an audio file; a post's or a video page's language is detected from its speech.", EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)

      if (videoUrl) {
        if (opts.cost) {
          emit(await client.estimateTranscribeCost({ videoUrl }), ctx, (e: TranscribeCostEstimate) => describeTranscribeCost(e))
          return
        }
        emit(await client.transcribe({ videoUrl }), ctx, (t: LinkTranscription) => describeLinkTranscription(t))
        return
      }

      if (contentId) {
        const post = { contentId, ...(opts.slide !== undefined ? { slide: opts.slide as number } : {}), ...(opts.wordTimed ? { wordTimed: true } : {}) }
        if (opts.cost) {
          emit(await client.estimateTranscribeCost(post), ctx, (e: TranscribeCostEstimate) => describeTranscribeCost(e))
          return
        }
        // Asking again with the same post follows a running transcription, free; the server waits on each ask.
        const deadline = Date.now() + ((opts.timeout as number | undefined) ?? TRANSCRIBE_TIMEOUT_SEC) * 1000
        let t = await client.transcribe(post)
        while (opts.wait !== false && t.status === 'running' && Date.now() < deadline) t = await client.transcribe(post)
        emit(t, ctx, transcriptionHuman)
        if (t.status === 'running' && opts.wait !== false) process.exitCode = EXIT.TIMEOUT
        if (t.status === 'failed') process.exitCode = EXIT.GENERAL
        return
      }

      if (opts.cost) {
        emit(await client.estimateTranscribeCost({ audioUrl: audioUrl as string }), ctx, (e: TranscribeCostEstimate) => describeTranscribeCost(e))
        return
      }
      const t = await client.transcribe({
        audioUrl: audioUrl as string,
        languageCode: opts.language as string | undefined,
        diarize: opts.diarize === true,
      })
      emit(t, ctx, transcriptionHuman)
    })
}

/** A transcription under --human: the transcript with its source and cost, or where it stands and how to follow it. */
export function transcriptionHuman(t: Transcription): string {
  const post = transcriptionSource(t)
  const state = describeTranscriptionState(t)
  if (t.status === 'running') {
    const again = `contenthero transcribe --content-id ${t.shortId ?? t.contentId}${t.slide !== undefined ? ` --slide ${t.slide}` : t.wordTimed ? ' --word-timed' : ''}`
    return keyValues([['Status', `${state} Run \`${again}\` again to follow it${t.wordTimed === false ? '. It is charged once.' : ', which is free.'}`], ...costRows(t.charge)])
  }
  if (t.status === 'failed') return keyValues([['Status', state ?? t.error], ...costRows(t.charge)])
  return keyValues([
    ...(t.outputId ? [['Output id', displayId({ id: t.outputId, shortId: t.shortId })] as [string, string]] : []),
    ...(post ? [['Post', post] as [string, string]] : []),
    ...linkRow(t),
    ...(t.language ? [['Language', t.language] as [string, string]] : []),
    ['Words', t.wordCount],
    ...(t.durationSeconds != null ? [['Duration (s)', t.durationSeconds] as [string, number]] : []),
    ...costRows(t.charge),
    ['Transcript', post && t.wordCount === 0 ? 'No speech was heard.' : t.transcript],
    ...(post && t.slide === undefined ? [[t.wordTimed === false ? 'Read it timed' : 'Read it word-timed', `contenthero content get ${t.shortId ?? t.contentId} --transcript segments`] as [string, string]] : []),
  ])
}
