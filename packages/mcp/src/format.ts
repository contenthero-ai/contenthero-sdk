/**
 * Helpers that turn SDK results and errors into MCP CallToolResult content.
 * Tool errors are returned as `isError` results (not thrown) so the agent sees
 * a readable message instead of a transport failure.
 */

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
// The spec's own spelling of the key that binds a result to its widget. See `server.ts` for why only the
// constants come from this package and not its server helpers.
import { aspectLabel, countPhrase } from '@contenthero-ai/brand-ui'
import { RESOURCE_URI_META_KEY } from '@modelcontextprotocol/ext-apps'

/**
 * ⭐⭐⭐ **EVERY SPELLING OF "THIS RESULT BELONGS TO THE GENERATION WIDGET", IN ONE PLACE.**
 *
 * This object was written out by hand at SIX call sites, each naming `GENERATION_WIDGET_URI` twice. That is
 * twelve copies of one URI, and the widget's resource uri carries the package version, so every publish
 * rewrites all twelve. One missed copy points a host at a resource that no longer exists, and the symptom is
 * a blank frame in that host only.
 *
 * ⛔ **`openai/outputTemplate` IS THE THIRD SPELLING AND THE REASON THIS CONVERGED NOW.** Adding it to six
 * hand-written literals would have made eighteen copies. Adding it here makes one.
 */
const WIDGET_META = {
  [RESOURCE_URI_META_KEY]: GENERATION_WIDGET_URI,
  ui: { resourceUri: GENERATION_WIDGET_URI },
  'openai/outputTemplate': GENERATION_WIDGET_URI,
} as const
import { GENERATION_WIDGET_URI } from './widget-resource.js'
import { lastAnswer } from './answer-capture.js'
import type {
  PicturePart,
  ProjectPicturePart,
  ProjectParts,
  Avatar,
  AvatarListResult,
  VoiceListResult,
  BrandKitListResult,
  FolderListResult,
  SpaceListResult,
  TagListResult,
  TrackedAccountListResult,
  AddTrackedAccountsResult,
  ConnectedAccountListResult,
  ProjectSummary,
  ProjectShare,
  MediaShare,
  ProjectVersionListResult,
  ExportListResult,
  CreatedProjectVersion,
  RestoredProjectVersion,
  ProjectSettings,
  UndoResult,
  Account,
  Charge,
  BrandKit,
  BrandKitAccount,
  BrandKitSummaryRead,
  BrandKitSectionsRead,
  BrandKnowledgeItem,
  BrandKnowledgeDetail,
  BrandKnowledgeListResult,
  BrandKnowledgeMatch,
  ConnectedAccount,
  CostEstimate,
  CreateAvatarResult,
  Template,
  TemplateSummary,
  TemplateListResult,
  StyleLibrary,
  StyleLibraryDetail,
  StyleLibraryListResult,
  CommentListResult,
  CommentThread,
  AppItemListResult,
  AppSchema,
  AppIndexEntry,
  BlindTest,
  BlindTestSummary,
  TierList,
  TierListDetail,
  Generation,
  JobKind,
  JobStatus,
  JobStatusResult,
  GenerationOutput,
  OutputLayer,
  GenerateResult,
  EditAudioResult,
  MediaListResult,
  SearchMediaPage,
  FolderContents,
  ProjectListResult,
  MediaBatchResult,
  ResolvedMediaBatchItem,
  CreateUploadResult,
  SignedUploadPart,
  ListedUploadPart,
  ImportedMedia,
  LocalImportDetail,
  LocalImportEstimate,
  UploadedFont,
  UploadedMedia,
  ModelInfo,
  PlatformSummary,
  PlatformSchema,
  Stage,
  Space,
  CardAsset,
  Post,
  CardDetail,
  CardListResult,
  StageListResult,
  CardSummary,
  Tag,
  PublishResult,
  TrackedAccount,
  ContentSummary,
  ContentDetail,
  ContentAnalysisResult,
  ContentAnalysisKind,
  ContentAnalysisCostEstimate,
  ContentScenesResult,
  ContentVideoResult,
  ContentListResult,
  TrackedAccountDetail,
  Transcription,
  TranscribeCostEstimate,
  LinkTranscription,
  DownloadResult,
  Voice,
  ApplyEditorOpsResult,
  ProjectDetail,
  ViewResult,
  LayerTypeCatalog,
  LayerSchemaIndex,
  LayerSchemaEntry,
  TimelineTypeCatalog,
  TimelineSchemaIndex,
  TimelineSchemaEntry,
  TranscriptResult,
  MediaTranscriptResult,
  ExportJob,
  ExportQuote,
  ExportFormatCatalog,
  LinkFormats,
  CodeGuide,
  EffectList,
  EffectDetail,
  CodeDiagnostic,
  BrandImportOutcome,
  AudioMapAnswer,
  EvidenceSheet,
  DeleteAssetType,
  DeleteResult,
} from '@contenthero/sdk'
import { describeLevels, type LevelsPart } from '@contenthero/sdk'
import { ConflictError, ContentHeroError, matchingToolSentence, operationInputs, toolForModel, headlineMetric, secondaryMetric, formatMetric, describeStyleLibraryPins, describeCommentThread, describeAccountIdsNotFound, describeEmptyReason, statusTarget, statusTargetOf, LimitError, RateLimitError, ServiceUnavailableError, chargeSentence, describeAudioMap, describeContentVideoWindow, describeEvidenceSheet, describeClip, describeContentSlides, describeJobWait, contentVideoLabel, describeCodeWarnings, describeContentVideo, describeVideoCostDetail, contentVideosPending, describeCrop, describeDocumentFindings, describePartsAsked, describeModulesIndex, PASS_REVISION_LINE, describeEditorOps, describeExportLoudness, describeExportShareLink, describeFileSize, describeComputerFile, describeAudioFacts, describeInputLimits, describeInputModes, describePromptReferenceTags, describeInputRules, describeLimit, describeLoudness, describeMediaShare, describeProjectShare, describeProjectShareLink, describeReferences, describeRenderFailure, describeRenderCredits, describeDeviceBlocked,describeRenderProgress, describeAdjusted, describeSoundMeasurement, describeSourceSound, describeSegmentWords, describeWordTiming, describeAudioMapSummary, describePicturePart, describeProjectPicture, isProjectParts, describeReserved, describeScope, describeTranscribeCost, describeLinkTranscription, describeTranscriptionState, transcriptionSource, itemHandle, importedMediaFrom, withCodeWarnings, withExportLoudness } from '@contenthero/sdk'

export function text(body: string, isError = false): CallToolResult {
  return { content: [{ type: 'text', text: body }], isError }
}

/** What a paid call cost, in one line: the SDK's one wording (`chargeSentence`). */
export const chargeLine = (charge: Charge | null | undefined): string | null => chargeSentence(charge)

/**
 * The charge as data, for a result's `structuredContent`: the charge itself and its sentence.
 *
 * ⭐ A HOST MAY HAND THE MODEL `structuredContent` INSTEAD OF THE TEXT. Measured 2026-09-30 on claude.ai: a
 * finished generation reached the agent as its widget data alone, so the cost line in the text never arrived and
 * an agent could not tell what it had spent, which is the whole point of a receipt. Every result that carries
 * structured data carries its charge there too.
 */
export function chargeData(charge: Charge | null | undefined): { charge?: Charge; cost?: string } {
  const line = chargeLine(charge)
  return charge && line ? { charge, cost: line } : {}
}

/** `result` with the cost line added to its text and its charge to its structured data, so every paid tool reports what it cost the same way. */
export function withCharge(result: CallToolResult, charge: Charge | null | undefined): CallToolResult {
  const line = chargeLine(charge)
  if (!line) return result
  const content = [...result.content]
  const first = content.findIndex((c) => c.type === 'text')
  if (first === -1) content.unshift({ type: 'text', text: line })
  else content[first] = { ...content[first], text: `${(content[first] as { text: string }).text}\n${line}` } as (typeof content)[number]
  const structured = result.structuredContent ? { structuredContent: { ...result.structuredContent, ...chargeData(charge) } } : {}
  return { ...result, content, ...structured }
}

/**
 * An attachment for a finished generation: the bytes to inline, or a link for the host to render.
 *
 * ⭐⭐⭐ **THE SHAPE FOLLOWS THE MEDIUM, NOT OUR PREFERENCE.** MCP's `ContentBlock` union is
 * `text | image | audio | resource_link | resource`. Images and audio have first-class blocks and are small
 * enough to carry as bytes, so they are EMBEDDED: that is what makes them render in the chat and what makes
 * them outlive any URL. Video has no block of its own and would be megabytes of base64 inside a transcript,
 * so it travels as a `resource_link`, which is exactly what a working implementation does (verified against
 * the Higgsfield MCP, whose `job_display` returns `[Resource link: ....mp4]`).
 */
export type GeneratedAttachment =
  | { kind: 'bytes'; type: 'image' | 'audio'; data: string; mimeType: string }
  | { kind: 'link'; uri: string; mimeType: string; name: string }

/**
 * A finished generation: the asset URLs and placement outcome, plus the asset ITSELF.
 *
 * ## Why this used to be text only
 *
 * 🚨 **AN AGENT THAT GENERATES AN IMAGE COULD NOT SEE IT.** This returned a header, an outputId and a
 * numbered list of urls, so the model had metadata and nothing else. Measured 2026-09-19 in a real ChatGPT
 * and Claude session: Claude said "I can't see the image myself, only the metadata", and the link it
 * surfaced was dead on arrival because ChatGPT had appended `utm_source=chatgpt.com` to a presigned URL and
 * broken its signature.
 *
 * ⭐ The machinery already existed and was wired to the wrong tools: `mediaBatchResult` and
 * `viewResult` have pushed image blocks for a while. Generation, the surface where a user most wants
 * to SEE the result, was the one that did not.
 *
 * ## ⛔ THE AGENT CANNOT SEE WHAT IT MADE FROM THIS RESULT, AND THAT IS DELIBERATE
 *
 * An `image` block feeds the MODEL's vision; a `resource_link` gives the HOST something to render for the
 * human. So the user sees every variation inline, and the model has a name and a url.
 *
 * ⭐ **`get_media` IS HOW A MODEL ACTUALLY LOOKS AT SOMETHING.** It embeds bytes as image blocks for exactly
 * that purpose, so an agent that needs to judge a result (is the hand wrong, is the text legible, which of
 * these four is best) calls it with the outputId. Embedding bytes HERE instead would spend the user's
 * context on every generation to answer a question they may never ask, and a four-image batch would pay
 * that cost four times over, repeated in every later turn.
 *
 * ⚠️ ATTACHMENTS ARE BUILT BY THE CALLER, not here. This module stays pure, the same split
 * `mediaBatchResult` already uses: the handler decides, the formatter assembles.
 */
/**
 * What the generation WIDGET reads.
 *
 * ⭐⭐ `structuredContent` IS THE WIDGET'S ONLY INPUT. It is a separate channel from `content`: the blocks
 * feed the model and any host without app support, this feeds the UI. Both are emitted, so nothing regresses
 * where widgets are unsupported and nothing is duplicated where they are.
 *
 * ⚠️ URLS ONLY, NEVER BYTES. The widget runs in the host's frame and fetches media itself, and our
 * capability urls carry their token in the QUERY STRING, so `<video src>` loads one directly with no header
 * to set. Embedding base64 here would pay the context cost twice over.
 */
/**
 * ⭐⭐ HOW PROSE NAMES AN ITEM: its short id (the one every tool takes first; the UUID when it has none), then its app link when the server sent one.
 *
 * ONE spelling everywhere, so an agent learns it once and can hyperlink any item for the person. The link is the
 * server's `appUrl`, never composed here: this module once built its own studio links, and their format drifted
 * from the app's. An item whose type carries no `appUrl` (or an older server) simply renders its id.
 */
export function idOf(item: { id: string | null; shortId?: string | null; appUrl?: string | null }, label = 'id'): string {
  const id = item.shortId || item.id
  return item.appUrl ? `${label} ${id}, appUrl ${item.appUrl}` : `${label} ${id}`
}

/** The same appUrl, after a url a line already shows. */
function linkAfter(appUrl: string | null | undefined): string {
  return appUrl ? ` (appUrl ${appUrl})` : ''
}

/**
 * What the widget is handed, for ANY media this server produces.
 *
 * ## ⭐⭐⭐ ONE BUILDER, BECAUSE "WHAT DOES THE WIDGET SHOW" IS ONE QUESTION
 *
 * The payload used to be derivable only from a `Generation`, so every tool that produced media by another
 * route had no way to render at all. `generate_audio` and `edit_audio` returned plain text, which is why
 * audio has been invisible in a chat for this entire feature. That was not a decision anybody made; it is
 * what happens when the only door into the widget is shaped like one caller.
 *
 * ⚠️ Everything past `outputId`, `contentType` and `urls` is OPTIONAL, because a caller that genuinely has
 * no model, prompt or aspect must be able to render rather than invent them. The widget already renders
 * nothing for a null chip.
 */
export interface MediaWidgetItem {
  url: string
  /** A still for a video, so a tile shows something before anyone presses play. */
  posterUrl?: string | null
  /** The reference a person copies and the API accepts: `<outputId>` or `<outputId>-<n>`, one-based. */
  name: string
  contentType: 'image' | 'video' | 'audio'
  /** `"W:H"`. Null for audio, and null when nothing measured it. */
  displayAspect?: string | null
  /**
   * Where this thing lives IN THE PRODUCT.
   *
   * ⛔ **NOT `studioUrl`, WHICH IS WHAT IT WAS CALLED AND WHAT MADE THE THINKING WRONG.** Naming a field
   * after one destination made "does an export belong in the studio detail view" sound like a question
   * worth answering; it is not, because an export belongs to the editor and canvas. Whoever builds the
   * payload knows where its media lives, so they supply the link and the widget just opens it.
   *
   * ⚠️ Optional. Absent means there is nowhere to go, and the Open button does not render.
   */
  openUrl?: string
  /**
   * The token the API accepts for this item: `<outputId>` or `<outputId>-<n>`, one-based.
   *
   * ## ⛔⛔ ITS ABSENCE IS WHAT HIDES ANIMATE, EDIT AND RECREATE
   *
   * Those verbs all end in a tool call that has to NAME this thing: `referenceImages` takes "a URL or a
   * previous output id". A project export has an exportId, which no generate tool resolves, so offering to
   * animate one produces a message the agent cannot act on and a person cannot tell was never going to
   * work. Download is always offered, because a file is always a file.
   *
   * ⚠️ This was already wrong for audio the moment it started rendering: Recreate emitted `model:` and
   * `prompt:` with nothing after them, from a payload that carries neither.
   */
  reference?: string
  /** Per-item chip, for a mixed set where the items do not share one model. */
  modelName?: string | null
  modelBrandColor?: string | null
  modelIconKey?: string | null
  /**
   * ⭐⭐⭐ **THE SMALL PICTURE, WHICH IS WHAT A TILE MUST PAINT.**
   *
   * The tile used to point `<img src>` at `url`, the master. Masters are 1.7 to 2.9 MB, so ten tiles is
   * about 25 MB over a browser's ~6 connections per origin: measured as five to ten minutes of Laurel
   * skeletons, with some tiles never arriving at all.
   *
   * ⛔⛔ **PAINTING ONLY. NEVER SAVED, NEVER DOWNLOADED.** A preview is 1600px at WebP quality 80. Handing
   * it to someone who asked to download their asset is a silent quality downgrade, so Download stays on
   * `url` and the detail view uses this only as its first paint before the master arrives.
   *
   * Null when no derivative exists, in which case the master is the only address there is.
   */
  previewUrl?: string | null
  /**
   * Which library this came from, so the widget knows whether Recreate applies.
   *
   * ⚠️ Only a CREATION was ever generated. Offering "generate this again" on an upload or a stock clip is
   * an action the agent cannot carry out, which is the same defect as offering Animate on an export.
   */
  source?: 'creations' | 'uploads' | 'stock' | null
  /**
   * ⛔⛔ THERE IS NO PER-ITEM `prompt` HERE, AND ITS ABSENCE IS DELIBERATE.
   *
   * It was, so Recreate could quote it. A prompt is the largest field on an item, and `show_media` carries
   * up to a hundred: measured, sixty items cost 165 KB of context with prompts embedded, against a tool
   * whose whole justification is that its cost does not grow with the count.
   *
   * ⭐ Recreate names the ITEM instead and lets the agent read its settings, which is the rule this file
   * already applies to urls: "the messages name an output id, not a url". A reference is 36 characters and
   * resolves to everything, including a prompt too long to have embedded safely anyway.
   *
   * ⚠️ `modelId` STAYS. It is about twenty characters, it does not grow, and it lets the message say which
   * model without a lookup. Its reader is the agent, which needs the token; the chip is the opposite case
   * and renders nothing rather than an id.
   */
  modelId?: string | null
}

/**
 * What the widget is handed, for ANY media this server produces.
 *
 * ## ⭐⭐⭐ A SET OF ITEMS, AND A GENERATION IS THE SPECIAL CASE WHERE THEY SHARE A SHAPE
 *
 * The payload used to BE a generation: one `outputId`, one `contentType`, one model chip, one prompt and
 * one aspect ratio shared by every tile. That shape is why nothing but a generation could render. Ten
 * library items from ten different generations do not fit it, and neither does an upload, an import or a
 * project export.
 *
 * ⭐ Generalizing to items costs nothing at the call site and removes the whole class: a generation is now
 * "items that happen to share a model, a prompt and a shape", which is a property of the data rather than
 * a mode anyone has to select. The widget derives its layout from that property.
 *
 * ⚠️ Everything shared is OPTIONAL, because a caller that genuinely has no model, prompt or aspect must be
 * able to render rather than invent them. The widget renders no chip for a null name.
 */
export interface MediaWidgetInput {
  /** The generation these items came from, when they came from one. Absent for a mixed set. */
  outputId?: string
  items: readonly MediaWidgetItem[]
  /** Shared chip, when every item shares it. */
  modelId?: string
  modelDisplayName?: string | null
  modelBrandColor?: string | null
  modelIconKey?: string | null
  prompt?: string | null
  /** Shared shape, when every item shares it. Its presence is what makes the layout a ROW. */
  displayAspect?: string | null
  /** Shared medium, when every item shares it. */
  contentType?: 'image' | 'video' | 'audio'
}

export function mediaWidgetData(input: MediaWidgetInput) {
  return {
    outputId: input.outputId ?? null,
    contentType: input.contentType ?? null,
    modelId: input.modelId ?? '',
    /**
     * ⛔⛔ **NULL WHEN THERE IS NOTHING TO NAME, AND THE WIDGET MUST RENDER NO CHIP.**
     *
     * This used to be `displayName ?? modelId`, fed by a catalog fetch with a `catch` that returned the id.
     * The id reads like a label, so a failed fetch showed as a chip flickering between kebab case and title
     * case rather than as a failure. The name now arrives on the row.
     */
    modelName: input.modelDisplayName ?? null,
    modelBrandColor: input.modelBrandColor ?? null,
    modelIconKey: input.modelIconKey ?? null,
    displayAspect: input.displayAspect ?? null,
    /** Verbatim. Some prompts are JSON-shaped because the person authored one; that object IS the prompt. */
    prompt: input.prompt ?? null,
    items: input.items.map((it) => ({
      url: it.url,
      posterUrl: it.posterUrl ?? null,
      name: it.name,
      contentType: it.contentType,
      displayAspect: it.displayAspect ?? null,
      openUrl: it.openUrl ?? null,
      reference: it.reference ?? null,
      modelName: it.modelName ?? null,
      modelBrandColor: it.modelBrandColor ?? null,
      modelIconKey: it.modelIconKey ?? null,
      previewUrl: it.previewUrl ?? null,
      source: it.source ?? null,
      modelId: it.modelId ?? null,
    })),
  }
}

/** The outputs that have a file, in slot order: what a card or a list can show. */
function landedOutputs(gen: { outputs?: GenerationOutput[] }): Array<GenerationOutput & { url: string }> {
  return (gen.outputs ?? []).filter((o): o is GenerationOutput & { url: string } => typeof o.url === 'string' && o.url.length > 0)
}

/** Where a layer separation's output sits: the base, or a part by name with its box in the base image's pixels. */
function layerPlace(l: OutputLayer): string {
  if (!l.box) return 'base'
  const { x, y, width, height } = l.box
  return `${l.name ?? 'layer'}, box x ${x} y ${y} width ${width} height ${height}`
}

/** An output's name in a line: its media id, and which stem it is, or where it sits, when it is one of a split's or a layer set's. */
function outputName(o: GenerationOutput): string {
  if (o.stem) return `${o.mediaId} (${o.stem})`
  if (o.layer) return `${o.mediaId} (${layerPlace(o.layer)})`
  return o.mediaId
}

/** One line per output: its media id and file (and link), or its status when it produced nothing. */
function outputLines(gen: { outputs?: GenerationOutput[] }): string[] {
  return (gen.outputs ?? []).map((o) => (o.url ? `${outputName(o)}: ${o.url}${linkAfter(o.appUrl)}` : `${outputName(o)}: ${o.status}`))
}

/** A generation's widget payload. A thin adapter over {@link mediaWidgetData}, not a second builder. */
export function generationWidgetData(
  gen: Generation,
  posterUrls: readonly (string | null)[] = [],
) {
  // Each LANDED output, named by its own media reference and carrying its own links (7.44). Nothing is paired by
  // index, so a failed output can no longer shift the name or link of the outputs after it.
  const landed = landedOutputs(gen)
  return mediaWidgetData({
    outputId: gen.outputId,
    contentType: gen.contentType,
    modelId: gen.modelId,
    modelDisplayName: gen.modelDisplayName,
    modelBrandColor: gen.modelBrandColor,
    modelIconKey: gen.modelIconKey,
    /**
     * ⭐ SHARED, which is what makes a generation render as a ROW. Every variation of one generation has
     * the same shape by construction, so the widget lays them out side by side for comparison rather than
     * as a mixed grid.
     */
    displayAspect: gen.displayAspect,
    prompt: gen.prompt,
    items: landed.map((o, i) => ({
      url: o.url,
      posterUrl: posterUrls[i] ?? null,
      name: o.mediaId,
      contentType: gen.contentType,
      displayAspect: gen.displayAspect ?? null,
      // ⭐ THE SERVER'S LINK for this output. The app owns its own URLs; this module composed them once and they
      // drifted into a second format.
      openUrl: o.appUrl,
      // Every generation output is referenceable by its media id, which is what makes Animate and Edit meaningful.
      reference: o.mediaId,
      // This output's own preview, minted by the server; null where none exists, and the tile paints the master.
      previewUrl: o.previewUrl ?? null,
      // A generation is, by definition, something that was generated.
      source: 'creations' as const,
      modelId: gen.modelId,
    })),
  })
}

export function completedResult(
  gen: Generation,
  attachments: GeneratedAttachment[] = [],
  posterUrls: readonly (string | null)[] = [],
): CallToolResult {
  const landed = landedOutputs(gen)
  const noun = landed.length === 1 ? gen.contentType : `${gen.contentType}s`
  /**
   * ⭐⭐ **ONE TEXT LIST, AND NO `resource_link` BLOCKS. THREE REPRESENTATIONS OF ONE URL WAS TWO TOO MANY.**
   *
   * This went through both extremes before landing here. Listing the urls in prose AND attaching a link per
   * output printed every url twice. Suppressing the prose left the links alone, and a host renders those as
   * `name: uri` with NO SEPARATOR BETWEEN THEM, so url 1 ended flush against filename 2 and anything
   * splitting on whitespace read a corrupted token. Measured at all three boundaries of a four-image batch.
   *
   * ⛔ THE SEPARATOR WAS NEVER OURS TO ADD. Our text block ends with a newline; the run-together is the host
   * concatenating sibling blocks, and no content we emit can put a break between two of them.
   *
   * ⭐ So the fallback is the thing we fully control: one newline-delimited list. The widget is the surface
   * that renders, and this is what a host without app support (or a model reading the transcript) gets. It
   * costs less than the links did and it cannot be run together by anybody.
   */
  /**
   * ⭐ **THE ID IS AN ACCEPTABLE FALLBACK HERE AND NOWHERE ELSE.** This block's reader is the model, for
   * whom `gpt-image-2` is a true and directly useful token. The widget's chip has a human reader, for whom
   * the same string is an unexplained failure wearing a label's clothes, so there it renders as nothing.
   */
  const header = `Done. ${landed.length} ${noun} from ${gen.modelDisplayName ?? gen.modelId} (outputId ${jobName({ id: gen.outputId, shortId: gen.shortId, appUrl: gen.appUrl })}):`
  // Each output by its media id, the name to pass back, so no reader numbers anything; one that produced nothing is
  // listed by its status, so the others keep their own numbers.
  const lines = [header, ...outputLines(gen)]
  const madeFrom = describeReferences(gen.references)
  if (madeFrom.length > 0) lines.push('Made from:', ...madeFrom.map((r) => `  ${r}`))
  const p = gen.placement
  if (p) {
    if (p.projectType === 'canvas') {
      lines.push(
        `Placed as a canvas layer (id ${p.layerId ?? p.itemId ?? 'resolved'}) on slide ${p.slideId ?? 'resolved'}. Use that layer id to chain further ops (animate, reposition, reorder, set as background).`,
      )
    } else {
      lines.push(
        `Placed on the timeline (clip id ${p.itemId ?? 'resolved'}). Use that clip id to chain further ops.`,
      )
    }
    if (p.warnings?.length) lines.push(`Placement notes: ${p.warnings.join('; ')}`)
  }
  const cost = chargeLine(gen.charge)
  if (cost) lines.push(cost)

  // ⚠️ A TRAILING NEWLINE, because a host concatenates blocks without inserting one. Without it the last
  // url ran straight into the next block's rendering, producing `...MBCo_Kkcfe3bafb-...-1.png: https://...`
  // and a token that anything splitting on whitespace would read as part of the filename.
  const content: CallToolResult['content'] = [{ type: 'text', text: lines.join('\n') + '\n' }]
  for (const a of attachments) {
    if (a.kind === 'bytes') {
      content.push({ type: a.type, data: a.data, mimeType: a.mimeType })
    } else {
      // A `resource_link` names the bytes without carrying them. The uri is a capability url, so it does not
      // expire and appended query parameters cannot invalidate it.
      content.push({ type: 'resource_link', uri: a.uri, name: a.name, mimeType: a.mimeType })
    }
  }
  /**
   * ⭐⭐⭐ **THE `_meta` KEY IS WHAT MAKES A WIDGET APPEAR.** Without it the host has an HTML resource it was
   * never told to mount, and the result renders as blocks alone. With it, a host that supports MCP Apps
   * shows the widget and a host that does not ignores the key entirely.
   *
   * ⚠️ Emitted ALONGSIDE the blocks, never instead of them. Two mechanisms, one of which is better where it
   * exists: ChatGPT and Claude get the widget, anything else still gets an image it can draw.
   */
  return {
    content,
    isError: false,
    structuredContent: { ...generationWidgetData(gen, posterUrls), ...chargeData(gen.charge) },
    _meta: WIDGET_META,
  }
}

/** Suggested seconds to wait before re-polling a job, by content type. */
export function pollAfterSecondsFor(contentType: string): number {
  return contentType === 'image' ? 5 : 15
}

/**
 * How to call `get_status`, written as the call itself.
 *
 * ⚠️ THE ARGUMENT IS `ids` AND IT IS AN ARRAY, ALWAYS, even for one job. Every handoff here used to say "call the
 * status tool with this outputId", which names a parameter that does not exist: an agent following the sentence
 * literally sends the singular and the schema rejects it. Naming the shape in prose is what drifted, so these
 * messages now print the call instead, and every site shares this one function. `kind` is printed for an id the
 * status route cannot place alone: a full UUID, or a post's id, which names its analysis.
 */
