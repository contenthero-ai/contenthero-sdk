/**
 * `contenthero app` - the items of the apps of the Apps page, such as tier lists and blind tests (staff only while they
 * are built). One command group for every app; `app schema` says which apps there are and what each takes.
 *   app schema [app]                       the apps, or one app's fields, apply order and notes
 *   app list <app> [--archived --search]   an app's items
 *   app get <app> <id> [--options]         one item
 *   app create <app> --item <json>         create one
 *   app update <app> <id> --changes <json> change one
 *   app export <app> <id> [--parts --wait] render parts of one as pictures in the library
 *
 * The structured parts take JSON, or `@<file>` to read it from a file, in the shape `app schema <app>` describes. Archive
 * and favorite go through `contenthero archive` and `contenthero favorite`.
 */

import { readFileSync } from 'node:fs'
import type { Command } from 'commander'
import {
  APP_ITEM_SORTS,
  optionFromContract,
  pendingJob,
  toolDescription,
  type AppId,
  type AppIndexEntry,
  type AppItemListResult,
  type AppInputs,
  type AppItemSort,
  type ContractToolName,
  type SortOrder,
  type StartAppExportInput,
} from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { EXIT } from '../errors.js'
import { exportHuman, exportQuoteHuman, type ExportJobView } from './export.js'
import { emit, table, withMore } from '../output.js'
import { toInt, toJson, toPlacement, withPageFlags, withSortFlags } from '../args.js'

/** A flag's words, read from the agent contract's input of the tool it mirrors. */
const opt = (tool: ContractToolName, path: string): string => optionFromContract(tool, path).description

/** A JSON option value, or `@<file>` to read the JSON from a file. */
const jsonOrFile = (value: string): unknown => toJson(value.startsWith('@') ? readFileSync(value.slice(1), 'utf8') : value)

const json = (value: unknown): string => JSON.stringify(value, null, 2)

