/**
 * `contenthero media` - the account's studio outputs ("creations").
 *   media list [--source --collection --query --orientation --type --origin --status --limit --cursor --small-copies]   media you can place; stock with --source stock
 *   media search <query> [--kinds --limit --cursor --small-copies]         semantic search of the editable library
 *   media get <id>                                          one item, with its outputs
 *   media update <id> [--name --description --tags]         rename, describe or tag a media item
 *   media zoom <idOrUrl> <x,y,width,height>                 a region of an image, cut from the original at its own detail
 *
 * Spans creations, reference sheets, and looks; filter with --origin. Every item is named by its media id: the short
 * id, plus "-N" for output N of a generation with several, exactly as these commands print it.
 */

import { writeFile, mkdir } from 'node:fs/promises'
import type { Command } from 'commander'
import {
  LIST_SORTS,
  MEDIA_LIST_SOURCES,
  MEDIA_LIST_TYPES,
  MEDIA_STOCK_COLLECTIONS,
  MEDIA_STOCK_ORIENTATIONS,
  describeComputerFile, describeAudioFacts,
  describeEmptyReason,
  describeFileSize,
  describeReferences,
  type MediaBatchItem,
  type MediaItem,
  type MediaKind,
  type MediaListSource,
  type MediaListType,
  type MediaStockCollection,
  type MediaStockOrientation,
  type MediaSort,
  type MediaSource,
  type MediaListResult,
  type SearchMediaPage,
  type SortOrder,
  type TagMatch,
  TAG_MATCHES,
} from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { costRows, emit, keyValues, table, linkRow, displayId, withMore, clip } from '../output.js'
import { CliError, EXIT } from '../errors.js'
import { toList, withPageFlags, withSortFlags } from '../args.js'
import { saveFiles } from '../save-files.js'

/** Split a `data:<mime>;base64,<data>` URL into a Buffer. Returns null on any non-data-URL. */
function bufferFromDataUrl(dataUrl: string): Buffer | null {
  const m = /^data:[^;]+;base64,(.+)$/s.exec(dataUrl)
  const b64 = m?.[1]
  return b64 ? Buffer.from(b64, 'base64') : null
}

const ORIGINS = ['creation', 'sheet', 'look'] as const
type Origin = (typeof ORIGINS)[number]
// `list` reads the library's files, all or one partition (`MEDIA_LIST_SOURCES`); a single-item `get` names its library.
const GET_SOURCES: MediaSource[] = ['creations', 'uploads', 'stock']
const SEARCH_KINDS: MediaKind[] = ['image', 'video', 'audio']

function tagMatchOf(value: unknown): TagMatch | undefined {
  if (value !== undefined && !(TAG_MATCHES as readonly unknown[]).includes(value)) {
    throw new CliError(`Invalid --tag-match "${value}". Expected one of: ${TAG_MATCHES.join(', ')}.`, EXIT.USAGE)
  }
  return value as TagMatch | undefined
}