export function getStatusCall(ids: readonly string[], kind?: JobKind): string {
  return `get_status { ids: [${ids.map((id) => `"${id}"`).join(', ')}]${kind ? `, kind: "${kind}"` : ''} }`
}

/**
 * A job as the call that started or finished it returned it: its full id, its short id when it has one, its page in the
 * app, and its kind. Every answer that starts or returns a job names it through this, so each one carries an id
 * `get_status` takes and the job's link, finished or still running.
 */
export interface JobHandle {
  id: string
  shortId?: string | null
  appUrl?: string | null
  kind: JobKind
}

/** The call that waits on these jobs, by the SDK's one rule (`statusTarget`). They share a kind. */
export function statusCallFor(jobs: readonly JobHandle[]): string {
  const targets = jobs.map(statusTarget)
  return getStatusCall(targets.map((t) => t.id), targets.find((t) => t.kind)?.kind)
}

/** A job by the id `get_status` follows it by, with its link when known (the SDK's one handle formatter). */
export function jobName(job: Omit<JobHandle, 'kind'>): string {
  return itemHandle(job)
}

/** What a still-running generation already knows about the shape of its own result. */
export interface PendingShape {
  contentType: 'image' | 'video' | 'audio'
  modelId: string
  /** `"W:H"` as requested. Absent for audio and for `auto`/`adaptive`. */
  displayAspect?: string | null
  /** How many outputs were asked for, so the widget draws that many placeholders. */
  expected?: number
  /**
   * ⭐⭐⭐ **EVERYTHING THE REQUEST ALREADY KNEW, SO THE CARD IS NOT BLANK WHILE IT WAITS.**
   *
   * The prompt, the model and the shape are all decided at SUBMIT. The card used to show none of them
   * until the generation FINISHED and the completed row carried its own provenance, so the whole loading
   * period, which is the part a person actually watches, displayed placeholders and nothing else.
   *
   * ⛔ `modelName` IS RESOLVED, NEVER THE ID. `gpt-image-2.5-flare` reads enough like a label that
   * printing one turns a lookup failure into a cosmetic bug nobody can diagnose, which is exactly how the
   * chip once came to flicker between kebab case and title case. Null renders no chip.
   */
  prompt?: string | null
  modelName?: string | null
  modelBrandColor?: string | null
  modelIconKey?: string | null
}

/**
 * A slow job that did not finish within the smart-wait window.
 *
 * ## ⭐⭐⭐ THIS IS WHERE THE SKELETONS COME FROM, AND WHY IT IS THE ONLY PLACE THEY COULD
 *
 * A generation returns one of two ways: it finished inside the smart wait, in which case there is nothing
 * to show a spinner for, or it did not, and until now that produced ONE SENTENCE of prose asking the agent
 * to poll. Every video takes that path. So the person who waited longest got the least: a paragraph, while
 * the same job in the studio shows placeholder cards filling in.
 *
 * ⛔ **THE FIX IS NOT TO MAKE `generate_*` RETURN EARLY.** That would hand every host the pending path,
 * including hosts with no MCP Apps support, which would lose the inline image they get today. The pending
 * path already exists and already reaches exactly the people who are waiting.
 *
 * ⚠️ **THE TEXT STAYS, WORD FOR WORD.** It is what a host without app support renders, and it is what the
 * AGENT reads to know it must poll. The widget is added ALONGSIDE it, not instead of it: an agent that
 * stopped polling because the prose was replaced by a payload it cannot see would leave the generation
 * unclaimed.
 *
 * ⚠️ No model NAME here, and that is deliberate. Resolving one would mean a second network call from
 * inside a `catch`, which is the exact shape that produced a chip flickering between kebab case and title
 * case. The widget polls `get_status`, and the name arrives with the first response.
 */
export function pendingResult(
  job: { outputId: string; shortId?: string | null; appUrl?: string | null },
  pollAfterSeconds = 15,
  shape?: PendingShape,
): CallToolResult {
  const { outputId } = job
  const handle: JobHandle = { id: outputId, shortId: job.shortId, appUrl: job.appUrl, kind: 'output' }
  /**
   * ⚠️ THE REASSURANCE MUST MATCH THE MEDIUM. This said "This is normal for video" on every pending result,
   * including image jobs, where it reads as the server describing something other than what was asked for.
   * `shape` is present precisely when we know which medium it is.
   */
  const normal = shape?.contentType === 'image' ? '' : ' This is normal for video.'
  const prose = `Still rendering (outputId ${jobName(handle)}).${normal} Call ${statusCallFor([handle])} in ~${pollAfterSeconds}s [poll_after_seconds: ${pollAfterSeconds}] to get the final URLs.`
  if (!shape) return text(prose)
  return {
    content: [{ type: 'text', text: prose }],
    structuredContent: {
      outputId,
      appUrl: job.appUrl ?? null,
      status: 'processing',
      contentType: shape.contentType,
      modelId: shape.modelId,
      // ⭐ Carried from the REQUEST, so the chip and the prompt are on the card from the first frame
      // rather than appearing only once the generation finishes. Null still means render nothing.
      modelName: shape.modelName ?? null,
      modelBrandColor: shape.modelBrandColor ?? null,
      modelIconKey: shape.modelIconKey ?? null,
      displayAspect: shape.displayAspect ?? null,
      prompt: shape.prompt ?? null,
      /** At least one, or the widget renders a grid with nothing in it and looks broken rather than busy. */
      expected: Math.max(1, shape.expected ?? 1),
      pollAfterSeconds,
      items: [],
    },
    _meta: WIDGET_META,
  }
}

/** Synchronous audio result (already complete on submit). */
/**
 * Synchronous audio: already complete when the call returns.
 *
 * ## ⛔⛔⛔ THIS RENDERED NOTHING FOR THE ENTIRE LIFE OF THE WIDGET
 *
 * Audio has a first-class MCP block AND the widget plays it, and neither reached anyone, because this
 * builder returned plain text and `generate_audio` was never added to the hand-maintained list of tools
 * that declare a widget. Nobody decided audio should be invisible; it is what an allowlist does to
 * anything nobody remembered to add.
 *
 * ⚠️ No model name, brand or aspect here: a synchronous result carries none of them, and inventing them
 * would be worse than a chip that renders nothing. Audio has no shape, so `displayAspect` is genuinely
 * null rather than unknown.
 */
/**
 * What a song adds to its answer: whether the provider kept it for a later plan, and its sung words with their times.
 * The words are printed, not only carried in the structured data, because the times are what a caller lays captions
 * or a later plan's chunk boundaries on.
 */
function musicLines(result: GenerateResult | EditAudioResult): string[] {
  const lines: string[] = []
  if ('storedForInpainting' in result && result.storedForInpainting) {
    lines.push('Stored for inpainting: a later compositionPlan can reuse stretches of this song by its outputId.')
  }
  const words = 'wordTimestamps' in result ? result.wordTimestamps : undefined
  if (words?.length) {
    const s = (ms: number) => (ms / 1000).toFixed(2)
    lines.push(`Sung words (${words.length}, start to end in seconds):`, ...words.map((w) => `${s(w.startMs)} to ${s(w.endMs)} ${w.word}`))
  }
  return lines
}

export function audioResult(result: GenerateResult | EditAudioResult): CallToolResult {
  const landed = landedOutputs(result)
  const header = `Done. Audio generated (outputId ${jobName({ id: result.outputId, shortId: result.shortId, appUrl: result.appUrl })}):`
  const prose = [header, ...outputLines(result), ...musicLines(result), chargeLine(result.charge)]
    .filter((l): l is string => !!l)
    .join('\n')
  if (!landed.length) return text(prose)
  return {
    content: [{ type: 'text', text: prose }],
    structuredContent: {
      ...chargeData(result.charge),
      ...('wordTimestamps' in result && result.wordTimestamps && { wordTimestamps: result.wordTimestamps }),
      ...('storedForInpainting' in result && result.storedForInpainting && { storedForInpainting: true }),
      ...mediaWidgetData({
        outputId: result.outputId,
        contentType: 'audio',
        // The model travels on the completed audio response, so the card names it like any other generation.
        modelId: result.modelId,
        modelDisplayName: result.modelDisplayName,
        modelBrandColor: result.modelBrandColor,
        modelIconKey: result.modelIconKey,
        items: landed.map((o) => ({
          url: o.url,
          name: o.mediaId,
          contentType: 'audio' as const,
          // Audio has no shape, so there is nothing for a tile to take.
          displayAspect: null,
          openUrl: o.appUrl,
          reference: o.mediaId,
        })),
      }),
    },
    _meta: WIDGET_META,
  }
}

/**
 * In-place clip enhancement or split: ONE JOB PER SOURCE, so the agent gets every outputId.
 *
 * Reporting only the first would let an agent see one recording finish and call the whole edit done, while the
 * other recordings were still running. The applied-automatically note matters too: unlike every other async
 * tool here, the caller does NOT place the result, so without saying so an agent would reasonably try to.
 */
export function inPlaceAudioResult(result: EditAudioResult, operation: 'enhance' | 'split' = 'enhance'): CallToolResult {
  const jobs = result.jobs ?? []
  const split = operation === 'split'
  if (jobs.length === 0) {
    return text(result.note ?? `Nothing to ${split ? 'split' : 'enhance'}: no audible clips in that selection.`)
  }
  const handles = jobs.map((j): JobHandle => ({ id: j.outputId, shortId: j.shortId, appUrl: j.appUrl, kind: 'output' }))
  const lines = jobs.map(
    (j, i) =>
      `${i + 1}. outputId ${jobName(handles[i]!)} covers ${j.clipIds.length} clip${j.clipIds.length === 1 ? '' : 's'}` +
      ` from one source (${j.windows} window${j.windows === 1 ? '' : 's'})` +
      (chargeLine(j.charge) ? `. ${chargeLine(j.charge)}` : ''),
  )
  const poll = `Poll with ${statusCallFor(handles)}`
  const header = split
    ? jobs.length === 1
      ? `Splitting 1 source. ${poll}:`
      : `Splitting ${jobs.length} sources as separate jobs, one per recording. ${poll} (EVERY id, in one call):`
    : jobs.length === 1
      ? `Enhancing 1 source. ${poll}:`
      : `Enhancing ${jobs.length} sources as separate jobs, because a noise profile is estimated per recording. ${poll} (EVERY id, in one call):`
  const footer = [
    split
      ? "Each clip is muted and its stems (vocals, drums, bass, other) are placed under it, each on its own track, automatically when each job lands, so no placement call is needed."
      : 'The enhanced audio is applied to the clips automatically when each job lands, so no placement call is needed.',
    result.silencedClipsExcluded
      ? `${result.silencedClipsExcluded} silenced clip${result.silencedClipsExcluded === 1 ? ' was' : 's were'} skipped.`
      : null,
  ].filter(Boolean) as string[]
  return text([header, ...lines, ...footer].join('\n'))
}

/** Result of a get_cost preflight: the estimate, with nothing generated or charged. */
export function costResult(est: CostEstimate): CallToolResult {
  const what = est.modelId ?? est.contentType ?? 'this generation'
  const credits = `${est.creditsEstimate} credit${est.creditsEstimate === 1 ? '' : 's'}`
  return text(`Estimated cost: ${credits} for ${what}. Nothing ran and nothing was charged.`)
}

/**
 * One generation's status. Used directly for a single id, and per-row by the batch form below.
 *
 * ⭐ A STILL-RUNNING GENERATION REPORTS THE URLS IT ALREADY HAS. `outputUrls` fills in slot by slot,
 * so a 4-image batch can have three finished assets while `status` is still 'processing'. Reporting
 * only "still processing" threw those away and made every caller block on the SLOWEST slot, even
 * though the finished ones are already visible in the app's own grid. The caller can start reviewing
 * immediately and re-poll only for the remainder.
 *
 * ⚠️ THE PARTIAL LIST IS NOT A FINAL ONE, so it never uses `completedResult`'s "Done." header. A
 * caller that stopped at a partial result believing it was complete would silently lose images,
 * which is the failure this is meant to prevent, not cause.
 */
export function generationStatusResult(
  gen: Generation,
  attachments: GeneratedAttachment[] = [],
): CallToolResult {
  /**
   * ⛔⛔ **THIS DROPPED THE ATTACHMENTS AND THEREFORE RENDERED NOTHING.** It called `completedResult(gen)`
   * with no second argument, so POLLING returned text alone even after the generate handlers started
   * attaching blocks. That is the path EVERY async generation takes, which is every video, so the common
   * case stayed blank while the synchronous one worked.
   *
   * ⭐ Found by the `verify:inline` harness in its first run, minutes after it existed. The unit tests could
   * not see it: they call `completedResult` directly and never go through here.
   */
  // An import that found its bytes already held is settled with the item holding them; it reads as that item.
  if (gen.status === 'settled' && gen.alreadyExisted) return importedMediaResult(importedMediaFrom(gen, gen.shortId ?? null))
  if (gen.status === 'settled') {
    const res = completedResult(gen, attachments)
    /**
     * ⛔⛔⛔ **`_meta` IS WHAT MOUNTS A WIDGET. `structuredContent` IS JUST DATA, AND DELETING IT BROKE THE
     * ONE THING THAT MAKES A GENERATION CARD FINISH.**
     *
     * This tool must not DECLARE the widget: `generate_*` already returns one that polls itself, and a
     * second card for the same generation is the duplicate we removed. That is a statement about `_meta`.
     *
     * Deleting `structuredContent` as well looked harmless, and was not. The widget polls by calling this
     * tool through `callServerTool` and reading the payload OUT of the result; that call is answered to the
     * WIDGET, never rendered by the host, so there was never a second card to prevent. With the payload
     * gone the poll read `undefined` on every tick and the card sat on its skeletons until the twenty
     * minute deadline, while the studio showed the images finished. Reported 2026-09-21 as a widget that
     * "never resolves"; the images had been ready for over a minute.
     *
     * ⭐ The completeness guard already draws the line in the right place: it excludes any builder that
     * deletes `_meta`, which is exactly the distinction between "shows a card" and "answers with data".
     */
    delete (res as { _meta?: unknown })._meta
    return res
  }
  const name = jobName({ id: gen.outputId, shortId: gen.shortId, appUrl: gen.appUrl })
  if (gen.status === 'failed') {
    return text(`Generation ${name} failed: ${gen.error ?? 'unknown error'}`, true)
  }
  const secs = pollAfterSecondsFor(gen.contentType)
  const poll = `Call ${statusCallFor([{ id: gen.outputId, shortId: gen.shortId, kind: 'output' }])} again in ~${secs}s [poll_after_seconds: ${secs}]`
  /**
   * ⭐⭐⭐ **THE OUTPUTS THAT HAVE LANDED, WHICH IS WHAT LETS A CARD FILL IN ONE TILE AT A TIME.**
   *
   * Each output carries its file as soon as it is stored, so a running generation answers with the part it has
   * and a tile resolves alone, while the studio beside it does the same.
   */
  const landed = landedOutputs(gen)
  /**
   * ⛔ THE EMPTY CHECK MOVED BELOW `landed`, AND THAT IS THE WHOLE POINT. It used to test `outputUrls`,
   * which is EMPTY for the entire life of a running job, so this function returned prose on every poll
   * and the partial payload below was unreachable. Nothing is known only when NEITHER source has a url.
   */
  if (landed.length === 0) {
    return text(`Generation ${name} is still ${runningWord(gen.status)}. ${poll}.`)
  }
  const noun = landed.length === 1 ? gen.contentType : `${gen.contentType}s`
  const prose = [
    `Partial. ${landed.length} ${noun} ready from ${gen.modelId} (outputId ${name}), more still ${runningWord(gen.status)}:`,
    ...landed.map((o) => `${outputName(o)}: ${o.url}`),
    `NOT the full set. ${poll} for the rest.`,
  ].join('\n')
  /**
   * ⭐⭐⭐ **A PARTIAL ANSWER CARRIES THE PART IT HAS, SO A TILE CAN RESOLVE ALONE.**
   *
   * This returned prose only, so the widget's poll learned nothing until the LAST variation landed and then
   * swapped all of them at once. The studio has always filled each card the moment its own image exists,
   * and the card in a chat sat on three skeletons while two of the three were visibly done next to it.
   *
   * ⚠️ `status` STAYS `processing`, which is what keeps the poll running and keeps the remaining skeletons
   * on screen. `expected` is what says how many are still coming; without it the widget would render two
   * tiles and look finished.
   *
   * ⛔ NO `_meta` HERE EITHER. Same rule as the completed branch: this answers the widget's own question and
   * must not mount a second card.
   */
  return {
    content: [{ type: 'text', text: prose }],
    structuredContent: {
      // Built from the LANDED outputs, which is all a running job has.
      ...generationWidgetData(gen),
      ...chargeData(gen.charge),
      status: 'processing',
      /**
       * ⚠️ NO `expected` HERE, DELIBERATELY. The widget was told how many were asked for when the job started,
       * and anything put here would be a count of what has landed wearing the name of a total. The widget was told the real number by `pendingResult` when the job started and keeps it
       * across polls, which is the one place that actually knows.
       */
      pollAfterSeconds: secs,
    },
  }
}

/**
 * A job in flight in the caller's words. `applying` is the stretch where the work is made and the project is being
 * given it: still running to the caller, who keeps reading the same id until the job is settled or failed.
 */
function runningWord(state: string): string {
  return state === 'applying' ? 'running' : state
}

/** One generation as a line of a batch answer: its state, the files that have landed, and a re-poll hint while unfinished. */
function generationRow(gen: Generation): string {
  const name = jobName({ id: gen.outputId, shortId: gen.shortId, appUrl: gen.appUrl })
  if (gen.status === 'settled') {
    const landed = landedOutputs(gen)
    return `- ${name}: settled | ${landed.map((o) => `${outputName(o)} ${o.url}`).join(', ') || '(no urls)'}`
  }
  if (gen.status === 'failed') {
    return `- ${name}: failed | ${gen.error ?? 'unknown error'}`
  }
  const secs = pollAfterSecondsFor(gen.contentType)
  // Same rule as the single form: surface the slots that already landed rather than making the
  // caller block on the slowest one. The count says the set is incomplete, so a row can never be
  // mistaken for a finished generation.
  const ready = landedOutputs(gen)
  if (ready.length > 0) {
    return `- ${name}: ${runningWord(gen.status)}, ${ready.length} ready so far | ${ready.map((o) => `${outputName(o)} ${o.url}`).join(', ')} [poll_after_seconds: ${secs}]`
  }
  return `- ${name}: ${runningWord(gen.status)} [poll_after_seconds: ${secs}]`
}

/** One or more generations (snapshot or post-wait). Falls through to the single form for one id. */
export function generationBatchResult(
  gens: Generation[],
  attachmentsByOutputId: Record<string, GeneratedAttachment[]> = {},
): CallToolResult {
  // ⚠️ ONLY THE SINGLE FORM ATTACHES. A batch status covering ten generations would embed ten sets of
  // bytes into one result, which is the context blow-up the link design was originally protecting against.
  // The single form is what a caller polling one generation hits, and that is the case worth rendering.
  if (gens.length === 1)
    return generationStatusResult(gens[0]!, attachmentsByOutputId[gens[0]!.outputId] ?? [])
  const rows = gens.map(generationRow)
  const unfinished = gens.filter((g) => g.status !== 'settled' && g.status !== 'failed')
  const tail = unfinished.length
    ? `Still running: call ${statusCallFor(unfinished.map((g) => ({ id: g.outputId, shortId: g.shortId, kind: 'output' as const })))} again.`
    : null
  return text(lines([`${gens.length} generation(s):`, ...rows, tail]))
}

/** Seconds to wait before re-reading a job that is not a generation: exports move fast, the rest are slower reads. */
export function jobPollAfterSeconds(kind: JobKind): number {
  return kind === 'export' ? 5 : 10
}

/**
 * One job of any kind as a line: kind, id, state, why it failed, how far along, its steps, its link, and a re-poll
 * hint while it is unfinished. A generation keeps its own richer line, with the files that have landed.
 */
export function jobStatusRow(status: JobStatusResult): string {
  if (status.state === 'unanswered') return `- ${status.id}: ${unansweredState(status.httpStatus)} | ${status.reason}`
  if (status.kind === 'output') return generationRow(status.detail)
  const parts = [`- ${status.kind} ${status.id}: ${runningWord(status.state)}`]
  if (status.reason) parts.push(`reason: ${status.reason}`)
  if (status.progress !== null && status.progress !== undefined) parts.push(`progress: ${Math.round(status.progress * 100)}%`)
  if (status.steps?.length) {
    parts.push(`steps: ${status.steps.map((st) => `${st.name} ${st.state}${st.reason ? ` (${st.reason})` : ''}`).join(', ')}`)
  }
  if (status.kind === 'add' && status.detail) parts.push(describeAdded(status.detail))
  // A post's analysis or scenes also says where it stands in the queue (an older server omits it).
  if (status.kind === 'content' || status.kind === 'scenes') {
    const wait = describeJobWait(status.detail.status === 'running' ? status.detail.wait : undefined)
    if (wait) parts.push(`wait: ${wait}`)
  }
  if (status.appUrl) parts.push(status.appUrl)
  const unfinished = status.state !== 'settled' && status.state !== 'failed'
  const line = parts.join(' | ')
  return unfinished ? `${line} [poll_after_seconds: ${jobPollAfterSeconds(status.kind)}]` : line
}

/** How an unanswered id reads in its line, by what the server said about it. */
function unansweredState(httpStatus: number): string {
  if (httpStatus === 404) return 'not found'
  if (httpStatus === 403) return 'not permitted'
  if (httpStatus >= 500) return 'could not be read'
  return 'not readable'
}

/**
 * Several jobs, or any job that is not a generation. Every generation keeps the rich answer (`generationBatchResult`);
 * this is for the rest, one line each, with the call to make again while any is unfinished.
 */
export function jobStatusesResult(statuses: JobStatusResult[]): CallToolResult {
  const unfinished = statuses.filter(
    (s): s is JobStatus => s.state !== 'settled' && s.state !== 'failed' && s.state !== 'unanswered',
  )
  const rows = statuses.map(jobStatusRow)
  const head = statuses.length === 1 ? null : `${statuses.length} job(s):`
  // A job whose id alone does not name it (a kind named by something else's id, or a full id) keeps its kind in the
  // call, one call per such kind.
  const groups = new Map<JobKind | undefined, string[]>()
  for (const s of unfinished) {
    const { id, kind } = statusTargetOf(s)
    groups.set(kind, [...(groups.get(kind) ?? []), id])
  }
  const calls = [...groups].map(([kind, ids]) => getStatusCall(ids, kind))
  const tail = calls.length ? `Still running: call ${calls.join(' and ')} again.` : null
  const failed = statuses.length > 0 && statuses.every((s) => s.state === 'failed' || s.state === 'unanswered')
  return text(lines([head, ...rows, tail]), failed)
}

/**
 * A transcription: the transcript under a header naming its source, or, for a post still running, how to follow it
 * (asking again with the same post, free), or why it failed. Every answer carries what it cost.
 */
export function transcriptResult(t: Transcription): CallToolResult {
  const post = transcriptionSource(t)
  const state = describeTranscriptionState(t)
  if (t.status === 'running') {
    const also = `${t.slide !== undefined ? ` and slide ${t.slide}` : ''}${t.wordTimed && t.slide === undefined ? ' and wordTimed' : ''}`
    const follow = `Call transcribe again with contentId "${t.shortId ?? t.contentId}"${also} to follow it${t.wordTimed === false ? '. It is charged once.' : ', which is free.'}`
    return withCharge(text(`${state} ${follow}`), t.charge)
  }
  if (t.status === 'failed') return withCharge(text(state ?? t.error, true), t.charge)
  const lang = t.language ? ` (${t.language})` : ''
  const record = t.outputId ? ` (outputId ${jobName({ id: t.outputId, shortId: t.shortId, appUrl: t.appUrl })})` : ''
  if (post && t.wordCount === 0) return withCharge(text(`No speech was heard in ${post}.`), t.charge)
  const header = `Transcript${post ? ` of ${post}` : ''}${lang}, ${t.wordCount} words${record}:`
  // The post's one video became its live transcript: say where it is read word-timed.
  const where = post && t.slide === undefined ? `get_content with transcript='segments' returns it ${t.wordTimed === false ? 'timed' : 'word-timed'}.` : null
  return withCharge(text([header, '', t.transcript, ...(where ? ['', where] : [])].join('\n')), t.charge)
}

/** transcribe's answer for a video link: the words with the video's facts, or why none could be read. */
export function linkTranscriptResult(t: LinkTranscription): CallToolResult {
  return withCharge(text(describeLinkTranscription(t)), t.charge ?? undefined)
}

/** transcribe's price check for a post: nothing ran and nothing was charged. */
export function transcribeCostResult(est: TranscribeCostEstimate): CallToolResult {
  return text(describeTranscribeCost(est))
}

/** download's answer: each file's name and save link. */
export function downloadResult(r: DownloadResult): CallToolResult {
  const n = r.files.length
  const head = `${n} file${n === 1 ? '' : 's'} to download. Each link names the file, needs no sign-in and does not expire:`
  const rows = r.files.map((f) => `- ${f.name}${f.mediaId ? ` (${f.mediaId})` : ''}: ${f.url}`)
  return { ...text(lines([head, ...rows])), structuredContent: { files: r.files } }
}

/** Join the non-empty lines (drops null/empty entries). */
function lines(parts: Array<string | null | undefined>): string {
  return parts.filter((p): p is string => !!p).join('\n')
}

/**
 * The last line of every paged listing when a next page exists: the cursor to pass, in one wording for every tool.
 * Nothing on the last page, so an agent is told more exists exactly when it does.
 */
export function moreLine(nextCursor: string | null | undefined): string | null {
  return nextCursor ? `More: pass cursor "${nextCursor}".` : null
}