export function registerApp(program: Command): void {
  const group = program.command('app').description('Apps: tier lists, blind tests and the rest of the Apps page (staff only while they are built)')

  group
    .command('schema')
    .description("The apps you may use, or with an app's name, its fields, the order changes apply in and notes")
    .argument('[app]', 'the app')
    .action(async (app: string | undefined, _opts: unknown, command: Command) => {
      const { client, ctx } = makeClient(command)
      if (app) emit(await client.getAppSchema(app as AppId), ctx, json)
      else emit(await client.listApps(), ctx, (apps: AppIndexEntry[]) => table(['APP', 'NAME', 'EXPORTS', 'ABOUT'], apps.map((a) => [a.id, a.name, a.exportable ? 'yes' : 'no', a.blurb])))
    })

  withSortFlags(
    withPageFlags(
      group
        .command('list')
        .description(toolDescription('list_app_items'))
        .argument('<app>', opt('list_app_items', 'app'))
        .option('--archived', opt('list_app_items', 'archived'))
        .option('--search <text>', opt('list_app_items', 'search'))
        .option('--filters <json>', opt('list_app_items', 'filters'), jsonOrFile),
    ),
    APP_ITEM_SORTS,
  ).action(async (app: string, opts: Record<string, unknown>, command: Command) => {
    const { client, ctx } = makeClient(command)
    const page = await client.listAppItems(app as AppId, {
      archived: opts.archived ? true : undefined,
      search: opts.search as string | undefined,
      sort: opts.sort as AppItemSort | undefined,
      order: opts.order as SortOrder | undefined,
      limit: opts.limit as number | undefined,
      cursor: opts.cursor as string | undefined,
      filters: opts.filters as never,
    })
    emit(page, ctx, (p: AppItemListResult) => withMore(table(['NAME', 'ID', 'UPDATED'], p.items.map((i) => [i.name, i.id, i.updatedAt])), p.nextCursor))
  })

  group
    .command('get')
    .description(toolDescription('get_app_item'))
    .argument('<app>', opt('get_app_item', 'app'))
    .argument('<id>', opt('get_app_item', 'itemId'))
    .option('--options <json>', opt('get_app_item', 'options'), jsonOrFile)
    .action(async (app: string, id: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      emit(await client.getAppItem(app as AppId, id, opts.options as never), ctx, json)
    })

  group
    .command('create')
    .description(toolDescription('create_app_item'))
    .argument('<app>', opt('create_app_item', 'app'))
    .requiredOption('--item <json>', opt('create_app_item', 'item'), jsonOrFile)
    .action(async (app: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      emit(await client.createAppItem(app as AppId, opts.item as AppInputs[AppId]['item']), ctx, json)
    })

  group
    .command('update')
    .description(toolDescription('update_app_item'))
    .argument('<app>', opt('update_app_item', 'app'))
    .argument('<id>', opt('update_app_item', 'itemId'))
    .requiredOption('--changes <json>', opt('update_app_item', 'changes'), jsonOrFile)
    .action(async (app: string, id: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      emit(await client.updateAppItem(app as AppId, id, opts.changes as AppInputs[AppId]['changes']), ctx, json)
    })

  group
    .command('export')
    .description('Export parts of an app item as pictures the library keeps, one per part, for an app `app schema` marks exportable (requires apps:write)')
    .argument('<app>', opt('export', 'app'))
    .argument('<id>', opt('export', 'itemId'))
    .option('--parts <parts>', `${opt('export', 'parts')} Comma separated.`)
    .option('--format <format>', opt('export', 'format'))
    .option('--resolution <res>', opt('export', 'resolution'))
    .option('--no-watermark', 'remove the watermark (plan-gated)')
    .option('--folder <id>', opt('export', 'folderId'))
    .option('--destination <where>', opt('export', 'destination'))
    .option('--posts <ids>', `${opt('export', 'postIds')} Comma separated.`)
    .option('--drive-account <id>', opt('export', 'driveAccountId'))
    .option('--placement <where>', opt('export', 'placement'), toPlacement)
    .option('--get-cost', 'run nothing and print what the pictures would cost on the computer (free) and in the cloud (credits)')
    .option('--wait', 'poll until the export finishes and print the links')
    .option('--timeout <ms>', 'max wait when --wait (default 600000)', toInt)
    .action(async (app: string, id: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const list = (v: unknown): string[] => (v as string).split(',').map((t) => t.trim()).filter(Boolean)
      const input: StartAppExportInput = {
        ...(opts.parts !== undefined ? { parts: list(opts.parts) } : {}),
        ...(opts.format !== undefined ? { format: opts.format as string } : {}),
        ...(opts.resolution !== undefined ? { resolution: opts.resolution as string } : {}),
        // commander sets opts.watermark=false when --no-watermark is passed; leave undefined otherwise.
        ...(opts.watermark === false ? { watermark: false } : {}),
        ...(opts.folder !== undefined ? { folderId: opts.folder as string } : {}),
        ...(opts.destination !== undefined ? { destination: opts.destination as StartAppExportInput['destination'] } : {}),
        ...(opts.posts !== undefined ? { postIds: list(opts.posts) } : {}),
        ...(opts.driveAccount !== undefined ? { driveAccountId: opts.driveAccount as string } : {}),
        ...(opts.placement !== undefined ? { placement: opts.placement as 'device' | 'cloud' } : {}),
      }
      if (opts.getCost) {
        const { placement: _where, ...priced } = input
        const quote = await client.getAppItemExportCost(app as AppId, id, priced)
        emit(quote, ctx, () => exportQuoteHuman(quote))
        return
      }
      let job: ExportJobView
      try {
        job = opts.wait
          ? await client.exportAppItemAndWait(app as AppId, id, input, { timeoutMs: (opts.timeout as number | undefined) ?? 600000 })
          : await client.exportAppItem(app as AppId, id, input)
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
}
