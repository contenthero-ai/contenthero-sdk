/**
 * `contenthero brand-kit` - brand kits (the brand identity documents).
 *   brand-kit list | get | create | extract | update
 *   brand-kit knowledge list | get | search | add | remove
 *
 * Reads are open; writes need brand:write. A kit's content is its sections, each one Markdown document,
 * written by key with `update --sections` (JSON). A section is archived with `archive brand_kit_section <id>`.
 */

import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import type { Command } from 'commander'
import type {
  BrandColor,
  BrandColorRole,
  BrandImportOutcome,
  BrandKit,
  BrandKitSectionsRead,
  BrandKitListResult,
  BrandKitSummaryRead,
  UploadedFont,
  BrandKnowledgeDetail,
  BrandKnowledgeItem,
  BrandKnowledgeListResult,
  BrandKnowledgeMatch,
  CreateBrandKitInput,
  JobEnqueueOutcome,
  UpdateBrandKitInput,
} from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { costRows, emit, keyValues, table, linkRow, displayId, statusCommand, withMore } from '../output.js'
import { CliError, EXIT } from '../errors.js'
import { compact } from '../generation.js'
import { collect, isClear, placementFrom, toInt, toJson, toList, withPageFlags, withPlacementFlags, profileRef } from '../args.js'

/**
 * Turn repeated `--logo` / `--asset` refs into the declarative media list the API takes.
 *
 * A ref is either a url or a generation token, told apart by PARSING the scheme rather than guessing: a
 * token is not a url and never will be, so `http(s):` is the whole test. An `outputId` entry tells the
 * server to copy that generation's bytes into the kit, which is how media gets in without a website to
 * extract from.
 *
 * The FIRST logo is the primary one (the kit's cover) because a list has to name one and position is the
 * only signal a flat flag carries. Anything richer (layout, color mode, moving primary without reordering)
 * is a JSON body through the API.
 */
function mediaRefs(refs: string[] | undefined, { primaryFirst }: { primaryFirst: boolean }): Array<Record<string, unknown>> | undefined {
  if (!refs || refs.length === 0) return undefined
  return refs.map((ref, i) => ({
    ...(/^https?:\/\//i.test(ref) ? { url: ref } : { outputId: ref }),
    // Only a logo can be primary; an asset has no cover to be.
    ...(primaryFirst && i === 0 ? { isPrimary: true } : {}),
  }))
}

/**
 * An account ref: a tracked account by any reference (id, short id, profile url, handle), or `platform:handle`.
 *
 * An id is sent as given and the server resolves it among your tracked accounts. A url carries its own platform, so it
 * needs no prefix. A bare handle cannot say whether it is instagram or youtube, which is why that form takes one.
 */
function accountRefs(refs: string[] | undefined) {
  if (!refs?.length) return undefined
  return refs.map((raw) => {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw)) return raw
    if (/^[0-9A-Za-z]{8}$/.test(raw)) return raw
    return profileRef(raw)
  })
}

/**
 * The brand identity options `create` and `update` share, declared ONCE for both.
 *
 * ⚠️ WHY SHARED. They used to be two hand-written option lists, and `create` fell behind: it lacked design
 * principles and both account lists, although the SDK's `CreateBrandKitInput` accepts every one of them, and its
 * handler even READ --brand-account for a flag it never registered. The MCP/CLI parity test in `packages/mcp` found
 * it. On `update` a list flag REPLACES the stored list, which is the one wording difference, so the mode carries it.
 *
 * The kit's CONTENT is not here: it is its sections, written with `--sections` (brand-kit-foundation-v1, Revision 7).
 * The flags that wrote the retired columns (--business-name, --primary-offer, --niche, --positioning, --audience,
 * --voice-profile, --content-strategy, --visual-style, --design-principle) are gone with them.
 */
