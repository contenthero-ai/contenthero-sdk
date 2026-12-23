/**
 * `contenthero tag` - the account's organizational tag library.
 *   tag list [--context]        the account's tags
 *   tag create <name> [--context]  create a tag (name is lowercased)
 *   tag update <id> <name>      rename a tag (keeps its post assignments)
 *   tag delete <id>             delete a tag (removes it from every post)
 *
 * A tag belongs to one context: planner (cards and posts) or media. Apply media tags with `media update --tags`.
 * Apply tags to a post with `post create --tags` / `post update --tags`. Detaching
 * a tag from ONE post is `post update --tags` without it; `tag delete` destroys the
 * tag account-wide.
 */

import type { Command } from 'commander'
import { TAG_CONTEXT_KEYS, type Tag, type TagContext, type TagListResult } from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, keyValues, table, linkRow, displayId, withMore } from '../output.js'
import { withPageFlags } from '../args.js'
import { CliError, EXIT } from '../errors.js'

export function registerTag(program: Command): void {
  const tag = program.command('tag').description("Manage the account's tags")

  const contextOf = (value: string | undefined): TagContext | undefined => {
    if (value !== undefined && !(TAG_CONTEXT_KEYS as readonly string[]).includes(value)) {
      throw new CliError(`Invalid --context "${value}". Expected one of: ${TAG_CONTEXT_KEYS.join(', ')}.`, EXIT.USAGE)
    }
    return value as TagContext | undefined
  }

  withPageFlags(tag.command('list').description("List the account's tags"))
    .option('--context <context>', `only one context's tags: ${TAG_CONTEXT_KEYS.join(', ')}`)
    .action(async (opts: { context?: string; limit?: number; cursor?: string }, command: Command) => {
      const { client, ctx } = makeClient(command)
      const page = await client.listTags({ context: contextOf(opts.context), limit: opts.limit, cursor: opts.cursor })
      emit(page, ctx, (p: TagListResult) =>
        withMore(
          table(
            ['NAME', 'CONTEXT', 'ID'],
            p.tags.map((t) => [t.name, t.context, t.id]),
          ),
          p.nextCursor,
        ),
      )
    })

  tag
    .command('create')
    .description('Create a tag (the name is lowercased) (requires planner:write, or library:write for a media tag)')
    .argument('<name>', 'the tag name')
    .option('--context <context>', `where the tag is used: ${TAG_CONTEXT_KEYS.join(', ')} (default planner)`)
    .action(async (name: string, opts: { context?: string }, command: Command) => {
      const { client, ctx } = makeClient(command)
      const t = await client.createTag(name, { context: contextOf(opts.context) })
      emit(t, ctx, (r: Tag) => keyValues([['Tag', r.name], ['Id', displayId(r)], ...linkRow(r)]))
    })

  tag
    .command('update')
    .description('Rename a tag, keeping its assignments (requires planner:write, or library:write for a media tag)')
    .argument('<id>', 'the tag id (from `tag list`)')
    .argument('<name>', 'the new tag name')
    .action(async (id: string, name: string, _opts, command: Command) => {
      const { client, ctx } = makeClient(command)
      const t = await client.updateTag(id, name)
      emit(t, ctx, (r: Tag) => keyValues([['Tag', r.name], ['Id', displayId(r)], ...linkRow(r)]))
    })
}