export function registerMedia(program: Command): void {
  const media = program.command('media').description("Browse the account's studio outputs")

  withSortFlags(withPageFlags(
    media
      .command('list')
      .description("List media you can place: the account's files (every file, or one part of the library), or with --source stock the stock catalog, which comes back in its own order and does not take the library's filters or sort")
      .option('--source <source>', `which media to read: ${MEDIA_LIST_SOURCES.join(', ')} (default all; stock is the stock catalog and computer the folders shared with agents on your computer, neither part of all)`)
      .option('--folder <ref>', "computer only: the ref of a listed folder, to read what is inside it; with neither --folder nor --path, the folders you shared are listed")
      .option('--path <path>', "computer only: a folder on your computer by path (~ is your home folder); the app asks you the first time it is not one you allowed. Not with --folder")
      .option('--computer <name>', 'computer only: which computer, when more than one has the app open')
      .option('--collection <collection>', "Stock only, and required with it. Which part of the stock catalog to read: 'photos', 'videos', 'gifs', 'stickers' or 'sounds'.")
      .option('--query <query>', "Stock only. Describe what to find. Omit it to read the collection's featured items.")
      .option('--orientation <orientation>', "Stock photos and videos only. Narrow the results to one shape: 'landscape', 'portrait' or 'square'. Omit it to read every shape.")
      .option('--type <types>', `filter by media type (comma-separated): ${MEDIA_LIST_TYPES.join(', ')}`, toList)
      .option('--origin <origin>', `creations only: filter by what the generation is: ${ORIGINS.join(', ')}`)
      .option('--favorite', 'only favorited files')
      .option('--archived', 'only archived files')
      .option('--tags <names>', 'only files carrying these media tags (comma-separated names, from tag list --context media)', toList)
      .option('--tag-match <match>', `with --tags: ${TAG_MATCHES.join(' or ')} of them (default any)`),
  ), LIST_SORTS.media)
    .option('--small-copies', 'give each image its small copy, where the library keeps one: for drawing images small, never for downloading, delivering or showing large')
    .action(async (opts: Record<string, unknown>, command: Command) => {
      if (opts.source && !(MEDIA_LIST_SOURCES as readonly string[]).includes(opts.source as string)) {
        throw new CliError(
          `Invalid --source "${opts.source}". Expected one of: ${MEDIA_LIST_SOURCES.join(', ')}.`,
          EXIT.USAGE,
        )
      }
      if (opts.collection && !(MEDIA_STOCK_COLLECTIONS as readonly string[]).includes(opts.collection as string)) {
        throw new CliError(
          `Invalid --collection "${opts.collection}". Expected one of: ${MEDIA_STOCK_COLLECTIONS.join(', ')}.`,
          EXIT.USAGE,
        )
      }
      if (opts.orientation && !(MEDIA_STOCK_ORIENTATIONS as readonly string[]).includes(opts.orientation as string)) {
        throw new CliError(
          `Invalid --orientation "${opts.orientation}". Expected one of: ${MEDIA_STOCK_ORIENTATIONS.join(', ')}.`,
          EXIT.USAGE,
        )
      }
      for (const t of (opts.type as string[] | undefined) ?? []) {
        if (!(MEDIA_LIST_TYPES as readonly string[]).includes(t)) {
          throw new CliError(`Invalid --type "${t}". Expected: ${MEDIA_LIST_TYPES.join(', ')}.`, EXIT.USAGE)
        }
      }
      if (opts.origin && !ORIGINS.includes(opts.origin as Origin)) {
        throw new CliError(
          `Invalid --origin "${opts.origin}". Expected one of: ${ORIGINS.join(', ')}.`,
          EXIT.USAGE,
        )
      }
      const { client, ctx } = makeClient(command)
      const page = await client.listMedia({
        source: opts.source as MediaListSource | undefined,
        collection: opts.collection as MediaStockCollection | undefined,
        query: opts.query as string | undefined,
        orientation: opts.orientation as MediaStockOrientation | undefined,
        contentType: opts.type as MediaListType[] | undefined,
        origin: opts.origin as Origin | undefined,
        sort: opts.sort as MediaSort | undefined,
        order: opts.order as SortOrder | undefined,
        favorited: opts.favorite ? true : undefined,
        archived: opts.archived ? true : undefined,
        tags: opts.tags as string[] | undefined,
        tagMatch: tagMatchOf(opts.tagMatch),
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
        folder: opts.folder as string | undefined,
        path: opts.path as string | undefined,
        computer: opts.computer as string | undefined,
        smallCopies: opts.smallCopies ? true : undefined,
      })
      // One row per file, each named by its own media id.
      emit(page, ctx, (p: MediaListResult) => {
        // A computer page names what the user shared: name, size and date, and the ref that opens or adds each entry.
        if (p.computerItems) {
          return withMore(
            table(
              ['KIND', 'NAME', 'SIZE', 'MODIFIED', 'REF'],
              p.computerItems.map((e) => [e.kind === 'folder' ? 'folder' : (e.mediaKind ?? 'file'), clip(e.name, 48), e.sizeBytes != null ? describeFileSize(e.sizeBytes) : '', e.modifiedAt, e.ref]),
            ),
            p.nextCursor,
          )
        }
        // A stock page shows what the item is and who it is credited to; the library's columns do not apply to it.
        if (p.media.length && p.media.every((m) => m.source === 'stock')) {
          return withMore(
            table(
              ['ID', 'KIND', 'COLLECTION', 'NAME', 'CREDIT'],
              p.media.map((m) => [
                m.mediaId,
                m.kind ?? '',
                m.collection ?? '',
                clip(m.name, 48),
                clip(m.license?.attribution ?? (m.creator ? `by ${m.creator}` : m.providerLabel ?? ''), 48),
              ]),
            ),
            p.nextCursor,
          )
        }
        return withMore(
          table(
            ['ID', 'FAV', 'KIND', 'SOURCE', 'ORIGIN', 'NAME/MODEL', 'SIZE', 'DESCRIPTION', 'PROMPT'],
            p.media.map((m) => [
              m.mediaId,
              m.isFavorited ? '★' : '',
              m.kind ?? '',
              m.source,
              m.origin ?? '',
              `${m.onComputer?.state === 'missing' ? 'MISSING ' : ''}${clip(m.name ?? m.fileName ?? m.model, 48)}`,
              m.sizeBytes != null ? describeFileSize(m.sizeBytes) : '',
              clip(m.description, 48),
              clip(m.prompt, 48),
            ]),
          ),
          p.nextCursor,
        )
      })
    })

  withPageFlags(
    media
      .command('search')
      .description('Semantically search your library (creations, uploads, stock, brand) by describing the content')
      .argument('<query>', 'natural-language description of the media to find')
      .option('--kinds <kinds>', `restrict to media kinds (comma-separated): ${SEARCH_KINDS.join(', ')}`, toList)
      .option('--tags <names>', 'only media carrying these media tags (comma-separated names, from tag list --context media)', toList)
      .option('--tag-match <match>', `with --tags: ${TAG_MATCHES.join(' or ')} of them (default any)`),
  )
    .option('--small-copies', 'give each image its small copy, where the library keeps one: for drawing images small, never for downloading, delivering or showing large')
    .action(async (query: string, opts: Record<string, unknown>, command: Command) => {
      const kinds = opts.kinds as string[] | undefined
      if (kinds) {
        for (const k of kinds) {
          if (!SEARCH_KINDS.includes(k as MediaKind)) {
            throw new CliError(`Invalid --kinds value "${k}". Expected: ${SEARCH_KINDS.join(', ')}.`, EXIT.USAGE)
          }
        }
      }
      const { client, ctx } = makeClient(command)
      const page = await client.searchMedia(query, {
        kinds: kinds as MediaKind[] | undefined,
        tags: opts.tags as string[] | undefined,
        tagMatch: tagMatchOf(opts.tagMatch),
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
        smallCopies: opts.smallCopies ? true : undefined,
      })
      emit(page, ctx, (p: SearchMediaPage) =>
        withMore(
          table(
            ['ID', 'KIND', 'REL', 'SCENES', 'DESCRIPTION', 'SUMMARY'],
            p.results.map((r) => [
              r.mediaId ?? '',
              r.kind ?? '',
              `${Math.round(r.relevance * 100)}%`,
              r.scenes.length
                ? r.scenes.map((s) => `${(s.startMs / 1000).toFixed(0)}-${(s.endMs / 1000).toFixed(0)}s`).join(' ')
                : '',
              clip(r.description, 48),
              clip(r.summary, 48),
            ]),
          ),
          p.nextCursor,
        ) + (p.emptyReason ? `\n\n${describeEmptyReason(p.emptyReason).join('\n')}` : ''),
      )
    })

  media
    .command('update')
    .description("Rename, describe or tag a media item. --name renames any stored file, generated outputs included; --description describes one that is not a generated output (empty clears it); neither on a stock item. --tags sets any item's whole set of tags (empty removes them all)")
    .argument('<id>', 'media id, as `media list` prints it')
    .option('--name <name>', 'the new name for the file')
    .option('--description <text>', 'a description of the file')
    .option('--tags <names>', "the item's whole set of tags (comma-separated names, from tag list --context media); an empty value removes them all", toList)
    .action(async (id: string, opts: Record<string, unknown>, command: Command) => {
      if (opts.name === undefined && opts.description === undefined && opts.tags === undefined) {
        throw new CliError('Pass --name, --description or --tags.', EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)
      const item = await client.updateMedia(id, {
        name: opts.name as string | undefined,
        description: opts.description as string | undefined,
        tags: opts.tags as string[] | undefined,
      })
      emit(item, ctx, (m: MediaItem) =>
        keyValues([['Id', m.mediaId], ['Name', m.name ?? ''], ['Description', m.description ?? ''], ['Tags', m.tags.join(', ')]]),
      )
    })

  media
    .command('get')
    .description('Get one media item by id (studio output, or an upload/stock item with --source)')
    .argument('<id>', 'media id (a1B2c3D4, or a1B2c3D4-2 for one output of several)')
    .option('--source <source>', `which library the id belongs to: ${GET_SOURCES.join(', ')} (default creations)`)
    .option(
      '--save <dir>',
      'download each output to <dir> (materialize the bytes for local viewing or re-ingestion)',
    )
    .action(async (id: string, opts: Record<string, unknown>, command: Command) => {
      if (opts.source && !GET_SOURCES.includes(opts.source as MediaSource)) {
        throw new CliError(
          `Invalid --source "${opts.source}". Expected one of: ${GET_SOURCES.join(', ')}.`,
          EXIT.USAGE,
        )
      }
      const { client, ctx } = makeClient(command)
      const item = await client.getMedia(id, { source: opts.source as MediaSource | undefined })

      // --save materializes bytes to disk: the CLI's vision affordance. A terminal
      // cannot carry a model image block, so we hand back real files any consumer
      // (a human, a script, or an LLM harness re-reading them) can pick up.
      const saved: string[] = []
      if (opts.save) {
        const dir = String(opts.save)
        await mkdir(dir, { recursive: true })
        const files = item.variations.flatMap((v) => (v.url ? [{ mediaId: v.mediaId, name: v.mediaId, url: v.url }] : []))
        if (files.length) saved.push(...(await saveFiles(files, dir)).map((f) => f.path))
      }

      emit(item, ctx, (m: MediaItem) => {
        const head = keyValues([
          ['Id', m.mediaId], ...linkRow(m),
          ['Kind', m.kind ?? ''],
          ['Origin', m.origin ?? ''],
          ['Model', m.model ?? ''],
          ['Status', m.status ?? ''],
          ...(m.onComputer ? [['File', describeComputerFile(m.onComputer)!] as [string, string]] : []),
          ...(m.prompt ? [['Prompt', clip(m.prompt, 80)] as [string, string]] : []),
          ...costRows(m.charge),
        ])
        const variations = table(
          ['MEDIA ID', 'STATUS', 'FAV', 'ARCH', 'SIZE', 'URL'],
          m.variations.map((v) => [
            v.mediaId,
            v.status,
            v.isFavorited ? 'yes' : '',
            v.isArchived ? 'yes' : '',
            // Dimensions, and the ARTWORK's size when it is smaller than the file. A caller placing this
            // asset needs the artwork box to get the aspect right and to align by the visible edge; the
            // MCP reports the same, so neither surface knows more than the other.
            v.geometry
              ? v.geometry.content &&
                (v.geometry.content.width < v.geometry.width || v.geometry.content.height < v.geometry.height)
                ? `${v.geometry.width}x${v.geometry.height} (art ${v.geometry.content.width}x${v.geometry.content.height} @${v.geometry.content.x},${v.geometry.content.y})`
                : `${v.geometry.width}x${v.geometry.height}`
              : '',
            v.url ?? '',
          ]),
        )
        // An audio item's recorded facts, in the SDK's one wording (the bitrate is labeled as derived).
        const audioRows = m.variations.flatMap((v) => {
          const facts = describeAudioFacts(v.audio)
          return facts ? [`  ${v.mediaId}: ${facts}`] : []
        })
        const audioBlock = audioRows.length ? `\n\nAudio:\n${audioRows.join('\n')}` : ''
        const savedBlock = saved.length
          ? `\n\nSaved ${saved.length} file(s):\n${saved.map((s) => `  ${s}`).join('\n')}`
          : ''
        // What it was made FROM, in the words the MCP and Studio use.
        const refs = describeReferences(m.references)
        const madeFrom = refs.length ? `\n\nMade from:\n${refs.map((r) => `  ${r}`).join('\n')}` : ''
        return `${head}\n\n${variations}${audioBlock}${madeFrom}${savedBlock}`
      })
    })

  media
    .command('zoom')
    .description("Cut a region from an image's original and get it at its own detail (never enlarged)")
    .argument('<idOrUrl>', 'a media id (a1B2c3D4-2) OR a media URL on our storage')
    .argument('<region>', "x,y,width,height in the file's own pixels (clamped to the file)")
    .option('--save <file>', 'write the cut to <file> (webp)')
    .action(async (idOrUrl: string, regionArg: string, opts: Record<string, unknown>, command: Command) => {
      const [x, y, width, height] = regionArg.split(',').map((v) => Number(v.trim()))
      if (![x, y, width, height].every((v) => Number.isFinite(v)) || !(width! > 0) || !(height! > 0)) {
        throw new CliError(`Invalid region "${regionArg}". Expected x,y,width,height with a positive width and height.`, EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)
      const base = /^https?:\/\//.test(idOrUrl) ? { url: idOrUrl } : { mediaId: idOrUrl }
      const result = await client.getMediaBatch([{ ...base, region: { x: x!, y: y!, width: width!, height: height! } } as MediaBatchItem])
      const first = result.items[0]
      let saved: string | null = null
      const cut = first?.crop?.dataUrl ? bufferFromDataUrl(first.crop.dataUrl) : null
      if (opts.save && cut) {
        saved = String(opts.save)
        await writeFile(saved, cut)
      }
      emit(result, ctx, () => {
        if (!first?.ok) return `Could not resolve the media: ${first?.error ?? 'unknown error'}`
        if (!first.crop) return `No region was cut: ${first.cropError ?? 'unknown reason'}`
        const c = first.crop
        return keyValues([
          ['Region', `${c.region.width}x${c.region.height} at (${c.region.x}, ${c.region.y})`],
          ['Size', `${c.width}x${c.height} (${c.pixelsPerSourcePixel} px per file px)`],
          ...(saved ? [['Saved', saved] as [string, string]] : []),
        ])
      })
    })
}