function identityOptions(cmd: Command, mode: 'create' | 'update'): Command {
  const replaces = mode === 'update' ? '. REPLACES the list' : ''
  return cmd
    .option(
      '--brand-account <ref>',
      `the brand's own profile, linked to this kit as its brand side: a tracked account by any reference, or a profile url / platform:handle to ADD one. Repeatable${replaces}`,
      collect,
    )
    .option('--inspiration-account <ref>', `a competitor/creator profile: same forms as --brand-account. Repeatable${replaces}`, collect)
    .option('--logo <ref>', `a logo: a url, or a generation id to copy in (e.g. out9-2). Repeatable; the first is primary${replaces}`, collect)
    .option('--display-logo <ref>', 'the logo for compact places: one of the --logo refs; at most one per kit')
    .option('--asset <ref>', `a brand asset: a url, or a generation id to copy in. Repeatable${replaces}`, collect)
    .option(
      '--color <hex[:role[:name]]>',
      `a palette color, e.g. #1A2B3C:primary:Ocean, or #FFFFFF::Paper with no role. Role is primary, secondary, ` +
        `tertiary or accent, each held by one color. Repeatable${mode === 'update' ? `${replaces}; --color none clears it` : ''}`,
      collect,
    )
    .option('--title-font <family>', `the font family for titles${mode === 'update' ? '; none clears it' : ''}`)
    .option('--body-font <family>', `the font family for body text${mode === 'update' ? '; none clears it' : ''}`)
    .option('--title-weight <100-900>', `the font weight for titles${mode === 'update' ? '; none clears it' : ''}`)
    .option('--body-weight <100-900>', `the font weight for body text${mode === 'update' ? '; none clears it' : ''}`)
    .option('--other-font <family>', `another font family of the brand. Repeatable${mode === 'update' ? `${replaces}; --other-font none clears them` : ''}`, collect)
}

/** `--color` values as palette entries: hex, then an optional role, then an optional name (which may hold ':'). */
export function colorRefs(refs: string[] | undefined): BrandColor[] | undefined {
  if (!refs?.length) return undefined
  if (refs.length === 1 && isClear(refs[0])) return []
  return refs.map((raw) => {
    const [hex, role, ...name] = raw.split(':')
    return compact({
      hex: (hex ?? '').trim(),
      role: role?.trim() ? (role.trim() as BrandColorRole) : undefined,
      name: name.join(':').trim() || undefined,
    })
  })
}

/** The font flags as a fonts write: only the fields named, `none` as null. The server merges it. */
export function typographyRefs(opts: Record<string, unknown>): UpdateBrandKitInput['typography'] {
  const font = (value: unknown) => (value === undefined ? undefined : isClear(value) ? null : String(value))
  const weight = (value: unknown) => (value === undefined ? undefined : isClear(value) ? null : Number(value))
  const others = opts.otherFont as string[] | undefined
  const fonts = compact({
    titleFont: font(opts.titleFont),
    bodyFont: font(opts.bodyFont),
    titleWeight: weight(opts.titleWeight),
    bodyWeight: weight(opts.bodyWeight),
    otherFonts: !others?.length ? undefined : others.length === 1 && isClear(others[0]) ? [] : others,
  })
  return Object.keys(fonts).length > 0 ? fonts : undefined
}

/**
 * `--display-logo`: marks the logo that `--logo` names with the same ref as the one for compact places. It names a logo
 * of this list, since the list is the kit's whole set of logos.
 */
function withDisplayLogo(logos: Array<Record<string, unknown>> | undefined, ref: string | undefined): Array<Record<string, unknown>> | undefined {
  if (ref === undefined) return logos
  const match = logos?.find((l) => l.url === ref || l.outputId === ref)
  if (!logos || !match) throw new CliError('--display-logo must be one of the --logo refs.', EXIT.USAGE)
  return logos.map((l) => (l === match ? { ...l, isDisplay: true } : l))
}

/** The shared identity fields, read back from the options `identityOptions` declared. */
function identityInput(opts: Record<string, unknown>): UpdateBrandKitInput {
  return {
    brandAccounts: accountRefs(opts.brandAccount as string[] | undefined),
    inspirationAccounts: accountRefs(opts.inspirationAccount as string[] | undefined),
    logos: withDisplayLogo(mediaRefs(opts.logo as string[] | undefined, { primaryFirst: true }), opts.displayLogo as string | undefined),
    assets: mediaRefs(opts.asset as string[] | undefined, { primaryFirst: false }),
    brandColors: colorRefs(opts.color as string[] | undefined),
    typography: typographyRefs(opts),
  }
}

/** One section as Markdown under a one-line header, and its history when read with it. */
export function suggestionsHuman(suggestions: BrandKit['suggestions']): string {
  return suggestions?.length ? `Open suggestions:\n${JSON.stringify(suggestions, null, 2)}` : ''
}