/** Free text cut for a listing line: a prompt, a file name, a summary. */
function clipped(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}...` : value
}

/** How much of a prompt or a file name a listing line shows. */
const LISTING_TEXT_MAX = 80

/** List of avatars, each with the fields an agent needs to drive lip-sync. */
export function avatarListResult({ avatars, nextCursor }: AvatarListResult): CallToolResult {
  if (!avatars.length) {
    return text('No avatars found. Create one in the ContentHero app first.')
  }
  const rows = avatars.map(
    (a) =>
      `- ${a.name} (${idOf(a)})${a.isDefault ? ' [default]' : ''} | image: ${a.imageUrl ?? 'none'} | voice: ${a.defaultVoiceId ?? 'none'}`,
  )
  return text(lines([`${avatars.length} avatar(s):`, ...rows, moreLine(nextCursor)]))
}

/** One avatar's full detail, including its looks and sheets. */
export function avatarResult(a: Avatar): CallToolResult {
  const traits = [a.gender, a.age, a.ethnicity].filter(Boolean).join(', ')
  return text(
    lines([
      `${a.name} (${idOf(a)})${a.isDefault ? ' [default]' : ''}`,
      `image (base look, use as a referenceImages portrait for a lip sync model of generate_video): ${a.imageUrl ?? 'none'}`,
      `default voice (use as voiceId): ${a.defaultVoiceId ?? 'none'}`,
      a.description ? `description: ${a.description}` : null,
      traits ? `traits: ${traits}` : null,
      a.niche.length ? `niche: ${a.niche.join(', ')}` : null,
      a.looks.length ? `looks (${a.looks.length}):` : 'looks: none',
      ...a.looks.map(
        (l) =>
          `  - ${l.name ?? l.lookType ?? 'look'} (${idOf(l)})${l.isDefault ? ' [default]' : ''}${l.isFavorited ? ' [favorite]' : ''}${l.isArchived ? ' [archived]' : ''}: ${l.imageUrl ?? 'none'}`,
      ),
      a.sheets.length ? `sheets (${a.sheets.length}):` : 'sheets: none',
      ...a.sheets.map(
        (sh) =>
          `  - ${sh.name ?? sh.sheetType ?? 'sheet'} (sheetId ${sh.sheetId}, itemIndex ${sh.itemIndex})${sh.isArchived ? ' [archived]' : ''}: ${sh.imageUrl ?? 'none'}`,
      ),
    ]),
  )
}

/**
 * A just-created avatar, which is NOT READY.
 *
 * ⚠️ THE POINT OF A SEPARATE FORMATTER IS THE WAIT. `avatarResult` describes a finished avatar, and
 * using it here would show an avatar with `image: none` and no looks, which reads as "created, and
 * empty" rather than "created, and still generating". A model that reads it that way goes on to
 * generate a look into an avatar whose own first look is still in flight, or reports success to the
 * user for something they cannot yet see.
 *
 * Says the poll call explicitly, the same way `pendingResult` does for a generation.
 */
export function avatarPendingResult(created: CreateAvatarResult): CallToolResult {
  const a = created.avatar
  return text(
    lines([
      `Created "${a.name}" (${idOf(a)}).`,
      '',
      `⚠️ NOT READY YET: status is ${created.status}. The avatar has no image until its first look`,
      'finishes generating, which is also when its default look and profile photo are set.',
      `Wait for it with ${statusCallFor([{ id: a.id, shortId: a.shortId, kind: 'avatar' }])} until it is settled (usually 1-4 minutes).`,
      '',
      'Credits are charged when that look completes, not now, so a failed generation is not charged.',
      chargeLine(created.charge),
    ]),
  )
}

const rateNote = (v: { rateMultiplier: number | null }) => (v.rateMultiplier ? ` [${v.rateMultiplier}x price]` : '')

/** A page of voices, saved or from the library. */
export function voiceListResult({ voices, nextCursor, total }: VoiceListResult): CallToolResult {
  if (!voices.length) return text('No voices found.')
  const rows = voices.map((v) => {
    const traits = [v.category, v.gender, v.age, v.accent, v.language].filter(Boolean).join(', ')
    return `- ${v.name ?? '(unnamed)'} (${idOf({ id: v.voiceId, appUrl: v.appUrl }, 'voiceId')})${v.isFavorited ? ' [favorite]' : ''}${v.saved ? ' [saved]' : ''}${rateNote(v)}${traits ? ` | ${traits}` : ''}${v.previewUrl ? ` | preview: ${v.previewUrl}` : ''}`
  })
  const count = typeof total === 'number' ? `${voices.length} of ${total} voice(s):` : `${voices.length} voice(s):`
  return text(lines([count, ...rows, moreLine(nextCursor)]))
}

/** One voice's full detail. */
export function voiceResult(v: Voice): CallToolResult {
  const traits = [v.gender, v.age, v.accent, v.language].filter(Boolean).join(', ')
  const languages = (v.verifiedLanguages ?? []).map((l) => l.locale ?? l.language).join(', ')
  return text(
    lines([
      `${v.name ?? '(unnamed)'} (${idOf({ id: v.voiceId, appUrl: v.appUrl }, 'voiceId')})${v.isFavorited ? ' [favorite]' : ''}${v.saved ? ' [saved]' : ''}`,
      v.provider ? `provider: ${v.provider}` : null,
      v.category ? `category: ${v.category}` : null,
      traits ? `traits: ${traits}` : null,
      v.description ? `description: ${v.description}` : null,
      v.useCase ? `use case: ${v.useCase}` : null,
      languages ? `verified languages: ${languages}` : null,
      v.rateMultiplier ? `price multiplier: ${v.rateMultiplier}x` : null,
      v.settings ? `default settings: ${JSON.stringify(v.settings)}` : null,
      v.usable === true || v.usable === undefined ? null : `not usable: ${v.usable}`,
      v.previewUrl ? `preview: ${v.previewUrl}` : null,
    ]),
  )
}

/** List of brand kits. */
/** An uploaded font in one line: what it can draw, and what stands in for it. */
function uploadedFontLine(f: UploadedFont): string {
  const italic = f.italicWeights.length ? `, italic ${f.italicWeights.join(' ')}` : ''
  const missing = f.missingScripts.length ? `, cannot write ${f.missingScripts.join(' ')}` : ''
  return `- ${f.family}: weights ${f.weights.join(' ') || 'none upright'}${italic}${missing}; similar font ${f.similarFont}`
}

export function brandKitListResult({ brandKits: kits, nextCursor, uploadedFonts = [] }: BrandKitListResult): CallToolResult {
  const fonts = uploadedFonts.length ? [`${uploadedFonts.length} font(s) uploaded to the account:`, ...uploadedFonts.map(uploadedFontLine)] : []
  if (!kits.length) return text(lines(['No brand kits found. Create one in the ContentHero app first.', ...fonts]))
  const rows = kits.map(
    (k) =>
      `- ${k.name} (${idOf(k)})${k.isDefault ? ' [default]' : ''}`,
  )
  return text(lines([`${kits.length} brand kit(s):`, ...rows, moreLine(nextCursor), ...fonts]))
}

/**
 * One brand kit in full. The kit is deeply structured (visual identity, voice,
 * curated sections, linked accounts, knowledge), so return a short header plus
 * the whole object as JSON: faithful and complete, and an agent reads it cleanly.
 */
/**
 * A linked account as an AI needs it: who it is, never how to draw it. `avatarUrl` is a long signed image link an
 * app renders and a model cannot use, and `accountType` repeats the list the account is already in. A kit linked to
 * 68 inspiration accounts made the full read about 60 KB, most of it avatar links (measured 2026-09-26). The API and
 * the SDK still return both fields, for apps that draw the accounts.
 */
function accountForModel(a: BrandKitAccount): Omit<BrandKitAccount, 'avatarUrl' | 'accountType'> {
  return { id: a.id, platform: a.platform, name: a.name, handle: a.handle, followerCount: a.followerCount }
}

export function brandKitResult(kit: BrandKit, started?: BrandImportOutcome): CallToolResult {
  const header = `Brand kit "${kit.name}"${kit.isDefault ? ' [default]' : ''} (${idOf(kit)}):`
  // Stated in words, not just left in the JSON, because the caller has to know the kit it just got back is
  // still FILLING IN. Without this line an agent reads an almost-empty kit and concludes the import failed.
  const note = started ? importNote(started, kit) : null
  const forModel = {
    ...kit,
    brandAccounts: kit.brandAccounts.map(accountForModel),
    inspirationAccounts: kit.inspirationAccounts.map(accountForModel),
  }
  return text([header, ...(note ? ['', note] : []), '', JSON.stringify(forModel, null, 2)].join('\n'))
}

function importNote(started: BrandImportOutcome, kit: { id: string; shortId?: string | null }): string {
  if (started.error) {
    return `The kit was created, but its import could not be started: ${started.error}. Retry with update_brand_kit and extract:true.`
  }
  if (!started.extract && !started.synthesis) {
    return 'Nothing to import: the kit has no website and no own YouTube or Instagram account. Add one, then pass extract:true.'
  }
  if (started.extract?.status === 'unconfigured' || started.synthesis?.status === 'unconfigured') {
    return 'Import is NOT CONFIGURED on this deployment, so nothing was queued.'
  }
  const state = (o: { status: string }) => (o.status === 'deduped' ? 'was ALREADY RUNNING' : 'STARTED')
  const parts: string[] = []
  if (started.extract) parts.push(`Visual extraction (logos from every website, colors and fonts from the primary) ${state(started.extract)}.`)
  if (started.synthesis) {
    parts.push(
      `The analysis that fills empty sections and proposes changes to filled sections ${state(started.synthesis)}; it waits for new accounts' posts and transcripts, so it can take several minutes.`,
    )
  }
  parts.push(`Wait for it with ${statusCallFor([{ id: kit.id, shortId: kit.shortId, kind: 'brand_kit' }])}, which reports each step.`)
  return parts.join(' ')
}

/**
 * A kit's summary: every section, one line each plus its outline, no bodies. Compact on purpose: this is the read
 * an agent makes first to decide what to load, so it should cost little.
 */
export function brandKitSummaryResult(kit: BrandKitSummaryRead): CallToolResult {
  const lines = [`Brand kit "${kit.name}" (${idOf(kit)}), ${kit.sections.length} section(s):`]
  for (const s of kit.sections) {
    lines.push(
      '',
      `[${s.tab}] ${s.sectionName} | key ${s.key}${s.role ? ` | role ${s.role}` : ''} | v${s.version} | ${s.charCount ? `${s.charCount} chars` : 'empty'}`,
    )
    if (s.outline.length) lines.push(`  covers: ${s.outline.join(' / ')}`)
  }
  if (kit.suggestions?.length) lines.push('', 'Open suggestions:', JSON.stringify(kit.suggestions, null, 2))
  return text(lines.join('\n'))
}

/**
 * The sections a filtered read asked for, each as its own Markdown document under a one-line header, and its
 * history when asked. Text rather than JSON: a body is Markdown, and JSON would escape every line break in it.
 */
export function brandKitSectionsResult(read: BrandKitSectionsRead): CallToolResult {
  if (!read.sections.length) return text(`No sections in brand kit "${read.name}" match that filter.\nOpen suggestions: ${JSON.stringify(read.suggestions ?? [])}`)
  const lines = [`${read.sections.length} section(s) from brand kit "${read.name}" (${idOf(read)}):`]
  for (const s of read.sections) {
    lines.push(
      '',
      `=== [${s.tab}] ${s.sectionName} | key ${s.key}${s.role ? ` | role ${s.role}` : ''} | v${s.version} (pass as expectedVersion) ===`,
      '',
      s.body || '(empty)',
    )
    for (const r of s.revisions ?? []) {
      lines.push('', `--- v${r.version}, ${r.bodySource}, ${r.createdAt} ---`, '', r.body || '(empty)')
    }
  }
  if (read.suggestions?.length) lines.push('', 'Open suggestions:', JSON.stringify(read.suggestions, null, 2))
  return text(lines.join('\n'))
}

/** A brand kit that was just archived. */
export function brandKnowledgeListResult(result: BrandKnowledgeListResult): CallToolResult {
  if (!result.items.length) {
    return text('No knowledge items in this brand kit yet. Add one with add_brand_knowledge.')
  }
  const more = result.nextCursor ? ` (showing ${result.items.length} of ${result.total})` : ''
  const rows = result.items.map(
    (k) => `- ${k.title ?? '(untitled)'} [${k.sourceType ?? 'unknown'}] (${idOf(k)})`,
  )
  return text(lines([`${result.total} knowledge item(s)${more}:`, ...rows, moreLine(result.nextCursor)]))
}

export function brandKnowledgeDetailResult(item: BrandKnowledgeDetail): CallToolResult {
  return text(
    [
      `${item.title ?? '(untitled)'} [${item.sourceType ?? 'unknown'}] (${idOf(item)})`,
      item.sourceUrl ? `Source: ${item.sourceUrl}` : null,
      '',
      item.content ?? '(no stored body; use search_brand_knowledge for the full depth)',
    ]
      .filter((l) => l !== null)
      .join('\n'),
  )
}

export function brandKnowledgeSearchResult(matches: BrandKnowledgeMatch[]): CallToolResult {
  if (!matches.length) {
    return text('No matching knowledge found. Try a broader query or a lower threshold.')
  }
  const blocks = matches.map((m, i) => {
    const score = m.similarity.toFixed(3)
    const header = `[${i + 1}] ${m.title ?? '(untitled)'} (item ${m.knowledgeId ?? '?'}, score ${score})`
    return `${header}\n${m.content}`
  })
  return text([`${matches.length} match(es):`, ...blocks].join('\n\n'))
}

/** A removed knowledge item: only its id survives, and it no longer has a page, so no appUrl. */
export function brandKnowledgeRemovedResult(r: { id: string }): CallToolResult {
  return text(`Knowledge item removed (id ${r.id}).`)
}

export function brandKnowledgeItemResult(item: BrandKnowledgeItem, verb = 'Added', charge: Charge | undefined = item.charge): CallToolResult {
  const status =
    item.status === 'ready' ? 'It is ready to search.'
    : item.status === 'failed' ? `It failed: ${item.failureReason ?? 'it could not be processed'}`
    : 'It is processing in the background; read its status with get_brand_knowledge before searching for it.'
  return withCharge(text(`${verb} knowledge item: "${item.title ?? '(untitled)'}" [${item.sourceType ?? 'unknown'}] (${idOf(item)}), status ${item.status}. ${status}`), charge)
}

/** What a delete leaves behind, said per kind; a kind with nothing to add has no sentence. */
const AFTER_DELETE: Partial<Record<DeleteAssetType, string>> = {
  export: 'The project is unchanged.',
  template: 'Clips placed from it keep everything.',
  folder: 'What was filed in it stays.',
  space: 'Its stages went with it; the space had to be empty of cards.',
  tag: 'It was removed from every item it was on.',
  avatar: 'Its looks are retained and can be filed onto another avatar with update_avatar add_look.',
  brand_kit: 'Its knowledge went with it; files in the media library stay.',
}

/** The confirmation of a permanent delete, by type and id. */
export function deletedResult(r: DeleteResult): CallToolResult {
  const after = AFTER_DELETE[r.assetType]
  return text(`Deleted ${r.assetType} ${r.id}.${after ? ` ${after}` : ''}`)
}

/** The confirmation of a favorite or archive: the media item by its media id, anything else by type and id. */
export function statusActionResult(
  action: 'Favorited' | 'Unfavorited' | 'Archived' | 'Unarchived' | 'Trashed' | 'Restored',
  target: { mediaId?: string; assetType?: string; id?: string },
): CallToolResult {
  const what = target.mediaId ? `media ${target.mediaId}` : `${target.assetType ?? 'asset'} ${target.id}`
  return text(`${action} ${what}.`)
}

/**
 * An item's link in a listing: its small copy, marked as one, when the listing was asked for small copies and the
 * library keeps one (8.5); otherwise the file itself.
 */
function listingLink(item: { url: string | null; smallUrl?: string | null }): string {
  if (item.smallUrl) return ` | small copy: ${item.smallUrl}`
  // A string by its type; anything else (a reference object from an older server) is no link, never "[object Object]".
  return typeof item.url === 'string' && item.url ? ` | ${item.url}` : ''
}

/** What a library file with no link means: its bytes are only on the person's computer (the same sentence's action as a refusal says). */
const LOCAL_ONLY_LISTING = ' | only on your computer, upload the original first to get a link'

/**
 * One stock catalog item: its name, the credit it is used under, and the media id to place it by. A stock item is not
 * one of the account's files, so it has no generation, favorite state or app page; it prints what a catalog gives.
 */
function stockRow(m: MediaListResult['media'][number]): string {
  const credit = m.license?.attribution ?? (m.creator ? `by ${m.creator}` : m.providerLabel ?? '')
  const parts = [
    `- [${m.kind ?? 'file'}] ${m.name ? clipped(m.name, LISTING_TEXT_MAX) : m.mediaId} (media id ${m.mediaId})`,
    credit ? `credit: ${clipped(credit, LISTING_TEXT_MAX)}` : '',
    m.collection ?? '',
    m.providerLabel ?? '',
    m.durationSeconds != null ? `${Math.round(m.durationSeconds)}s` : '',
  ].filter(Boolean)
  return `${parts.join(' | ')}${listingLink(m)}`
}

/**
 * A page of one folder level on the user's computer: name, size, modified date and the ref that opens a folder (`folder`)
 * or adds the entry (`localRef`). Names are the user's, so they are clipped like any listing text.
 */
function computerListResult(page: MediaListResult): CallToolResult {
  const items = page.computerItems ?? []
  if (!items.length) return text('Nothing here. A folder with no media files and no subfolders lists empty.')
  const rows = items.map((e) => {
    const what = e.kind === 'folder' ? 'folder' : (e.mediaKind ?? 'file')
    const size = e.sizeBytes != null ? ` | ${describeFileSize(e.sizeBytes)}` : ''
    return `- [${what}] ${clipped(e.name, LISTING_TEXT_MAX)}${size} | modified ${e.modifiedAt} | ref ${e.ref}`
  })
  return text(lines([`${items.length} item(s):`, ...rows, moreLine(page.nextCursor)]))
}

/** A page of media files (the library's, or the stock catalog's), one row per item, in the order asked for. */
export function mediaListResult(page: MediaListResult): CallToolResult {
  if (page.computerItems) return computerListResult(page)
  const items = page.media
  if (!items.length) return text('No media found.')
  const rows = items.map((m) => {
    if (m.source === 'stock') return stockRow(m)
    // A studio generation lists as one row per output, each named by its own media id; say when it has siblings.
    const varTag = m.generationSize != null && m.generationSize > 1 ? ` | one of ${m.generationSize} outputs` : ''
    const favTag = m.isFavorited ? ' [favorite]' : ''
    const promptStr = m.prompt ? ` | ${clipped(m.prompt, LISTING_TEXT_MAX)}` : ''
    const originTag =
      m.origin === 'sheet'
        ? ` | sheet${m.sheetType ? `:${m.sheetType}` : ''}`
        : m.origin && m.origin !== 'creation'
          ? ` | ${m.origin}`
          : ''
    // The display name first when the item has one; the file's own name after it, when it is a different thing.
    const displayStr = m.name ? ` | ${clipped(m.name, LISTING_TEXT_MAX)}` : ''
    const nameStr = m.fileName && m.fileName !== m.name ? ` | ${clipped(m.fileName, LISTING_TEXT_MAX)}` : ''
    const descStr = m.description ? ` | ${clipped(m.description, LISTING_TEXT_MAX)}` : ''
    const durStr = m.durationSeconds != null ? ` | ${Math.round(m.durationSeconds)}s` : ''
    const sizeStr = m.sizeBytes != null ? ` | ${describeFileSize(m.sizeBytes)}` : ''
    // The asset id is what get_project reports as a clip's sourceId: printed so an agent can match a clip to the
    // library item it was cut from. A field the text does not print is invisible to the agent that fetched it.
    const assetStr = m.assetId ? ` | asset ${m.assetId}` : ''
    // Every item is a single variation carrying its resolved url; surface it inline so the agent can
    // reference the media directly (e.g. add it to a timeline) without a get call.
    const place = describeComputerFile(m.onComputer)
    const urlStr = listingLink(m) || `${LOCAL_ONLY_LISTING}${place ? ` | ${place}` : ''}`
    const tagStr = m.tags?.length ? ` | tags: ${m.tags.join(', ')}` : ''
    return `- [${m.kind ?? 'file'}] ${m.model ?? ''} (${idOf({ id: m.mediaId, appUrl: m.appUrl }, 'media')})${varTag}${favTag}${originTag}${displayStr}${nameStr}${descStr}${durStr}${sizeStr}${assetStr}${tagStr} | ${m.source}${promptStr}${urlStr}`
  })
  return text(lines([`${items.length} item(s):`, ...rows, moreLine(page.nextCursor)]))
}

/** A page of semantic library-search matches: assets ranked by relevance, with matched scene timestamps for video. */
export function mediaSearchResult(page: SearchMediaPage): CallToolResult {
  const results = page.results
  if (!results.length) return text(lines(['No matching media found.', ...describeEmptyReason(page.emptyReason)]))
  const rows = results.map((r) => {
    const rel = ` | ${Math.round(r.relevance * 100)}%`
    const kindTag = r.kind ? `[${r.kind}]` : '[media]'
    const summaryStr = r.summary ? ` | ${clipped(r.summary, 90)}` : ''
    const writtenStr = r.description ? ` | ${clipped(r.description, 90)}` : ''
    const scenesStr = r.scenes.length
      ? ` | scenes: ${r.scenes.map((s) => `${(s.startMs / 1000).toFixed(1)}-${(s.endMs / 1000).toFixed(1)}s`).join(', ')}`
      : ''
    const urlStr = listingLink(r)
    const tagStr = r.tags?.length ? ` | tags: ${r.tags.join(', ')}` : ''
    return `- ${kindTag} (${idOf({ id: r.mediaId, appUrl: r.appUrl }, 'media')})${rel}${writtenStr}${summaryStr}${tagStr}${scenesStr}${urlStr}`
  })
  return text(lines([`${results.length} match(es) (most relevant first):`, ...rows, moreLine(page.nextCursor)]))
}

/** The user's folders (their own + the built-in derived folders). */
export function folderListResult(data: FolderListResult): CallToolResult {
  const own = data.folders.map((f) => `- ${f.name} [${f.type}] (${idOf(f)})${f.parentId ? ` | in ${f.parentId}` : ''}`)
  const derived = data.derived.map((d) => `- ${d.name} (key ${d.key})`)
  return text([
    own.length ? `Your folders (${own.length}):` : 'You have no folders yet.',
    ...own,
    // The next page of the account's own folders; the built-in ones are the same on every page.
    ...(data.nextCursor ? [moreLine(data.nextCursor) as string] : []),
    '',
    'Built-in folders:',
    ...derived,
  ].join('\n'))
}

/** A page of one folder's contents (media items + entities). */
export function folderContentsResult({ folder, items, nextCursor }: FolderContents): CallToolResult {
  const header = folder ? `"${folder.name}" - ${items.length} item(s):` : `${items.length} item(s):`
  if (!items.length) return text(`${header}\n(empty)`)
  const rows = items.map((i) => {
    if (i.type === 'media') {
      const rel = i.relevance != null ? ` | ${Math.round(i.relevance * 100)}%` : ''
      const fav = i.isFavorited ? ' [favorite]' : ''
      const summ = (i.description ? ` | ${clipped(i.description, 80)}` : '') + (i.summary ? ` | ${clipped(i.summary, 80)}` : '')
      const tagStr = i.tags?.length ? ` | tags: ${i.tags.join(', ')}` : ''
      return `- [${i.kind ?? 'media'}] (${idOf({ id: i.mediaId, appUrl: i.appUrl }, 'media')})${rel}${fav}${summ}${tagStr}${listingLink(i)}`
    }
    return `- [${i.type}] ${i.name} (${idOf(i)})${i.subtype ? ` | ${i.subtype}` : ''}`
  })
  return text(lines([header, ...rows, moreLine(nextCursor)]))
}

/** One resolved batch item's metadata line (no image; that is added separately). */
function batchItemLine(it: ResolvedMediaBatchItem, index: number, hasImage: boolean): string {
  const label = `[${index + 1}]`
  if (!it.ok) {
    const ref = it.mediaId ?? ('url' in it.input ? it.input.url : JSON.stringify(it.input))
    return `${label} ERROR (${ref}): ${it.error ?? 'could not resolve'}`
  }
  const idPart = it.mediaId ? `${it.kind ?? 'media'} ${it.mediaId}` : `${it.kind ?? 'media'} (url)`
  const others = it.otherMediaIds.length > 0 ? ` | other outputs: ${it.otherMediaIds.join(', ')}` : ''
  const model = it.model ? ` from ${it.model}` : ''
  const prompt = it.prompt ? `\n    prompt: ${it.prompt}` : ''
  const written = it.description ? `\n    description: ${it.description}` : ''
  // Explain the absence of an image so the model does not assume it failed.
  let note = ''
  if (!hasImage) {
    if (it.kind === 'audio') note = '\n    (audio: no visual; use the url)'
    else if (it.kind === 'video') note = '\n    (video: no still available for this view; use the url)'
  }
  // MEASURED GEOMETRY, when the spine has it. Without these numbers a caller cannot compute an asset's true
  // aspect (so it stretches it on placement) and cannot align to the VISIBLE artwork of a padded logo at all.
  // `content` is the artwork's bounds inside the file; when it is smaller than the file, say so explicitly,
  // because that difference is the whole reason to read it.
  let geom = ''
  if (it.geometry) {
    const { width, height, content } = it.geometry
    geom = `\n    dimensions: ${width}x${height}`
    if (content) {
      const trimmed = content.width < width || content.height < height
      geom += trimmed
        ? ` | artwork: ${content.width}x${content.height} at (${content.x}, ${content.y}) -- the rest is transparent margin, so place and align by THIS box, not the file`
        : ' | artwork fills the frame'
    }
  }
  // MEASURED DURATION, for anything time-based. Reported for AUDIO too, which is the point: audio has no
  // dimensions, so it carried no measured facts at all, and `edit_audio` requires a durationSeconds to price
  // the job. The only way to call it correctly was to download the file and probe it.
  const dur = it.durationSeconds != null ? `\n    duration: ${it.durationSeconds.toFixed(2)}s` : ''
  // The recorded facts of an audio file, in the one wording the CLI and the single read share (`describeAudioFacts`).
  const audioFacts = describeAudioFacts(it.audio)
  const audio = audioFacts ? `\n    audio: ${audioFacts}` : ''
  // THE ZOOM (7.50): what was cut, and how its pixels map back to the file, in the one wording a view clip shares.
  const cut = describeCrop(it.crop, it.cropError)
  const zoom = cut ? `\n    ${cut}` : ''
  // What it was made FROM, labeled as Studio labels it, so "make another like this" can pass the same inputs back.
  const refs = describeReferences(it.references)
  const madeFrom = refs.length > 0 ? `\n    made from:${refs.map((r) => `\n      ${r}`).join('')}` : ''
  return `${label} ${idPart}${model}${others}\n    ${it.url ?? describeComputerFile(it.onComputer) ?? 'no link: this file is not in the cloud'}${geom}${dur}${audio}${zoom}${written}${prompt}${madeFrom}${note}`
}

/**
 * A vision-enabled media batch (get_media). Returns a text summary + one metadata
 * line per item, and, for each image item whose bytes were fetched, an IMAGE
 * content block so the calling model can SEE it. Images arrive as a parallel
 * array (fetched + base64-encoded by the caller, image items only; null for
 * video/audio/errors). This just assembles the result. See get-context §9.5.
 */
/**
 * Turn resolved media into tiles.
 *
 * ## ⭐⭐⭐ THE BYTES ARE FOR THE AGENT, THE URLS ARE FOR THE PERSON, AND ONE CALL DOES BOTH
 *
 * The image blocks above are the agent's vision and they cost context, which is why they run through one
 * shared budget. The widget renders from URLS, which cost nothing. So a call can attach as many pixels as
 * the budget allows AND display every item, and the two limits do not fight: more items means fewer
 * inlined images, never a card that shows less than was asked for.
 *
 * ⭐ **THE CHIP IS PER ITEM AND COMES FROM THE REGISTRY.** `model` here is a RAW ID and is never shown as
 * one: `gpt-image-2` reads like a label, and substituting it is the exact defect that made the generation
 * chip flicker between kebab case and title case. The API now resolves a display name alongside it, so a
 * mixed set can label each tile with the model that actually made it, and a tile the registry cannot name
 * renders its media and no label.
 *
 * ⚠️ Transcripts are skipped: the widget has no element for text, and a tile that renders nothing is worse
 * than an item the summary already describes in words.
 */
function mediaBatchItems(result: MediaBatchResult): MediaWidgetItem[] {
  const items: MediaWidgetItem[] = []
  for (const it of result.items) {
    if (!it.ok || !it.url) continue
    if (it.kind !== 'image' && it.kind !== 'video' && it.kind !== 'audio') continue
    const g = it.geometry
    items.push({
      url: it.url,
      // A video's still, so a tile shows something before anyone presses play.
      posterUrl: it.kind === 'video' ? it.imageUrl : null,
      // The reference the API takes, formatted by the server (`a1B2c3D4`, or `a1B2c3D4-2` for one output of
      // several). It used to be built here, and output 1 of several came out with no suffix (7.44).
      name: it.mediaId ?? it.url,
      // ⚠️ Only a mediaId is referenceable. A raw url resolved here is not a library item the API can name.
      reference: it.mediaId ?? undefined,
      contentType: it.kind,
      // MEASURED, from the storage spine. Null when nothing measured it, which the tile handles.
      displayAspect: g ? aspectLabel(g.width, g.height) : null,
      // The server's link. Absent for a raw url that is not one of the account's items.
      openUrl: it.appUrl,
      // The small picture for the tile. The master stays on `url` for download.
      previewUrl: it.previewUrl ?? null,
      source: it.source ?? null,
      /**
       * ⭐ PER ITEM, WHICH IS WHAT MAKES RECREATE WORK FOR A MIXED SET. These were only ever read from the
       * payload's SHARED fields, which are null the moment two items disagree, so a library set offered no
       * Recreate at all even though every item knew its own model and prompt.
       */
      modelId: it.model ?? null,
      /**
       * ⭐ THE PER-ITEM CHIP, WHICH IS WHAT A MIXED SET NEEDS. The payload's SHARED model fields are null
       * the moment two items disagree, so a library set spanning four models showed no chip at all even
       * though every item knew its own.
       *
       * ⛔ NO `?? it.model` FALLBACK. A null name means the registry could not name it, and the id reads
       * enough like a label that printing one hides the failure rather than showing it.
       */
      modelName: it.modelName ?? null,
      modelBrandColor: it.modelBrandColor ?? null,
      modelIconKey: it.modelIconKey ?? null,
    })
  }
  return items
}

