/**
 * `contenthero export` - render a project into a file (the MCP's `export`), the counterpart of `contenthero import`.
 *
 *   export <projectId> [--format mp4|png|jpg|pdf|pptx] [--resolution <r>] [--slides <id,id>] [--frame <n>] [--no-watermark] [--loudness <lufs|off>] [--wait]
 *   export get <exportId>                                        one export: its file, state and details (requires editor:read)
 *   export delete <exportId> --yes                               PERMANENTLY delete one export (requires editor:write)
 *   export list <projectId> [--limit] [--cursor]                 its exports, newest first (requires editor:read)
 */
import type { Command } from 'commander'
import {
  describeExportShareLink,
  pendingJob,
  withCodeWarnings,
  withExportLoudness,
  type ExportJob,
  type ExportQuote,
  type ExportListResult,
  type Loudness,
} from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, statusCommand, table, withMore } from '../output.js'
import { CliError, EXIT } from '../errors.js'
import { toInt, toList, toLoudness, toPlacement, withPageFlags } from '../args.js'

export function registerExport(program: Command): void {
  const exportCommand = program
    .command('export')
    .description('Export a project to a file: video, stills, documents, and for an editor project its sound, subtitles and transcript (`contenthero schema get export` lists every format) (requires editor:write)')
    .argument('<projectId>', 'the project id')
    .option('--format <format>', 'a format `contenthero schema get export` lists (default mp4)')
    .option('--resolution <res>', 'output resolution for ANY format: 480p|720p|1080p|2k|4k. Defaults 720p for an editor mp4, the project native size for a still. 1080p+ is plan-gated')
    .option('--quality <q>', 'mp4 quality: low|recommended|high')
    .option('--slides <ids>', 'canvas only, every format: comma-separated ids of the slides to export, as `projects get` returns them; a hidden slide is exported only when named (default every visible slide)', toList)
    .option('--frame <n>', 'editor still (png/jpg) only: timeline frame to render (default 0)', toInt)
    .option('--no-watermark', 'remove the watermark (plan-gated)')
    .option('--loudness <lufs|off>', "video and sound only: this export's loudness, a target in LUFS or off, in place of the project's own (default the project's)", toLoudness)
    .option('--link', 'video and sound rendered on your computer are saved there and not uploaded; this uploads the file and gives a download URL')
    .option('--save-to <folder>', "video and sound only: a folder on the user's computer to save the file in ('default' for the one last used, else Downloads)")
    .option('--placement <where>', "video, sound, picture and document exports only: where it renders, device (the user's own computer, free, the default) or cloud (spends credits; name it only after the user agrees). A computer that cannot take it fails at once with the reason and the cloud's cost", toPlacement)
    .option('--get-cost', 'video, sound, picture and document exports only: run nothing and print what the export would cost on the computer (free) and in the cloud (credits)')
    .option('--max-chars-per-line <n>', 'subtitles only: longest line, 20 to 80 characters (default 42)', toInt)
    .option('--max-lines-per-card <n>', 'subtitles only: lines per card, 1 to 4 (default 2)', toInt)
    .option('--show-speakers', 'subtitles only: name who speaks, when there is more than one speaker')
    .option('--timecodes', 'transcripts only: start each paragraph with its timecode')
    .option('--wait', 'poll until the export finishes and print the URL')
    .option('--timeout <ms>', 'max wait when --wait (default 600000)', toInt)
    .action(async (projectId: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const input = {
        format: opts.format as string | undefined,
        resolution: opts.resolution as string | undefined,
        quality: opts.quality as string | undefined,
        ...(opts.slides !== undefined ? { slides: opts.slides as string[] } : {}),
        ...(opts.frame !== undefined ? { frame: opts.frame as number } : {}),
        ...(opts.maxCharsPerLine !== undefined ? { maxCharsPerLine: opts.maxCharsPerLine as number } : {}),
        ...(opts.maxLinesPerCard !== undefined ? { maxLinesPerCard: opts.maxLinesPerCard as number } : {}),
        ...(opts.showSpeakers ? { showSpeakers: true } : {}),
        ...(opts.timecodes ? { timecodes: true } : {}),
        // commander sets opts.watermark=false when --no-watermark is passed; leave undefined otherwise.
        ...(opts.watermark === false ? { watermark: false } : {}),
        ...(opts.loudness !== undefined ? { loudness: opts.loudness as Loudness } : {}),
        ...(opts.placement !== undefined ? { placement: opts.placement as 'device' | 'cloud' } : {}),
        ...(opts.link ? { link: true } : {}),
        ...(opts.saveTo !== undefined ? { saveTo: opts.saveTo as string } : {}),
      }
      if (opts.get_cost || opts.getCost) {
        const quote = await client.getExportCost(projectId, input)
        emit(quote, ctx, () => exportQuoteHuman(quote))
        return
      }
      let job: ExportJobView
      try {
        job = opts.wait
          ? await client.exportProjectAndWait(projectId, input, { timeoutMs: (opts.timeout as number | undefined) ?? 600000 })
          : await client.startExport(projectId, input)
      } catch (err) {
        // Still running when the wait ended, or a status read failed: the export is not lost, so name it and how to wait,
        // and exit TIMEOUT.
        const pending = pendingJob(err)
        if (!pending) throw err
        job = { exportId: pending.outputId, shortId: pending.shortId, appUrl: pending.appUrl, status: 'rendering' }
        process.exitCode = EXIT.TIMEOUT
      }
      emit(job, ctx, () => exportHuman(job))
    })

  /*
    `export <projectId>` runs the export, and `export get` / `export list` are its subcommands
    (get_export and list_exports). Commander dispatches to a subcommand when the first operand names one, and
    otherwise runs the export with it as the project id.
  */
  exportCommand
    .command('get')
    .description('Read one export by id: its file, state and details; wait for one with `contenthero status --kind export` (requires editor:read)')
    .argument('<exportId>', 'the export id')
    .action(async (exportId: string, _opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const job = await client.getExport(exportId)
      emit(job, ctx, () => exportHuman(job))
    })

  exportCommand
    .command('delete')
    .description('PERMANENTLY delete one export and its file, irreversible; the project is unchanged (requires editor:write)')
    .argument('<exportId>', 'the export id')
    .option('--yes', 'confirm the irreversible permanent delete')
    .action(async (exportId: string, opts: Record<string, unknown>, command: Command) => {
      if (!opts.yes) {
        throw new CliError('Permanent delete is irreversible: the export file is removed and its share page stops working. Re-run with --yes to confirm.', EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)
      await client.deleteExport(exportId)
      emit({ success: true, exportId }, ctx, () => `Permanently deleted export ${exportId}.`)
    })

  withPageFlags(
    exportCommand
      .command('list')
      .description("List a project's exports, newest first: finished ones with their download and share page, running ones with their status (requires editor:read)")
      .argument('<projectId>', 'the project id'),
  ).action(async (projectId: string, opts: Record<string, unknown>, command: Command) => {
    const { client, ctx } = makeClient(command)
    const page = await client.listExports(projectId, { limit: opts.limit as number | undefined, cursor: opts.cursor as string | undefined })
    emit(page, ctx, (p: ExportListResult) =>
      p.exports.length === 0
        ? 'No exports.'
        : withMore(
            table(
              ['ID', 'CREATED', 'TYPE', 'STATUS', 'TITLE', 'SHARE PAGE OR SAVED FILE'],
              p.exports.map((e) => [e.shortId || e.exportId, e.createdAt, e.exportType ?? '', e.status, e.title ?? '', e.savedPath ? savedPlace(e) : (e.shareUrl ?? '')]),
            ),
            p.nextCursor,
          ),
    )
  })
}

/** An export as the CLI names it, from a start, a wait or a read: all an ended wait knows is what the start returned. */
export type ExportJobView = Omit<ExportJob, 'shortId' | 'appUrl'> & { shortId?: string | null; appUrl?: string | null }

/**
 * One export for a person, the same from `export` and `export get`: its id and link, then its file
 * and share page once finished, its progress and how to wait while it runs, or why it failed.
 */
export function exportQuoteHuman(quote: ExportQuote): string {
  const device = quote.device.blocked ? `cannot take it now (${quote.device.blocked.message})` : `free, about ${quote.device.estimatedSeconds} s`
  return `On the user's computer: ${device}.\nIn the cloud: ${quote.cloud.credits} credits, about ${quote.cloud.estimatedSeconds} s.`
}

/** Where an export saved on the user's computer is. */
const savedPlace = (e: { savedPath?: string; computer?: string }): string => `${e.savedPath}${e.computer ? ` on ${e.computer}` : ''}`

export function exportHuman(job: ExportJobView): string {
  const head = `Export ${job.shortId || job.exportId}${job.appUrl ? ` (${job.appUrl})` : ''}`
  if (job.status === 'completed') {
    const share = describeExportShareLink(job.shareUrl)
    return withCodeWarnings(withExportLoudness(`${head} completed: ${job.savedPath ? `saved at ${savedPlace(job)}` : (job.outputUrl ?? 'it has no download link')}${share ? `\n${share}` : ''}`, job.loudness), job.warnings)
  }
  if (job.status === 'failed') {
    const cloud = job.blocked?.cloud ? ` In the cloud it would cost ${job.blocked.cloud.credits} credits, about ${job.blocked.cloud.estimatedSeconds} s. Ask the user, then export again with --placement cloud.` : ''
    return withCodeWarnings(`${head} failed: ${job.errorMessage ?? 'unknown error'}${cloud}`, job.warnings)
  }
  const progress = typeof job.progress === 'number' ? ` (${Math.round(job.progress * 100)}%${job.stage ? `, ${job.stage}` : ''})` : ''
  const wait = statusCommand([{ id: job.exportId, shortId: job.shortId, kind: 'export' }])
  return withCodeWarnings(`${head} is ${job.status}${progress}. Wait: ${wait}`, job.warnings)
}