function sectionsHuman(r: BrandKitSectionsRead): string {
  if (!r.sections.length) return `No sections in brand kit "${r.name}" match that filter.`
  return r.sections
    .map((s) =>
      [
        `=== [${s.tab}] ${s.sectionName} | key ${s.key}${s.role ? ` | role ${s.role}` : ''} | v${s.version} ===`,
        '',
        s.body || '(empty)',
        ...(s.revisions ?? []).flatMap((rev) => ['', `--- v${rev.version}, ${rev.bodySource}, ${rev.createdAt} ---`, '', rev.body || '(empty)']),
      ].join('\n'),
    )
    .join('\n\n')
}

/** What an import started, as display rows: each job's state, then how to follow it. */
function importRows(started: BrandImportOutcome, kit: { id: string; shortId?: string | null }): [string, string][] {
  if (started.error) return [['Import', `not started: ${started.error}`]]
  if (!started.extract && !started.synthesis) return [['Import', 'nothing to import (no website, no own YouTube or Instagram)']]
  const state = (o: JobEnqueueOutcome | null) => (!o ? 'not needed' : o.status === 'deduped' ? 'already running' : o.status)
  return [
    ['Visual extraction', state(started.extract)],
    ['Analysis', state(started.synthesis)],
    ['Next', statusCommand([{ ...kit, kind: 'brand_kit' }])],
  ]
}

function uploadedFontsHuman(fonts: UploadedFont[]): string {
  return table(
    ['FAMILY', 'WEIGHTS', 'ITALIC', 'CANNOT WRITE', 'SIMILAR FONT'],
    fonts.map((f) => [f.family, f.weights.join(' '), f.italicWeights.join(' '), f.missingScripts.join(' '), f.similarFont]),
  )
}