/**
 * One inlined image, or the reason there is none.
 *
 * ⭐⭐⭐ **THE REASON TRAVELS WITH THE SLOT, BECAUSE A COUNT IS NOT A DIAGNOSIS.** "0 image(s) attached" was
 * true for a week across two unrelated defects and could not distinguish either from a network blip.
 */
export interface InlinedImageSlot {
  image: { data: string; mimeType: string } | null
  skipped?: string
  /** Machine-readable cause, so advice about the CALL is said once rather than once per item. */
  reason?: string
}

/**
 * Images that arrive ALREADY ENCODED (data urls), admitted against what is left of the result's inline allowance.
 *
 * In order, and contiguous: once one does not fit, the rest are counted, never a scattered subset, so "the first N
 * attached" is always a true reading. The one rule for in-hand bytes: a view clip's keyframes and view renders.
 * A fetched image goes through `inlineImagesWithinBudget` in server.ts instead, which spends the same allowance.
 */
export function admitWithinBudget<T extends { data: string }>(
  images: readonly T[],
  budget: number,
): { admitted: T[]; dropped: number; remaining: number } {
  let remaining = budget
  const admitted: T[] = []
  let dropped = 0
  for (const image of images) {
    if (dropped > 0 || image.data.length > remaining) {
      dropped++
      continue
    }
    remaining -= image.data.length
    admitted.push(image)
  }
  return { admitted, dropped, remaining }
}

/** A raw clip's keyframes, each an image block's parts with its time in the clip. Unparseable data urls are skipped. */
function parseKeyframes(keyframes: unknown): Array<{ data: string; mimeType: string; atSec: unknown }> {
  if (!Array.isArray(keyframes)) return []
  return (keyframes as Array<Record<string, unknown>>).flatMap((kf) => {
    const parsed = isPlainRecord(kf) ? parseDataUrl(kf.dataUrl) : null
    return parsed ? [{ ...parsed, atSec: kf.atSec }] : []
  })
}

/** A source's contact sheets as images, each labeled with the seconds it holds. */
function parseSheets(sheets: unknown): Array<{ data: string; mimeType: string; atSec: unknown }> {
  if (!Array.isArray(sheets)) return []
  return (sheets as Array<Record<string, unknown>>).flatMap((sheet) => {
    const parsed = isPlainRecord(sheet) ? parseDataUrl(sheet.dataUrl) : null
    const seconds = isPlainRecord(sheet) && Array.isArray(sheet.atSec) ? (sheet.atSec as unknown[]).filter((t): t is number => typeof t === 'number') : []
    return parsed ? [{ ...parsed, atSec: seconds.length ? `${seconds[0]}s to ${seconds[seconds.length - 1]}s` : null }] : []
  })
}

/**
 * Where an agent finds a result's exact values: its `structuredContent`, beside the readable text. The text rounds for
 * reading; the structured data is the API's own, unrounded, for computing.
 */
const EXACT_VALUES_POINTER = 'Exact values for computing are in the structured data beside this text.'

/**
 * Structured data that stands alone. ⭐ A host may hand the model `structuredContent` INSTEAD of the text (measured on
 * claude.ai 2026-09-30, and in Claude Code 2026-10-12: a get_content and a view answered with the JSON alone, the
 * readable lines never arrived). So structured data always carries the readable text as `summary`: whichever channel
 * a host shows, the agent reads both what it means and the exact values.
 */
export function standaloneStructured(summary: string, data: Record<string, unknown>): Record<string, unknown> {
  return { summary, ...data }
}

/** Keyframes of a view clip that did not fit the result. */
function keyframesNotShown(dropped: number): string {
  return `${dropped} keyframe(s) not shown: too large for this reply. Ask for fewer frames or a narrower fromSec/toSec.`
}

/** Each admitted keyframe of a view clip as a label with its time in the clip, then its image. */
function keyframeBlocks(keyframes: ReadonlyArray<{ data: string; mimeType: string; atSec: unknown }>): CallToolResult['content'] {
  return keyframes.flatMap((kf) => [
    ...(typeof kf.atSec === 'number' ? [{ type: 'text' as const, text: `At ${kf.atSec}s:` }] : []),
    // A contact sheet is labeled with the seconds it spans.
    ...(typeof kf.atSec === 'string' ? [{ type: 'text' as const, text: `From ${kf.atSec}:` }] : []),
    { type: 'image' as const, data: kf.data, mimeType: kf.mimeType },
  ])
}

export function mediaBatchResult(result: MediaBatchResult, images: InlinedImageSlot[]): CallToolResult {
  const { items } = result
  const okCount = items.filter((i) => i.ok).length
  const shownImages = images.filter((s) => s?.image).length
  /**
   * ⚠️ REPORTED ONCE PER DISTINCT CAUSE, not once per item. Eight items failing the same way is one fact,
   * and printing it eight times buries the item lines that carry the urls.
   */
  const reasons = [...new Set(images.map((s) => s?.skipped).filter((r): r is string => !!r))]
  /**
   * ⭐ ADVICE ABOUT THE CALL, SAID ONCE. Three items crowded out of one budget is ONE fact with three
   * measurements, and repeating the remedy beside each of them buries the item lines that carry the urls.
   */
  const crowdedOut = images.some((s) => s?.reason === 'budget-spent')
  const summary =
    `Found ${okCount} of ${items.length} item(s); showing ${shownImages} image(s) below.` +
    (reasons.length > 0 ? ` Not shown: ${reasons.join('; ')}.` : '') +
    (crowdedOut ? ' Ask for fewer items per call to see the rest.' : '') +
    `\n\n` +
    items
      .map((it, i) => batchItemLine(it, i, Boolean(images[i]?.image)))
      .join('\n')
  const content: CallToolResult['content'] = [{ type: 'text', text: summary }]
  items.forEach((_, i) => {
    const img = images[i]?.image
    if (img) {
      content.push({ type: 'text', text: `Image for item [${i + 1}]:` })
      content.push({ type: 'image', data: img.data, mimeType: img.mimeType })
    }
  })
  /**
   * ⭐ DISPLAY COSTS NOTHING EXTRA. The blocks above are the agent's vision and are budget-bounded; this is
   * urls, so every resolved item renders whether or not its pixels fit that budget.
   */
  /**
   * ⛔⛔⛔ **NO CARD FROM THIS TOOL, AND THE SPLIT IS WHY.**
   *
   * `get_media` used to display as well, on the reasoning that the agent is already looking so showing
   * the person costs nothing. The first real test of that rule refuted it: an agent fetched keyframes of
   * a video it had JUST generated, and the person got a second card showing the same video directly under
   * the first. Every inspection of already-shown media produced a duplicate.
   *
   * ⭐ `show_media` exists precisely so display has its own verb. With that in place, "the agent is
   * already looking" stops being an argument for a card and becomes an argument for none: looking and
   * showing are now two tools, and a tool that does both is the thing we split apart.
   *
   * ⭐ STRUCTURED CONTENT CARRIES ONLY THE MEASURED FACTS, EXACT. The text rounds a duration for reading; an agent that
   * computes with it (a placement, a price) reads the numbers here, unrounded. Without `_meta` no host mounts anything,
   * so this is deliberately small: no prompt, no urls, no crop bytes, only the numbers the file states.
   */
  const measured = items.flatMap((it, i) =>
    it.ok && (it.durationSeconds != null || it.geometry || it.audio || it.crop)
      ? [
          {
            item: i + 1,
            ...(it.mediaId ? { mediaId: it.mediaId } : {}),
            ...(it.durationSeconds != null ? { durationSeconds: it.durationSeconds } : {}),
            ...(it.geometry ? { geometry: it.geometry } : {}),
            ...(it.audio ? { audio: it.audio } : {}),
            ...(it.crop ? { crop: { width: it.crop.width, height: it.crop.height, region: it.crop.region, pixelsPerSourcePixel: it.crop.pixelsPerSourcePixel } } : {}),
          },
        ]
      : [],
  )
  if (measured.length === 0) return { content }
  content[0] = { type: 'text', text: `${summary}\n\n${EXACT_VALUES_POINTER}` }
  return { content, structuredContent: standaloneStructured(summary, { items: measured }) }
}

/**
 * The DISPLAY twin of `mediaBatchResult`: the same tiles, none of the bytes.
 *
 * ## ⭐⭐⭐ WHY THIS IS A SECOND TOOL AND NOT A FLAG
 *
 * `get_media` costs about 2 KB for twenty items and about 900 KB for four, depending on how many previews
 * fit the inline budget. An agent cannot reason about that before calling, and no description can state it
 * honestly. **A tool whose context cost is unpredictable is the real defect**, not the number of items it
 * accepts.
 *
 * Splitting makes each one honest. `get_media` costs bytes and is capped where the budget actually runs
 * out. This costs a couple of kilobytes no matter how many items it carries, because it never fetches
 * anything: the widget renders from urls, and a url costs the same whether it points at 60 KB or 3 MB.
 *
 * ⛔ **IT SHARES THE RESOLVER AND THE TILE BUILDER, DELIBERATELY.** The two tools differ in exactly one
 * thing, whether bytes are read. A second resolution path would be a second answer to "what is this item",
 * and the widget would start rendering two slightly different shapes depending on which verb was used.
 *
 * ⚠️ NO "0 image(s) attached" LINE. Saying it here would report the absence of something never promised,
 * which is how a working tool reads as a broken one.
 */
/**
 * One short line per shown item: what it is and how to name it again, and nothing else.
 *
 * ⚠️ THE PROMPT IS DELIBERATELY ABSENT. It is the single largest field on an item and the one this
 * audience does not read. An id is 36 characters and lets the agent ask for any of these in detail.
 */
function displayItemLine(it: ResolvedMediaBatchItem, i: number): string {
  const label = `[${i + 1}]`
  if (!it.ok) {
    const ref = it.mediaId ?? ('url' in it.input ? it.input.url : JSON.stringify(it.input))
    return `${label} ERROR (${ref}): ${it.error ?? 'could not resolve'}`
  }
  const name = it.mediaId ?? it.url ?? 'url'
  return `${label} ${it.kind ?? 'media'} ${name}`
}

export function mediaDisplayResult(result: MediaBatchResult): CallToolResult {
  const { items } = result
  const okCount = items.filter((i) => i.ok).length
  const tiles = mediaBatchItems(result)
  const summary =
    `Showing ${okCount}/${items.length} media item(s) to the person.` +
    (okCount < items.length ? ' Items that could not be resolved are listed below.' : '') +
    '\n\n' +
    items.map((it, i) => displayItemLine(it, i)).join('\n')
  const content: CallToolResult['content'] = [{ type: 'text', text: summary }]
  if (tiles.length === 0) return { content }
  return {
    content,
    structuredContent: mediaWidgetData({ items: tiles }),
    _meta: WIDGET_META,
  }
}

/** One file's outcome of beginning an upload: its target, or why none was created. */
export type MediaUploadOutcome = { fileName: string } & ({ upload: CreateUploadResult } | { error: string })

/**
 * Beginning an upload, for a batch: each file's upload target, then one completion for all of them.
 *
 * ⭐ ONE CALL FOR THE BATCH, because each completion used to be its own tool call and each one mounted its own
 * card: twelve logos uploaded on 2026-10-05 put twelve cards in a row in the person's chat. Completing a batch
 * together is what lets the person see it as one card (`uploadedMediaBatchResult`).
 *
 * A target is single (one PUT) or multipart (parts the agent signs itself). Everything the agent needs to act comes
 * from the server's answer: the headers, the part size and the part count are printed as received, never written
 * here, so a change of store or of part size needs no change in this prose.
 */
export function mediaUploadsResult(outcomes: MediaUploadOutcome[]): CallToolResult {
  const created = outcomes.flatMap((o) => ('upload' in o && !o.upload.alreadyExisted ? [o.upload] : []))
  const held = outcomes.filter((o) => 'upload' in o && o.upload.alreadyExisted).length
  const blocks = outcomes.flatMap((o, i) => {
    const label = `[${i + 1}] ${o.fileName}`
    if ('error' in o) return [`${label}: could not create its upload: ${o.error}`]
    if (o.upload.alreadyExisted) {
      const file = o.upload
      return [
        `${label}: already in your library (id ${file.outputId}): ${file.url}. Nothing to send or complete for it.` +
          (file.nameNotApplied ? ` The new name "${file.nameNotApplied}" was not applied: the file keeps its own name.` : ''),
      ]
    }
    const { outputId, upload } = o.upload
    if (upload.mode === 'single') {
      // The headers are listed EXPLICITLY rather than described, because this instruction is executed by an
      // agent. The presigned URL signs the work facts in as `x-amz-meta-account_id` and `x-amz-meta-created_by`, and a PUT missing it is refused with
      // SignatureDoesNotMatch. Listing them from the server's own answer means a change of storage needs no
      // change here.
      return [
        `${label} (id ${outputId}), single: PUT the whole file to this URL before it expires at ${upload.expiresAt}:`,
        `   ${upload.url}`,
        ...Object.entries(upload.headers).map(([k, v]) => `     ${k}: ${v}`),
      ]
    }
    return [
      `${label} (id ${outputId}), multipart: ${upload.partCount} parts of ${upload.partSize} bytes each, the last one ending where the file ends. Parts can be signed until ${upload.expiresAt}.`,
    ]
  })
  if (created.length === 0) return text(lines(['No upload was created.', ...blocks]), held !== outcomes.length)
  const anyMultipart = created.some((c) => c.upload.mode === 'multipart')
  const skeleton = created.map((c) => (c.upload.mode === 'multipart' ? { outputId: c.outputId, parts: '[{ partNumber, etag }, ...]' } : { outputId: c.outputId }))
  return text(
    lines([
      `Created ${created.length === outcomes.length ? created.length : `${created.length} of ${outcomes.length}`} upload(s). Steps that remain:`,
      "1. Send each file's bytes. A single file: PUT it to its URL, sending EXACTLY the headers listed under it, unchanged.",
      anyMultipart
        ? "   A multipart file: call sign_upload_parts with its id and the part numbers to send, PUT each part's bytes to the URL it answers with the headers it lists, and keep the ETag header of each answer exactly as received."
        : null,
      ...blocks,
      `2. Call complete_upload once with uploads ${JSON.stringify(skeleton)} to finish them together${anyMultipart ? ', each multipart file with the number and ETag of every one of its parts' : ''}.`,
      'Once complete, reference the media by its outputId in generations or post assets.',
    ]),
  )
}

/** The parts of a multipart upload that were signed: where each part's bytes go. */
export function signedUploadPartsResult(outputId: string, parts: SignedUploadPart[], stored: ListedUploadPart[] = []): CallToolResult {
  return text(
    lines([
      stored.length > 0
        ? `The store already holds ${stored.length} part(s) of this upload, which need no sending again and go into complete_upload exactly as listed: ${stored.map((p) => `part ${p.partNumber} ETag ${p.etag}`).join('; ')}.`
        : null,
      `Signed ${parts.length} part(s) of upload ${outputId}. PUT each part's bytes to its URL, sending EXACTLY the headers listed under it, and keep the ETag header of the answer exactly as received:`,
      ...parts.flatMap((p) => [
        `part ${p.partNumber}:`,
        `   ${p.url}`,
        ...(Object.keys(p.headers).length > 0 ? Object.entries(p.headers).map(([k, v]) => `     ${k}: ${v}`) : ['     (no headers to add)']),
      ]),
    ]),
  )
}

/** One upload's phase 2 outcome: the media it became, or why it did not. */
export type UploadedMediaOutcome = { outputId: string } & ({ media: UploadedMedia } | { error: string })

/**
 * Media the person's own bytes just became, for a batch: one card for everything that landed.
 *
 * ## ⭐ AN UPLOAD IS NEW MEDIA IN THEIR LIBRARY, SO IT DISPLAYS
 *
 * The rule is that a tool returning newly created or newly acquired media shows it, and an upload is the
 * second. Confirmation is the value: a thumbnail says the right file landed, where a line of text says
 * only that something did.
 *
 * ⭐ ONE CARD FOR THE BATCH. A batch finalized together is one thing the person did, so it is one card, with a
 * tile per file, the shape `show_media` already draws. Each tile carries its own id, since the files share no
 * output.
 *
 * ⛔ A tile needs the file's `contentType`: guessing image from a url's extension is what renders a video as
 * a broken image, so a `document`, which has no element, stays text.
 *
 * ⚠️ Referenceable, unlike an export: `outputId` is exactly what `generate_*` accepts, which is what the
 * prose has always told the caller.
 */
export function uploadedMediaBatchResult(outcomes: UploadedMediaOutcome[]): CallToolResult {
  const done = outcomes.flatMap((o) => ('media' in o ? [o.media] : []))
  const prose = lines([
    `Media ready (${done.length === outcomes.length ? done.length : `${done.length} of ${outcomes.length}`}):`,
    ...outcomes.map((o, i) =>
      'media' in o
        ? `[${i + 1}] ${uploadedLine(o.media)}`
        : `[${i + 1}] ${o.outputId}: could not finalize: ${o.error}`,
    ),
    done.some((m) => !m.font) ? 'Reference each by outputId in generate_* or add_post_asset, or find it via list_media / get_media.' : null,
  ])
  if (done.length === 0) return text(prose, true)
  const tiles = done.flatMap((m) => {
    if (m.url === null) return []
    const tile = libraryItemTile(m.outputId, m.url, m.contentType, m.appUrl ?? undefined, m.fileName)
    return tile ? [tile] : []
  })
  if (tiles.length === 0) return text(prose)
  return { content: [{ type: 'text', text: prose }], structuredContent: mediaWidgetData({ items: tiles }), _meta: WIDGET_META }
}

/** The tile one new library item draws as, or null for a kind with no element (a document). */
function libraryItemTile(
  outputId: string,
  url: string,
  contentType: string | undefined,
  appUrl: string | null | undefined,
  name?: string | null,
): MediaWidgetItem | null {
  const medium = contentType === 'image' || contentType === 'video' || contentType === 'audio' ? contentType : undefined
  if (!medium) return null
  // The tile is labeled with the file's own name when it has one; the id stays the reference.
  return { url, name: name || outputId, contentType: medium, reference: outputId, openUrl: appUrl ?? undefined }
}

/**
 * The tail of a "here is one new library item" result (an import).
 *
 * ⚠️ Its tile comes from `libraryItemTile`, the one a batch of uploads draws too, so an imported file and an
 * uploaded one cannot render as two slightly different shapes.
 */
function renderableMedia(
  prose: string,
  outputId: string | null,
  url: string,
  contentType: string | undefined,
  appUrl: string | null | undefined,
): CallToolResult {
  const tile = outputId ? libraryItemTile(outputId, url, contentType, appUrl) : null
  if (!outputId || !tile) return text(prose)
  return {
    content: [{ type: 'text', text: prose }],
    structuredContent: mediaWidgetData({ outputId, contentType: tile.contentType, items: [tile] }),
    _meta: WIDGET_META,
  }
}

/**
 * The result of an import, which may have created nothing.
 *
 * ## Why a duplicate gets its own sentence rather than the same one
 *
 * An import of bytes the account already holds is a successful no-op. Reporting it as "Media ready" would
 * be a lie an agent then acts on: it would try to reference an `outputId` that is null, or import again on
 * the next run because nothing said it had already happened.
 *
 * The two duplicate cases differ in what the caller can DO next, so they read differently:
 *
 *   an existing library item -> there is an id to use, so give it
 *   no library item          -> the bytes are an export or a look; there is no id, so say what it IS
 *
 * Saying "already imported" without naming what it is would send someone hunting for a library item that
 * does not exist. That is the exact confusion this whole fix came from.
 */
export function importedMediaResult(r: ImportedMedia): CallToolResult {
  if (!r.alreadyExisted) {
    return withCharge(renderableMedia(
      `Media ready (${idOf({ id: r.shortId || r.outputId, appUrl: r.appUrl })}): ${r.url}. Reference it by outputId in generate_* or add_post_asset, or find it via list_media / get_media.`,
      r.outputId,
      r.url,
      r.contentType,
      r.appUrl,
    ), r.charge)
  }
  const kept = r.existing?.nameNotApplied ? ` The new name "${r.existing.nameNotApplied}" was not applied: the file keeps its own name.` : ''
  if (r.outputId) {
    return text(
      `Already in your library (${idOf({ id: r.shortId || r.outputId, appUrl: r.appUrl })}): ${r.url}. Nothing was imported: these exact bytes are already there. Reference it by outputId as usual.${kept}`,
    )
  }
  const what = r.existing?.role ? `a ${r.existing.role}` : 'an existing file'
  return text(
    `You already have this file. Nothing was imported: these exact bytes are already in your account as ${what}` +
      `${r.existing?.objectName ? ` (${r.existing.objectName})` : ''}. ` +
      `It is not a library item, so there is no outputId to reference. Use its URL directly: ${r.url}`,
  )
}

/** import's answer for a url when the import is still running at the end of the call. */
export function importPendingResult(job: { outputId: string; shortId?: string | null; appUrl?: string | null }): CallToolResult {
  const handle: JobHandle = { id: job.outputId, shortId: job.shortId, appUrl: job.appUrl, kind: 'output' }
  return text(`Import ${jobName(handle)} is still running. Wait for it with ${statusCallFor([handle])}.`)
}

/** What an add from the user's computer brought into the library: the counts, and the media ids. */
function describeAdded(detail: LocalImportDetail): string {
  const counts = [`added ${detail.added}`]
  if (detail.alreadyAdded) counts.push(`already in the library ${detail.alreadyAdded}`)
  if (detail.failed) counts.push(`could not be added ${detail.failed}`)
  const ids = detail.media.map((m) => m.mediaId)
  return `${counts.join(', ')}${ids.length ? ` | mediaIds: ${ids.join(', ')}` : ''}`
}

/** import's answer for localPath: what was added, why it failed, or how to follow it while the computer works. */
export function localImportResult(status: JobStatusResult): CallToolResult {
  // The add was started, so a status that could not be read leaves it running: its id is the answer, never a bare error.
  if (status.state === 'unanswered') {
    return text(`The computer is adding the files, but its progress could not be read just now (${status.reason}). Wait for it with ${statusCallFor([{ id: status.id, kind: 'add' }])}; calling import again would ask the computer twice.`)
  }
  if (status.state === 'failed') return text(status.reason ?? 'The files could not be added.', true)
  if (status.state === 'settled') {
    const detail = status.kind === 'add' && status.detail ? describeAdded(status.detail) : 'done'
    return text(`Added from the computer: ${detail}. The files stay on the computer. Reference them by media id.`)
  }
  const handle: JobHandle = { id: status.id, kind: 'add' }
  return text(`The computer is still adding the files (job ${status.id}). Wait for it with ${statusCallFor([handle])}.`)
}

/** import's price check for localPath: what the computer counted. Nothing was added and nothing was charged. */
export function localImportCostResult(est: LocalImportEstimate): CallToolResult {
  const files = `${est.fileCount} file${est.fileCount === 1 ? '' : 's'}`
  const size = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${(bytes / 1e6).toFixed(1)} MB`)
  const answer = `${est.computer}: ${files}, ${size(est.totalBytes)} on the computer, about ${size(est.storageBytes)} of storage to add them.`
  const fits = est.fits ? 'It fits.' : `It does not fit${est.reason ? `: ${est.reason}` : '.'}`
  return text(`${answer} ${fits} Adding costs 0 credits. Nothing was added.`)
}

/** What an import would spend, by what it brings in. Nothing ran and nothing was charged. */
export type ImportCostSubject = 'url' | 'project'

/** import's price check: the most it may spend, and why it is 0 when it is. */
export function importCostResult(est: { creditsEstimate: number }, subject: ImportCostSubject): CallToolResult {
  const n = est.creditsEstimate
  const credits = `${n} credit${n === 1 ? '' : 's'}`
  const none = 'Nothing ran and nothing was charged.'
  if (subject === 'project') return text(`Importing into a new canvas project costs 0 credits. ${none}`)
  return text(
    n === 0
      ? `Importing this address costs 0 credits: it is a file, which imports free. ${none}`
      : `Importing this page's video costs at most ${credits}: the most its download may move is held, and it is charged for what arrives. ${none}`,
  )
}

export function accountResult(b: Account): CallToolResult {
  const cap = b.spendCap
    ? `Monthly spend cap: ${b.spendCap.limit} credits, ${b.spendCap.remaining} left this month (resets ${b.spendCap.resetsAt.slice(0, 10)}).`
    : 'Monthly spend cap: none.'
  const who = [b.name, b.email && (b.name ? `(${b.email})` : b.email)].filter(Boolean).join(' ')
  return text(
    lines([
      who ? `Account: ${who}.` : null,
      `Balance: ${b.balance} credits, ${b.available} available (${describeReserved(b.held)}).`,
      `Spent this month: ${b.spentThisMonth} credits.`,
      cap,
      `Tier: ${b.tier}. Auto top-up: ${b.autoTopupEnabled ? 'on' : 'off'}.`,
    ]),
  )
}

// -- templates (the editor's Elements) -----------------------------------------

/** A template's own size: a share of the canvas on each axis, or the whole frame. */
function templateBox(t: TemplateSummary): string {
  return t.coverage === 'partial' && t.widthFraction && t.heightFraction
    ? `${Math.round(t.widthFraction * 100)}% x ${Math.round(t.heightFraction * 100)}% of the canvas`
    : 'full frame'
}

/** A template's category as shown: its label, with the slug a filter also takes when the two differ. */
function templateCategoryText(t: TemplateSummary): string {
  return t.categoryLabel && t.categoryLabel !== t.category ? `${t.categoryLabel} (category ${t.category})` : t.category
}

/** One template in a line: what it is, whose, its version and its size. */
function templateLine(t: TemplateSummary): string {
  const whose = t.scope === 'system' ? 'ContentHero' : t.scope === 'style' ? 'a style library' : 'yours'
  return `${t.name} (id ${t.id}) | ${t.kind} | ${templateCategoryText(t)} | ${whose} | version ${t.version} | ${templateBox(t)}${t.archivedAt ? ' | archived' : ''}`
}

/** A page of templates, and how to get the next. */
export function templateListResult(page: TemplateListResult): CallToolResult {
  if (!page.templates.length) return text('No templates match. Widen the search, or list another scope.')
  return text(
    lines([
      `${page.templates.length} template(s):`,
      ...page.templates.map((t) => `- ${templateLine(t)}`),
      moreLine(page.nextCursor),
      'Place one with an insert_template op in update_timeline or update_canvas; get_template reads its code and controls.',
    ]),
  )
}

