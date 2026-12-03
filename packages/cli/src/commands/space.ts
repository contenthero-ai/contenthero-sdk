/**
 * `contenthero space` - the planner's top-level container. Space > Stage > Card > Post.
 *   space list [--archived --favorite --search]      the account's spaces, with card counts
 *   space get <id>                                   one space
 *   space create <name> [--cover --cover-crop --duplicate-from]   a new board, optionally copying another's stages
 *   space update <id> [--name --cover --no-cover --cover-crop]    rename or re-cover (a PATCH: omitted fields stay)
 *   space delete <id>                                delete an EMPTY space
 *
 * Favoriting and archiving a space are NOT here. They are cross-entity verbs:
 *   contenthero favorite space <id>
 *   contenthero archive space <id>
 * exactly as they work for posts, projects and brand kits.
 */

import type { Command } from 'commander'
import { LIST_SORTS, type CropValue, type Space, type SpaceListResult, type SpaceSort, type SortOrder } from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, table, displayId, clip, withMore } from '../output.js'
import { cropFlag, cropFrom, withPageFlags, withSortFlags } from '../args.js'


export function registerSpace(program: Command): void {
  const space = program
    .command('space')
    .description('Manage planner spaces (each space is a board with its own stages)')

  withSortFlags(
    withPageFlags(
      space
        .command('list')
        .description("List the account's spaces, most recently active first")
        .option('--archived', 'only archived spaces (excluded by default)')
        .option('--favorite', 'only favorited spaces')
        .option('--search <text>', 'search space names'),
    ),
    LIST_SORTS.spaces,
  )
    .action(async (opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const page = await client.listSpaces({
        archived: opts.archived ? true : undefined,
        favorited: opts.favorite ? true : undefined,
        search: opts.search as string | undefined,
        sort: opts.sort as SpaceSort | undefined,
        order: opts.order as SortOrder | undefined,
        limit: opts.limit as number | undefined,
        cursor: opts.cursor as string | undefined,
      })
      emit(page, ctx, (p: SpaceListResult) =>
        withMore(
          table(
            ['ID', 'NAME', 'CARDS', 'FLAGS'],
            p.spaces.map((s) => [
              displayId(s),
              clip(s.name, 40),
              String(s.cardCount ?? 0),
              [s.isFavorite ? 'favorite' : '', s.archivedAt ? 'archived' : ''].filter(Boolean).join(' '),
            ]),
          ),
          p.nextCursor,
        ),
      )
    })

  space
    .command('get')
    .description('One space, with its live card count')
    .argument('<id>', 'space id')
    .action(async (id: string, _opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const s = await client.getSpace(id)
      emit(s, ctx, (d: Space) =>
        table(
          ['FIELD', 'VALUE'],
          [
            ['id', d.id],
            ['name', d.name],
            ['cards', String(d.cardCount ?? 0)],
            ['favorite', d.isFavorite ? 'yes' : 'no'],
            ['archived', d.archivedAt ?? 'no'],
            ['cover', d.coverUrl ?? ''],
            ['updated', d.updatedAt],
          ],
        ),
      )
    })

  space
    .command('create')
    .description("Create a space. --duplicate-from copies another space's STAGES, never its cards")
    .argument('<name>', 'space name')
    .option('--cover <url>', 'cover image URL for the space tile')
    .option('--cover-crop <json>', ...cropFlag('create_space', 'coverCrop'))
    .option('--duplicate-from <id>', "copy this space's stages into the new one")
    .action(
      async (name: string, opts: { cover?: string; coverCrop?: CropValue | 'center'; duplicateFrom?: string }, command: Command) => {
        const { client, ctx } = makeClient(command)
        const s = await client.createSpace({
          name,
          coverUrl: opts.cover,
          coverCrop: cropFrom(opts.coverCrop),
          duplicateFrom: opts.duplicateFrom,
        })
        emit(s, ctx, (d: Space) => `Created space ${d.name} (${d.id})`)
      },
    )

  space
    .command('update')
    .description('Rename a space or change its cover. A PATCH: a flag you omit leaves that field alone')
    .argument('<id>', 'space id')
    .option('--name <text>', 'a new name')
    .option('--cover <url>', 'a new cover image URL')
    // ⚠️ A SEPARATE FLAG, because "--cover with no value" cannot be told apart from "--cover omitted".
    // Removing a cover is a real intent and it needs its own way to be said.
    .option('--no-cover', 'remove the cover entirely (and its framing)')
    .option('--cover-crop <json>', ...cropFlag('update_space', 'coverCrop'))
    .action(
      async (
        id: string,
        opts: { name?: string; cover?: string | boolean; coverCrop?: CropValue | 'center' },
        command: Command,
      ) => {
        const { client, ctx } = makeClient(command)
        // Commander sets `cover` to `false` when --no-cover is passed, and leaves it undefined when
        // neither flag appears. Those are the two different meanings the API distinguishes.
        const coverUrl = opts.cover === false ? null : typeof opts.cover === 'string' ? opts.cover : undefined
        const s = await client.updateSpace(id, { name: opts.name, coverUrl, coverCrop: cropFrom(opts.coverCrop) })
        emit(s, ctx, (d: Space) => `Updated space ${d.name} (${d.id})`)
      },
    )

  space
    .command('delete')
    .description('Delete an EMPTY space. The server refuses one that still holds cards, naming the count')
    .argument('<id>', 'space id')
    .action(async (id: string, _opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      await client.deleteSpace(id)
      emit({ id }, ctx, () => `Deleted space ${id}`)
    })
}