export function registerBrandKit(program: Command): void {
  const brandKit = program.command('brand-kit').description('Brand kits (brand identity documents)')

  withPageFlags(
    brandKit
      .command('list')
      .description('List the account\'s brand kits (default first; excludes archived unless --archived) and its uploaded fonts')
      .option('--favorite', 'only favorited brand kits')
      .option('--archived', 'only archived brand kits (default excludes archived)'),
  )
    .action(async (opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const page = await client.listBrandKits({
        favorited: opts.favorite ? true : undefined,
        archived: opts.archived ? true : undefined,
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
      })
      emit(page, ctx, (p: BrandKitListResult) =>
        withMore(
          table(
            ['ID', 'NAME', 'DEFAULT', 'FAV'],
            p.brandKits.map((k) => [
              displayId(k),
              k.name,
              k.isDefault ? 'yes' : '',
              k.isFavorited ? 'yes' : '',
            ]),
          ),
          p.nextCursor,
        ) + (p.uploadedFonts?.length ? `\n\nUploaded fonts\n${uploadedFontsHuman(p.uploadedFonts)}` : ''),
      )
    })

  brandKit
    .command('get')
    .description(
      'Get one brand kit: --detail summary lists every section without its body; a section filter returns just ' +
        'those sections with their bodies (add --history for earlier versions); neither returns the whole kit',
    )
    .argument('<id>', 'the brand kit id')
    .option('--detail <level>', "'summary' (every section, no bodies) or 'full' (the default); not with a filter")
    .option('--keys <list>', 'section keys, comma-separated', toList)
    .option('--roles <list>', 'section roles, comma-separated', toList)
    .option('--tabs <list>', "'overview', 'voice' and/or 'visual', comma-separated", toList)
    .option('--history', "with a filter, also return each section's earlier versions")
    .action(async (id: string, opts: Record<string, unknown>, command: Command) => {
      const detail = opts.detail as string | undefined
      if (detail !== undefined && detail !== 'summary' && detail !== 'full') {
        throw new CliError(`--detail must be 'summary' or 'full', got "${detail}".`, EXIT.USAGE)
      }
      const filter = compact({
        keys: opts.keys as string[] | undefined,
        roles: opts.roles as string[] | undefined,
        tabs: opts.tabs as string[] | undefined,
      })
      const filtered = Object.values(filter).some((v) => Array.isArray(v) && v.length > 0)
      if (detail === 'summary' && filtered) {
        throw new CliError('--detail summary cannot be combined with a section filter.', EXIT.USAGE)
      }
      if (opts.history && !filtered) {
        throw new CliError('--history needs a section filter (--keys, --roles or --tabs).', EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)
      if (detail === 'summary') {
        const index = await client.getBrandKit(id, { detail: 'summary' })
        emit(index, ctx, (k: BrandKitSummaryRead) =>
          table(
            ['TAB', 'SECTION', 'KEY', 'ROLE', 'VERSION', 'CHARS', 'COVERS'],
            k.sections.map((s) => [s.tab, s.sectionName, s.key, s.role ?? '', s.version, s.charCount || '', s.outline.join(' / ')]),
          ) + (suggestionsHuman(k.suggestions) ? `\n${suggestionsHuman(k.suggestions)}` : ''),
        )
        return
      }
      if (filtered) {
        const read = await client.getBrandKit(id, { ...filter, history: opts.history ? true : undefined })
        emit(read, ctx, (r: BrandKitSectionsRead) => [sectionsHuman(r), suggestionsHuman(r.suggestions)].filter(Boolean).join('\n\n'))
        return
      }
      const kit = await client.getBrandKit(id)
      emit(kit, ctx, (k: BrandKit) =>
        keyValues([
          ['Name', k.name],
          ['Id', displayId(k)], ...linkRow(k),
          ['Sections', k.sections.map((s) => s.sectionName).join(', ')],
          ['Brand accounts', k.brandAccounts.length],
          ['Inspiration accounts', k.inspirationAccounts.length],
          ['Knowledge items', k.knowledge.length],
          ...(k.uploadedFonts?.length ? [['Uploaded fonts', k.uploadedFonts.map((f) => `${f.family} (${[...f.weights, ...f.italicWeights.map((w) => `${w} italic`)].join(', ')})`).join('; ')] as [string, string]] : []),
          ...(k.suggestions?.length ? [['Open suggestions', JSON.stringify(k.suggestions)] as [string, string]] : []),
          ...(k.accountsLinkReport?.kept.length
            ? [['Accounts kept as they were', `${k.accountsLinkReport.kept.length} (already tracked as the other kind)`] as [string, string]]
            : []),
        ]),
      )
    })

  identityOptions(
    brandKit
      .command('create')
      .description('Create a brand kit: empty, imported from its websites and accounts, or as a copy (requires brand:write)')
      .option('--name <text>', "the kit's name; optional when a website or social profile url is given")
      .option('--website-url <url>', "one of the brand's websites. Repeatable; the first is the primary site", collect)
      .option('--extract', 'import the kit from its websites and own --brand-account profiles (returns immediately)')
      .option('--duplicate-from <id>', 'copy an existing brand kit instead of starting empty')
      .option('--sections <json>', 'section content as JSON: [{ key, body }] to fill a starter section, [{ sectionName, tab, body? }] to add one', toJson),
    'create',
  )
    .action(async (opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const seedsFromAccount =
        ((opts.brandAccount as string[] | undefined)?.length ?? 0) +
          ((opts.inspirationAccount as string[] | undefined)?.length ?? 0) >
        0
      const websiteUrls = opts.websiteUrl as string[] | undefined
      if (!opts.name && !websiteUrls?.length && !opts.duplicateFrom && !seedsFromAccount) {
        throw new CliError(
          'Pass --name, --website-url, --brand-account/--inspiration-account, or --duplicate-from',
          EXIT.USAGE,
        )
      }
      if (opts.extract && !websiteUrls?.length && !(opts.brandAccount as string[] | undefined)?.length) {
        throw new CliError('--extract needs something to import: --website-url, or the brand\'s own --brand-account', EXIT.USAGE)
      }
      const { brandKit, import: started } = await client.createBrandKit(
        compact({
          name: opts.name as string | undefined,
          websiteUrls,
          extract: opts.extract ? true : undefined,
          duplicateFrom: opts.duplicateFrom as string | undefined,
          ...identityInput(opts),
          sections: opts.sections as CreateBrandKitInput['sections'],
        }),
      )
      emit({ brandKit, import: started }, ctx, () =>
        keyValues([
          ['Created', brandKit.name],
          ['Id', displayId(brandKit)], ...linkRow(brandKit),
          // Said plainly, because a kit that is still filling in otherwise reads as a kit that came back empty.
          ...(started ? importRows(started, brandKit) : []),
        ]),
      )
    })

  brandKit
    .command('extract')
    .description("Refresh sources: empty fields fill, differences become suggestions, logos append; 409 while running")
    .argument('<id>', 'the brand kit id')
    .action(async (id: string, _opts, command: Command) => {
      const { client, ctx } = makeClient(command)
      const started = await client.extractBrandKit(id)
      emit(started, ctx, () => keyValues([['Brand kit', id], ...importRows(started, { id })]))
    })

  withPlacementFlags(identityOptions(
    brandKit
      .command('update')
      .description('Update a brand kit: section content, colors and fonts, media and accounts, and its place among your kits (requires brand:write)')
      .argument('<id>', 'the brand kit id')
      .option('--name <text>')
      .option('--website-url <url>', "one of the brand's websites. Repeatable; the first is the primary site. Replaces the list", collect)
      .option('--resolve-suggestions <json>', 'ordered decisions as JSON: [{ id, action: approve|reject, value? }]; value edits an approval', toJson)
      .option('--default', 'make this the default brand kit, un-defaulting every other')
      .option(
        '--move-items <json>',
        'reorder logos and assets as JSON, in order: [{ id, afterId | beforeId | position }]',
        toJson,
      )
      .option(
        '--sections <json>',
        'section writes as JSON, only the sections you change, all or nothing: [{ key, body, expectedVersion }] edits one ' +
          '(or revertTo, sectionName, width; afterId, beforeId or position moves it in its tab); [{ sectionName, tab, body? }] adds one',
        toJson,
      ),
    'update',
  ))
    .action(async (id: string, opts: Record<string, unknown>, command: Command) => {
      const input = compact<UpdateBrandKitInput>({
        name: opts.name as string | undefined,
        websiteUrls: opts.websiteUrl as string[] | undefined,
        ...identityInput(opts),
        resolveSuggestions: opts.resolveSuggestions as UpdateBrandKitInput['resolveSuggestions'],
        isDefault: opts.default ? true : undefined,
        sections: opts.sections as UpdateBrandKitInput['sections'],
        moveItems: opts.moveItems as UpdateBrandKitInput['moveItems'],
        ...placementFrom(opts),
      })
      if (Object.keys(input).length === 0) {
        throw new CliError('Nothing to update. Pass at least one field to change.', EXIT.USAGE)
      }
      const { client, ctx } = makeClient(command)
      const kit = await client.updateBrandKit(id, input)
      emit(kit, ctx, (k: BrandKit) =>
        keyValues([
          ['Updated', k.name],
          ['Id', displayId(k)], ...linkRow(k),
        ]),
      )
    })

  const knowledge = brandKit
    .command('knowledge')
    .description('A brand kit\'s knowledge base: list, get, semantic search, add, remove')

  withPageFlags(
    knowledge
      .command('list')
      .description('List the knowledge items in a brand kit (the complete index)')
      .argument('<brandKitId>', 'the brand kit id'),
  )
    .action(async (brandKitId: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const result = await client.listBrandKnowledge(brandKitId, {
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
      })
      emit(result, ctx, (r: BrandKnowledgeListResult) =>
        withMore(
          table(
            ['ID', 'TITLE', 'SOURCE', 'CREATED'],
            r.items.map((k) => [displayId(k), k.title ?? '', k.sourceType ?? '', k.createdAt ?? '']),
          ),
          r.nextCursor,
        ),
      )
    })

  knowledge
    .command('get')
    .description('Get one knowledge item with its stored body')
    .argument('<brandKitId>', 'the brand kit id')
    .argument('<knowledgeId>', 'the knowledge item id')
    .action(async (brandKitId: string, knowledgeId: string, _opts, command: Command) => {
      const { client, ctx } = makeClient(command)
      const item = await client.getBrandKnowledge(brandKitId, knowledgeId)
      emit(item, ctx, (k: BrandKnowledgeDetail) =>
        keyValues([
          ['Title', k.title ?? ''],
          ['Id', displayId(k)], ...linkRow(k),
          ['Source type', k.sourceType ?? ''],
          ['Source url', k.sourceUrl ?? ''],
          ['Body', k.content ?? '(use search for the full depth)'],
        ]),
      )
    })

  knowledge
    .command('search')
    .description('Semantic search over a brand kit\'s knowledge base')
    .argument('<brandKitId>', 'the brand kit id')
    .argument('<query>', 'what to search for (natural language)')
    .option('--limit <n>', 'max matches (default 8)', toInt)
    .option('--threshold <n>', 'minimum similarity 0-1 (default 0.45)', parseFloat)
    .action(async (brandKitId: string, query: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const matches = await client.searchBrandKnowledge(brandKitId, query, {
        limit: opts.limit as number | undefined,
        threshold: opts.threshold as number | undefined,
      })
      emit(matches, ctx, (ms: BrandKnowledgeMatch[]) =>
        ms.length
          ? ms
              .map(
                (m, i) =>
                  `[${i + 1}] ${m.title ?? '(untitled)'} (item ${m.knowledgeId ?? '?'}, score ${m.similarity.toFixed(3)})\n${m.content}`,
              )
              .join('\n\n')
          : 'No matching knowledge found.',
      )
    })

  knowledge
    .command('add')
    .description('Add an item to a brand kit\'s knowledge base (requires brand:write)')
    .argument('<brandKitId>', 'the brand kit id')
    .option('--text <text>', 'add a text note')
    .option('--url <url>', 'scrape and add a web page')
    .option('--youtube <url>', 'add a YouTube video transcript')
    .option('--file <path>', 'add a local document or image file (PDF, DOCX, PNG, etc.)')
    .option('--output-id <id>', 'add a library file by its id (the outputId a file upload answered)')
    .option('--file-url <url>', 'add a hosted file by URL the server fetches (large files, video, audio)')
    .option('--file-ext <ext>', 'extension for --file-url when not in the URL, e.g. pdf')
    .option('--title <title>', 'optional title (else derived)')
    .option('--cost', 'estimate the credit cost instead of adding (nothing is processed)')
    .action(async (brandKitId: string, opts: Record<string, unknown>, command: Command) => {
      const text = opts.text as string | undefined
      const url = opts.url as string | undefined
      const youtube = opts.youtube as string | undefined
      const file = opts.file as string | undefined
      const fileUrl = opts.fileUrl as string | undefined
      const outputId = opts.outputId as string | undefined
      const provided = [text, url, youtube, file, fileUrl, outputId].filter((v) => v != null)
      if (provided.length !== 1) {
        throw new CliError(
          'Provide exactly one source: --text, --url, --youtube, --file, --file-url, or --output-id.',
          EXIT.USAGE,
        )
      }
      const { client, ctx } = makeClient(command)
      let input
      if (text != null) {
        input = { sourceType: 'text' as const, text }
      } else if (url != null) {
        input = { sourceType: 'url' as const, url }
      } else if (youtube != null) {
        input = { sourceType: 'youtube' as const, url: youtube }
      } else if (outputId != null) {
        input = { sourceType: 'file' as const, outputId }
      } else if (fileUrl != null) {
        input = { sourceType: 'file' as const, fileUrl, fileExt: opts.fileExt as string | undefined }
      } else {
        const ext = extname(file!).replace(/^\./, '').toLowerCase()
        if (!ext) throw new CliError('Could not determine the file extension from --file.', EXIT.USAGE)
        let fileData: string
        try {
          fileData = readFileSync(file!).toString('base64')
        } catch (err) {
          throw new CliError(
            `Could not read --file: ${err instanceof Error ? err.message : String(err)}`,
            EXIT.USAGE,
          )
        }
        input = { sourceType: 'file' as const, fileData, fileExt: ext }
      }
      if (opts.cost) {
        const est = await client.estimateBrandKnowledgeCost(brandKitId, input)
        emit(est, ctx, () => `Adding this item costs ${est.creditsEstimate} credits. Nothing ran and nothing was charged.`)
        return
      }
      const added = await client.addBrandKnowledge(brandKitId, {
        ...input,
        title: opts.title as string | undefined,
      })
      emit(added, ctx, (k: BrandKnowledgeItem) =>
        keyValues([
          ['Added', k.title ?? '(untitled)'],
          ['Id', displayId(k)], ...linkRow(k),
          ['Source type', k.sourceType ?? ''],
          ['Status', `${k.status}: processing continues in the background`],
          ...costRows(k.charge),
        ]),
      )
    })

  knowledge
    .command('remove')
    .description('Remove a knowledge item and its embeddings (requires brand:write)')
    .argument('<brandKitId>', 'the brand kit id')
    .argument('<knowledgeId>', 'the knowledge item id to remove')
    .action(async (brandKitId: string, knowledgeId: string, _opts, command: Command) => {
      const { client, ctx } = makeClient(command)
      const res = await client.removeBrandKnowledge(brandKitId, knowledgeId)
      emit(res, ctx, (r: { id: string }) => keyValues([['Removed', r.id]]))
    })
}