/** One template whole, or a write's confirmation with what the checks warned about. */
export function templateResult(t: Template, verb?: string, warnings: string[] = []): CallToolResult {
  const warned = warnings.length ? ['Warnings (it was saved anyway):', ...warnings.map((w) => `- ${w}`)] : []
  if (verb) {
    return text(
      lines([
        `${verb} template "${t.name}" (id ${t.id}), version ${t.version}.`,
        ...warned,
        `Place it with { op: 'insert_template', templateId: "${t.id}" } in update_timeline or update_canvas.`,
      ]),
    )
  }
  return text(
    lines([
      templateLine(t),
      `${t.durationFrames} frames${t.resize === 'scale' ? ', keeps its proportions in any box' : ', lays out again in the box it is given'}`,
      t.description ? `description: ${t.description}` : null,
      t.tags?.length ? `tags: ${t.tags.join(', ')}` : null,
      t.sourceTemplateId ? `saved from template ${t.sourceTemplateId}, version ${t.sourceTemplateVersion}` : null,
      `props: ${JSON.stringify(t.props)}`,
      t.propsSchema ? `controls: ${JSON.stringify(t.propsSchema)}` : null,
      t.skeleton?.shape ? `shape: ${t.skeleton.shape}` : null,
      t.skeleton?.emoji ? `emoji: ${t.skeleton.emoji}` : null,
      t.thumbnailUrl ? `preview: ${t.thumbnailUrl}` : null,
      t.code ? `code:\n\`\`\`tsx\n${t.code}\n\`\`\`` : null,
    ]),
  )
}

// -- style libraries ------------------------------------------------------------

/** One style library in a line: its name, id, latest version, when it was last updated, and whether it is archived. */
function styleLibraryLine(l: StyleLibrary): string {
  const bits = [
    `id ${l.id}`,
    `short id ${l.shortId}`,
    l.latestVersion === null ? 'no version yet' : `version ${l.latestVersion}, ${l.elementCount} element(s)`,
    `updated ${l.updatedAt}`,
    ...(l.archivedAt ? ['ARCHIVED'] : []),
  ]
  return `- ${l.name} (${bits.join(', ')})${l.description ? `: ${l.description}` : ''}`
}

/** A page of style libraries, and how to get the next. */
export function styleLibraryListResult({ styleLibraries, nextCursor }: StyleLibraryListResult): CallToolResult {
  if (!styleLibraries.length) return text('No style libraries found.')
  return text(lines([`${styleLibraries.length} style library(ies):`, ...styleLibraries.map(styleLibraryLine), moreLine(nextCursor)]))
}

/** One style library with its versions (newest first), the projects that pin it, and the version the read selected as a manifest. */
export function styleLibraryResult(l: StyleLibraryDetail): CallToolResult {
  const v = l.version
  return text(
    lines([
      styleLibraryLine(l),
      ...(l.versions.length
        ? [
            'Versions, newest first:',
            ...l.versions.map(
              (x) => `  - version ${x.version} (${x.createdAt}): ${x.notes ?? 'no notes'} | modules: ${x.modules.map((m) => `${m.name} (${m.bytes} bytes)`).join(', ') || 'none'}`,
            ),
          ]
        : ['No version published.']),
      moreLine(l.versionsNextCursor),
      l.pinnedBy.length ? `Pinned by: ${l.pinnedBy.map((p) => `${p.title ?? p.projectId} (id ${p.projectId}, version ${p.version})`).join('; ')}` : 'Pinned by no project.',
      ...(v
        ? [
            `Version ${v.version} manifest:`,
            ...v.modules.map((m) => `  - module ${m.name} (${m.bytes} bytes) exports: ${m.exports.map((e) => e.name).join(', ') || 'none'}`),
            ...(v.elements.length ? [`  elements: ${v.elements.map((e) => `${e.name} (${e.kind})`).join(', ')}`] : ['  elements: none']),
            ...Object.entries(v.code ?? {}).map(([name, code]) => `module ${name}:\n\`\`\`tsx\n${code}\n\`\`\``),
          ]
        : []),
    ]),
  )
}

/** A write's confirmation: the style library and the version it now stands at. */
export function styleLibraryWrittenResult(verb: string, l: StyleLibrary): CallToolResult {
  return text(`${verb} style library "${l.name}" (id ${l.id}), ${l.latestVersion === null ? 'no version published' : `latest version ${l.latestVersion}`}.`)
}

// -- comments -----------------------------------------------------------------

/** A page of comment threads, and how to get the next. */
export function commentListResult({ threads, nextCursor }: CommentListResult): CallToolResult {
  if (!threads.length) return text('No comment threads found.')
  return text(lines([`${threads.length} comment thread(s):`, ...threads.flatMap(describeCommentThread), moreLine(nextCursor)]))
}

/** The thread a write left behind, in full, so the caller sees what the thread now says. */
export function commentWrittenResult(verb: string, thread: CommentThread): CallToolResult {
  return text(lines([`${verb} thread ${thread.id}.`, ...describeCommentThread(thread)]))
}

// -- models (discovery catalog) -----------------------------------------------

/** Read a possibly-absent capability field from the loosely-typed bag. */
function cap(m: ModelInfo, key: string): any {
  return (m.capabilities as Record<string, unknown>)[key]
}

/** Human duration spec, e.g. "5s|10s", "4-12s", "8s", or null when not applicable. */
function durationSummary(d: any): string | null {
  if (!d || d.mode === 'none') return null
  if (d.mode === 'locked') return `${d.value}s`
  if (d.mode === 'discrete') return Array.isArray(d.options) ? `${d.options.join('s|')}s` : null
  if (d.mode === 'range') return `${d.min}-${d.max}s`
  return null
}

/** Compact, decision-relevant capability summary for the list view. */
function capabilitySummary(m: ModelInfo): string {
  const parts: string[] = []
  const inputs = cap(m, 'inputTypes')
  if (Array.isArray(inputs) && inputs.length) parts.push(`inputs:${inputs.join('+')}`)
  const dur = durationSummary(cap(m, 'duration'))
  if (dur) parts.push(`dur:${dur}`)
  const res = cap(m, 'resolution')?.supported
  if (Array.isArray(res) && res.length) parts.push(`res:${res.join('/')}`)
  const ar = cap(m, 'aspectRatio')?.supported
  if (Array.isArray(ar) && ar.length) parts.push(`ar:${ar.join('/')}`)
  if (cap(m, 'audio')?.supported) parts.push('audio')
  const refMax = Math.max(
    cap(m, 'maxImageRefs') ?? 0,
    cap(m, 'maxVideoRefs') ?? 0,
    cap(m, 'maxAudioRefs') ?? 0,
  )
  if (refMax > 0) parts.push(`refs:≤${refMax}`)
  return parts.join(' | ')
}

/** List of models in the discovery catalog. */
export function modelListResult(models: ModelInfo[]): CallToolResult {
  if (!models.length) return text('No models found.')
  const rows = models.map((m) => {
    const summary = capabilitySummary(m)
    const def = m.isDefault ? ' [default]' : ''
    const sheets = m.sheetTypes?.length ? ` | sheet types: ${m.sheetTypes.map((t) => t.sheetType).join(', ')}` : ''
    return `- [${m.contentType}] ${m.modelId} (${m.displayName})${def} | ${m.kind} | ${toolForModel(m) ?? 'no tool'}${sheets}${summary ? ` | ${summary}` : ''}${[...describeInputRules(m.capabilities), ...describeInputModes(m.capabilities)].map(l => `\n  ${l}`).join('')}`
  })
  return text(
    [
      `${models.length} model(s). Call get_model(modelId) for the full request shape before generating:`,
      ...rows,
    ].join('\n'),
  )
}

type ShotKind = 'single' | 'auto' | 'custom'

/** The shot kinds a model offers and how to ask for each, with the written-shot limits from the registry. */
function shotLines(m: ModelInfo): string[] {
  const kinds = cap(m, 'shotKinds') as ShotKind[] | undefined
  if (!Array.isArray(kinds) || !kinds.some((k) => k !== 'single')) return []
  const c = (cap(m, 'multiShotConfig') ?? {}) as {
    maxShots?: number
    minShotDuration?: number
    maxShotDuration?: number
    maxCharsPerShot?: number
  }
  const count = c.maxShots ? `up to ${c.maxShots}` : null
  const each = [
    c.minShotDuration && c.maxShotDuration ? `each ${c.minShotDuration}-${c.maxShotDuration}s` : null,
    c.maxCharsPerShot ? `up to ${c.maxCharsPerShot} chars` : null,
  ].filter(Boolean).join(' and ')
  const limits = [count, each].filter(Boolean).join(', ')
  return [
    `  Shots: ${kinds.join(', ')}`,
    ...(kinds.includes('auto') ? ['    auto: pass multiShot; the model plans the cuts from the prompt.'] : []),
    ...(kinds.includes('custom')
      ? [`    custom: pass shots${limits ? `; ${limits}` : ''}.`]
      : []),
  ]
}

/** One model's full request shape (the grounding view). */
export function modelResult(m: ModelInfo): CallToolResult {
  const res = cap(m, 'resolution')
  const ar = cap(m, 'aspectRatio')
  const dur = cap(m, 'duration')
  const gen = cap(m, 'generations')
  const audio = cap(m, 'audio')
  const features = cap(m, 'features') as Record<string, boolean> | undefined
  const enabledFeatures = features ? Object.keys(features).filter((k) => features[k]) : []
  const refLines = [
    cap(m, 'maxImageRefs') ? `image refs: up to ${cap(m, 'maxImageRefs')}` : null,
    cap(m, 'maxVideoRefs') ? `video refs: up to ${cap(m, 'maxVideoRefs')}` : null,
    cap(m, 'maxAudioRefs') ? `audio refs: up to ${cap(m, 'maxAudioRefs')}` : null,
  ].filter(Boolean) as string[]

  return text(
    lines([
      `${m.modelId} (${m.displayName})${m.isDefault ? ' [default]' : ''}`,
      `type: ${m.contentType} | operation: ${m.kind}`,
      m.description ? `description: ${m.description}` : null,
      m.tags.length ? `tags: ${m.tags.join(', ')}` : null,
      '',
      'Request shape:',
      `  prompt: ${cap(m, 'promptMode') ?? 'optional'}${cap(m, 'promptMaxChars') ? ` (max ${cap(m, 'promptMaxChars')} chars)` : ''}`,
      cap(m, 'promptGuide') ? `  writing the prompt: ${cap(m, 'promptGuide')}` : null,
      Array.isArray(cap(m, 'inputTypes')) && cap(m, 'inputTypes').length
        ? `  input types: ${cap(m, 'inputTypes').join(', ')}`
        : null,
      ...describeInputModes(m.capabilities).map((l) => `  ${l}`),
      res?.supported?.length
        ? `  resolution: ${res.supported.join(', ')}${res.default ? ` (default ${res.default})` : ''}`
        : null,
      ar?.supported?.length
        ? `  aspect ratio: ${ar.supported.join(', ')}${ar.default ? ` (default ${ar.default})` : ''}`
        : null,
      durationSummary(dur) ? `  duration: ${durationSummary(dur)}${dur?.default ? ` (default ${dur.default}s)` : ''}` : null,
      audio?.supported ? `  audio: supported${audio.alwaysOn ? ' (always on)' : ''}` : null,
      cap(m, 'negativePrompt') ? '  negativePrompt: supported' : null,
      gen ? `  generations: ${gen.min}-${gen.max} (default ${gen.default})` : null,
      ...refLines.map((l) => `  ${l}`),
      ...describeInputLimits(m.capabilities).map((l) => `  ${l}`),
      ...describeInputRules(m.capabilities).map((l) => `  ${l}`),
      ...shotLines(m),
      enabledFeatures.length ? `  features: ${enabledFeatures.join(', ')}` : null,
      ...promptReferenceLines(m.promptReferences),
      ...(m.sheetTypes?.length
        ? [
            '',
            'Sheet types (sheetType, on generate_image; panelCount and aspectRatio override each type\'s default):',
            ...m.sheetTypes.map((t) => `  ${t.sheetType}: ${t.summary} (default ${t.defaultPanelCount} panels, ${t.defaultAspectRatio})`),
          ]
        : []),
      '',
      matchingToolSentence(m),
      operationInputs(m) ? `Takes: ${operationInputs(m)!.join(', ')}.` : null,
      'Build the request within this shape, preview cost with that tool\'s getCost option, then run it.',
    ]),
  )
}

export function platformListResult(platforms: PlatformSummary[]): CallToolResult {
  if (!platforms.length) return text('No publish platforms found.')
  const rows = platforms.map((p) => {
    const fmts = p.formats.map((f) => f.value).join(', ')
    return `- ${p.platform} (${p.name})${p.connected ? ' [connected]' : ''} | formats: ${fmts || 'post'}`
  })
  return text(
    [
      `${platforms.length} publish platform(s). Call get_schema (kind 'platform', with the platform and optionally a format) for the exact fields, options, and limits a post requires:`,
      ...rows,
    ].join('\n'),
  )
}

export function platformResult(p: PlatformSchema): CallToolResult {
  const fmtBlocks = p.formats.map((fmt) => {
    const fields = Object.keys(p.fieldTemplatesByFormat[fmt] ?? {})
    return `  ${fmt}: ${fields.length ? fields.join(', ') : '(no fields)'}`
  })
  const enumLines = Object.entries(p.enums).map(([k, vals]) => {
    const rendered = vals
      .map((v) => (v && typeof v === 'object' && 'id' in (v as Record<string, unknown>) ? String((v as Record<string, unknown>).id) : String(v)))
      .join(', ')
    return `  ${k}: ${rendered}`
  })
  const limitLines = p.characterLimits
    ? Object.entries(p.characterLimits).map(([k, n]) => `  ${k}: ${n}`)
    : []
  return text(
    lines([
      `${p.platform} (${p.name})`,
      `formats: ${p.formats.join(', ')}`,
      `posting modes: ${p.postingModes.join(', ')}`,
      '',
      'Fields by format (set these as platformSettings on a post in update_card):',
      ...fmtBlocks,
      enumLines.length ? '' : null,
      enumLines.length ? 'Allowed option values:' : null,
      ...enumLines,
      limitLines.length ? '' : null,
      limitLines.length ? 'Character limits:' : null,
      ...limitLines,
      '',
      'Fill platformSettings to this shape, then attach it as a post with update_card.',
    ]),
  )
}

/** Render the reference-addressing guidance (how to tag references in the prompt). */
function promptReferenceLines(pr: ModelInfo['promptReferences']): Array<string | null> {
  if (!pr || pr.scheme === 'none') return []
  const tokens = describePromptReferenceTags(pr.inputs).join(', ')
  return [
    '',
    `Referencing (${pr.scheme}${pr.honored ? ', bound' : ', positional'}):`,
    `  ${pr.instruction}`,
    tokens ? `  tokens: ${tokens}` : null,
  ]
}

// -- posts (content pipeline) -------------------------------------------------

/** One line summarizing a post. */
function cardLine(p: CardSummary): string {
  const where = p.platforms.length ? p.platforms.join('+') : (p.platform ?? 'general')
  const when = p.publishedAt
    ? ` | published ${p.publishedAt}`
    : p.scheduledAt
      ? ` | scheduled ${p.scheduledAt}`
      : ''
  // `[archived]` rather than a status. The list excludes archived cards unless asked for, so when one
  // appears here the agent asked for it and the flag confirms the filter did what it said.
  return `- ${p.title || '(untitled)'} (${idOf(p)})${p.isArchived ? ' [archived]' : ''} | ${where}${when}`
}

/** List of posts with pagination context. */
export function cardListResult(result: CardListResult): CallToolResult {
  /**
   * ⭐⭐⭐ NAME THE SCOPE, INCLUDING WHEN THE LIST IS EMPTY.
   *
   * This read covers ONE space and falls back to the default when none is named, so "No cards found" and
   * "9 card(s)" are both answers about a board the caller may not have meant. Measured 2026-09-14: a call
   * passing `space_id`, where the tool declares `spaceId`, had the key dropped, listed the default space,
   * and read as proof that the tool ignored its filters.
   *
   * ⚠️ THE EMPTY CASE IS THE ONE THAT MATTERS MOST. A wrong-scope list of cards at least looks unfamiliar;
   * a wrong-scope EMPTY list looks like the thing you asked for does not exist.
   */
  // A list across every space (spaceId 'all') has no one space, and says so.
  const where = result.space ? ` in ${result.space.name}` : ' in every space'
  if (!result.cards.length) return text(`No cards found${where}.`)
  const more = result.nextCursor ? ` (showing ${result.cards.length} of ${result.total})` : ''
  return text(lines([`${result.total} card(s)${where}${more}:`, ...result.cards.map(cardLine), moreLine(result.nextCursor)]))
}

/**
 * A single post summary line (create / update / schedule / archive results).
 *
 * ⚠️ THIS USED TO PRINT `p.status`, AND A CARD NO LONGER HAS ONE. The field was almost always `draft`
 * regardless of the card's real state, so it told the agent nothing while looking like it did. What it
 * prints now is what is true: where the card sits, when it publishes, and whether it is archived.
 *
 * ⭐ ARCHIVE IS SHOWN ONLY WHEN TRUE. A live card saying "not archived" is noise on every line, and
 * `spaceListResult` below already made this call for spaces.
 */
export function postSummaryResult(p: CardSummary, prefix = 'Post'): CallToolResult {
  const stage = p.stageId ? ` | stage ${p.stageId}` : ''
  // The schedule is surfaced here because scheduling is now part of update_card rather than its own tool.
  // Without it a caller who just set a publish time gets no confirmation of what time was actually stored.
  const scheduled = p.scheduledAt ? ` | Scheduled: ${p.scheduledAt}` : ''
  const archived = p.isArchived ? ' | ARCHIVED' : ''
  return text(`${prefix}: ${p.title || '(untitled)'} (${idOf(p)})${stage}${scheduled}${archived}`)
}

/** One card in full, with its posts and assets. */
export function cardResult(p: CardDetail): CallToolResult {
  return text(
    lines([
      `${p.title || '(untitled)'} (${idOf(p)}) | platform: ${p.platform ?? 'general'}`,
      p.stageId ? `stage: ${p.stageId}` : null,
      // Stated only when archived, and it says WHEN, because "archived" with no date is half a fact.
      p.archivedAt ? `archived: ${p.archivedAt}` : null,
      p.scheduledAt ? `scheduled: ${p.scheduledAt}` : null,
      p.publishedAt ? `published: ${p.publishedAt}` : null,
      p.publishUrl ? `publish url: ${p.publishUrl}` : null,
      p.blogSlug ? `blog slug: ${p.blogSlug}` : null,
      p.notes ? `notes: ${p.notes}` : null,
      p.commentSummary ?? null,
      /**
       * ⭐⭐⭐ **PRINTED UNCONDITIONALLY, INCLUDING AT 0, BECAUSE IT IS AN INPUT TO THE NEXT CALL.**
       *
       * Every other line here is omitted when empty, which is right for a fact the agent merely reads.
       * This one is a TOKEN the agent has to hand back: `update_card` refuses a `notes` write that does
       * not carry the revision it read. Hiding it at 0 would make a never-edited card the single case
       * where the agent has nothing to send, and 0 is a real revision, not an absence.
       */
      `revision: ${p.revision} (pass as expectedRevision to write notes)`,
      p.tags?.length ? `tags: ${p.tags.join(', ')}` : null,
      `posts (${p.posts.length}):`,
      ...p.posts.map((d) => {
        const set = settingsKeys(d.platformSettings)
        return `  - ${d.platform} (${idOf(d)})${d.format ? ` ${d.format}` : ''} | ${d.status ?? 'draft'}${d.connectedAccountId ? ` | account ${d.connectedAccountId}` : ' | no connected account'}${set ? ` | settings: ${set}` : ''}`
      }),
      `assets (${p.assets.length}):`,
      ...p.assets.map((a) => {
        /**
         * ⭐ AN INSPIRATION ATTACHMENT'S `contentId` IS THE TRACKED-CONTENT ID, AND IT IS PRINTED BECAUSE IT
         * IS AN INPUT TO THE NEXT CALL, same rule as `revision` above. It is exactly what `get_content`
         * takes to return the full record and its transcript; without it the agent could see the
         * attachment but never follow it. The triage line (creator, score, views, availability) is
         * printed so ranking ten links costs zero extra calls.
         */
        const insp = a.inspiration
        const triage = insp
          ? [
              insp.creator ?? insp.handle,
              insp.outlierScore != null ? `${Number(insp.outlierScore).toFixed(1)}x` : null,
              // The format's own count first (likes for images and carousels, views for motion), the other only when real.
              formatMetric(headlineMetric(insp)),
              formatMetric(secondaryMetric(insp)),
              insp.durationSeconds != null ? `${insp.durationSeconds}s` : null,
              insp.publishedAt ? insp.publishedAt.slice(0, 10) : null,
              [insp.hasTranscript ? 'transcript' : null, insp.hasBreakdown ? 'breakdown' : null]
                .filter(Boolean)
                .join('+') || 'no transcript',
            ]
              .filter(Boolean)
              .map((v) => ` | ${v}`)
              .join('')
          : ''
        // A linked project prints its id for the same reason: it is what get_project takes. It has no url, so none
        // is printed.
        const ref = a.contentId
          ? ` | content ${a.contentId} (pass to get_content)`
          : a.projectId
            ? ` | project ${a.projectId} (pass to get_project)`
            : ''
        const head = [a.displayName, a.projectId ? null : (a.assetUrl ?? '(no url)')].filter(Boolean).join(' | ')
        return `  - [${a.assetType ?? '?'}] ${head || '(untitled)'}${triage}${ref} (${idOf(a)})`
      }),
    ]),
  )
}

/** List of stages (the agent resolves a stage from here before placing a post). */
/**
 * The account's spaces.
 *
 * The card count is stated on every row because "which board has work on it" is the question an agent
 * asks next, and making it call get_space per row to find out is the N+1 the API already avoids.
 */
export function spaceListResult({ spaces, nextCursor }: SpaceListResult): CallToolResult {
  if (!spaces.length) return text('No spaces found.')
  const rows = spaces.map((s) => {
    const bits = [idOf(s), `${s.cardCount ?? 0} card(s)`]
    if (s.isFavorite) bits.push('favorite')
    if (s.archivedAt) bits.push('ARCHIVED')
    return `- ${s.name} (${bits.join(', ')})`
  })
  return text(lines([`${spaces.length} space(s):`, ...rows, moreLine(nextCursor)]))
}

/** One space. */
export function spaceResult(s: Space): CallToolResult {
  const lines = [
    `${s.name} (${idOf(s)})`,
    `Cards: ${s.cardCount ?? 0}`,
    `Favorite: ${s.isFavorite ? 'yes' : 'no'}`,
    s.archivedAt ? `Archived: ${s.archivedAt}` : 'Archived: no',
    s.coverUrl ? `Cover: ${s.coverUrl}` : 'Cover: none',
    `Updated: ${s.updatedAt}`,
  ]
  return text(lines.join('\n'))
}

export function stageListResult(result: StageListResult): CallToolResult {
  /**
   * ⭐⭐⭐ NAME THE SCOPE, EMPTY CASE INCLUDED, matching `cardListResult` word for word.
   *
   * Stages are per-space and this read falls back to the default space when none is named, so a list of
   * unfamiliar column names and "No stages found." are both answers about a board the caller may not have
   * meant. The old signature took a bare `Stage[]` and had nothing to say it with.
   */
  const where = result.space ? ` in ${result.space.name}` : ''
  if (!result.stages.length) return text(`No stages found${where}.`)
  const rows = result.stages.map((s) => `- ${s.name} (${idOf(s)}${s.slug ? `, slug ${s.slug}` : ''})`)
  return text(lines([`${result.stages.length} stage(s)${where} (in order):`, ...rows, moreLine(result.nextCursor)]))
}

/** One created or updated stage. No position: the board's order is the order `list_stages` returns. */
export function stageResult(s: Stage): CallToolResult {
  const lines = [
    `Stage ${s.name} (${idOf(s)})`,
    s.slug ? `Slug: ${s.slug}` : null,
    s.color ? `Color: ${s.color}` : null,
  ].filter(Boolean) as string[]
  return text(lines.join('\n'))
}

/** A deleted stage, and the board that is left. */
export function stageDeletedResult(id: string, movedCards: number, stages: Stage[]): CallToolResult {
  const moved =
    movedCards > 0
      ? `${movedCards} ${movedCards === 1 ? 'card' : 'cards'} moved to the target stage.`
      : 'It held no cards.'
  const rows = stages.map((s) => `- ${s.name} (${idOf(s)})`)
  return text([`Deleted stage ${id}. ${moved}`, '', `${stages.length} stage(s) remaining:`, ...rows].join('\n'))
}

/** The non-empty keys of a post's platformSettings, for a compact summary. */
function settingsKeys(settings: Record<string, unknown> | null | undefined): string | null {
  if (!settings) return null
  const keys = Object.keys(settings).filter((k) => {
    const v = settings[k]
    if (v == null) return false
    if (Array.isArray(v)) return v.length > 0
    if (typeof v === 'string') return v.length > 0
    return true
  })
  return keys.length ? keys.join(', ') : null
}

/** A created or updated post. */
export function postResult(d: Post): CallToolResult {
  const set = settingsKeys(d.platformSettings)
  return text(
    `Post: ${d.platform} (${idOf(d)})${d.format ? ` ${d.format}` : ''} | ${d.status ?? 'draft'}${d.connectedAccountId ? ` | account ${d.connectedAccountId}` : ' | no connected account (set one before publishing)'}${set ? ` | settings: ${set}` : ' | no settings (set platformSettings to make it publishable)'}.`,
  )
}

/** An attached asset. */
export function assetResult(a: CardAsset): CallToolResult {
  return text(`Asset attached: [${a.assetType ?? '?'}] ${a.assetUrl ?? '(no url)'} (${idOf(a)}).`)
}

/** A post's assets in their (new) order. */
export function assetOrderResult(assets: CardAsset[]): CallToolResult {
  if (!assets.length) return text('No assets on this post.')
  return text(
    [
      `Assets reordered (${assets.length}):`,
      ...assets.map((a, i) => `  ${i + 1}. [${a.assetType ?? '?'}] ${a.assetUrl ?? '(no url)'} (${idOf(a)})`),
    ].join('\n'),
  )
}

/** Confirmation of a detached asset. */
export function assetRemovedResult(r: { id: string }): CallToolResult {
  return text(`Asset removed (${idOf(r)}).`)
}

/** Confirmation of a detached post. */
export function postRemovedResult(r: { id: string }): CallToolResult {
  return text(`Post removed (${idOf(r)}).`)
}

/** The account's tags. */
export function tagListResult({ tags, nextCursor }: TagListResult): CallToolResult {
  if (!tags.length) return text('No tags yet. Create one with create_tag.')
  return text(lines([`${tags.length} tag(s):`, ...tags.map((t) => `- ${t.name} [${t.context}] (${idOf(t)})`), moreLine(nextCursor)]))
}

/** What a finished upload reads as: a font by the family it joined, anything else by its id and address. */
function uploadedLine(m: UploadedMedia): string {
  const name = m.fileName ? `${m.fileName}, ` : ''
  if (m.font) {
    return m.font.status === 'catalog'
      ? `${name}ContentHero already serves ${m.font.family}, so the file was not kept: name it as it is.`
      : `${name}font ${m.font.family} ${m.font.status === 'unchanged' ? 'was already in' : m.font.status === 'replaced' ? 'replaced a face in' : 'added to'} the account's fonts.`
  }
  return `${name}${idOf({ id: m.outputId, appUrl: m.appUrl ?? undefined })}: ${m.url}`
}

/** A created or renamed tag. */
export function tagResult(t: Tag, verb = 'Tag'): CallToolResult {
  return text(`${verb}: ${t.name} [${t.context}] (${idOf(t)}).`)
}

/** The result of publishing a card's posts (one outcome per post). */
export function publishResult(r: PublishResult): CallToolResult {
  if (!r.results.length) {
    return text('Nothing to publish: this card has no posts. Add one with update_card first.', true)
  }
  const rows = r.results.map((d) =>
    d.success
      ? `- ${d.platform}: published${d.url ? ` | ${d.url}` : ''}`
      : `- ${d.platform}: FAILED | ${d.error ?? 'unknown error'}`,
  )
  const header = `Published ${r.publishedCount}/${r.results.length} post(s)${r.failedCount ? `, ${r.failedCount} failed` : ''}:`
  return text([header, ...rows].join('\n'), r.publishedCount === 0)
}

