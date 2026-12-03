/**
 * `contenthero comments` - comment threads on a project or a card.
 *   comments list <assetType> <id> [--status --needs-reply ...]   the threads on one item
 *   comments create <assetType> <id> <body> [--target ...]        start a thread (a project's points at something)
 *   comments reply <commentId> <body>                             answer a thread
 *   comments resolve <commentId> [--note text]                    close a thread
 *   comments reopen <commentId>                                   open a closed thread again
 *
 * A thread is named by the id of its first message. There is no delete. The words are the SDK's approved tool texts.
 */

import type { Command } from 'commander'
import { Option } from 'commander'
import {
  COMMENT_ANCHOR_TARGETS,
  COMMENT_ASSET_TYPES,
  COMMENT_STATUSES,
  LIST_SORTS,
  describeCommentThread,
  optionFromContract,
  toolDescription,
  type CommentAnchorInput,
  type CommentAnchorTarget,
  type CommentAssetType,
  type CommentListResult,
  type CommentSort,
  type CommentStatus,
  type CommentThread,
  type ContractToolName,
  type SortOrder,
} from '@contenthero/sdk'
import { makeClient } from '../context.js'
import { emit, withMore } from '../output.js'
import { collect, toFloat, toInt, withPageFlags, withSortFlags } from '../args.js'
import { CliError, EXIT } from '../errors.js'

/** A flag's words, read from the agent contract's input of the tool it mirrors. */
const opt = (tool: ContractToolName, path: string): string => optionFromContract(tool, path).description

/** The anchor flags of a create, as the anchor the API reads; undefined when none was given. */
function anchorFrom(opts: Record<string, unknown>): CommentAnchorInput | undefined {
  const given = ['target', 'at', 'end', 'slide', 'x', 'y', 'w', 'h', 'clip', 'track'].some((k) => opts[k] !== undefined)
  if (!given) return undefined
  if (opts.target === undefined) throw new CliError('The anchor flags (--at, --end, --slide, --x, --y, --w, --h, --clip, --track) go with --target.', EXIT.USAGE)
  return {
    target: opts.target as CommentAnchorTarget,
    ...(opts.at !== undefined ? { startSec: opts.at as number } : {}),
    ...(opts.end !== undefined ? { endSec: opts.end as number } : {}),
    ...(opts.slide !== undefined ? { slideId: opts.slide as string } : {}),
    ...(opts.x !== undefined ? { x: opts.x as number } : {}),
    ...(opts.y !== undefined ? { y: opts.y as number } : {}),
    ...(opts.w !== undefined ? { w: opts.w as number } : {}),
    ...(opts.h !== undefined ? { h: opts.h as number } : {}),
    ...(opts.clip !== undefined ? { clipIds: opts.clip as string[] } : {}),
    ...(opts.track !== undefined ? { trackId: opts.track as string } : {}),
  }
}

const showThread = (verb: string) => (thread: CommentThread) => [`${verb} thread ${thread.id}.`, ...describeCommentThread(thread)].join('\n')

