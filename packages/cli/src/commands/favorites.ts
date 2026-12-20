/**
 * `contenthero favorite | archive` - the universal status verbs, one per concern.
 *
 *   favorite <assetType> <id> [--off]
 *   archive  <assetType> <id> [--off]
 *   trash    <mediaId> [--off]
 *
 * `--off` is what replaced the separate `unfavorite` and `unarchive` commands. They were their positive
 * twins with one value flipped, so the direction lived in the command NAME, which meant the SDK, the MCP
 * and this CLI each carried two of everything for one operation.
 *
 * For a top-level asset, pass its type + id. To favorite media (one output of a generation, an upload, stock), pass
 * `media <mediaId>`: the id `media list`, `media search` and `folder get` print (`a1B2c3D4-2` for one output of
 * several). `--variation` is gone: the output is named in the id itself (7.44). Both require favorites:write.
 */

import type { Command } from 'commander'
import { ARCHIVE_ASSET_TYPES, FAVORITE_ASSET_TYPES, type FavoriteInput, type ArchiveInput } from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, keyValues } from '../output.js'
import { CliError, EXIT } from '../errors.js'

/** The 'media' positional means "a media item, named by its media id". */
const MEDIA = 'media'
type Target = { mediaId: string } | { assetType: string; id: string }

/** Resolve the CLI args into the universal target shape: `media` names a media item by its media id. A type may be typed
 *  with hyphens for underscores (`blind-test`): the contract's own spelling wins, so `caption-template` stays as it is. */
function resolveTarget(assetType: string, id: string, allowed: readonly string[]): Target {
  if (assetType === MEDIA) return { mediaId: id }
  const type = allowed.includes(assetType) ? assetType : assetType.replace(/-/g, '_')
  if (!allowed.includes(type)) {
    throw new CliError(
      `Invalid asset type "${assetType}". Expected one of: ${[...allowed, MEDIA].join(', ')}.`,
      EXIT.USAGE,
    )
  }
  return { assetType: type, id }
}

/** Human one-liner: "Favorited brand_kit bk1" / "Archived media a1B2c3D4-2". */
function actionHuman(verb: string, t: Target): string {
  const what = 'mediaId' in t ? `media ${t.mediaId}` : `${t.assetType} ${t.id}`
  return keyValues([[verb, what]])
}

const TYPES_HELP = (allowed: readonly string[]) => `${[...allowed, MEDIA].join(' | ')}`

export function registerFavorites(program: Command): void {
  program
    .command('favorite')
    .description('Favorite an asset, or clear it with --off (requires favorites:write)')
    .argument('<assetType>', TYPES_HELP(FAVORITE_ASSET_TYPES))
    .argument('<id>', "the asset id, or the media id when assetType is media (a1B2c3D4-2 for one output of several)")
    .option('--off', 'clear the favorite instead of setting it')
    .action(async (assetType: string, id: string, opts: Record<string, unknown>, command: Command) => {
      const target = resolveTarget(assetType, id, FAVORITE_ASSET_TYPES)
      const favorited = !opts.off
      const { client, ctx } = makeClient(command)
      await client.favorite({ ...target, favorited } as FavoriteInput)
      emit({ favorited, ...target }, ctx, () => actionHuman(favorited ? 'Favorited' : 'Unfavorited', target))
    })

  program
    .command('archive')
    .description('Archive an item, or restore it with --off (reversible; requires favorites:write)')
    .argument('<assetType>', ARCHIVE_ASSET_TYPES.join(' | '))
    .argument('<id>', "the item's id")
    .option('--off', 'restore instead of archiving')
    .action(async (assetType: string, id: string, opts: Record<string, unknown>, command: Command) => {
      const target = resolveTarget(assetType, id, ARCHIVE_ASSET_TYPES)
      if ('mediaId' in target) throw new CliError('A media file is not archived: use `contenthero trash <mediaId>`.', EXIT.USAGE)
      const archived = !opts.off
      const { client, ctx } = makeClient(command)
      await client.archive({ ...target, archived } as ArchiveInput)
      emit({ archived, ...target }, ctx, () => actionHuman(archived ? 'Archived' : 'Unarchived', target))
    })

  program
    .command('trash')
    .description('Move a media file to the Trash, or restore it with --off (requires library:write)')
    .argument('<mediaId>', 'the media id (a1B2c3D4-2 for one output of several)')
    .option('--off', 'restore from the Trash')
    .action(async (mediaId: string, opts: Record<string, unknown>, command: Command) => {
      const trashed = !opts.off
      const { client, ctx } = makeClient(command)
      await client.trash({ mediaId, trashed })
      emit({ trashed, mediaId }, ctx, () => keyValues([[trashed ? 'Trashed' : 'Restored', `media ${mediaId}`]]))
    })

}