// -- inspiration / research ---------------------------------------------------

/** Compact integer formatting (1.2M, 45.3K) for engagement counts. */
function compactNum(n: number | null): string {
  if (n == null) return '?'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

/** One line summarizing a tracked account. */
function accountLine(a: TrackedAccount): string {
  const handle = a.handle ? `@${a.handle}` : (a.name ?? '(unnamed)')
  // The kind is on every line because the list is MIXED by default: without it a reader cannot tell the
  // owner's own profile from a competitor they learn from, and those mean opposite things.
  const kind = a.accountType ? ` [${a.accountType}]` : ''
  return `- ${handle} (${idOf(a)})${kind} | ${a.platform ?? '?'} | ${compactNum(a.followerCount)} followers`
}

/** List of tracked accounts, either kind. */
export function trackedAccountListResult({ trackedAccounts: accounts, nextCursor }: TrackedAccountListResult): CallToolResult {
  if (!accounts.length) return text('No tracked account(s) found. Add one with add_tracked_account.')
  return text(lines([`${accounts.length} tracked account(s):`, ...accounts.map(accountLine), moreLine(nextCursor)]))
}

/** Accounts tracked by add_tracked_account: each with how it came to be, then any the plan refused and why. */
export function trackedAccountsAddedResult({ trackedAccounts, refused, refusal }: AddTrackedAccountsResult): CallToolResult {
  const outcome = { added: 'added', restored: 'restored', alreadyTracked: 'already tracked' } as const
  return text(
    lines([
      trackedAccounts.length ? `${trackedAccounts.length} account(s) tracked:` : null,
      ...trackedAccounts.map((a) => `${accountLine(a)} | ${outcome[a.outcome]}`),
      refused.length ? `${refused.length} not tracked:` : null,
      ...refused.map((r) => `- ${r.handleOrUrl} | ${r.platform}`),
      refusal ? describeLimit(refusal) : null,
    ]),
  )
}

/** A tracked account no longer tracked. */
export function trackedAccountRemovedResult(r: { id: string }): CallToolResult {
  return text(`Stopped tracking account ${r.id}. Its posts are kept.`)
}

/** One line summarizing an outlier / content item. */
function outlierLine(o: ContentSummary): string {
  const score = o.outlierScore != null ? `${o.outlierScore.toFixed(1)}x` : 'n/a'
  const creator = o.sourceCreator || (o.accountHandle ? `@${o.accountHandle}` : '')
  const length = o.durationSeconds != null ? ` | ${o.durationSeconds}s` : ''
  const count = formatMetric(headlineMetric(o))
  const link = o.url ? ` | ${o.url}` : ''
  return `- [${score}] ${o.title ?? '(untitled)'}${creator ? ` | ${creator}` : ''} ${count ? ` | ${count}` : ''}${length} (${idOf(o)})${link}`
}

/** A page of tracked content, in the order it was asked for. */
export function outlierListResult(result: ContentListResult): CallToolResult {
  // Every accountIds entry that named nothing is said, whether or not the others matched anything.
  const notMatched = [...describeAccountIdsNotFound(result.accountIdsNotFound), ...describeEmptyReason(result.emptyReason)]
  if (!result.content.length) {
    return text(lines(['No content found. Track some creators in the ContentHero app, or widen the filters.', ...notMatched]))
  }
  const more = result.nextCursor ? ` (showing ${result.content.length} of ${result.total})` : ''
  return text(lines([`${result.total} post(s)${more}:`, ...result.content.map(outlierLine), ...notMatched, moreLine(result.nextCursor)]))
}

/**
 * One tracked account with its performance.
 *
 * Merged from two formatters that printed the same account from the same table and differed only in how
 * much they showed: the inspiration one omitted totals, averages and recent content for no reason other
 * than which function you happened to call.
 */
export function trackedAccountDetailResult(d: TrackedAccountDetail): CallToolResult {
  const a = d.account
  const handle = a.handle ? `@${a.handle}` : (a.name ?? '(unnamed)')
  const kind = a.accountType ? ` [${a.accountType}]` : ''
  const avgEng = d.averages.engagementRate != null ? `${(d.averages.engagementRate * 100).toFixed(1)}%` : 'n/a'
  const avgScore = d.averages.outlierScore != null ? `${d.averages.outlierScore.toFixed(2)}x` : 'n/a'
  return text(
    lines([
      `${handle} (${idOf(a)})${kind} | ${a.platform ?? '?'} | ${compactNum(a.followerCount)} followers`,
      `content tracked: ${d.contentCount}`,
      `totals: ${compactNum(d.totals.views)} views, ${compactNum(d.totals.likes)} likes, ${compactNum(d.totals.comments)} comments`,
      `averages: ${compactNum(d.averages.views)} views/post, ${avgEng} engagement, ${avgScore} outlier score`,
      d.topContent.length ? 'top content by outlier score:' : 'top content: none yet',
      ...d.topContent.map(outlierLine),
      d.recentContent.length ? 'most recent:' : null,
      ...d.recentContent.map(outlierLine),
    ]),
  )
}

/** The transcript block, at whatever grain was asked for. */
function transcriptLines(t: NonNullable<ContentDetail['transcript']>): string[] {
  // The status is printed even when there is text, because 'failed' and 'absent' are the difference between
  // "there is nothing to read" and "ask again later", and a reader cannot infer that from an empty body.
  const head = `transcript [${t.status}]${t.language ? ` (${t.language})` : ''}${t.windowed ? ' (windowed)' : ''}:`
  if (t.segments) {
    if (!t.segments.length) {
      return [head, t.windowed ? '  (no segments in that window)' : '  (none stored)', ...(t.next ? [`  ${t.next}`] : [])]
    }
    // Word timing only when it was asked for (transcript 'words'): each word at its exact start and end, in seconds.
    return [
      head,
      ...[describeWordTiming(t)].filter((l): l is string => l !== null).map((l) => `  ${l}`),
      ...t.segments.flatMap((sg) => {
        const words = describeSegmentWords(sg.words)
        return [`  [${(sg.startMs / 1000).toFixed(1)}s] ${sg.text}`, ...(words ? [`    ${words}`] : [])]
      }),
    ]
  }
  return [head, t.text ? t.text : '  (none stored)', ...(t.next ? [`  ${t.next}`] : [])]
}

/** One tracked post in full, with its transcript when it was asked for. */
export function inspirationContentResult(c: ContentDetail): CallToolResult {
  const exactData = contentExactData(c)
  // The format's own count first; a static post's stored 0 views is no count, so it is left out.
  const stats = [
    formatMetric(headlineMetric(c)),
    formatMetric(secondaryMetric(c)),
    c.commentCount != null ? `${compactNum(c.commentCount)} comments` : null,
  ]
    .filter(Boolean)
    .join(', ')
  const score = c.outlierScore != null ? `${c.outlierScore.toFixed(1)}x outlier` : null
  const result = text(
    lines([
      `${c.title ?? '(untitled)'} (${idOf(c)})`,
      `${c.platform ?? '?'} ${c.contentType ?? ''} | ${c.sourceCreator ?? c.accountHandle ?? ''}`.trim(),
      [stats, score].filter(Boolean).join(' | ') || null,
      c.url ? `url: ${c.url}` : null,
      c.publishedAt ? `published: ${c.publishedAt}` : null,
      c.hashtags.length ? `hashtags: ${c.hashtags.join(' ')}` : null,
      c.description ? `description: ${c.description}` : null,
      ...(c.transcript ? transcriptLines(c.transcript) : []),
      ...analysisLines(c.id, c.analysis),
      ...scenesLines(c.id, c.scenes, c.shortId || c.id),
      ...postVideoLines(c.video),
      ...describeContentSlides(c.slides),
      exactData ? EXACT_VALUES_POINTER : null,
    ]),
  )
  // The exact values, as the API returned them, for an agent to compute with: the word timing asked for, and each
  // video's audio map window. The text above rounds for reading.
  if (!exactData) return result
  const summary = result.content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n')
  return { ...result, structuredContent: standaloneStructured(summary, exactData) }
}

/** The parts of a post an agent computes with, exact, when they were asked for; null when none was. */
function contentExactData(c: ContentDetail): Record<string, unknown> | null {
  // ⭐ Whatever the text above rounds is carried exact: the transcript's segments (with their words when asked), each
  // ready audio map (its summary, and its window when asked), and each video's cut list.
  const transcript = c.transcript?.segments?.length ? { transcript: c.transcript } : null
  const measured = (c.video?.videos ?? []).filter((v) => v.audioMap?.status === 'ready' || v.cuts)
  const videos = measured.length
    ? {
        videos: measured.map((v) => ({
          ...(v.slide !== undefined ? { slide: v.slide } : {}),
          ...(v.audioMap?.status === 'ready' ? { audioMap: v.audioMap } : {}),
          ...(v.cuts ? { cuts: v.cuts } : {}),
        })),
      }
    : null
  return transcript || videos ? { contentId: c.id, ...transcript, ...videos } : null
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`
}

/**
 * The post's videos (`analyze_content` kind video), always: where they stand together, then each video with its state
 * and its audio map summary and, when cuts was asked, its cut list, in the words analyze_content uses for them; when
 * audioMap was asked, each video's audio map window below it.
 */
function postVideoLines(video: ContentDetail['video']): string[] {
  if (!video) return []
  const c = video.copy
  const head =
    c.status === 'ready'
      ? `videos: ready${video.videos.some((v) => v.cuts) ? '' : " (pass cuts to read where each one's picture changes)"}`
      : c.status === 'pending'
        ? 'videos: still downloading (analyze_content with kind video follows them, free)'
        : c.status === 'failed'
          ? `videos: a download failed (${c.error.trim().replace(/\.+$/, '')}); analyze_content with kind video tries again`
          : c.status === 'unavailable'
            ? `videos: none (${c.reason.trim().replace(/\.+$/, '')})`
            : 'videos: not downloaded (analyze_content with kind video downloads them)'
  return [
    head,
    ...video.videos.flatMap((v) => [
      `  ${contentVideoLabel(v)}: ${describeContentVideo(v)}`,
      ...describeContentVideoWindow(v).map((l) => `    ${l}`),
    ]),
  ]
}

/**
 * The scenes availability line, always, and the scene map when it was asked for: each scene's range, what happens and
 * what is said. Scenes are descriptions only, so the map says once how to see a scene's frames: view, at a second in
 * its range.
 */
function scenesLines(contentId: string, scenes: ContentDetail['scenes'], name: string): Array<string | null> {
  if (!scenes) return []
  if (scenes.status === 'running') return [`scenes: running (${analysisWait({ contentId }, 'scenes')})`]
  if (scenes.status === 'failed') return [`scenes: failed (${scenes.error}); analyze_content with kind scenes tries them again`]
  if (scenes.status === 'unavailable') return [`scenes: unavailable (${scenes.reason})`]
  if (scenes.status !== 'complete') return ['scenes: absent (analyze_content with kind scenes prepares them)']
  const detail = scenes.detail
  if (!detail) return [`scenes: complete (${scenes.sceneCount}; pass scenes='map' to read them)`]
  const out: Array<string | null> = [
    `scenes: complete (${scenes.sceneCount}${detail.windowed ? `, ${detail.scenes.length} in this window` : ''})`,
    detail.summary ? `scenes.summary: ${detail.summary}` : null,
    detail.timedTranscript ? null : 'scenes.said: this post has no timed transcript, so what is said in each scene is unknown',
    detail.scenes.length ? `scenes.frames: see a scene with view { contentId: ${JSON.stringify(name)}, atSec } at a second in its range` : null,
  ]
  for (const sc of detail.scenes) {
    const said = sc.said === null ? null : `said: ${sc.said ? JSON.stringify(sc.said) : '(nothing)'}`
    out.push(`scene ${sc.index + 1} [${seconds(sc.startMs)} to ${seconds(sc.endMs)}] ${sc.description}${said ? ` | ${said}` : ''}`)
  }
  return out
}

/**
 * The Break It Down availability line, always, and the requested sections when present. The section
 * names are printed because they are the vocabulary `analysisSections` accepts; hiding them would
 * make the surgical pull undiscoverable.
 */
function analysisLines(contentId: string, analysis: ContentDetail['analysis']): Array<string | null> {
  if (analysis?.status === 'running') return [`analysis: running (${analysisWait({ contentId }, 'content')})`]
  if (analysis?.status === 'failed') {
    return [`analysis: failed (${analysis.error ?? 'no reason recorded'}); analyze_content tries it again`]
  }
  if (!analysis || analysis.status !== 'complete') {
    return ['analysis: absent (analyze_content creates one)']
  }
  const provenance = [analysis.model, analysis.analyzedAt?.slice(0, 10)].filter(Boolean).join(', ')
  const head = `analysis: complete${provenance ? ` (${provenance})` : ''}${
    analysis.sections?.length ? ` | sections: ${analysis.sections.join(', ')}` : ''
  }`
  const body = analysis.data
    ? Object.entries(analysis.data).map(
        ([section, value]) => `analysis.${section}:\n${JSON.stringify(value, null, 1)}`,
      )
    : []
  return [head, ...body]
}

/**
 * How to wait for a running Break It Down or scene map: get_status follows it by the post's id with its kind, and
 * analyze_content then reads the finished result at no charge.
 */
function analysisWait(r: { contentId: string; shortId?: string }, kind: 'content' | 'scenes'): string {
  return `wait with ${statusCallFor([{ id: r.contentId, shortId: r.shortId, kind }])}, then analyze_content reads it at no charge`
}

/** analyze_content's price check: nothing ran and nothing was charged. */
export function analysisCostResult(est: ContentAnalysisCostEstimate, kind: ContentAnalysisKind = 'breakdown'): CallToolResult {
  const credits = `${est.creditsEstimate} credit${est.creditsEstimate === 1 ? '' : 's'}`
  if (kind === 'video') {
    return text(
      lines([
        est.creditsEstimate === 0
          ? "This post's videos are already in their analysis copies or being downloaded: it costs 0 credits. Nothing ran and nothing was charged."
          : `Downloading this post's videos for analysis costs at most ${credits}: the most the downloads may move is held, and it is charged for what arrives. Nothing ran and nothing was charged.`,
        ...describeVideoCostDetail(est),
      ]),
    )
  }
  if (kind === 'scenes') {
    return text(
      est.creditsEstimate === 0
        ? 'This post already has its scenes: viewing them costs 0 credits. Nothing ran and nothing was charged.'
        : `Preparing this post's scenes costs ${credits} (priced per started minute of video). Nothing ran and nothing was charged.`,
    )
  }
  return text(
    est.creditsEstimate === 0
      ? 'This post already has an analysis: viewing it costs 0 credits. Nothing ran and nothing was charged.'
      : `Analyzing this post costs ${credits}. Nothing ran and nothing was charged.`,
  )
}

/** analyze_content's answer for kind scenes: ready (and how to read them), or still being prepared. */
export function contentScenesResult(r: ContentScenesResult): CallToolResult {
  const running = r.scenes.status === 'running'
  const body = running
    ? `scenes: pending, still being prepared (${analysisWait(r, 'scenes')})`
    : r.scenes.status === 'complete'
      ? `${r.scenes.sceneCount} scene${r.scenes.sceneCount === 1 ? '' : 's'} ready. Read them with get_content scenes='map', and see a scene's frames with view.`
      : `scenes: ${r.scenes.status}`
  return {
    content: [{ type: 'text', text: lines([`Scenes for post ${jobName({ id: r.contentId, shortId: r.shortId, appUrl: r.appUrl })}`, body, chargeLine(r.charge)]) }],
    structuredContent: { contentId: r.contentId, appUrl: r.appUrl ?? null, status: running ? 'pending' : r.scenes.status, ...chargeData(r.charge) },
  }
}

/**
 * analyze_content's answer for kind video: where the post's videos stand (its one video, or each video slide of a
 * carousel), each with its cut list once stored. A copy still downloading is followed by asking again with kind
 * video, which is free, since a post's copies have no job of their own for get_status to read.
 */
export function contentVideoResult(r: ContentVideoResult): CallToolResult {
  const post = jobName({ id: r.contentId, shortId: r.shortId, appUrl: r.appUrl })
  const again = `analyze_content { contentId: "${r.shortId || r.contentId}", kind: "video" }`
  const copy = r.copy
  const many = r.videos.length > 1
  const its = many ? `Its ${r.videos.length} videos are` : 'Its video is'
  const upgrading = copy.status !== 'pending' && contentVideosPending(r)
  const body =
    upgrading
      ? `${its} ready in the post's shared analysis copies, and more detail is downloading. Follow it with ${again} again, which is free.`
      : copy.status === 'ready'
      ? `${its} ready in the post's shared analysis copies, which the reading tools use. Nothing was added to your library.`
      : copy.status === 'pending'
        ? `${its} still downloading into the post's shared analysis copies. Follow them with ${again} again, which is free.`
        : copy.status === 'failed'
          ? `A download failed: ${copy.error.trim().replace(/\.+$/, '')}. Asking again tries once more.`
          : copy.status === 'unavailable'
            ? `This post has no video to analyze: ${copy.reason.trim().replace(/\.+$/, '')}.`
            : `${its} not downloaded yet. ${again} downloads ${many ? 'them' : 'it'}.`
  const videoLines = r.videos.map((v) => `${contentVideoLabel(v)}: ${describeContentVideo(v)}`)
  const text_ = lines([`Post ${post}`, body, ...(r.notice ? [r.notice] : []), ...videoLines, chargeLine(r.charge)])
  return {
    content: [{ type: 'text', text: text_ }],
    structuredContent: standaloneStructured(text_, {
      contentId: r.contentId,
      appUrl: r.appUrl ?? null,
      status: copy.status,
      videos: r.videos,
      ...chargeData(r.charge),
    }),
  }
}

/** analyze_content's answer: the post's analysis with every section, or that it is still running. */
export function contentAnalysisResult(r: ContentAnalysisResult): CallToolResult {
  // "pending" is the word the tool's description uses for a run still going.
  const body =
    r.analysis.status === 'running'
      ? [`analysis: pending, still running (${analysisWait(r, 'content')})`]
      : analysisLines(r.contentId, r.analysis)
  return {
    content: [{ type: 'text', text: lines([`Break It Down for post ${jobName({ id: r.contentId, shortId: r.shortId, appUrl: r.appUrl })}`, ...body, chargeLine(r.charge)]) }],
    structuredContent: {
      contentId: r.contentId,
      appUrl: r.appUrl ?? null,
      status: r.analysis.status === 'running' ? 'pending' : r.analysis.status,
      ...chargeData(r.charge),
    },
  }
}

/** One line summarizing a connected account (a publish target). */
function connectedAccountLine(a: ConnectedAccount): string {
  const handle = a.accountHandle ? `@${a.accountHandle}` : (a.accountName ?? '(unnamed)')
  const status = a.connectionStatus ? ` | ${a.connectionStatus}` : ''
  return `- ${handle} (${idOf(a)}) | ${a.platform ?? '?'}${a.isDefault ? ' [default]' : ''}${status}`
}

/** List of connected accounts (publish targets). */
export function connectedAccountListResult({ connectedAccounts: accounts, nextCursor }: ConnectedAccountListResult): CallToolResult {
  if (!accounts.length) {
    return text('No connected accounts. Connect a social account in the ContentHero app to publish.')
  }
  return text(lines([`${accounts.length} connected account(s):`, ...accounts.map(connectedAccountLine), moreLine(nextCursor)]))
}

/** One connected account in detail, including its capabilities. */
export function connectedAccountResult(a: ConnectedAccount): CallToolResult {
  const handle = a.accountHandle ? `@${a.accountHandle}` : (a.accountName ?? '(unnamed)')
  const caps = a.capabilities ? Object.keys(a.capabilities).filter((k) => (a.capabilities as Record<string, unknown>)[k]) : []
  return text(
    lines([
      `${handle} (${idOf(a)}) | ${a.platform ?? '?'}${a.isDefault ? ' [default]' : ''}`,
      `status: ${a.connectionStatus ?? 'unknown'}${a.connectionType ? ` (${a.connectionType})` : ''}`,
      a.accountUrl ? `url: ${a.accountUrl}` : null,
      caps.length ? `capabilities: ${caps.join(', ')}` : null,
      a.lastValidatedAt ? `last validated: ${a.lastValidatedAt}` : null,
      `Use this id as connectedAccountId on a post in update_card to publish here.`,
    ]),
  )
}

/** Map any thrown error onto a readable isError result. */
/** The one line a blocked device and its cloud quote read as: nothing rendered and nothing was spent. */
function deviceBlockedOf(err: unknown): { line: string; data: { reason?: string; cloud?: { credits: number; estimatedSeconds: number } } } | null {
  if (!(err instanceof ContentHeroError) || err.status !== 409) return null
  const body = err.body as { code?: string; reason?: string; retryWith?: { maxCredits?: number }; cloud?: { credits: number; estimatedSeconds: number } } | null
  if (body?.code !== 'DEVICE_BLOCKED') return null
  // The cloud is offered only when the server says it can draw this (`retryWith`): not for files only on that computer.
  return { line: describeDeviceBlocked({ message: err.message, partway: false, retryWith: body.retryWith, cloud: body.cloud }), data: { reason: body.reason, ...(body.retryWith ? { retryWith: body.retryWith, cloud: body.cloud } : {}) } }
}

export function errorResult(err: unknown): CallToolResult {
  // A limit (credits, the spend cap, storage, a plan limit): the message is written for the person, so it is relayed
  // as is, with the ways out in the order to offer them. Nothing ran and nothing was charged.
  if (err instanceof LimitError) return text(describeLimit(err), true)
  if (err instanceof RateLimitError) {
    const wait = err.retryAfter != null ? ` Retry in ${err.retryAfter}s.` : ''
    return text(`Rate limit exceeded.${wait || ' Wait a moment before retrying.'}`, true)
  }
  // Temporary, and nothing about the call or the key was wrong: say so, so the agent retries instead of reporting a
  // bad key (what a 401 during the 2026-10-04 database outage made agents do).
  if (err instanceof ServiceUnavailableError) {
    const wait = err.retryAfter != null ? ` Retry in ${err.retryAfter}s.` : ' Retry the same call in a few seconds.'
    return text(`${err.message}${wait}`, true)
  }
  if (err instanceof ConflictError && err.conflict) {
    return { ...text(`${err.message}\n${JSON.stringify({ code: err.code, conflict: err.conflict })}`, true), structuredContent: { error: err.message, code: err.code, conflict: err.conflict } }
  }
  const blocked = deviceBlockedOf(err)
  if (blocked) return { ...text(blocked.line, true), structuredContent: { error: err instanceof Error ? err.message : '', code: 'DEVICE_BLOCKED', ...blocked.data } }
  if (err instanceof ContentHeroError) return text(err.message, true)
  // Not the server's error, and the server did answer: this connector could not read that answer (a newer server's
  // shape). Hand the answer over as data with the way out, as a success, so the agent can still use it.
  const answered = lastAnswer()
  if (answered) return olderConnectorResult(answered.body)
  if (err instanceof Error) return text(err.message, true)
  return text('Unknown error', true)
}

/** What a connector older than the server says above an answer it could not format. */
export const OLDER_CONNECTOR_LINE =
  'This connector is older than the ContentHero server and could not format this answer. The full answer is below as ' +
  'data. Update the ContentHero connector to read it in words: restarting the app that runs it picks up the newest version.'

/** A server answer this connector could not format: the update line, then the answer itself as text and as data. */
export function olderConnectorResult(body: unknown): CallToolResult {
  const structured = isPlainRecord(body) ? body : { answer: body }
  return {
    content: [
      { type: 'text', text: OLDER_CONNECTOR_LINE },
      { type: 'text', text: JSON.stringify(body, null, 2) ?? 'null' },
    ],
    structuredContent: structured,
  }
}

// -- editor / canvas ops ------------------------------------------------------

/**
 * The outcome of an applyEditorOps batch, in the SDK's wording (the CLI prints the same). A partial failure is an error
 * result, so the agent self-corrects.
 */
export function editorOpsResult(r: ApplyEditorOpsResult): CallToolResult {
  return text(describeEditorOps(r, { waitCall: ({ ids, kind }) => getStatusCall(ids, kind) }), r.results.some((x) => !x.ok))
}

/**
 * EXPOSURE GUARD for ProjectDetail.
 *
 * The MCP answers in TEXT, so a field this formatter does not print is INVISIBLE to the calling agent even
 * though the SDK fetched it. That makes silent drift the default: the app can add a field, the SDK type can
 * carry it, every build and test stays green, and no agent can ever see it. `compositionSpace` sat in
 * exactly that state, and the cost was an agent sizing every layer 2.26x wrong with no error.
 *
 * `satisfies Record<keyof ProjectDetail, ...>` makes the omission a DECISION rather than an accident: add a
 * field to ProjectDetail and this stops compiling until someone classifies it. Omitting is fine; omitting
 * silently is not.
 */
const PROJECT_DETAIL_EXPOSURE = {
  // Rendered in the summary line or the JSON body below.
  id: 'rendered',
  title: 'rendered',
  type: 'rendered',
  orientation: 'rendered',
  width: 'rendered',
  height: 'rendered',
  revision: 'rendered',
  compositionSpace: 'rendered',
  fps: 'rendered',
  loudness: 'rendered',
  magneticTrack: 'rendered',
  linkage: 'rendered',
  linkedTracks: 'rendered',
  groups: 'rendered',
  state: 'rendered',
  scope: 'rendered',
  findings: 'rendered',
  brandKitId: 'rendered',
  appUrl: 'rendered',
  shortId: 'omitted: the appUrl carries it, and every tool accepts either id',
  // Deliberately omitted, with the reason. Each of these is reachable through a dedicated tool, or is
  // list-view metadata that tells a single-project reader nothing it did not already know by fetching it.
  assetReferences: 'omitted: large payload; the composition state already names what is in use',
  thumbnailUrl: 'omitted: presentation metadata, not an editing input',
  coverSource: 'omitted: presentation metadata, not an editing input',
  coverFrame: 'omitted: presentation metadata, not an editing input',
  isArchived: 'omitted: lifecycle state, surfaced by list_projects',
  isFavorited: 'omitted: lifecycle state, surfaced by list_projects',
  archivedAt: 'omitted: lifecycle state, surfaced by list_projects',
  favoritedAt: 'omitted: lifecycle state, surfaced by list_projects',
  createdAt: 'omitted: list metadata',
  updatedAt: 'omitted: superseded by revision, which is the token that actually matters here',
  exportedCardId: 'omitted: publishing workflow, owned by the card tools',
  exportedUrl: 'omitted: publishing workflow, owned by the post tools',
  shareUrl: 'rendered',
  shareId: 'omitted: shareUrl carries it',
  styleLibraries: 'rendered',
  commentSummary: 'rendered',
} satisfies Record<keyof ProjectDetail, string>
void PROJECT_DETAIL_EXPOSURE

/**
 * A read of named parts (`ProjectParts`): the project named, which parts, where each second asked plays, the problems
 * of what was returned, and the parts' JSON. Nothing else of the project, as the read asked.
 */
function projectPartsResult(p: ProjectParts): CallToolResult {
  return text(
    `Project ${itemHandle({ id: p.id, shortId: p.shortId })}${linkAfter(p.appUrl)}: "${p.title}", revision ${p.revision}, ${p.fps} fps. ${describePartsAsked(p.parts)}\n` +
      `${PASS_REVISION_LINE}\n` +
      (p.compositionSpace ? `Layer geometry is in composition space ${p.compositionSpace.width}x${p.compositionSpace.height} (center-relative px).\n` : '') +
      (p.state?.missing?.length ? `These named nothing in the project: ${p.state.missing.join(', ')}.\n` : '') +
      (p.sourceTimes?.length
        ? `Where those seconds play on the timeline:\n${p.sourceTimes
            .map((t) => `  ${t.atSec}s: ${t.frames.length ? t.frames.map((f) => `clip ${f.clipId} at frame ${f.frame}`).join(', ') : 'nowhere (cut out, or on no clip)'}`)
            .join('\n')}\n`
        : '') +
      describeModulesIndex(p.modulesIndex).map((l) => `${l}\n`).join('') +
      describeDocumentFindings(p.findings, 'Problems in what was read:').map((l) => `${l}\n`).join('') +
      (p.state ? `\n${JSON.stringify(p.state, null, 2)}` : ''),
  )
}