export function registerComments(program: Command): void {
  const group = program.command('comments').description('Comment threads on a project or a card')

  withSortFlags(
    withPageFlags(
      group
        .command('list')
        .description(toolDescription('list_comments'))
        .argument('<assetType>', opt('list_comments', 'assetType'))
        .argument('<id>', opt('list_comments', 'id'))
        .addOption(new Option('--status <status>', opt('list_comments', 'status')).choices(COMMENT_STATUSES))
        .option('--needs-reply', opt('list_comments', 'needsReply'))
        .option('--mentions-me', opt('list_comments', 'mentionsMe'))
        .option('--from-sec <seconds>', opt('list_comments', 'fromSec'), toFloat)
        .option('--to-sec <seconds>', opt('list_comments', 'toSec'), toFloat)
        .option('--slide <slideId>', opt('list_comments', 'slideId')),
    ),
    LIST_SORTS.comments,
  ).action(async (assetType: string, id: string, opts: Record<string, unknown>, command: Command) => {
    if (!(COMMENT_ASSET_TYPES as readonly string[]).includes(assetType)) {
      throw new CliError(`assetType is one of ${COMMENT_ASSET_TYPES.join(', ')}, got "${assetType}".`, EXIT.USAGE)
    }
    const { client, ctx } = makeClient(command)
    const page = await client.listComments({
      assetType: assetType as CommentAssetType,
      id,
      status: opts.status as CommentStatus | undefined,
      needsReply: opts.needsReply ? true : undefined,
      mentionsMe: opts.mentionsMe ? true : undefined,
      fromSec: opts.fromSec as number | undefined,
      toSec: opts.toSec as number | undefined,
      slideId: opts.slide as string | undefined,
      sort: opts.sort as CommentSort | undefined,
      order: opts.order as SortOrder | undefined,
      limit: opts.limit as number | undefined,
      cursor: opts.cursor as string | undefined,
    })
    emit(page, ctx, (p: CommentListResult) =>
      p.threads.length ? withMore(p.threads.flatMap(describeCommentThread).join('\n'), p.nextCursor) : 'No comment threads found.',
    )
  })

  group
    .command('create')
    .description(toolDescription('comment'))
    .argument('<assetType>', opt('comment', 'assetType'))
    .argument('<id>', opt('comment', 'id'))
    .argument('<body>', opt('comment', 'body'))
    .option('--mention <userId>', opt('comment', 'mentions'), collect)
    .addOption(new Option('--target <target>', 'what a project comment points at').choices(COMMENT_ANCHOR_TARGETS))
    .option('--at <seconds>', 'the moment the comment points at', toFloat)
    .option('--end <seconds>', 'the end of the stretch it points at', toFloat)
    .option('--slide <slideId>', 'the slide a canvas design comment points at')
    .option('--x <fraction>', 'the spot or box corner across the picture, 0 to 1', toFloat)
    .option('--y <fraction>', 'the spot or box corner down the picture, 0 to 1', toFloat)
    .option('--w <fraction>', 'the box width as a fraction of the picture', toFloat)
    .option('--h <fraction>', 'the box height as a fraction of the picture', toFloat)
    .option('--clip <clipId>', 'a clip the comment points at; repeatable', collect)
    .option('--track <trackId>', 'the track a stretch comment points at')
    .option('--revision <n>', opt('comment', 'expectedRevision'), toInt)
    .action(async (assetType: string, id: string, body: string, opts: Record<string, unknown>, command: Command) => {
      if (!(COMMENT_ASSET_TYPES as readonly string[]).includes(assetType)) {
        throw new CliError(`assetType is one of ${COMMENT_ASSET_TYPES.join(', ')}, got "${assetType}".`, EXIT.USAGE)
      }
      const anchor = anchorFrom(opts)
      const { client, ctx } = makeClient(command)
      const thread = await client.createComment({
        assetType: assetType as CommentAssetType,
        id,
        body,
        ...(opts.mention !== undefined ? { mentions: opts.mention as string[] } : {}),
        ...(anchor ? { anchor } : {}),
        ...(opts.revision !== undefined ? { expectedRevision: opts.revision as number } : {}),
      })
      emit(thread, ctx, showThread('Started'))
    })

  group
    .command('reply')
    .description('Reply to a comment thread, by the id of its first message.')
    .argument('<commentId>', opt('comment', 'commentId'))
    .argument('<body>', opt('comment', 'body'))
    .option('--mention <userId>', opt('comment', 'mentions'), collect)
    .action(async (commentId: string, body: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const thread = await client.replyToComment(commentId, { body, ...(opts.mention !== undefined ? { mentions: opts.mention as string[] } : {}) })
      emit(thread, ctx, showThread('Replied to'))
    })

  group
    .command('resolve')
    .description('Resolve a comment thread, with an optional closing note written as a reply.')
    .argument('<commentId>', opt('comment', 'commentId'))
    .option('--note <text>', opt('comment', 'note'))
    .action(async (commentId: string, opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const thread = await client.resolveComment(commentId, { resolved: true, ...(opts.note !== undefined ? { note: opts.note as string } : {}) })
      emit(thread, ctx, showThread('Resolved'))
    })

  group
    .command('reopen')
    .description('Open a resolved comment thread again.')
    .argument('<commentId>', opt('comment', 'commentId'))
    .action(async (commentId: string, _opts: Record<string, unknown>, command: Command) => {
      const { client, ctx } = makeClient(command)
      const thread = await client.resolveComment(commentId, { resolved: false })
      emit(thread, ctx, showThread('Reopened'))
    })
}