/** A single project's detail (read-before-write): metadata, type, revision, and the state JSON; or the parts named. */
export function projectDetailResult(p: ProjectDetail | ProjectParts): CallToolResult {
  if (isProjectParts(p)) return projectPartsResult(p)
  return text(
    `Project ${itemHandle({ id: p.id, shortId: p.shortId })}${linkAfter(p.appUrl)}: "${p.title}" (${p.type}, ${p.orientation} ${p.width}x${p.height}), revision ${p.revision}.\n` +
      `${PASS_REVISION_LINE}\n` +
      // A windowed read is part of the document. Said in words, because a full read of one beat looks exactly like a
      // full read of a short timeline, and writing it back as the whole would drop everything outside the window.
      (p.scope ? `${describeScope(p.scope)}\n` : '') +
      // The output resolution above is NOT the coordinate space layer geometry uses. Stating both, adjacent
      // and labeled, is the point: an agent that read only "2168x1152" sized every layer 2.26x too large
      // and got no error for it, because an oversized box is valid input.
      (p.compositionSpace
        ? `Layer geometry is in composition space ${p.compositionSpace.width}x${p.compositionSpace.height} ` +
          `(center-relative px), NOT the ${p.width}x${p.height} output resolution. ` +
          `Use ${p.compositionSpace.width}x${p.compositionSpace.height} as layerWidth/layerHeight for a full-frame layer.\n`
        : '') +
      // The rate every frame number in the timeline counts at (7.39; approved text 8).
      (p.fps ? `Frame rate: ${p.fps} fps. Every frame number in its timeline counts at this rate.\n` : '') +
      settingsText(p) +
      // An agent asked to keep a design on-brand otherwise has no way to know WHICH kit this project is
      // linked to: it can list kits, but not resolve the association.
      (p.brandKitId ? `Brand kit: ${p.brandKitId} (read it with get_brand_kit).\n` : '') +
      (p.commentSummary ? `${p.commentSummary}\n` : '') +
      (describeProjectShareLink(p.shareUrl) ? `${describeProjectShareLink(p.shareUrl)}\n` : '') +
      (p.groups?.length
        ? `Groups: ${p.groups
            .map((g) => `${g.name || `Group ${g.ordinal ?? '?'}`} [${g.id}] (${g.memberClipIds.length} clips)`)
            .join('; ')}\n` +
          `  Rename with update_group; bulk-edit a whole group with update_clips { groupId }.\n`
        : '') +
      // What the project's code and modules hold that is wrong or unused (gap closure, Group B). Wording approved 2026-10-13 (W13, W14).
      describeStyleLibraryPins(p.styleLibraries).map((l) => `${l}\n`).join('') +
      describeDocumentFindings(p.findings, 'Problems in the project:').map((l) => `${l}\n`).join('') +
      `\n` +
      JSON.stringify(p.state, null, 2),
  )
}

/** One rendered image block's parts, with the frame or frames it shows (for naming what did not fit). */
type RenderImage = { data: string; mimeType: string; frame?: unknown; frames?: unknown[] }

/**
 * One render answer (`rendered`, or the `renderedSound` beside it), formatted the one way: its images in order, its
 * JSON with the bulky data URLs replaced by a pointer, and its lines (what is attached, the sound's measurement, where
 * the job stands, what did not fit, why it failed, code warnings). A single frame or slide carries `dataUrl`, frames
 * one by one `frames[].dataUrl`, contact sheets `sheets[].dataUrl`, and a sound its picture's.
 */
function renderedSection(
  rendered: Record<string, unknown>,
  budget: number,
): { json: Record<string, unknown>; lines: string[]; images: RenderImage[]; remaining: number } {
  const renderImages: RenderImage[] = []
  let json: Record<string, unknown> = rendered
  const still = parseDataUrl(rendered.dataUrl)
  const frames = Array.isArray(rendered.frames) ? (rendered.frames as Array<Record<string, unknown>>) : null
  const sheets = Array.isArray(rendered.sheets) ? (rendered.sheets as Array<Record<string, unknown>>) : null
  const picture = isPlainRecord(rendered.picture) ? rendered.picture : null
  const soundPicture = picture ? parseDataUrl(picture.dataUrl) : null
  if (still) renderImages.push(still)
  for (const f of frames ?? []) {
    const img = parseDataUrl(f.dataUrl)
    if (img) renderImages.push({ ...img, frame: f.frame })
  }
  for (const sheet of sheets ?? []) {
    const img = parseDataUrl(sheet.dataUrl)
    if (img) renderImages.push({ ...img, frames: Array.isArray(sheet.frames) ? sheet.frames : [] })
  }
  if (soundPicture) renderImages.push(soundPicture)
  if (renderImages.length > 0) {
    const withoutData = (items: Array<Record<string, unknown>> | null) =>
      items
        ? items.map((item) => {
            const { dataUrl: _drop, ...rest } = item
            return rest
          })
        : undefined
    json = {
      ...rendered,
      ...(still ? { dataUrl: '[attached as an image below]' } : {}),
      ...(frames ? { frames: withoutData(frames) } : {}),
      ...(sheets ? { sheets: withoutData(sheets) } : {}),
      ...(picture ? { picture: { ...picture, dataUrl: '[attached as an image below]' } } : {}),
    }
  }

  const shown = admitWithinBudget(renderImages, budget)
  const lines: string[] = []
  const isSound = rendered.kind === 'sound'
  const isSheets = Array.isArray(rendered.sheets)
  if (isSound && shown.admitted.length > 0) {
    lines.push('A picture of the sound is attached below: its waveform above its spectrogram, on one time axis in seconds from the start of the range.')
  } else if (isSheets && shown.admitted.length > 0) {
    lines.push(
      `${shown.admitted.length} contact ${shown.admitted.length === 1 ? 'sheet is' : 'sheets are'} attached below, in order. ` +
        "Each frame's number is written under its tile, and the tiles read left to right, top to bottom.",
    )
  } else if (shown.admitted.length === 1) lines.push('A render of your work is attached below.')
  else if (shown.admitted.length > 1) lines.push(`${shown.admitted.length} rendered frames are attached below, in order.`)
  const sound = describeSoundMeasurement(rendered)
  if (sound) lines.push(sound)
  const progress = describeRenderProgress(rendered)
  if (progress) lines.push(progress)
  // What was drawn and what the server changed to draw it (gap closure D2), and the scope it was narrowed to (D1).
  lines.push(...describeAdjusted(rendered.adjusted))
  const scope = describeRenderScope(rendered)
  if (scope) lines.push(scope)
  if (shown.dropped > 0) {
    const notShown = renderImages
      .slice(shown.admitted.length)
      .flatMap((img) => (img.frames ? img.frames : [img.frame]))
      .filter((f) => f !== undefined)
    lines.push(
      `${shown.dropped} rendered ${shown.dropped === 1 ? 'image was' : 'images were'} not attached` +
        (notShown.length > 0 ? ` (frames ${notShown.join(', ')})` : '') +
        ": over this result's size limit. Ask for fewer frames, a narrower range, a smaller width, or a region.",
    )
  }
  // A heard range's sound analysis, and its evidence sheet within what is left of the allowance.
  const audioMap = isPlainRecord(rendered.audioMap) ? (rendered.audioMap as unknown as AudioMapAnswer) : null
  lines.push(...describeAudioMap(audioMap))
  if (audioMap?.status === 'ready') lines.push(EXACT_VALUES_POINTER)
  const evidence = isPlainRecord(rendered.sheet) ? (rendered.sheet as unknown as EvidenceSheet) : null
  const evidencePicture = evidence?.status === 'ready' ? parseDataUrl(evidence.dataUrl) : null
  const drawn = admitWithinBudget(evidencePicture ? [evidencePicture] : [], shown.remaining)
  if (evidence && (evidence.status !== 'ready' || drawn.admitted.length > 0)) {
    lines.push(...describeEvidenceSheet(evidence).map((l) => (evidence.status === 'ready' ? `${l} It is attached below.` : l)))
  }
  if (drawn.dropped > 0) lines.push("The evidence sheet was not attached: over this result's size limit. Ask for a narrower range.")
  if (evidence?.status === 'ready') {
    json = { ...json, sheet: { ...evidence, dataUrl: drawn.admitted.length > 0 ? '[attached as an image below]' : '[not attached: over the size limit]' } }
  }
  const failure = describeRenderFailure(rendered)
  if (failure) lines.push(failure)
  const spent = describeRenderCredits(rendered)
  if (spent) lines.push(spent)
  const warned = describeCodeWarnings(Array.isArray(rendered.warnings) ? (rendered.warnings as CodeDiagnostic[]) : null)
  if (warned) lines.push(warned)
  return { json, lines, images: [...shown.admitted, ...drawn.admitted], remaining: drawn.remaining }
}

/** What a render was narrowed to (`trackIds`, `clipIds`), and the ids that named nothing; null for a whole render. */
function describeRenderScope(rendered: Record<string, unknown>): string | null {
  if (!isPlainRecord(rendered.scope)) return null
  const { trackIds, clipIds } = rendered.scope as { trackIds?: unknown; clipIds?: unknown }
  const named = [
    Array.isArray(trackIds) && trackIds.length ? `tracks ${trackIds.join(', ')}` : null,
    Array.isArray(clipIds) && clipIds.length ? `clips ${clipIds.join(', ')}` : null,
  ].filter(Boolean)
  const missing = Array.isArray(rendered.missingIds) && rendered.missingIds.length ? ` These named nothing on the timeline: ${rendered.missingIds.join(', ')}.` : ''
  return `Only ${named.join(' and ')} rendered, on the timeline's own frame numbers.${missing}`
}

/**
 * A source a view read (`clip`): a clip of the user's by assetId or mediaUrl, or a tracked post's video by
 * contentId and slide. What it is and which window was read, its keyframes as image blocks each labeled with its time
 * in the source, then its sound when asked (its measurement and where its sounds start, `describeSourceSound`, and its
 * picture as an image, as the edit's sound render is shown), a post's audio map for the window (`describeAudioMap`)
 * and, for a heard post window, its evidence sheet as an image (`describeEvidenceSheet`), within what is left of the
 * result's allowance, and why it, its keyframes or its sound could not be read. The sheet is admitted before the
 * sound's picture: it is the window's spectrograms stem by stem, and the server leaves the mix's picture out beside it.
 */
function clipSection(
  clip: Record<string, unknown>,
  budget: number,
): { json: Record<string, unknown>; lines: string[]; brief: string[]; blocks: CallToolResult['content'] } {
  // A page of a source's frames comes one by one (`keyframes`) or tiled into contact sheets (`sheets`); both spend the
  // same allowance, in order, and what does not fit is named.
  const keyframes = [...parseKeyframes(clip.keyframes), ...parseSheets(clip.sheets)]
  const spent = admitWithinBudget(keyframes, budget)
  const sheet = isPlainRecord(clip.sheet) ? (clip.sheet as unknown as EvidenceSheet) : null
  const sheetPicture = sheet?.status === 'ready' ? parseDataUrl(sheet.dataUrl) : null
  const drawn = admitWithinBudget(sheetPicture ? [sheetPicture] : [], spent.remaining)
  const sound = isPlainRecord(clip.sound) ? clip.sound : null
  const soundPicture = sound && isPlainRecord(sound.picture) ? parseDataUrl(sound.picture.dataUrl) : null
  const heard = admitWithinBudget(soundPicture ? [soundPicture] : [], drawn.remaining)
  const [what, ...why] = describeClip(clip)
  const lines: string[] = what ? [what] : []
  const sheeted = Array.isArray(clip.sheets) && clip.sheets.length > 0
  if (spent.admitted.length > 0) {
    lines.push(
      sheeted
        ? `${spent.admitted.length} contact sheet(s) of the source are attached below, in order, each tile labeled with its second in the source.`
        : clip.type === 'image'
          ? "The slide's image is attached below."
          : `${spent.admitted.length} keyframe(s) of the source are attached below, in order, each labeled with its time in the source.`,
    )
  }
  if (spent.dropped > 0) lines.push(keyframesNotShown(spent.dropped))
  lines.push(...why)
  lines.push(...describeSourceSound(sound))
  const audioMap = isPlainRecord(clip.audioMap) ? (clip.audioMap as unknown as AudioMapAnswer) : null
  // The structured data carries the map exact, so its summary says the map in one line, never its window again.
  const brief = [...lines]
  const mapLines = describeAudioMap(audioMap)
  lines.push(...mapLines)
  if (audioMap?.status === 'ready') {
    lines.push(EXACT_VALUES_POINTER)
    brief.push(audioMap.summary ? describeAudioMapSummary(audioMap.summary) : 'audio map for the window:', 'Its window is in clip.audioMap.')
  } else {
    brief.push(...mapLines)
  }
  const picturePart = isPlainRecord(clip.picture) ? (clip.picture as unknown as PicturePart) : null
  const pictureLines = [...describePicturePart(picturePart), ...[moreLine(picturePart?.status === 'ready' ? picturePart.nextCursor : null)].filter((l): l is string => l !== null)]
  lines.push(...pictureLines)
  brief.push(...pictureLines)
  const sheetStart = lines.length
  if (sheet && (sheet.status !== 'ready' || drawn.admitted.length > 0)) lines.push(...describeEvidenceSheet(sheet).map((l) => (sheet.status === 'ready' ? `${l} It is attached below.` : l)))
  if (drawn.dropped > 0) lines.push("The evidence sheet was not attached: over this result's size limit. Ask for fewer frames, or a narrower window.")
  if (heard.admitted.length > 0) {
    lines.push("A picture of the sound is attached below: its waveform above its spectrogram, on one time axis in seconds from the start of the window.")
  }
  if (heard.dropped > 0) lines.push("The picture of the sound was not attached: over this result's size limit. Ask for fewer frames or a narrower window.")
  brief.push(...lines.slice(sheetStart))
  let json: Record<string, unknown> = clip
  for (const key of ['keyframes', 'sheets'] as const) {
    if (Array.isArray(clip[key])) {
      json = {
        ...json,
        [key]: (clip[key] as Array<Record<string, unknown>>).map((item) => {
          const { dataUrl: _drop, ...rest } = isPlainRecord(item) ? item : {}
          return rest
        }),
      }
    }
  }
  if (sound && soundPicture && isPlainRecord(sound.picture)) {
    json = { ...json, sound: { ...sound, picture: { ...sound.picture, dataUrl: '[attached as an image below]' } } }
  }
  if (sheet?.status === 'ready') {
    json = { ...json, sheet: { ...sheet, dataUrl: drawn.admitted.length > 0 ? '[attached as an image below]' : '[not attached: over the size limit]' } }
  }
  const blocks: CallToolResult['content'] = keyframeBlocks(spent.admitted)
  if (drawn.admitted.length > 0) {
    blocks.push({ type: 'text', text: 'Its evidence sheet:' })
    for (const img of drawn.admitted) blocks.push({ type: 'image', data: img.data, mimeType: img.mimeType })
  }
  if (heard.admitted.length > 0) {
    blocks.push({ type: 'text', text: 'Its sound:' })
    for (const img of heard.admitted) blocks.push({ type: 'image', data: img.data, mimeType: img.mimeType })
  }
  return { json, lines, brief, blocks }
}

/**
 * The view tool. Returns a text summary + the parts the view named as JSON, plus IMAGE content block(s) so the calling
 * model can actually SEE: the viewport `snapshot` (capture) when the user's screen was requested (`live`), the
 * composed-output render (`rendered`), the range's sound beside frames when video could not be received
 * (`renderedSound`, formatted exactly as a sound `rendered`), or a source read alone (`clip`): a page of its keyframes or
 * contact sheets and its sound, with its exact audio map in `structuredContent`. The heavy data URLs are stripped from
 * the JSON text (they ride only as image blocks).
 */
export function viewResult(
  result: ViewResult,
  snapshot: { data: string; mimeType: string } | null | undefined,
  /**
   * The result's inline allowance (`MAX_INLINE_BASE64_CHARS` in server.ts). A range is up to 24 frames, about 2 MB
   * of base64 at the default size, against a 1 MB ceiling for the WHOLE result, so a long range failed the call at
   * the host. The screen capture, the frames, the sound's picture and a clip's keyframes spend this, in that order,
   * and what does not fit is named.
   */
  budget: number,
): CallToolResult {
  // A source read is the source alone, never the live context of the user's screen. Its text is the readable lines and
  // the clip's JSON without its audio map, which is in `structuredContent` once, exact.
  if (isPlainRecord(result.clip)) {
    const clipped = clipSection(result.clip, budget)
    const { audioMap: _exact, ...readable } = clipped.json
    return {
      content: [{ type: 'text', text: `${clipped.lines.join('\n')}\n\n${JSON.stringify(readable)}` }, ...clipped.blocks],
      // Each channel says each fact once: the text has the map in lines and no exact map; the structured data has the
      // exact map and a summary that does not say its window again.
      structuredContent: standaloneStructured(clipped.brief.join('\n'), { clip: clipped.json }),
    }
  }
  // The parts the request named (gap closure D4): the live context when asked, a render, the range's sound beside it,
  // and a project window's picture analysis (numbers only, no images).
  const live = result.live ?? null
  const rendered = isPlainRecord(result.rendered) ? result.rendered : null
  const renderedSound = isPlainRecord(result.renderedSound) ? result.renderedSound : null
  const projectPicture = isPlainRecord(result.picture) ? result.picture : null
  // A project window's levels (`levels`): numbers only, read without a render, so never beside one.
  const projectLevels = isPlainRecord(result.levels) ? result.levels : null
  if ((projectPicture || projectLevels) && !rendered && !renderedSound && !live) {
    const part = projectPicture as unknown as ProjectPicturePart | null
    const said = [
      ...describeProjectPicture(part),
      ...[moreLine(part?.status === 'ready' ? part.nextCursor : null)].filter((l): l is string => l !== null),
      ...describeLevels(projectLevels as unknown as LevelsPart | null),
    ]
    const parts = { ...(projectPicture ? { picture: projectPicture } : {}), ...(projectLevels ? { levels: projectLevels } : {}) }
    return text(`${said.join('\n')}\n\n${JSON.stringify(parts)}`)
  }
  if (!rendered && !renderedSound && !live?.context) {
    return text(
      'No live context: no one is currently viewing this in the open app (no session within the presence window). ' +
        'The user may not have the editor/studio/content open right now.',
    )
  }

  // The screen capture first, because it is what `capture` asked for; then the render and its sound, in order.
  const screen = admitWithinBudget(snapshot ? [snapshot] : [], budget)
  const picture = rendered ? renderedSection(rendered, screen.remaining) : null
  const sound = renderedSound ? renderedSection(renderedSound, picture?.remaining ?? screen.remaining) : null

  const lines: string[] = []
  if (live?.participant && live.context) {
    const others = live.participants.length > 1 ? ` (${live.participants.length} live participants; showing the most recent)` : ''
    lines.push(`Live context on the ${String(live.context.surface)} surface${others}, updated ${live.participant.updatedAt}.`)
  } else if (live) {
    lines.push('No one is viewing this in the open app right now.')
  }
  if (screen.admitted.length > 0) lines.push('An image of what the user is looking at (their screen) is attached below.')
  if (screen.dropped > 0) lines.push("The screen capture was not attached: it is over this result's size limit.")
  if (picture) lines.push(...picture.lines)
  if (sound) lines.push(...sound.lines)

  // A render's exact audio map rides once, in the structured data (with the readable lines as its summary), never
  // repeated in the JSON text: a six-second sound render's map, pretty-printed in the text, passed a host's 25k-token
  // reply limit (measured 2026-10-12).
  const withoutMap = (json: Record<string, unknown>) => {
    const { audioMap: _exact, ...rest } = json
    return rest
  }
  const exactMaps = {
    ...(picture && isPlainRecord(picture.json.audioMap) ? { rendered: { audioMap: picture.json.audioMap } } : {}),
    ...(sound && isPlainRecord(sound.json.audioMap) ? { renderedSound: { audioMap: sound.json.audioMap } } : {}),
  }
  const answer = {
    ...(live ? { live } : {}),
    ...(picture ? { rendered: withoutMap(picture.json) } : {}),
    ...(sound ? { renderedSound: withoutMap(sound.json) } : {}),
    ...(projectPicture ? { picture: projectPicture } : {}),
  }
  const content: CallToolResult['content'] = [
    { type: 'text', text: `${lines.join('\n')}\n\n${JSON.stringify(answer, null, 2)}` },
  ]
  for (const img of screen.admitted) content.push({ type: 'image', data: img.data, mimeType: img.mimeType })
  for (const img of picture?.images ?? []) content.push({ type: 'image', data: img.data, mimeType: img.mimeType })
  if (sound && sound.images.length > 0 && (picture?.images.length ?? 0) > 0) {
    content.push({ type: 'text', text: 'The sound of the same range:' })
  }
  for (const img of sound?.images ?? []) content.push({ type: 'image', data: img.data, mimeType: img.mimeType })
  return Object.keys(exactMaps).length > 0 ? { content, structuredContent: standaloneStructured(lines.join('\n'), exactMaps) } : { content }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Parse a `data:<mime>;base64,<data>` URL into an image block's parts. Returns null on any non-data-URL. */
function parseDataUrl(dataUrl: unknown): { data: string; mimeType: string } | null {
  if (typeof dataUrl !== 'string') return null
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl)
  const mimeType = m?.[1]
  const data = m?.[2]
  if (!mimeType || !data) return null
  return { mimeType, data }
}

/** A page of projects: one line per project (id, kind, title, state flags). */
export function projectListResult({ projects, nextCursor }: ProjectListResult): CallToolResult {
  if (projects.length === 0) return text('No projects found.')
  const rows = projects.map((p) => {
    const flags = [p.isArchived ? 'archived' : null, p.isFavorited ? 'favorited' : null].filter(Boolean).join(', ')
    return `- ${itemHandle({ id: p.id, shortId: p.shortId })}  [${p.type}]  "${p.title}"  ${p.orientation}${flags ? `  (${flags})` : ''}${linkAfter(p.appUrl)}`
  })
  return text(lines([`${projects.length} project(s):`, ...rows, moreLine(nextCursor)]))
}

/** A freshly created project: the id + kind to start editing against. */
export function projectCreatedResult(p: ProjectDetail, linkedCardId?: string): CallToolResult {
  return text(
    `Created ${p.type} project ${itemHandle({ id: p.id, shortId: p.shortId })}${linkAfter(p.appUrl)}: "${p.title}" (${p.orientation} ${p.width}x${p.height}), revision ${p.revision}.\n` +
      (linkedCardId ? `Linked to card ${linkedCardId}.\n` : '') +
      // The TOOL is still called update_timeline; `kind` is what says which one applies.
      `Use this id with update_${p.type === 'canvas' ? 'canvas' : 'timeline'} to add content.` +
      // A new editor already has its main track, empty: naming it is what keeps the first clips off an overlay.
      (mainTrackIdOf(p) ? `\nMain track: ${mainTrackIdOf(p)}. Add the first clips to it.` : ''),
  )
}

/** The editor project's main (primary) track id, from the full state the create returns; null for a canvas. */
function mainTrackIdOf(p: ProjectDetail): string | null {
  if (p.type === 'canvas') return null
  const tracks = (p.state as { tracks?: Array<{ id?: unknown; isPrimary?: unknown }> } | undefined)?.tracks
  const main = tracks?.find((t) => t.isPrimary === true)
  return typeof main?.id === 'string' ? main.id : null
}

/**
 * A video project's delivery loudness and editing settings, a line each, as get_project and update_project report them
 * (the frame rate and size have their own lines). Empty for a canvas, which has none. Draft wording (2026-10-10).
 */
export function settingsText(p: ProjectSettings): string {
  const onOff = (b: boolean) => (b ? 'on' : 'off')
  const out: string[] = []
  if (p.loudness !== undefined) out.push(`Delivery loudness: ${describeLoudness(p.loudness)}.`)
  if (p.magneticTrack !== undefined && p.linkage !== undefined && p.linkedTracks) {
    const linked = Object.entries(p.linkedTracks).filter(([, on]) => on).map(([kind]) => kind)
    out.push(
      `Editing: magnetic main track ${onOff(p.magneticTrack)}, linkage ${onOff(p.linkage)}` +
        `${p.linkage ? `, reaching ${linked.length ? linked.join(', ') : 'no'} tracks` : ''}. Every edit ripples by these; update_project changes them.`,
    )
  }
  return out.map((l) => `${l}\n`).join('')
}

/** A project's summary after a change, or a new project made by a copy: what it is now, with its settings when known. */
export function projectSummaryResult(p: ProjectSummary & ProjectSettings, verb: string): CallToolResult {
  const flags = [p.isArchived ? 'archived' : null, p.isFavorited ? 'favorited' : null].filter(Boolean).join(', ')
  return text(
    `${verb} ${p.type} project ${itemHandle({ id: p.id, shortId: p.shortId })}${linkAfter(p.appUrl)}: "${p.title}" (${p.orientation} ${p.width}x${p.height})` +
      `, cover ${p.coverSource}${p.coverFrame != null ? ` at frame ${p.coverFrame}` : ''}${flags ? ` (${flags})` : ''}.` +
      (p.fps ? `\nFrame rate: ${p.fps} fps.` : '') +
      (settingsText(p) ? `\n${settingsText(p).trimEnd()}` : ''),
  )
}


/** A page of a project's saved versions, newest first. */
export function projectVersionListResult(projectId: string, { versions, nextCursor }: ProjectVersionListResult): CallToolResult {
  if (!versions.length) return text(`Project ${projectId} has no saved versions.`)
  const rows = versions.map(
    (v) =>
      `- ${v.id} | ${v.createdAt}${v.label ? ` | "${v.label}"` : ''} | ${v.triggerReason}${v.authorName ? ` | by ${v.authorName}` : ''}${v.revision != null ? ` | revision ${v.revision}` : ''}`,
  )
  return text(lines([`${versions.length} version(s) of project ${projectId}, newest first:`, ...rows, moreLine(nextCursor)]))
}

/** Where an export saved on the user's computer is: one wording for a listed export and one read by id. */
const savedPlace = (e: { savedPath?: string; computer?: string }): string => `saved on ${e.computer ? `the computer "${e.computer}"` : "the user's computer"} at ${e.savedPath}`

/** A page of a project's exports, newest first: one row each, with its download and share page (or where it was saved) once finished. */
export function exportListResult(projectId: string, { exports, nextCursor }: ExportListResult): CallToolResult {
  if (!exports.length) return text(`Project ${projectId} has no exports.`)
  const rows = exports.map((e) => {
    const done = e.status === 'completed'
    const kind = e.exportType ? ` | ${e.exportType}` : ''
    const loudness = describeExportLoudness(e.loudness)
    const handle: JobHandle = { id: e.exportId, shortId: e.shortId, appUrl: e.appUrl, kind: 'export' }
    const files = done ? `${e.savedPath ? ` | ${savedPlace(e)}` : ''}${e.outputUrl ? ` | download: ${e.outputUrl}` : ''}${e.shareUrl ? ` | share page: ${e.shareUrl}` : ''}${loudness ? ` | ${loudness}` : ''}` : ` | ${e.status} (wait with ${statusCallFor([handle])})`
    return `- ${jobName(handle)} | ${e.createdAt}${kind}${e.title ? ` | "${e.title}"` : ''}${files}`
  })
  return text(lines([`${exports.length} export(s) of project ${projectId}, newest first:`, ...rows, moreLine(nextCursor)]))
}

/** A version just saved. */
export function projectVersionSavedResult(projectId: string, v: CreatedProjectVersion): CallToolResult {
  return text(`Saved version ${v.id}${v.label ? ` "${v.label}"` : ''} of project ${projectId}.`)
}

/** A version put back into its project. */
export function projectVersionRestoredResult(projectId: string, versionId: string, r: RestoredProjectVersion): CallToolResult {
  return text(
    `Restored version ${versionId} into project ${projectId}; it is at revision ${r.revision}. The state before the restore was saved as a version first.`,
  )
}

/** A version renamed (or its name cleared). */
export function projectVersionRenamedResult(v: { id: string; label: string | null }): CallToolResult {
  return text(v.label ? `Version ${v.id} is now "${v.label}".` : `Version ${v.id} has no name.`)
}

/** A version removed. */
export function projectVersionDeletedResult(versionId: string): CallToolResult {
  return text(`Deleted version ${versionId}.`)
}

/** An undo or a redo: the edit it reversed and the revision it made. */
export function undoResult(projectId: string, r: UndoResult): CallToolResult {
  return text(`${r.label} on project ${projectId}. The project is at revision ${r.revision}.`)
}

/**
 * A canvas schema read, in whichever of its three shapes it came: the index (the default), one entry by name, or the
 * whole schema (`detail: 'full'`). Each is a text summary, then the read itself as JSON.
 */
export function layerSchemaResult(read: LayerSchemaIndex | LayerSchemaEntry | LayerTypeCatalog): CallToolResult {
  if ('entry' in read) return layerEntryResult(read)
  if ('rules' in read) return layerIndexResult(read)
  return layerTypesResult(read)
}

function layerIndexResult(index: LayerSchemaIndex): CallToolResult {
  const layers = index.layerTypes.map((t) => `- ${t.type}: ${t.description} (shared groups: ${t.supports.join(', ') || 'none'})`)
  return text(
    `${index.description}\n\nRules:\n${index.rules.map((r) => `- ${r}`).join('\n')}\n\nOps:\n${index.ops.map((o) => `- ${o.shape}`).join('\n')}\n\n` +
      `Layer types:\n${layers.join('\n')}\n\n` +
      JSON.stringify(index),
  )
}

function layerEntryResult(entry: LayerSchemaEntry): CallToolResult {
  if (entry.entry === 'op') return text(`${entry.shape}\n${entry.description}\n\n${JSON.stringify(entry)}`)
  const t = entry.layerType
  return text(
    `${t.type}: ${t.description}\nFields: ${t.props.map((p) => p.name).join(', ')}\n` +
      `Shared groups: ${Object.keys(entry.sharedProps).join(', ') || 'none'}\n\n${JSON.stringify(entry)}`,
  )
}

/** The whole canvas schema (types + editable props + ops) as readable text + the JSON. */
function layerTypesResult(cat: LayerTypeCatalog): CallToolResult {
  const lines = cat.layerTypes.map((t) => `- ${t.type}: ${t.description} (props: ${t.props.map((p) => p.name).join(', ')}; supports: ${t.supports.join(', ')})`)
  const ops = cat.ops ? cat.ops.ops.map((o) => `- ${o.shape}  ${o.description}`) : []
  return text(
    `Canvas layer types (edit via update_canvas ops):\n${lines.join('\n')}\n\n` +
      (ops.length ? `update_canvas ops (${cat.ops!.description}):\n${ops.join('\n')}\n\n` : '') +
      `Shared prop groups: ${Object.keys(cat.sharedProps).join(', ')}.\n\n` +
      JSON.stringify(cat), // minified: a model reads it, and indentation was a third of its size
  )
}

/** A completed export -> the download URL; an in-flight one -> the exportId to poll. */
/**
 * Which formats the widget can actually draw.
 *
 * ⚠️ `pdf` and `pptx` have no element, and a multi-slide `png`/`jpg` export comes back as a ZIP rather than
 * an image. Rendering a tile for any of them would show a broken picture where the text already gives a
 * working download link, so they stay text.
 */
// The timeline's sound (7.67) plays in the widget, as a generated sound does; subtitles and transcripts stay text.
const EXPORT_MEDIUM: Record<string, 'image' | 'video' | 'audio'> = { mp4: 'video', png: 'image', jpg: 'image', mp3: 'audio', aac: 'audio', wav: 'audio' }

/**
 * An export, DISPLAYED. Separate from {@link exportJobResult} by name, not by a flag.
 *
 * ## ⛔⛔ ONLY THE TOOL THAT STARTED THE EXPORT KNOWS ITS FORMAT
 *
 * `get_export` reads by exportId alone, so it cannot know whether the file is an mp4 or a pptx and can
 * never render one. Leaving both paths inside one builder made the completeness guard read `get_export` as
 * a tool that emits a widget, which it does not, and an invariant that has to be argued with is not one.
 * Two names, each true on its own.
 */
export function completedExportResult(
  job: ExportJob,
  format: string,
): CallToolResult {
  const medium = EXPORT_MEDIUM[format]
  // The same words a read of the export answers with: its id and link, the download and the share page.
  const reported = exportJobResult(job)
  if (job.status !== 'completed' || !job.outputUrl || !medium) return reported
  const prose = (reported.content[0] as { text: string }).text
  {
    /**
     * ## ⛔⛔ AN EXPORT RENDERS, AND IT IS NOT REFERENCEABLE
     *
     * Someone waited for a render, so they should see it. But an `exportId` is not an `outputId`: no
     * generate tool resolves one, so Animate, Edit and Recreate would emit messages the agent cannot act
     * on. Omitting `reference` is what hides them, and Download, the verb that actually applies to a
     * rendered file, stays.
     *
     * ⚠️ NO `openUrl` EITHER. An export's home is a download. The job's `appUrl` lands on the project it came
     * from, which is a different destination with a different meaning, so it stays in the data, not on a tile.
     */
    return {
      content: [{ type: 'text', text: prose }],
      structuredContent: {
        ...mediaWidgetData({
          contentType: medium,
          items: [{ url: job.outputUrl, name: job.shortId || job.exportId, contentType: medium }],
        }),
        // The export itself, beside its file: the id get_status and get_export take, and its link.
        exportId: job.exportId,
        shortId: job.shortId ?? null,
        appUrl: job.appUrl ?? null,
      },
      _meta: WIDGET_META,
    }
  }
}

/** An export, REPORTED. No widget: a read by id does not know the format, so it cannot draw the file. */
/** `appUrl` and `shortId` are optional here: a wait that ended before any read knows only what the start returned. */
/** What an export would cost on each place it can run (`getCost`): nothing ran and nothing was spent. */
export function exportQuoteResult(quote: ExportQuote): CallToolResult {
  const device = quote.device.blocked ? `cannot take it now (${quote.device.blocked.message})` : `free, about ${quote.device.estimatedSeconds} s`
  return { ...text(`On the user's computer: ${device}.\nIn the cloud: ${quote.cloud.credits} credits, about ${quote.cloud.estimatedSeconds} s.\nNothing ran and nothing was charged.`), structuredContent: { ...quote } }
}

export function exportJobResult(job: Omit<ExportJob, 'appUrl' | 'shortId'> & { appUrl?: string | null; shortId?: string | null }): CallToolResult {
  const handle: JobHandle = { id: job.exportId, shortId: job.shortId, appUrl: job.appUrl, kind: 'export' }
  const name = jobName(handle)
  if (job.status === 'completed') {
    const share = describeExportShareLink(job.shareUrl)
    // A file saved on the user's computer was never uploaded: it is where it was saved, with no link to download.
    const delivered = job.savedPath
      ? `S${savedPlace(job).slice(1)}. It was not uploaded, so it has no download link.`
      : job.outputUrl
        ? `Download: ${job.outputUrl}`
        : 'It has no download link.'
    return text(withCodeWarnings(withExportLoudness(`Export ${name} completed.\n${delivered}${share ? `\n${share}` : ''}`, job.loudness), job.warnings))
  }
  if (job.status === 'failed') {
    return text(withCodeWarnings(`Export ${name} failed: ${job.errorMessage ?? 'unknown error'}.`, job.warnings), true)
  }
  if (job.status === 'canceled') {
    return text(`Export ${name} was canceled${job.errorMessage ? `: ${job.errorMessage}` : '.'} It will not finish. Start a new export to try again.`, true)
  }
  const done = typeof job.progress === 'number' ? `${Math.round(job.progress * 100)}%` : null
  const where = [done, job.stage].filter(Boolean).join(', ')
  return text(
    withCodeWarnings(
      `Export ${name} is ${job.status}${where ? ` (${where})` : ''}. Still working. Wait with ${statusCallFor([handle])}, then get_export reads its download URL.`,
      job.warnings,
    ),
  )
}

/**
 * An export that started and is still running when this call ended, whatever ended it: its id and how to wait. When a status
 * read failed (`interrupted`) it says so, and that this export is the one to follow: on 2026-12-22 that answer lost the id,
 * and the retry rendered the film twice.
 */
export function exportPendingResult(job: { outputId: string; shortId?: string | null; appUrl?: string | null }, interrupted: boolean): CallToolResult {
  const running = exportJobResult({ exportId: job.outputId, shortId: job.shortId, appUrl: job.appUrl, status: 'rendering' })
  if (!interrupted) return running
  return text(`${(running.content[0] as { text: string }).text}\nIts progress could not be read just now, and the export keeps running. Follow this one: calling export again would make a second file.`)
}

/** A project's live link after share, in the SDK's one wording. */
export function projectShareResult(share: ProjectShare): CallToolResult {
  return text(describeProjectShare(share))
}

/** Media shared as one link, in the SDK's one wording. */
export function mediaShareResult(share: MediaShare, asked: readonly string[]): CallToolResult {
  return text(describeMediaShare(share, asked))
}

/** The export-format catalog as readable text + JSON. */
export function exportFormatsResult(cat: ExportFormatCatalog): CallToolResult {
  const lines = cat.formats.map((f) => `- ${f.format} (${f.projectTypes.join('/')}${f.async ? ', async' : ''}): ${f.description}`)
  return text(
    `Export formats:\n${lines.join('\n')}\n\nResolutions (mp4): ${cat.resolutions.join(', ')}. Qualities: ${cat.qualities.join(', ')}.\n\n` +
      JSON.stringify(cat, null, 2),
  )
}

/**
 * The link contract as text: the grammar, then one line per noun and section with what it opens, its tabs, and what a
 * tab's item names. Text, not JSON, because an agent reads it to build links and the prose is a third of the size.
 */
/**
 * The code guide, as the document the app renders (`markdown`): the app builds it from the sandbox's
 * manifest and renders it once, so this prints it rather than rendering a second copy that could drift.
 */
export function codeGuideResult(g: CodeGuide): CallToolResult {
  return text(`${g.markdown.trimEnd()}\n\n(Guide version ${g.version}.)`)
}

/** The effect catalog: every effect by group, where it can go, and the elements code gives effects to. */
export function effectListResult(list: EffectList): CallToolResult {
  const groups = new Map<string, string[]>()
  for (const e of list.effects) {
    const where = e.onClips ? 'code and clips' : `code only; on a clip, ${e.gradedBy} does this`
    groups.set(e.group, [...(groups.get(e.group) ?? []), `- ${e.name} (${e.importPath}): ${e.description}. ${where}.`])
  }
  const lines = [...groups].flatMap(([group, rows]) => [`${group}:`, ...rows, ''])
  return text(
    [
      `${list.effects.length} effects. In code, they go on ${list.codeHosts.join(', ')}; on a video or image clip, in its effects.`,
      '',
      ...lines,
      "Read one with get_schema kind 'effect' and its name for its parameters.",
    ].join('\n'),
  )
}

/** One effect in full: its parameters with ranges and defaults, its working defaults, and what keyframes on a clip. */
export function effectResult(e: EffectDetail): CallToolResult {
  const params = Object.entries(e.params).map(([name, p]) => {
    const range = p.min !== undefined || p.max !== undefined ? ` ${p.min ?? ''}..${p.max ?? ''}` : ''
    const fallback = p.default !== undefined ? `, default ${JSON.stringify(p.default)}` : ''
    return `- ${name}: ${p.type}${range}${fallback}${p.description ? ` (${p.description})` : ''}`
  })
  return text(
    [
      `${e.name} (${e.group}): ${e.description}.`,
      `Import: ${e.importPath}. On clips: ${e.onClips ? 'yes' : `no, ${e.gradedBy} does this`}.`,
      '',
      'Parameters:',
      ...params,
      '',
      `Working defaults: ${JSON.stringify(e.defaults)}`,
      e.onClips ? `Keyframeable on a clip (effects.<id>.<param>): ${e.keyframeable.join(', ') || 'none'}` : '',
      e.documentation ? `Docs: ${e.documentation}` : '',
    ]
      .filter((line, i, all) => line !== '' || (all[i - 1] ?? '') !== '')
      .join('\n')
      .trimEnd(),
  )
}

export function linkFormatsResult(f: LinkFormats): CallToolResult {
  const items = (t?: Record<string, { id: string; values?: string[] }>) =>
    t && Object.keys(t).length
      ? `; items: ${Object.entries(t).map(([tab, it]) => `${tab}/{item} = ${it.values ? it.values.join('|') : it.id}`).join(', ')}`
      : ''
  const params = (p?: Record<string, { means: string; values?: string[]; value?: string }>) =>
    p && Object.keys(p).length
      ? `; params: ${Object.entries(p).map(([k, v]) => `?${k}=${v.values ? v.values.join('|') : `{${v.value}}`} (${v.means})`).join(', ')}`
      : ''
  const nouns = f.nouns.map(
    (n) => `- /${n.noun}/{id}: ${n.opens}. {id}: ${n.id}${n.tabs ? `; tabs: ${n.tabs.join('|')} (first is the bare address)` : ''}${items(n.tabItems)}${params(n.params)}`,
  )
  const sections = f.sections.map(
    (s) => `- /${s.section}: ${s.opens}; tabs: ${s.tabs.join('|')}${s.defaultTab ? ` (bare path shows ${s.defaultTab})` : ' (bare path shows the last-used tab, so spell the tab)'}${items(s.tabItems)}${params(s.params)}`,
  )
  return text(
    [`Links: ${f.grammar.join('  or  ')}`, `origin: ${f.origin}`, '', 'Nouns:', ...nouns, '', 'Sections:', ...sections].join('\n'),
  )
}

/**
 * A project's transcript, a page of it, each fact once (the answer contract, 2026-10-15): one line per clip in timeline
 * order (its state, id, source ms, timeline frames and words), and in word mode each clip's words, silences and audio
 * events as rows of values in the order `fields` names, without the line's facts again. A page's clip lines were once
 * printed twice, in lines and in JSON.
 */
export function editorTranscriptResult(r: TranscriptResult | MediaTranscriptResult): CallToolResult {
  if ('mediaId' in r) return mediaTranscriptResult(r)
  if (!r.mediaTranscribed) {
    return text(r.note ?? 'No transcript available for this project yet.')
  }
  const lines = r.segments.map((s) => {
    const tag = s.disabled ? `[disabled${s.disabledReason ? `:${s.disabledReason}` : ''}]` : '[enabled]'
    const body = s.text ? s.text : '(no speech)'
    const note = s.disabledNote ? ` (note: ${s.disabledNote})` : ''
    return `${tag} ${s.clipId}  ${s.sourceStartMs}-${s.sourceEndMs}ms (frames ${s.fromFrame}-${s.fromFrame + s.durationFrames}):${note} ${body}`
  })
  const speakerLine = r.speakers && r.speakers.length > 0 ? `Speakers: ${r.speakers.join(', ')}.\n` : ''
  const rows = r.fields
    ? `\n\n${JSON.stringify({ fields: r.fields, segments: r.segments.map((s) => ({ clipId: s.clipId, words: s.words ?? [], silences: s.silences ?? [], audioEvents: s.audioEvents ?? [] })) })}`
    : ''
  const more = moreLine(r.nextCursor)
  return text(
    `Transcript for ${r.projectId}: ${r.segments.length} of ${r.segmentCount} clip segment(s) on this page, ${r.fps}fps, revision ${r.revision}. [disabled] = cut/excluded from the render, [enabled] = kept.\n` +
      `Cut non-destructively with update_timeline disable_ranges (source-media ranges) or set_disabled (whole clip); restore with set_disabled disabled:false.` +
      (r.fields ? ` Each clip's words, silences and audio events follow as rows of values, in the order fields names.\n` : '\n') +
      speakerLine +
      `To edit safely against a concurrent change, pass revision ${r.revision} as expectedRevision; or omit expectedRevision to just apply to the current state.\n\n` +
      lines.join('\n') +
      (more ? `\n${more}` : '') +
      rows,
  )
}

/**
 * A recording's words within a window (`get_transcript` with mediaId): the span and its text once, and in word mode the
 * words and audio events as rows of values in the order `fields` names, in the recording's own clock.
 */
function mediaTranscriptResult(r: MediaTranscriptResult): CallToolResult {
  if (!r.mediaTranscribed) return text(r.note ?? 'No transcript available for this recording yet.')
  const span = `${r.startMs}ms to ${r.endMs === null ? 'the end' : `${r.endMs}ms`}`
  const speakerLine = r.speakers && r.speakers.length > 0 ? `Speakers: ${r.speakers.join(', ')}.\n` : ''
  const rows = r.fields
    ? `\n\n${JSON.stringify({ fields: r.fields, words: r.words ?? [], audioEvents: r.audioEvents ?? [] })}`
    : ''
  const more = moreLine(r.nextCursor)
  return text(
    `Transcript of recording ${r.mediaId}, ${span} of its own clock: ${r.wordCount} word(s) in the span.` +
      (r.fields ? ' The words and audio events follow as rows of values, in the order fields names.' : '') +
      `\n${speakerLine}` +
      (r.text ? `\n${r.text}` : '\n(no speech in the span)') +
      (more ? `\n${more}` : '') +
      rows,
  )
}

/**
 * A timeline schema read, in whichever of its three shapes it came: the index (the default), one entry by name, or the
 * whole schema (`detail: 'full'`). Each is a text summary, then the read itself as JSON.
 */
export function timelineSchemaResult(read: TimelineSchemaIndex | TimelineSchemaEntry | TimelineTypeCatalog): CallToolResult {
  if ('entry' in read) return timelineEntryResult(read)
  if ('rules' in read) return timelineIndexResult(read)
  return timelineTypesResult(read)
}

function timelineIndexResult(index: TimelineSchemaIndex): CallToolResult {
  const ops = (use: 'create' | 'edit') => index.ops.filter((o) => o.use === use).map((o) => `- ${o.shape}`)
  const clips = index.clipTypes.map((t) => `- ${t.type}: ${t.description} (shared groups: ${t.supports.join(', ') || 'none'})`)
  const tracks = index.trackTypes.map((t) => `- ${t.trackType}: holds ${t.holds.join(', ')}`)
  return text(
    `${index.description}\n\nRules:\n${index.rules.map((r) => `- ${r}`).join('\n')}\n\nCreate ops:\n${ops('create').join('\n')}\n\nEdit ops:\n${ops('edit').join('\n')}\n\n` +
      `Clip types:\n${clips.join('\n')}\n\nTrack types:\n${tracks.join('\n')}\n\n` +
      JSON.stringify(index),
  )
}

function timelineEntryResult(entry: TimelineSchemaEntry): CallToolResult {
  if (entry.entry === 'op') return text(`${entry.shape}\n${entry.description}\n\n${JSON.stringify(entry)}`)
  if (entry.entry === 'clipType') {
    const t = entry.clipType
    return text(
      `${t.type}: ${t.description}\nFields: ${t.props.map((p) => p.name).join(', ')}\n` +
        `Shared groups: ${Object.keys(entry.sharedProps).join(', ') || 'none'}\n\n${JSON.stringify(entry)}`,
    )
  }
  return text(`${entry.description}\n\n${JSON.stringify(entry)}`)
}

export function timelineTypesResult(cat: TimelineTypeCatalog): CallToolResult {
  const clips = cat.clipTypes.map((t) => `- ${t.type}: ${t.description} (props: ${t.props.map((p) => p.name).join(', ')})`)
  const tracks = cat.trackTypes.map((t) => `- ${t.trackType}: holds ${t.holds.join(', ')}`)
  const editOps = cat.editOps ? cat.editOps.ops.map((o) => `- ${o.shape}  ${o.description}`) : []
  return text(
    `Editor timeline clip types (edit via update_timeline ops):\n${clips.join('\n')}\n\nTrack types:\n${tracks.join('\n')}\n\n` +
      (editOps.length ? `update_timeline edit ops (${cat.editOps!.description}):\n${editOps.join('\n')}\n\n` : '') +
      `Shared prop groups: ${Object.keys(cat.sharedProps).join(', ')}.\n\n` +
      JSON.stringify(cat), // minified: a model reads it, and indentation was a third of its size
  )
}

// -- Tier lists ---------------------------------------------------------------

function tierListLine(l: TierList): string {
  const bits = [`id ${itemHandle({ id: l.id, shortId: l.shortId })}`, `${l.width}x${l.height}`, `updated ${l.updatedAt}`, ...(l.archivedAt ? ['ARCHIVED'] : [])]
  return `- ${l.name} (${bits.join(', ')})${l.description ? `: ${l.description}` : ''}\n  ${l.appUrl}`
}

/** A page of tier lists. */
export function tierListListResult({ items: tierLists, nextCursor }: AppItemListResult<'tier-list'>): CallToolResult {
  if (!tierLists.length) return text('No tier lists found.')
  return text(lines([`${tierLists.length} tier list(s):`, ...tierLists.map(tierListLine), moreLine(nextCursor)]))
}

/** One tier list: tiers, tabs, the shown tab's items by tier, and the standings. */
export function tierListResult(verb: string | null, l: TierListDetail): CallToolResult {
  const tierName = (id: string | null) => (id === null ? 'Unranked' : (l.tiers.find((t) => t.id === id)?.label ?? id))
  const itemLine = (i: TierListDetail['items'][number]) =>
    `    - item ${itemHandle({ id: i.id, shortId: i.shortId })}: ${i.label ?? 'no label'}${i.caption ? ` (${i.caption})` : ''}, media ${i.mediaId ?? 'gone'}${i.inTrash ? ', in trash' : ''}`
  const groups = [...l.tiers.map((t) => t.id), null].map((id) => ({ id, items: l.items.filter((i) => i.tierId === id) }))
  return text(
    lines([
      `${verb ? `${verb} ` : ''}${tierListLine(l)}`,
      `Points ${l.showPoints ? 'on' : 'off'}.`,
      `Tiers: ${l.tiers.map((t) => `${t.label} (id ${itemHandle({ id: t.id, shortId: t.shortId })}, ${countPhrase(t.points, 'point')})`).join('; ') || 'none'}`,
      `Tabs: ${l.tabs.map((t) => `${t.name} (id ${itemHandle({ id: t.id, shortId: t.shortId })}, revision ${t.revision})`).join('; ')}`,
      `Showing tab ${l.tab.name} (id ${itemHandle({ id: l.tab.id, shortId: l.tab.shortId })}, revision ${l.tab.revision}):`,
      ...groups.flatMap((g) => [`  ${tierName(g.id)}: ${g.items.length}`, ...g.items.map(itemLine)]),
      'Standings:',
      ...(l.standings.length
        ? l.standings.map((s) => `  ${s.rank}${s.tied ? ' (tied)' : ''}. ${s.label}${s.total === null ? '' : `, ${countPhrase(s.total, 'point')}`}, ${countPhrase(s.placements, 'placement')}`)
        : ['  none']),
    ]),
  )
}

// -- Blind tests --------------------------------------------------------------

function blindTestLine(t: BlindTestSummary | BlindTest): string {
  const bits = [`id ${itemHandle({ id: t.id, shortId: t.shortId })}`, `steps ${t.steps.join(' and ')}`, `updated ${t.updatedAt}`, ...(t.archived ? ['ARCHIVED'] : [])]
  return `- ${t.name} (${bits.join(', ')})${t.description ? `: ${t.description}` : ''}\n  ${t.appUrl}`
}

/** A page of blind tests. */
export function blindTestListResult({ items, nextCursor }: AppItemListResult<'blind-test'>): CallToolResult {
  if (!items.length) return text('No blind tests found.')
  return text(
    lines([
      `${items.length} blind test(s):`,
      ...items.map((t) => `${blindTestLine(t)}\n  ${countPhrase(t.contestantCount, 'contestant')}, ${countPhrase(t.roundCount, 'round')}, ${countPhrase(t.entryCount, 'entry', 'entries')}, ${t.playable ? 'playable' : 'not playable yet'}`),
      moreLine(nextCursor),
    ]),
  )
}

/** One blind test: contestants, rounds and entries, and whether it can be played. Who made an entry shows only when the read carried it. */
export function blindTestResult(verb: string | null, t: BlindTest): CallToolResult {
  const contestant = (id: string) => t.contestants.find((c) => c.id === id)?.name ?? id
  const answer = (a: BlindTest['rounds'][number]['entries'][number]['answer']) =>
    a.contestantId ? `made by ${contestant(a.contestantId)}${a.origin ? ` (${a.origin})` : ''}` : a.set ? 'answer set' : 'answer missing'
  return text(
    lines([
      `${verb ? `${verb} ` : ''}${blindTestLine(t)}`,
      `Contestants: ${t.contestants.map((c) => `${c.name} (id ${c.id})`).join('; ') || 'none'}`,
      ...t.rounds.flatMap((r) => [
        `Round ${r.name} (id ${r.id})${r.brief ? `: ${r.brief}` : ''}`,
        ...r.entries.map(
          (e) =>
            `  - entry ${e.id}: ${e.kind}${e.mediaId ? `, media ${e.mediaId}` : ''}${e.text ? `, "${e.text}"` : ''}${e.rendition && e.rendition.state !== 'ready' ? `, copy ${e.rendition.state}${e.rendition.error ? ` (${e.rendition.error})` : ''}` : ''}, ${answer(e.answer)}`,
        ),
      ]),
      t.playable.ok ? 'Playable.' : `Not playable yet: ${t.playable.problems.map((p) => p.message).join(' ')}`,
    ]),
  )
}

// -- Apps ---------------------------------------------------------------------

const compactJson = (value: unknown): CallToolResult => text(JSON.stringify(value))

interface AppFormatter {
  item: (verb: string | null, item: never) => CallToolResult
  list: (page: never) => CallToolResult
}

/** How each app's items read. An app with no entry reads as compact JSON, so a new app needs no change here to work. */
export const APP_FORMATTERS: Record<string, AppFormatter> = {
  'tier-list': {
    // A read of every tab at once (include items:all) carries no single tab, so it reads as JSON.
    item: (verb, item: TierListDetail) => ('items' in item ? tierListResult(verb, item) : compactJson(item)),
    list: tierListListResult,
  },
  'blind-test': { item: blindTestResult, list: blindTestListResult },
}

export function appItemResult(app: string, verb: string | null, item: unknown): CallToolResult {
  const format = APP_FORMATTERS[app]?.item
  return format ? format(verb, item as never) : compactJson(item)
}

export function appItemListResult(app: string, page: AppItemListResult): CallToolResult {
  const format = APP_FORMATTERS[app]?.list
  return format ? format(page as never) : compactJson(page)
}

export function appIndexResult(apps: AppIndexEntry[]): CallToolResult {
  if (!apps.length) return text('No apps are available to this account.')
  return text(lines(apps.map((a) => `- ${a.id}: ${a.name}. ${a.blurb}${a.exportable ? ' Exportable.' : ''}`)))
}

export function appSchemaResult(app: AppSchema): CallToolResult {
  return compactJson(app)
}

/** get_schema kind 'input': the full shape of one field the tool list carries in short, or with no name, the names. */
export function inputShapeResult(fields: Map<string, unknown>, name: string | undefined): CallToolResult {
  if (name === undefined) return text(lines([...fields.keys()].map((n) => `- ${n}`)))
  const field = fields.get(name)
  if (!field) return errorResult(new Error(`There is no input named "${name}". Call get_schema kind 'input' without a name for the names.`))
  return compactJson(field)
}
