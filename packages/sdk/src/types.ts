/**
 * Public request/response types for the ContentHero SDK.
 *
 * These mirror the server contract in the ContentHero app
 * (lib/studio/v1-request.ts and the /api/v1 route responses). The request is a
 * thin envelope: a typed core of universal fields, a `references` object, and a
 * model-specific `parameters` passthrough for the long tail. Per-model
 * capabilities (which models accept which fields) are validated server-side
 * against the same registry that drives the Studio UI.
 */

import type { LimitAction } from './errors.js'
import {
  ANALYSIS_COPY_RESOLUTIONS,
  ANALYSIS_GRAINS,
  ANALYSIS_KINDS,
  APP_ITEM_SORTS,
  ARCHIVE_ASSET_TYPES,
  BLIND_TEST_ANSWER_ORIGINS,
  BLIND_TEST_ENTRY_KINDS,
  BLIND_TEST_PLAYABLE_RULES,
  BLIND_TEST_RENDITION_STATES,
  BLIND_TEST_SORTS,
  BLIND_TEST_STEPS,
  CANVAS_ANCHORS,
  CANVAS_FITS,
  CARD_SORTS,
  COMMENT_ACTIONS,
  COMMENT_ANCHOR_TARGETS,
  COMMENT_ASSET_TYPES,
  DELETE_ASSET_TYPES,
  COMMENT_SORTS,
  COMMENT_STATUSES,
  CONTENT_SCOPES,
  CONTENT_SORTS,
  DETAIL_LEVELS,
  FAVORITE_ASSET_TYPES,
  FOLDER_QUERY_SORTS,
  FOLDER_QUERY_SOURCES,
  FOLDER_TYPES,
  JOB_KINDS,
  KNOWLEDGE_SOURCE_TYPES,
  LOGO_COLOR_MODES,
  LOGO_LAYOUTS,
  MEDIA_KINDS,
  TAG_CONTEXT_KEYS,
  TAG_MATCHES,
  MEDIA_LIST_SOURCES,
  MEDIA_LIST_TYPES,
  MEDIA_SORTS,
  PICTURE_DETECTORS,
  PLACEMENT_DURATIONS,
  PLACEMENT_ENDS,
  PLACEMENT_RANGE_FITS,
  PLATFORMS_OR_GENERAL,
  PROJECT_FILTERS,
  PROJECT_SORTS,
  PROJECT_TYPES,
  RENDER_LAYOUTS,
  SCENE_GRAINS,
  SOCIAL_PLATFORMS,
  SORT_ORDERS,
  SPACE_SORTS,
  STOCK_COLLECTIONS,
  STOCK_ORIENTATIONS,
  STYLE_LIBRARY_SORTS,
  TIER_LIST_SORTS,
  TEMPLATE_COVERAGES,
  TEMPLATE_RESIZES,
  TEMPLATE_SCOPE_FILTERS,
  TRACKED_ACCOUNT_TYPES,
  TRANSCRIPT_GRAINS,
  TRANSCRIPT_GRANULARITIES,
  type AppId,
  type AppInputs,
  type ToolInput,
} from './contract.generated.js'

export type { AppId, AppInputs }

/**
 * Reference inputs (image-to-image, video-to-video, frame conditioning).
 *
 * Every value may be either a media URL OR one of your own output ids, so you
 * can chain generations: pass a previous generation's id and the server
 * substitutes that output's URL (ownership-checked). The id may be the full
 * output id, its short id or its first 8 characters, any with a `-N` variation suffix
 * (1-based), e.g. `"a1b2c3d4-2"`. Without a suffix the first variation is used.
 */
export interface References {
  /** Image references / image-to-image inputs (URL or output id). */
  images?: string[]
  /** Video references, including a source video for lip sync (URL or output id). */
  videos?: ToolInput<'generate_video'>['referenceVideos']
  /** Audio references, e.g. lip-sync custom audio input (URL or output id). */
  audio?: string[]
  /** First frame for video models that accept one (URL or output id). */
  startFrame?: string
  /** Last frame for video models that accept one (URL or output id). */
  endFrame?: string
  /** Middle frames between the first and last frame, in order, for models that take them (URL or output id). They need a startFrame. */
  keyframes?: string[]
  /** Named voices, each addressable in the prompt as @name, on models that take them. */
  voices?: ReferenceVoice[]
  /**
   * Kling elements (Kling 3.0), each addressable in the prompt as @name. Requires
   * a startFrame alongside them. See get_model's promptReferences for which models
   * support them.
   */
  klingElements?: ReferenceKlingElement[]
}

/** A named voice in a generation: the audio the model speaks it with. */
export interface ReferenceVoice {
  /** The voice name, addressed in the prompt as @name. */
  name: string
  /** The audio file (URL or output id). */
  audio: string
}

/**
 * A Kling element in a generation: a named group of reference images, addressable
 * in the prompt as @name (Kling 3.0). Provide EITHER a saved Kling element by
 * `klingElementId` (the id copied in the app), OR define one inline with `name` + `images` (not saved).
 */
export interface ReferenceKlingElement {
  /** Reference a saved Kling element by id (resolves to its name + images). */
  klingElementId?: string
  /** Inline: referenced in the prompt as @name. */
  name?: string
  /** Inline: what the Kling element represents (passed to the provider for conditioning). */
  description?: string
  /** Inline: supporting image URLs or output-id tokens for this Kling element. */
  images?: string[]
  /** Inline: one video instead of images (URL or output id), on models that take video subjects. */
  video?: string
  /** Inline: an audio file the subject speaks with (URL or output id); for a subject made of images, on models that take it. */
  voice?: string
}

// ---------------------------------------------------------------------------
// Paging: the one shape every paged listing takes and returns
// ---------------------------------------------------------------------------

/**
 * A page of a listing: how many, and where the page before ended. A cursor is opaque and belongs to the listing and
 * the filters that produced it; one passed with other filters or another sort is refused.
 */
export interface PageOptions {
  /** How many to return. The server sets the default and the maximum. */
  limit?: number
  /** The `nextCursor` of the page before. Omitted, the first page. */
  cursor?: string
}

/** What every paged listing returns beside its items. */
export interface Paged {
  /** Pass as `cursor` for the next page; null on the last. */
  nextCursor: string | null
}

// ---------------------------------------------------------------------------
// Sorting: the one shape every sortable listing takes
// ---------------------------------------------------------------------------

/**
 * Every field each sortable listing orders by, as the API declares them (the app's `LIST_SORTS`). A sort value is the
 * name of the response field it orders by. ONE declaration: the SDK's option types, the MCP tool schemas and the CLI's
 * `--sort` choices all read from here, so a field cannot reach one surface and not the others.
 *
 * `relevance` orders a search's results, and the server refuses it without a search. `fileName` orders media by a name a
 * person gave, so the server refuses it for creations, which have none. A card's `position` is one stage's own order,
 * top first, so it needs a stage.
 */
export const LIST_SORTS = {
  cards: CARD_SORTS,
  projects: PROJECT_SORTS,
  spaces: SPACE_SORTS,
  styleLibraries: STYLE_LIBRARY_SORTS,
  tierLists: TIER_LIST_SORTS,
  blindTests: BLIND_TEST_SORTS,
  comments: COMMENT_SORTS,
  content: CONTENT_SORTS,
  media: MEDIA_SORTS,
} as const

/** A listing that sorts. */
export type SortableList = keyof typeof LIST_SORTS

/** The fields one listing sorts by. */
export type SortFieldOf<L extends SortableList> = (typeof LIST_SORTS)[L][number]

export type CardSort = SortFieldOf<'cards'>
export type ProjectSort = SortFieldOf<'projects'>
export type SpaceSort = SortFieldOf<'spaces'>
export type StyleLibrarySort = SortFieldOf<'styleLibraries'>
export type TierListSort = SortFieldOf<'tierLists'>
export type BlindTestSort = SortFieldOf<'blindTests'>
/** A field some app's item list sorts by; each app refuses one its own list does not declare. */
export type AppItemSort = (typeof APP_ITEM_SORTS)[number]
export type CommentSort = SortFieldOf<'comments'>
export type ContentSort = SortFieldOf<'content'>
/** A media listing sorts the library by its own fields, and a computer listing by the ones the contract adds for it. */
export type MediaSort = SortFieldOf<'media'>

// ---------------------------------------------------------------------------
// Placement: how every hand-arranged list moves an item
// ---------------------------------------------------------------------------

/** The two ends of a hand-arranged list. */
export { PLACEMENT_ENDS }
export type PlacementEnd = (typeof PLACEMENT_ENDS)[number]

/**
 * Where an item lands in a hand-arranged list: after a named neighbor, before one, between two, or at an end. Never a
 * number: the server derives the place from the neighbors as they are. Neighbors and `position` together are refused,
 * since they can disagree. Naming none leaves the item where it is.
 */
export interface Placement {
  /** The item it lands immediately after, from the same list. */
  afterId?: string
  /** The item it lands immediately before, from the same list. */
  beforeId?: string
  /** An end of the list, instead of a neighbor. */
  position?: PlacementEnd
}

/** The direction of every sort: one word, two values. */
export { SORT_ORDERS }
export type SortOrder = (typeof SORT_ORDERS)[number]

/**
 * How a sortable listing is ordered: a field of that listing and a direction. Either may be omitted and the server
 * fills in its default; an order named alone applies to the default field. A value the listing does not have is
 * refused, never ignored.
 */
export interface SortOptions<F extends string> {
  sort?: F
  order?: SortOrder
}

// ---------------------------------------------------------------------------
// Templates (the editor's Elements: reusable code, shapes and animated emoji)
// ---------------------------------------------------------------------------

/** What a template draws: code (which may play a Lottie file), a shape, an animated emoji, or a brand logo. */
export type TemplateKind = 'code' | 'shape' | 'emoji' | 'logo'

/** Whose templates: ContentHero's, the caller's own, or both. */
export type TemplateScope = (typeof TEMPLATE_SCOPE_FILTERS)[number]

/**
 * A template in a list: everything but its code. ContentHero's (`scope: 'system'`) are read-only; the caller's own
 * (`'user'`) can be changed and deleted. A placed copy is a snapshot: changing a template never changes a clip.
 */
export interface TemplateSummary {
  id: string
  scope: 'system' | 'user' | 'style'
  kind: TemplateKind
  /** Its category's slug: one of ContentHero's list, or the slug of a name the user gave. */
  category: string
  /** The category's name as the Elements panel shows it. */
  categoryLabel: string
  name: string
  description: string | null
  /** What it makes: a video, or a shape (with the shape's name); an animated emoji's video names its emoji. */
  skeleton: { type: 'video' | 'shape'; shape?: string; emoji?: string } | null
  /** Its default box: the whole frame, or a fraction of the canvas on each axis. */
  coverage: (typeof TEMPLATE_COVERAGES)[number]
  /** `scale` keeps its proportions in any box; `reflow` lays out again in the box it is given. */
  resize: (typeof TEMPLATE_RESIZES)[number]
  widthFraction: number | null
  heightFraction: number | null
  /** Its own width over height, for `resize: 'scale'`. */
  aspect: number | null
  /**
   * The coordinate space its artwork is drawn in, and the rectangle of it (`content`) that is the element; null when
   * the artwork draws to its box. Nested the way a write sends it.
   */
  artboard: TemplateArtboard | null
  /** Moves when its code, props or controls change; a rename leaves it. Pass it back as `expectedVersion`. */
  version: number
  /** Its props as placed, before the brand kit's values fill the props it binds. */
  props: Record<string, unknown>
  /** Each prop's control (`control`, `label`, `default`, and `brand`, the brand value it takes when placed). */
  propsSchema: Record<string, unknown> | null
  thumbnailUrl: string | null
  previewUrl: string | null
  durationFrames: number
  tags: string[] | null
  groupKey: string | null
  subgroupKey: string | null
  archivedAt: string | null
  /** Lineage: the template it was saved from, and that template's version then. */
  sourceTemplateId: string | null
  sourceTemplateVersion: number | null
  /** How it was made: through `app`, `api`, `mcp` or `cli`, by a `person` or an `agent`. */
  channel: string | null
  actor: string | null
  /** Its code's md5: equal codes, equal fingerprints. Null for a template with no code. */
  codeMd5: string | null
  createdAt: string
  updatedAt: string
}

/** A template's artboard: its size, and the rectangle of it that is the element. */
export interface TemplateArtboard {
  width: number
  height: number
  content: { x: number; y: number; width: number; height: number }
}

/** One template, whole: with its code (null for a shape, which draws without one). */
export interface Template extends TemplateSummary {
  code: string | null
}

export interface ListTemplatesOptions extends PageOptions {
  /** `all` (the default), `system` (ContentHero's), `user` (the caller's own) or `style` (style library elements, needs `projectId`). */
  scope?: TemplateScope
  /** Reads style elements as this project sees them: its pinned versions, else each library's newest. */
  projectId?: string
  kind?: TemplateKind
  /** One category or several. */
  category?: string | string[]
  /** Every word, in any order, in the name or the tags. */
  search?: string
  /** `only` lists archived templates, to restore one; they are left out otherwise. */
  archived?: 'only'
}

export interface TemplateListResult extends Paged {
  templates: TemplateSummary[]
}

/** Options for `listTemplateCategories`. */
export interface ListTemplateCategoriesOptions extends PageOptions {
  scope?: TemplateScope
}

/** Result of `listTemplateCategories`: a page of the categories in use, with how many templates each holds. */
export interface TemplateCategoryListResult extends Paged {
  categories: Array<{ category: string; label: string; count: number }>
}

/**
 * A template's fields as a write takes them. On a create, exactly one of `code`, `lottie`, `emoji` or `shape` says
 * what it draws, unless it is saved from an item or copied from a template.
 */
export interface TemplateFields {
  /** The frame rate its duration counts at. */
  fps?: number
  name?: string
  category?: string
  description?: string | null
  tags?: string[]
  /** The code: checked as it is written, refused when it does not compile. */
  code?: string
  /** A Lottie file of ours, and the colors in it that take props (each `role` is a prop name). */
  lottie?: { url: string; recolor?: Array<{ from: string; role: string }> }
  /** An animated emoji's name, as the animated emoji list names it. */
  emoji?: string
  /** A shape's name, as the shape layer type lists them in get_schema kind 'layer'. */
  shape?: string
  props?: Record<string, unknown>
  propsSchema?: Record<string, unknown> | null
  durationFrames?: number
  coverage?: (typeof TEMPLATE_COVERAGES)[number]
  /** Its default box, a fraction of the canvas on each axis, for `coverage: 'partial'`. */
  widthFraction?: number | null
  heightFraction?: number | null
  resize?: (typeof TEMPLATE_RESIZES)[number]
  aspect?: number | null
  artboard?: { width: number; height: number; content: { x: number; y: number; width: number; height: number } } | null
  thumbnailUrl?: string | null
  previewUrl?: string | null
  /** Lineage, which `fromItem` and `fromTemplateId` set for you: kept only for a template the caller can see. */
  sourceTemplateId?: string | null
  sourceTemplateVersion?: number | null
}

/**
 * Save a template, from exactly one source: its fields; `fromItem`, a code clip, code layer or shape placed on a
 * project (its code, props, controls and box, as fractions of that canvas); or `fromTemplateId`, a copy (with its
 * lineage). Fields given beside `fromItem` or `fromTemplateId` override what it carries.
 */
export type CreateTemplateRequest = Placement &
  (
    | TemplateFields
    | (TemplateFields & { fromItem: { projectId: string; itemId: string } })
    | (TemplateFields & { fromTemplateId: string })
  )

/** A write's result: the template as stored, and what the checks warned about (written anyway). */
export interface TemplateWriteResult {
  template: Template
  warnings: string[]
}

/**
 * A generation request. `modelId` is always required. For image/video the
 * `prompt` and typed-core fields apply; for audio (ElevenLabs) the audio fields
 * apply. Anything a specific model supports beyond the typed core can be passed
 * through `parameters`.
 */
export interface GenerateRequest {
  /** A seed, on a model that supports one. On music, taken only with a `compositionPlan`. */
  seed?: number
  /** Music only, instead of `prompt`: the song section by section. Its shape is the agent contract's. */
  compositionPlan?: ToolInput<'generate_audio'>['compositionPlan']
  /** Music only: also return the sung words with their times (`GenerateResult.wordTimestamps`). */
  withTimestamps?: boolean
  /** Music only: keep the song with the provider so a later `compositionPlan` can reuse stretches of it. */
  storeForInpainting?: boolean
  /** Voice delivery dials, for a speech model that declares them. */
  voiceSettings?: { speed?: number; stability?: number; similarity?: number; cloneStrength?: number; style?: number; speakerBoost?: boolean }
  /** Media kind. Optional: inferred from the model when omitted; when given, a model of another medium is refused. */
  contentType?: (typeof MEDIA_KINDS)[number]
  /**
   * The work this call asks for, in the registry's words (a model's `kind` in `listModels`). Optional; when given,
   * the server refuses a model that does other work and names the models that do this work, instead of running
   * whatever the model does.
   */
  kind?: 'generate' | 'upscale' | 'lip-sync' | 'background-removal' | 'layer-separation'
  /** Model identifier, e.g. 'nano-banana-2'. Required. */
  modelId: string
  /** Text prompt. Required for image/video and for music/sfx audio. */
  prompt?: string

  /** Upgrade a completed draft owned by the caller. Shot settings are inherited and cannot change. */
  upgradeFromOutputId?: ToolInput<'generate_video'>['upgradeFromOutputId']
  /** Source draft output slot. Omitted selects the first output. */
  upgradeSlot?: ToolInput<'generate_video'>['upgradeSlot']

  // Typed core (image / video)
  aspectRatio?: string
  resolution?: string
  /** Quality mode declared by the model. */
  quality?: ToolInput<'generate_image'>['quality']
  /** Output format declared by the model. */
  outputFormat?: ToolInput<'generate_image'>['outputFormat']
  /** GIF frame count declared by the model. */
  frameCount?: ToolInput<'generate_image'>['frameCount']
  /** GIF frame duration in milliseconds. */
  frameDurationMs?: ToolInput<'generate_image'>['frameDurationMs']
  /** GIF frame pixel size declared by the model. */
  frameSize?: ToolInput<'generate_image'>['frameSize']
  /** Number of images to produce (image models). */
  numImages?: number
  /** Number of variations to produce (video models). */
  numGenerations?: number
  /** Clip duration in seconds (video models). */
  duration?: number
  /**
   * Video edit only, on models that offer it: keep the input video's full length instead of a set `duration`
   * (pass one or the other). Charged for that length, as measured by the server.
   */
  keepInputLength?: boolean
  /** Enable generated audio on video models that support it. */
  audioEnabled?: boolean
  negativePrompt?: string
  /** Upscale factor for upscale models, e.g. "2x", "4x" (validated per model). */
  upscaleFactor?: string
  references?: References

  /** Model-specific parameters passed through to the provider (long tail). */
  parameters?: Record<string, unknown> & {
    background?: ToolInput<'generate_image'>['background']
    /** Enable the model's declared Draft setting and resolution. */
    draft?: ToolInput<'generate_video'>['draft']
    /** Output format for a draft upgrade, validated by the server. */
    outputFormat?: ToolInput<'generate_video'>['outputFormat']
    /** Also return the last frame of a draft upgrade. */
    returnLastFrame?: ToolInput<'generate_video'>['returnLastFrame']
  }

  // Audio (ElevenLabs)
  /** Text to speak (text-to-speech). */
  text?: string
  /** ElevenLabs voice id (text-to-speech). */
  voiceId?: string
  /** Human-readable voice name, stored for display (text-to-speech). */
  voiceName?: string
  /** Duration in seconds (music / sound effects). */
  durationSeconds?: number
  /** How literally to follow the prompt, 0.0 to 1.0 (sound effects). */
  promptInfluence?: number

  /**
   * Optional client-chosen id for idempotency. Must be a UUID; it becomes the
   * generation's id. Re-submitting with the same id returns the existing job
   * instead of starting (and charging for) another, so retries are safe. You
   * also know the id up front and can poll `getStatus` immediately.
   */
  outputId?: string

  /** Optional: place the generated asset onto this editor project's timeline in the same call. Omit for a
   *  standalone library output. Sync models (audio) place immediately; async models (image/video) place when
   *  the output finalizes. */
  projectId?: string

  /**
   * Optional: file the generated image onto this avatar as a new LOOK rather than as a standalone library
   * output. Image models only.
   *
   * A look is one appearance of a reusable character: same person, different outfit, setting or framing.
   * Generating into one directly is how an agent builds out an avatar without a human attaching the result
   * afterwards. Use an id from `listAvatars`.
   *
   * ⚠️ The avatar must be one you own; the server rejects an id that is not, because an id in a request body
   * is an argument the caller chose and not a claim about who they are.
   */
  avatarId?: string
  /** Optional placement intent; omitted = playhead when `playheadFrame` is given, else append at the end. */
  placement?: PlacementIntent
  /** Optional interactive-fallback playhead frame (echo one from view for playhead-relative placement). */
  playheadFrame?: number
}

/**
 * A Reference Sheet type: one of the `sheetTypes` that `getModel('reference-sheets')` lists.
 *
 * A string, not a union: the server's list is the only one, and a copy here would fall behind it. The server
 * refuses a type it does not know, naming the valid ones.
 */
export type ReferenceSheetType = string

/** One sheet type as `getModel('reference-sheets')` lists it. */
export interface ReferenceSheetTypeInfo {
  sheetType: ReferenceSheetType
  label: string
  /** What the type is for. */
  summary: string
  /** How many panels a sheet of this type holds when the request gives no `panelCount`. */
  defaultPanelCount: number
  /** The aspect ratio a sheet of this type is made in when the request gives no `aspectRatio`. */
  defaultAspectRatio: string
}

/**
 * A Reference Sheet generation request. A reference sheet is a dense multi-panel image
 * built from a source image and/or a written description. The panel count and the aspect
 * ratio are yours to set; the rest of the pipeline is fixed. Provide at least one of
 * `referenceImages` or `prompt`.
 */
export interface GenerateReferenceSheetRequest {
  /** One of the sheet types `getModel('reference-sheets')` lists. Required. */
  sheetType: ReferenceSheetType
  /**
   * Freeform description / context. The source image leads when both are given;
   * required when no `referenceImages` are provided (text-only sheets).
   */
  prompt?: string
  /**
   * Image references the sheet is built from: each a URL or one of your own
   * output ids (e.g. "<id>" or "<id>-2") to chain from an earlier generation.
   */
  referenceImages?: string[]
  /** Number of variations to produce (1-4). Defaults to 1. */
  numImages?: number
  /** Optional user-facing sheet name. */
  sheetName?: string
  /** Optional avatar id to associate the sheet with. */
  avatarId?: string
  /**
   * How many panels the sheet holds: a whole number within the range
   * `getModel('reference-sheets')` reports. Omitted uses the sheet type's default.
   */
  panelCount?: number
  /**
   * The sheet's aspect ratio: one the sheet's image model offers, which `getModel('reference-sheets')`
   * lists. Omitted uses the sheet type's default.
   */
  aspectRatio?: string
  /**
   * Optional client-chosen id for idempotency. Must be a UUID; it becomes the
   * sheet's id. Re-submitting with the same id returns the existing job.
   */
  outputId?: string
}

/**
 * Lifecycle state of a generation, the one vocabulary every read and reply speaks (it is a `JobState` for an output).
 *
 * `processing` and `applying` mean it is still running: `applying` is the window after the file exists and before the
 * placement it was asked for has landed in the project. `settled` and `failed` are the only terminal states. An import
 * whose bytes were already in the account ends `settled` with `Generation.alreadyExisted` naming where they are.
 */
export type GenerationStatus = 'processing' | 'applying' | 'settled' | 'failed'

/**
 * What a paid call cost: the receipt on every paid response and status read (one shape everywhere).
 *
 * - `charged`: `credits` is what was charged, in total (the sum of this item's ledger rows, refunds included).
 * - `pending`: still running; `held` is what is set aside for it, charged when it finishes (per output landed).
 * - `free`: nothing was charged (it already existed, or cost nothing).
 *
 * `balanceAfter` is the account balance right after the last charge for this item, when there was one.
 */
export interface Charge {
  credits: number
  held: number
  state: 'charged' | 'pending' | 'free'
  balanceAfter: number | null
}

/**
 * One output of a generation, in slot order, named by its media reference.
 *
 * Replaces the index-aligned `outputUrls`, `appUrls`, `previewUrls`, `visionUrls` and `partialUrls`. `output_urls`
 * closes up around a failed output, so an index meant "output" in one array and "nth landed file" in another, and
 * output 4 of a generation with a failed output was linked and named `-3`. Each output now carries its own name,
 * file and links, so nothing is paired by index and no caller numbers anything.
 */
export interface GenerationOutput {
  /** This output's media reference (`a1B2c3D4-2`, or `a1B2c3D4` when its generation has one output): pass it anywhere one output is wanted. */
  mediaId: string
  /** Its own outcome: `succeeded`, `failed` or `pending` (the generation's status when none is recorded per output). */
  status: string
  /** Its file once it lands; null while pending and for a failed output. A running generation fills these in one at a time. */
  url: string | null
  /** How many times this output has been submitted for generation (2 after one retry); absent when none is recorded. */
  attempts?: number
  /** This output in the app. */
  appUrl: string
  /**
   * The small `preview.webp` of `url`, or null where none exists. Read this, not the master, when showing a model:
   * a master is routinely 1.7 to 2.6 MB and cannot be inlined in a 1 MB tool result.
   *
   * ⛔ NEVER DERIVE THIS FROM `url` BY REWRITING THE PATH. These are capability URLs whose token names ONE object;
   * a rewritten path is refused with 403. The server mints this against a derivative it confirmed exists.
   * Present on a status read (`getGeneration`).
   */
  previewUrl?: string | null
  /** The 512px derivative of `url`, for inlining bytes; prefer it over `previewUrl` when attaching. Null where none. */
  visionUrl?: string | null
  /** Which stem this output is (`vocals`, `drums`, `bass` or `other`), for an `editAudio` split; absent for every other output. */
  stem?: AudioStem
  /** Where this output sits in a layer separation's set; absent for every other output. */
  layer?: OutputLayer
}

/** One output of a layer separation: what it is and where it sits in the base image. */
export interface OutputLayer {
  /** Paint order: 0 is the base, higher sits above. */
  z: number
  /** The part, as the model named it; null for the base. */
  name: string | null
  /** The output file's own pixel size. A part's file can be larger than its box. */
  size: { width: number; height: number }
  /** The part's box in the BASE image's pixels; null for the base, which fills the frame. */
  box: { x: number; y: number; width: number; height: number } | null
}

/**
 * Result of submitting a generation. Image/video return `status: 'processing'`
 * (poll with `getStatus`, or use `generateAndWait`). Audio is synchronous
 * and returns `status: 'completed'` with `outputs` already populated.
 */
export interface GenerateResult {
  outputId: string
  /**
   * Its short id: the id `getStatus` and `get_status` follow it by with no kind (the UUID needs kind `'output'`).
   * Absent from an older server.
   */
  shortId?: string
  /** This generation in the app (its first output, or its pending state while it runs). */
  appUrl: string
  /** Where the generation is now. It is over only when this is `settled` or `failed`; a replay reports the current state. */
  status: GenerationStatus
  /** What it cost: held while it runs, charged per output when it finishes. */
  charge?: Charge
  /** Present when the result is already complete (audio, or a replayed id): its outputs in slot order. */
  outputs?: GenerationOutput[]
  /** Present when the result is already complete (audio): the model that produced it. */
  modelId?: string
  /**
   * How to show the model, from the registry, on every submit: the same fields a generation's status carries (see
   * `Generation.modelDisplayName`), so a card can name the model from its first frame without any copy of the model
   * list on the client. Null means show nothing; never substitute the id.
   */
  modelDisplayName?: string | null
  modelBrandColor?: string | null
  modelIconKey?: string | null
  /**
   * The shape ("W:H") the output was recorded at on submit, the value every surface draws its placeholder from. It
   * follows the driving input on a model whose output does, whatever ratio was asked for. Null when not yet known.
   */
  displayAspect?: string | null
  /**
   * True when the `outputId` sent matched a job already started (no new work, no second charge): the reply names that
   * job and its current `status`. The client sends one `outputId` per call and repeats it on every retry.
   */
  idempotentReplay?: boolean
  /** Where the asset is being placed (present only when `projectId` was supplied). Lets a caller chain further
   *  ops onto the placed clip/layer without a view hop, and see any placement warnings. */
  placement?: PlacementResult
  /** Music sent with `withTimestamps`: the sung words with their start and end times, in milliseconds. */
  wordTimestamps?: MusicWordTimestamp[]
  /** Music sent with `storeForInpainting`: true when the provider kept the song for a later plan to reuse. */
  storedForInpainting?: boolean
}

/** One sung word of a song and when it is sung. */
export interface MusicWordTimestamp {
  word: string
  startMs: number
  endMs: number
}

/** The outcome of a one-call placement (present on a generate result when `projectId` was supplied). The ids are
 *  known at submit time (deterministic), so they are usable for chaining before the async asset finishes. */
export interface PlacementResult {
  /** True while the async placement completes at finalize (image/video); absent for a synchronous audio place. */
  pending?: boolean
  projectId: string
  /** The placed clip / layer id (deterministic). Chain further ops (animate, reposition, reorder) onto it. */
  itemId?: string
  /** 'canvas' when placed as a layer on a slide, 'editor' when placed as a clip on a track: the project's type. */
  projectType?: ProjectType
  /** Canvas only: the placed layer id (same as itemId) and the resolved target slide. */
  layerId?: string
  slideId?: string
  /** Non-fatal placement notes (e.g. an ambiguous slide fallback). */
  warnings?: string[]
}

/**
 * Result of a get_cost preflight (`estimateCost` / `estimateReferenceSheetCost`): the credit
 * estimate only, with no generation run and nothing charged. It equals what the real
 * generate would charge; audio covered by a BYO ElevenLabs key estimates 0.
 */
export interface CostEstimate {
  creditsEstimate: number
  /** Always true on a cost-preview response. */
  getCost: true
  modelId?: string
  contentType?: (typeof MEDIA_KINDS)[number]
}

/**
 * Request for `editAudio`: transform an existing audio file into a new one with
 * an audio-processing model (audio input -> audio output), e.g. voice isolation.
 * The sibling of `generate` for the existing-audio -> audio shape.
 */
/**
 * Where a generated/processed clip lands on an editor project's timeline. All positional fields are in
 * SECONDS (resolved to frames server-side via the project fps). Omitted intent = the playhead when a
 * `playheadFrame` is supplied, else append at the end of the timeline.
 */
export type PlacementIntent = TimelinePlacementIntent | CanvasPlacementIntent

/** Placement onto a VIDEO timeline: a clip on a track at a time. */
export type TimelinePlacementIntent =
  /** Land after the last clip on the best track of the clip's kind, or on a freshly spawned track. */
  | { mode: 'append' }
  /** Land at an explicit time. `track` selects the track: a track id, 'overlay' (a non-primary track, reused
   *  or spawned), or 'primary' (the main track, media only); omitted uses the default track. `durationSeconds`
   *  sets an IMAGE point clip's length (ignored for video/audio). */
  | { mode: 'at'; startSeconds?: number; track?: string; durationSeconds?: number }
  /** Land at the current playhead (the interactive fallback). `durationSeconds` sets an IMAGE point clip's length. */
  | { mode: 'atPlayhead'; durationSeconds?: number }
  /** Swap in place for an existing clip; the new clip inherits its track + start. `duration` keeps the new
   *  clip's own length and ripples ('natural', default) or trims it to the replaced slot ('match'). */
  | { mode: 'replace'; itemId: string; duration?: (typeof PLACEMENT_DURATIONS)[number] }
  /** Fill or cover a time span. `track` selects the track (id / 'overlay' / 'primary'); omitted uses the default. */
  | { mode: 'range'; startSeconds?: number; endSeconds?: number; track?: string; fit?: (typeof PLACEMENT_RANGE_FITS)[number] }

/** Placement onto a CANVAS design: a layer on a slide at a position + size (6A A8). Flat (no `mode`); all fields
 *  optional. Positions/sizes are design pixels. Omitting `slideId`/`slideIndex` targets the focused slide. */
export interface CanvasPlacementIntent {
  slideId?: string
  slideIndex?: number
  fit?: (typeof CANVAS_FITS)[number]
  anchor?: (typeof CANVAS_ANCHORS)[number]
  x?: number
  y?: number
  width?: number
  height?: number
  /** Make the generated asset the slide's background rather than a free layer (placed full-bleed, promoted into
   *  the background slot once it lands). Ignores anchor / x / y / width / height. */
  asBackground?: boolean
}

/**
 * What `editAudio` does: isolate the voice, enhance (level loudness and clean up noise), or split (vocals, drums, bass
 * and other as four files, or four tracks in in-place mode).
 */
export type EditAudioOperation = 'isolate' | 'enhance' | 'split'

export interface EditAudioRequest {
  /**
   * The operation to perform. The server picks the model that performs it from its registry, so the caller never
   * names a vendor. Omitted: `enhance` in in-place mode, else `isolate`.
   */
  operation?: EditAudioOperation
  /** A model id instead of an operation; it resolves to the operation that model performs. Prefer `operation`. */
  modelId?: string
  /**
   * Public URL (or a previous output id) of the source audio to process. A split takes one of your stored files (audio
   * or video): import an outside file first.
   *
   * Required in FILE mode and must be OMITTED in in-place mode, where the sources come from the clips
   * themselves. The two are mutually exclusive: one produces a new library asset, the other edits a timeline.
   */
  sourceUrl?: string
  /** File mode: the source audio length in seconds, required for a cost estimate; on a real run it refines the
   *  estimate (the authoritative charge is the processed duration). In-place mode ignores it: the cost comes from
   *  the clips. */
  durationSeconds?: number
  /** Optional: place the processed audio onto this editor project's timeline in the same call. Omit for a
   *  standalone library output (today's behavior). A file split makes four files and places none, so it refuses a
   *  projectId; split clips in place instead. */
  projectId?: string
  /** Optional placement intent; omitted = playhead when `playheadFrame` is given, else append at the end. */
  placement?: PlacementIntent
  /** Optional interactive-fallback playhead frame (echo one from view for playhead-relative placement). */
  playheadFrame?: number
  /**
   * IN-PLACE mode: enhance or split the audio OF EXISTING CLIPS on `projectId`, rather than processing a standalone
   * file.
   *
   * Requires `projectId`; the operation is `enhance` (implied) or `split`. A split mutes each clip and places its vocals,
   * drums, bass and other under it, each stem on a track of its own. Omitting `clipIds` while passing
   * `inPlace: true` means every audible clip on the timeline, the same whole-timeline default the sibling
   * timeline ops use. Silenced clips are excluded automatically; enhancing audio nobody can hear would spend
   * credits and then overwrite something the user deliberately muted.
   *
   * ⚠️ RETURNS A LIST on `outputs`. Auphonic estimates a noise profile and picks a loudness target per
   * PRODUCTION, so one source's clips are concatenated and enhanced as a SINGLE job. Grouping stops at the
   * source because a profile spanning two recordings is an average of two rooms and fits neither, so a
   * selection covering three recordings is three jobs and three outputIds. A split is one job per source too: each
   * recording is separated once, whole, and every clip of it receives the stems over its own window.
   */
  clipIds?: string[]
  /** Opt in to in-place mode without naming clips (whole timeline). Implied when `clipIds` is present. */
  inPlace?: boolean
  /**
   * FILE mode only: your own id for this run, a UUID, which becomes the job's id. A repeat with the same id returns the
   * job already started and never charges twice. `editAudio` sends one per call when this is omitted, and repeats it on
   * every retry of that call. In-place mode needs none: one job per clip set is held by the server.
   */
  outputId?: string
}

/**
 * One in-place job: the clips of a single source, concatenated and enhanced together, or (a split) separated once and
 * given their stems.
 */
export interface InPlaceAudioJob {
  outputId: string
  /**
   * Its short id: the id `getStatus` and `get_status` follow it by with no kind (the UUID needs kind `'output'`).
   * Absent from an older server.
   */
  shortId?: string
  /** This job's result in the app. Absent from an older server. */
  appUrl?: string
  /** What this job cost (held while it runs). */
  charge?: Charge
  /** Every clip this job's result will be applied to. */
  clipIds: string[]
  /** How many distinct windows of the source this job covers. */
  windows: number
}

/**
 * The result of `editAudio`, which serves two shapes.
 *
 * FILE mode returns the `GenerateResult` fields; a split answers `processing`, and once it lands its generation has
 * four `outputs`, each naming its `stem` (vocals, drums, bass, other). IN-PLACE mode returns `jobs`, one per source, and echoes
 * the first on `outputId` so a single-source project can be awaited without unpacking the list. `status` is
 * `'noop'` when the selection contained no audible audio, which is deliberately distinguishable from a failure.
 */
export interface EditAudioResult extends Omit<GenerateResult, 'status'> {
  status: GenerationStatus | 'noop'
  /** In-place mode only: one job per source. (`outputs` names a generation's own outputs, as in file mode.) */
  jobs?: InPlaceAudioJob[]
  /** In-place mode only: the project the results are applied to. */
  projectId?: string
  /** In-place mode only: selected clips skipped because they are silenced. */
  silencedClipsExcluded?: number
  /** Present with `status: 'noop'`, explaining why nothing ran. */
  note?: string
}

/** A generation record as returned by `getGeneration` and `generateAndWait`, and as an output's `JobStatus.detail`. */
export interface Generation {
  outputId: string
  /**
   * Its short id: the id `getStatus` and `get_status` follow it by with no kind (the UUID needs kind `'output'`).
   * Null while an editor effect's job has not yet written its record; absent from an older server.
   */
  shortId?: string | null
  /** This generation in the app (its first output, or its pending state while it runs). */
  appUrl: string
  status: GenerationStatus
  contentType: (typeof MEDIA_KINDS)[number]
  modelId: string
  /**
   * Its outputs in slot order, each with its name, its file once it lands, its links and its previews. A running
   * generation fills these in one at a time; `status` remains the only terminal signal (`settled` or `failed`).
   */
  outputs: GenerationOutput[]
  /** Error detail when `status` is 'failed', otherwise null. */
  error: string | null
  /** What it was made FROM (its input references). Absent on the submit response and on an older server. */
  references?: GenerationReference[]
  /** What it cost: held while it runs, charged per output that landed. Absent on an older server. */
  charge?: Charge
  /** Present when an import ended `abandoned` because the account already held these exact bytes: where they are. */
  alreadyExisted?: ImportDuplicate
  /** While a queued job does the work (an import, a cutout): since when, by when, and how far along (`progress`). */
  pending?: PendingPart
  createdAt: string
  completedAt: string | null
  /** Where the asset was placed (present only when `projectId` was supplied to generate). Carried from the submit
   *  response through `generateAndWait` so a caller gets the placement outcome alongside the finished asset. */
  placement?: PlacementResult
  /** The prompt this generation was made from, VERBATIM. Some are JSON-shaped because the person authored a
   *  structured prompt and the model received that object; it is not a wrapper to unwrap. Absent on the submit
   *  response and on older servers. */
  prompt?: string | null
  /** The output's canonical aspect ratio as `"W:H"` (e.g. `"9:16"`). Null for audio, which has no shape.
   *  Absent on the submit response and on older servers. */
  displayAspect?: string | null
  /**
   * What a person should read for the model, resolved server-side from the registry.
   *
   * ⛔ **NULL MEANS SHOW NOTHING. NEVER SUBSTITUTE `modelId`.** A model id reads enough like a label that
   * printing one turns a resolution failure into a cosmetic inconsistency nobody can diagnose.
   *
   * ⚠️ It is not always this generation's own model: a look assembled from an existing output names the
   * model that produced the SOURCE, and an upload or import names what it is rather than a model.
   */
  modelDisplayName?: string | null
  /** Brand accent (hex) for the model, from the registry. Null when there is no model to brand. */
  modelBrandColor?: string | null
  /** Stable brand family key (e.g. `"openai"`) for mapping to an icon. NOT the model id. */
  modelIconKey?: string | null
}

/** Subscription tiers the API normalizes balances against. */
export type SubscriptionTier = 'mortal' | 'hero' | 'champion' | 'legend'

/** Your ContentHero account, as `getAccount` returns it (not a tracked social account: `TrackedAccountDetail`). */
export interface Account {
  /** The account's name, or null when it has none. */
  name: string | null
  /** The person the session, key or connection belongs to; null for a key on a team account. */
  email: string | null
  balance: number
  /** What can be spent now: the balance less `held`. */
  available: number
  /** Credits set aside for work still running (charged when it finishes, returned if it fails). */
  held: number
  /** Credits charged this calendar month (UTC). */
  spentThisMonth: number
  /** The account's monthly spend cap, or null when none is set (no cap). */
  spendCap: { limit: number; remaining: number; resetsAt: string } | null
  tier: SubscriptionTier
  autoTopupEnabled: boolean
}

/** The fields `updateAccount` can change; only those passed change. */
export interface AccountUpdate {
  /** The monthly spend cap in credits, or null for no cap. Needs `billing:write` and the account's owner. */
  spendCap?: number | null
}

/** Options for `generateAndWait`'s polling behavior. */
export interface WaitOptions {
  /** Milliseconds between status polls. Default 3000. */
  pollIntervalMs?: number
  /**
   * Give up after this many milliseconds. Default 600000 (10 minutes). The wait never runs past it: a status read
   * still in flight at the deadline is cut, and the last pause is shortened to fit, so a caller with its own time
   * limit (an MCP host's 60 seconds) can rely on it. The timeout error carries the last status read.
   */
  timeoutMs?: number
  /** Abort the wait (does not cancel the server-side job). */
  signal?: AbortSignal
  /** Called with every status read, so a caller can show progress: a generation's outputs land one at a time. */
  onPoll?: (generation: Generation) => void
}

/**
 * The kinds of background job `getStatus` reads. An id alone names most jobs; the kind is needed only for a full
 * UUID, for the kinds in `KINDS_NAMED_BY_KIND`, or when the server says an id is ambiguous.
 */
export { JOB_KINDS }
export type JobKind = (typeof JOB_KINDS)[number]

/**
 * The kinds whose id is something else's, so the id alone names a different job: a post's scene map and a transcript
 * are read by the post's (or the media's) id, which alone names the post's analysis. Waiting on one passes its kind.
 */
export const KINDS_NAMED_BY_KIND: readonly JobKind[] = ['scenes', 'transcript']

/**
 * How `getStatus` follows a job, from the handle the call that started it returned: its short id alone, with its kind
 * only where the id names something else's job (`KINDS_NAMED_BY_KIND`); otherwise its full id with its kind, since a
 * UUID alone names no table. The one rule every surface prints its wait from.
 */
export function statusTarget(job: { id: string; shortId?: string | null; kind: JobKind }): { id: string; kind?: JobKind } {
  if (job.shortId) return KINDS_NAMED_BY_KIND.includes(job.kind) ? { id: job.shortId, kind: job.kind } : { id: job.shortId }
  return { id: job.id, kind: job.kind }
}

/** A full id: the UUID shape, which names no table alone. */
const FULL_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * How to read a job's status again from a status already read: its `id` is its short id where it has one, and a full
 * id (a job whose record is not yet written) needs its kind, as in `statusTarget`.
 */
export function statusTargetOf(status: { id: string; kind: JobKind }): { id: string; kind?: JobKind } {
  return statusTarget({ id: status.id, shortId: FULL_ID.test(status.id) ? null : status.id, kind: status.kind })
}

/**
 * Where a background job is. `settled` and `failed` are terminal; `queued`, `processing` and `applying` mean it is still
 * going. Every kind reports its own success as `settled`, and `applying` is the window after the work is made and
 * before its result has landed where it was asked to go.
 */
export type JobState = 'queued' | 'processing' | 'applying' | 'settled' | 'failed'

/**
 * Where a post's analysis or scenes job stands while it is unfinished (`detail.wait` of a `content` or `scenes` status,
 * and `wait` of a `running` analysis or scenes). Optional: an older server omits it.
 */
export interface JobWait {
  /** `queued`: no worker has the job yet (waiting its turn, or deferred). `running`: a worker has it. */
  phase: 'queued' | 'running'
  /** What a deferred job waits on. Absent when it is not deferred. */
  waitingFor?: string
  /** How many jobs are served before it. APPROXIMATE: later arrivals can go first. Absent when it is not claimable now, or running. */
  jobsAhead?: number
  /** The slowest tenth of what this kind recently took to finish, in seconds. Absent when the kind has no finished job on record. */
  typicalSeconds?: number
}

/** One named step of a job that runs in stages (a brand kit's website read and its analysis). */
export interface JobStep {
  name: string
  state: JobState
  /** Why the step failed, null otherwise. */
  reason: string | null
}

/** What a transcript job carries: its own status and the media or post it belongs to. */
export interface TranscriptJobDetail {
  status: string
  mediaId: string
}

/** What an `add` job added, once `settled`; null before, and when it failed. */
export interface LocalImportDetail {
  added: number
  alreadyAdded: number
  failed: number
  /** The files now in the library, each by the media id every tool takes. */
  media: Array<{ mediaId: string; assetId: string }>
}

/** The fields every job status has; `detail` is the kind's own resource body. */
interface JobStatusOf<K extends JobKind, D> {
  kind: K
  /** The job's public id (its short id where it has one). */
  id: string
  state: JobState
  /** Why it failed, null otherwise. */
  reason: string | null
  appUrl: string | null
  /** 0 to 1 where the kind reports progress (exports), null otherwise. */
  progress: number | null
  /** The named steps, for a kind that runs in stages (a brand kit). */
  steps?: JobStep[]
  detail: D
}

/**
 * One background job's status, as `getStatus` and `waitForStatus` return it. `kind` says which resource `detail` is:
 * an output's is the generation itself, and its `state` is its `status`.
 */
export type JobStatus =
  | JobStatusOf<'output', Generation>
  | JobStatusOf<'export', ExportJob>
  | JobStatusOf<'brand_kit', BrandKit>
  | JobStatusOf<'avatar', Avatar>
  | JobStatusOf<'content', ContentAnalysis>
  | JobStatusOf<'scenes', ContentScenes>
  | JobStatusOf<'transcript', TranscriptJobDetail>
  | JobStatusOf<'add', LocalImportDetail | null>

/**
 * An id a status read could not answer for, in that id's place: it names nothing in the caller's account, names
 * something with no background job, is not an id, needs its kind, needs a scope the key lacks, or its read failed on
 * the server. A read of several ids answers each one, so one such id never hides the others. `reason` is the server's
 * own words; `httpStatus` is the status it answered with (404 when the id names no job of the caller's).
 */
export interface JobStatusUnanswered {
  kind: null
  /** The id exactly as it was asked for. */
  id: string
  state: 'unanswered'
  reason: string
  httpStatus: number
  appUrl: null
  progress: null
  detail: null
}

/** One id's answer in a read of several: its job's status, or why there is none. */
export type JobStatusResult = JobStatus | JobStatusUnanswered

/** A job to wait on: its id, or its id with the kind when the id alone does not name it. */
export type JobTarget = string | { id: string; kind?: JobKind }

/** Transcribe an audio file by its public URL. */
export interface TranscribeAudioRequest {
  /** Public URL of the audio to transcribe. */
  audioUrl: string
  videoUrl?: never
  contentId?: never
  slide?: never
  /** Optional ISO language hint (e.g. "en"); auto-detected when omitted. */
  languageCode?: string
  /** Label each speaker (diarization). */
  diarize?: boolean
}

/**
 * Transcribe a tracked post: its video page's captions, with no download. With `wordTimed`, or `slide` for a
 * carousel's video, the copy `analyzeContent` kind `video` downloaded is transcribed word by word. Price it first with
 * `estimateTranscribeCost`.
 */
export interface TranscribePostRequest {
  audioUrl?: never
  videoUrl?: never
  /** The tracked post whose video's words to read. */
  contentId: string
  /** Which video of a carousel post, by its 0-based slide (as `analyzeContent` kind `video` reports it). */
  slide?: number
  /** Time each word, from the downloaded video, instead of reading captions. */
  wordTimed?: boolean
  /** A post's language is detected from its video. */
  languageCode?: never
  diarize?: never
}

/**
 * Transcribe a public video page (YouTube, Instagram, TikTok, X) by its link, read from its captions or audio. Priced
 * flat by where the words come from, and free once they are held; price it first with `estimateTranscribeCost`.
 */
export interface TranscribeLinkRequest {
  /** Link to the public video page whose spoken words to transcribe. */
  videoUrl: string
  audioUrl?: never
  contentId?: never
  slide?: never
  languageCode?: never
  diarize?: never
}

/** Request to transcribe speech to text: an audio file by its URL, a public video page by its link, or a tracked post's downloaded video. */
export type TranscribeRequest = TranscribeAudioRequest | TranscribeLinkRequest | TranscribePostRequest

/**
 * Result of `transcribe` for a video link: `completed` with the words, or `unavailable` with why none could be read
 * (nothing is charged then). The video's own facts come where the platform gives them.
 */
export interface LinkTranscription {
  status: 'completed' | 'unavailable'
  videoUrl: string
  /** The platform the link names. */
  platform: string
  /** The words, when `completed`. */
  transcript?: string
  /** Why no words could be read, when `unavailable`. */
  reason?: string
  title?: string
  channel?: string
  viewCount?: number
  duration?: string
  /** What the run cost: null when the words were already held. */
  charge: Charge | null
}

/** What names the source of a transcription, and what it cost. */
interface TranscriptionSource {
  /** The stored transcript record, for an audio file. A post's words live on the post, so it has none. */
  outputId?: string
  /**
   * The source's handle, which every answer names it by: for a post, the post's short id and page; for an audio file,
   * its stored record's (absent when no record was kept, because the account's own key paid).
   */
  shortId?: string
  appUrl?: string
  /** The post transcribed, for a post (its internal id; name it by `shortId`). */
  contentId?: string
  /** The carousel slide transcribed (0-based), for a carousel post's video. */
  slide?: number
  /** For a post: whether its words are timed one by one, rather than read as captions. */
  wordTimed?: boolean
  /**
   * What the run cost. An audio file is `free` only when the user's own ElevenLabs key covered it, in which case
   * the provider billed them directly. A post is charged once, to whoever asks first, for what was heard, and is free
   * once its words exist or are being made.
   */
  charge?: Charge
}

/** A finished transcription. A post with no speech completes with an empty transcript and `wordCount` 0. */
export interface CompletedTranscription extends TranscriptionSource {
  status: 'completed'
  transcript: string
  /** The language heard, when known. */
  language?: string | null
  wordCount: number
  /** Source length in seconds, when known. */
  durationSeconds: number | null
}

/** A post's transcription still running: asking again with the same post follows it, free. */
export interface RunningTranscription extends TranscriptionSource {
  status: 'running'
}

/** A post's transcription that did not finish. Nothing is charged for it. */
export interface FailedTranscription extends TranscriptionSource {
  status: 'failed'
  error: string
}

/**
 * Result of `transcribe`. An audio file answers `completed`. A post answers `completed`, or `running` while a long
 * video is still being transcribed (ask again with the same post to follow it, free), or `failed`.
 */
export type Transcription = CompletedTranscription | RunningTranscription | FailedTranscription

/**
 * `estimateTranscribeCost`'s answer: what transcribing the source costs now, with nothing run or charged. A post is
 * priced from its stored copy's length, an audio file from its own.
 */
export interface TranscribeCostEstimate extends Omit<CostEstimate, 'creditsEstimate'> {
  /** Null only for an audio file whose length could not be read: its price is known once it is transcribed (`note`). */
  creditsEstimate: number | null
  /** The post priced, for a post (its internal id; name it by `shortId`). */
  contentId?: string
  /** The post's short id and page, for a post: what an answer names it by. */
  shortId?: string
  appUrl?: string
  /** The carousel slide priced (0-based), for a carousel post's video. */
  slide?: number
  /** For a post: whether the price is for word timing from its downloaded video, rather than for its captions. */
  wordTimed?: boolean
  /** The audio file priced, for an audio file. */
  audioUrl?: string
  /** The video link priced, for a video link. */
  videoUrl?: string
  /** The platform the video link names, for a video link. */
  platform?: string
  /** The audio file's measured length in seconds; null when it could not be read. */
  durationSeconds?: number | null
  /** Why there is no price, when there is none. */
  note?: string
}

/** One file `download` hands back. */
export interface DownloadFile {
  /** The output's media id, when the item has several outputs (a generation's variations). */
  mediaId?: string
  /** The name the file saves under, without its extension (the link adds it from the file's type). */
  name: string
  /** A save link: it names the file, needs no sign-in and does not expire. */
  url: string
  /** A tracked carousel's zip: the slides it could not hold, each with why (`slide` is 0-based). Absent when none. */
  missing?: Array<{ slide: number; reason: string }>
}

/** Result of `download`: each file the id names, as a save link. */
export interface DownloadResult {
  files: DownloadFile[]
}

/** An avatar as returned by `listAvatars` (the list projection). */
export interface AvatarSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string
  /** The avatar's base image (profile photo); the default look for lip-sync. */
  imageUrl: string | null
  defaultVoiceId: string | null
  /** How the profile photo is cropped (a square crop value); null shows it centered. */
  imageCrop: CropValue | null
  isDefault: boolean
  status: string
}

/** Result of `listAvatars`: a page of the account's avatars. */
export interface AvatarListResult extends Paged {
  avatars: AvatarSummary[]
}

/** An outfit/look variation of an avatar. */
export interface AvatarLook {
  id: string
  name: string | null
  imageUrl: string | null
  lookType: string | null
  isDefault: boolean
  isFavorited: boolean
  isArchived: boolean
}

/** Full avatar detail as returned by `getAvatar`. */
export interface Avatar extends AvatarSummary {
  description: string | null
  age: string | null
  gender: string | null
  ethnicity: string | null
  niche: string[]
  createdAt: string | null
  looks: AvatarLook[]
  /** Reference images of the character: one entry per sheet image the avatar shows. */
  sheets: AvatarSheetImage[]
}

/** One sheet image an avatar shows. `sheetId` and `itemIndex` are what `updateAvatar`'s sheet ops take. */
export interface AvatarSheetImage {
  sheetId: string
  /** Which image of the sheet this is; a sheet can hold several. */
  itemIndex: number
  name: string | null
  /** The template that generated the sheet, or null for an image filed as a sheet. */
  sheetType: string | null
  imageUrl: string | null
  isArchived: boolean
}

/**
 * What `createAvatar` needs.
 *
 * `age` and `gender` are required because the generator writes the portrait prompt from this metadata;
 * without them it has nothing to describe. Everything else sharpens the result.
 */
export interface CreateAvatarRequest {
  /** A caller-minted id for the first look. */
  lookOutputId?: string
  /** At least 3 characters. */
  name: string
  age: string
  gender: string
  ethnicity?: string
  niche?: string[]
  /** Visual style hint for the prompt writer. Not stored on the avatar. */
  style?: string
  /** Free-text description of the character. The strongest single input. */
  description?: string
  /** An ElevenLabs voice id from `listVoices`, used as this avatar's default. */
  defaultVoiceId?: string
  /**
   * Photos of a REAL PERSON to anchor identity to, as URLs or previous output ids.
   *
   * ⚠️ These make the avatar a likeness of someone. Only supply photos of a person who has agreed to it.
   * With them the generator runs in edit mode against the identity-locked profile prompt; without them it
   * invents a character from the metadata.
   */
  referenceImageUrls?: string[]
}

/**
 * The result of `createAvatar`.
 *
 * ⚠️ THE AVATAR IS NOT READY YET. It lands at `status: 'processing'` with no image, and becomes usable
 * when its first look finishes generating, which is when its default look and profile photo are set.
 * Poll `getAvatar` until `status` is 'completed'.
 */
export interface CreateAvatarResult {
  avatar: Avatar
  status: string
  message: string
  /** What it cost: the first look, held now and charged when it finishes. */
  charge?: Charge
}

/** Fields `updateAvatar` can change, and where it moves among the caller's avatars. Omitted fields are left alone. */
export interface UpdateAvatarRequest extends Placement {
  /** At least 3 characters. */
  name?: string
  /** What the avatar is, in words. An empty string clears it. */
  description?: string
  /**
   * An existing look OF THIS AVATAR, from `getAvatar().looks`. Also becomes the avatar's profile photo,
   * because the two are one fact and setting them apart is how they drift.
   */
  defaultLookId?: string
  /** An ElevenLabs voice id, or null to clear it. */
  defaultVoiceId?: string | null
  /** How the profile photo is cropped: a square crop value, or null to center it. A new profile photo without a crop is centered. */
  imageCrop?: CropValue | null
  /**
   * Look and sheet changes to apply in the same call, in order.
   *
   * ⚠️ NOT A TRANSACTION. Ops run before the field updates so `add_look` can create the look that
   * `defaultLookId` then points at, but a failure part-way leaves the earlier ops applied. The result's
   * `applied` array says which ran.
   */
  ops?: AvatarOp[]
}

/** A look or sheet change applied through `updateAvatar`. */
export type AvatarOp =
  | {
      op: 'add_look'
      /** Images you already own, as URLs. An image this account does not own is skipped, not an error. */
      imageUrls: string[]
    }
  | {
      op: 'add_sheet'
      /** Images you already own, as URLs. An image this account does not own is skipped, not an error. */
      imageUrls: string[]
    }
  /** Takes the look off the avatar. The image stays in the library. */
  | { op: 'remove_look'; lookId: string }
  /** Takes a sheet off the avatar, or one image of it when `itemIndex` is given. The image stays in the library. */
  | { op: 'remove_sheet'; sheetId: string; itemIndex?: number }
  /** Turns the look into one of the avatar's sheets. */
  | { op: 'move'; lookId: string }
  /** Turns a sheet image into one of the avatar's looks. `itemIndex` is required when the avatar shows several images of the sheet. */
  | { op: 'move'; sheetId: string; itemIndex?: number }

/** What `updateAvatar` returns: the avatar, plus a per-op record when `ops` were supplied. */
export interface UpdateAvatarResult {
  avatar: Avatar
  applied?: Array<Record<string, unknown>>
}

/** What `addAvatarLooks` returns. */
export interface AddAvatarLooksResult {
  /** The look rows created, in submission order. */
  looks: Array<Record<string, unknown>>
  /**
   * How many images were skipped because they are not this account's.
   *
   * ⚠️ CHECK THIS. Resolution is owner-scoped, so an unresolvable url is silently dropped rather than
   * failing the call; a non-zero count means you asked for more looks than you got.
   */
  skipped: number
}

/** One image attached as a sheet, as `addAvatarSheets` answers it. */
export interface AddedAvatarSheet {
  /** Position of the image in the request. */
  inputIndex: number
  /** The sheet's one id. */
  sheetId: string
  /** The slot of the sheet the avatar now shows. */
  itemIndex: number
  /** False when the image was already a slot of one of your sheets and was linked rather than made. */
  created: boolean
  /** The sheet as the sheets list returns it. */
  row: Record<string, unknown>
}

/** What `addAvatarSheets` returns. */
export interface AddAvatarSheetsResult {
  /** One entry per attached image, in request order. */
  sheets: AddedAvatarSheet[]
  /** Request positions that were not attached because the image is not this account's. CHECK THIS. */
  skipped: number[]
}

/** A language a voice is verified to speak, with its own preview. */
export interface VoiceLanguage {
  language: string
  locale: string | null
  accent: string | null
  previewUrl: string | null
}

/** A voice as returned by `listVoices` (the list projection). */
export interface VoiceSummary {
  voiceId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string | null
  provider: string | null
  /** `premade`, `library`, `clone`, `professionalClone` or `designed`. */
  source: string
  /** A saved voice's source, or a library voice's tier (`professional`, `highQuality`, `famous`). */
  category: string
  /** Whether the account has saved it. */
  saved: boolean
  isFavorited: boolean
  previewUrl: string | null
  language: string | null
  accent: string | null
  gender: string | null
  age: string | null
  useCase: string | null
  description: string | null
  lastUsedAt: string | null
  createdAt: string | null
  fineTunedModels: string[]
  verifiedLanguages: VoiceLanguage[]
  /** Multiplies the price of a generation with this voice; null at the normal rate. */
  rateMultiplier: number | null
  noticePeriodDays: number | null
  freeUsersAllowed: boolean
}

/** Full voice detail as returned by `getVoice`. */
export interface Voice extends VoiceSummary {
  /** The delivery dials a generation with this voice uses when it names none. */
  settings: Record<string, number | boolean> | null
  /** True, or why the serving ElevenLabs account cannot speak with it. */
  usable: true | string
}

/** Options for `listVoices`. */
export interface ListVoicesOptions extends PageOptions {
  /** `saved` (default): the account's voices. `library`: the ElevenLabs Voice Library. */
  scope?: 'saved' | 'library'
  search?: string
  language?: string[]
  accent?: string[]
  gender?: string[]
  age?: string[]
  useCase?: string[]
  category?: string[]
  /** When true, return only favorited voices (scope saved). */
  favorited?: boolean
  locale?: string
  descriptive?: string[]
  featured?: boolean
  sort?: 'lastUsedAt' | 'name' | 'createdAt' | 'trending' | 'clonedByCount' | 'usage1y'
  order?: 'asc' | 'desc'
}

/** Result of `listVoices`: a page of voices. */
export interface VoiceListResult extends Paged {
  voices: VoiceSummary[]
  /** Scope library: how many voices match, when ElevenLabs can say. */
  total?: number | null
}

/** A brand kit as returned by `listBrandKits` (the list projection). */
export interface BrandKitSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string
  isDefault: boolean
  isActive: boolean
  isFavorited: boolean
  isArchived: boolean
  createdAt: string | null
}

/** Options for `listBrandKits`. */
export interface ListBrandKitsOptions extends PageOptions {
  /** When true, return only favorited brand kits. */
  favorited?: boolean
  /** When true, return only archived brand kits (default excludes archived). */
  archived?: boolean
}

/** Result of `listBrandKits`: a page of the account's brand kits, default first. */
export interface BrandKitListResult extends Paged {
  brandKits: BrandKitSummary[]
  /** On the first page: every font the account uploaded, whichever kit uses it. */
  uploadedFonts?: UploadedFont[]
}

/** A brand/inspiration account linked to a brand kit. */
export interface BrandKitAccount {
  /** The tracked-account id; feeds getInspirationAccount / getBrandAccountPerformance. */
  id: string | null
  platform: string | null
  name: string | null
  handle: string | null
  avatarUrl: string | null
  followerCount: number | null
  /** 'brand' or 'inspiration'. */
  accountType: string | null
}

/**
 * One section of a brand kit: a free-form Markdown document (brand-kit-foundation-v1, Revision 7). Every kit starts
 * with eight: about, audience, offer and content_strategy (tab `overview`), voice_and_tone, writing_style and
 * speaking_style (tab `voice`), and design_guidelines (tab `visual`). The user may rename them and add their own.
 */
export interface BrandKitSection {
  id: string
  /** Stable and never renamed: address a section by key. A starter section's key is its role; an added one is `custom_<id>`. */
  key: string
  /** What a starter section MEANS, the same in every kit whatever the user renamed it to; null for one the user added. */
  role: string | null
  /** 'overview', 'voice' or 'visual'. */
  tab: string
  /** The display name. The user's to rename. */
  sectionName: string
  /** 'full' or 'half': how wide the section's card is on the brand page. */
  width: string
  /** Increments on every body change. Send it back as `expectedVersion` to write safely. */
  version: number
  /** The section's content, in Markdown. */
  body: string
  updatedAt: string | null
  /** Earlier versions, newest first. Present only on a filtered read that asked for `history`. */
  revisions?: BrandKitSectionRevision[]
}

/** One entry of a section's history. */
export interface BrandKitSectionRevision {
  version: number
  body: string
  /** Who wrote it: 'user', 'agent', 'api', 'extraction' or 'migration'. */
  bodySource: string
  createdAt: string
}

/** A section in the summary: everything but the body, plus its length and its own headings. */
export interface BrandKitSummarySection extends Omit<BrandKitSection, 'body' | 'revisions'> {
  charCount: number
  /** The section's own `##` headings, in order: what it covers, without loading it. */
  outline: string[]
}

/** Every section of a kit without bodies. The cheap first read: decide what to load, then load just that. */
export interface BrandKitSummaryRead {
  suggestions: BrandKitSuggestion[]
  id: string
  name: string
  sections: BrandKitSummarySection[]
}

/** What a filtered `getBrandKit` returns: the kit's id and name, and just the sections asked for, with bodies. */
export interface BrandKitSectionsRead {
  suggestions: BrandKitSuggestion[]
  id: string
  name: string
  sections: BrandKitSection[]
}

/** Scopes a section read. Each is a list; the filters combine with AND. */
export interface BrandKitSectionFilter {
  /** Section keys. */
  keys?: string[]
  /** Starter roles, e.g. 'voice_and_tone'. */
  roles?: string[]
  /** 'overview', 'voice' or 'visual'. */
  tabs?: string[]
}

/**
 * One section write in `updateBrandKit({ sections })`. Name only the sections you are changing.
 *
 * With a `key`, it edits that section: a new `body`, `revertTo` an earlier version (which lands as a NEW version),
 * a new `sectionName`, or a new `width`. Without a key, it ADDS a section of your own, and `sectionName` and `tab`
 * are required. To remove a section, archive it (`archive` with assetType `brand_kit_section`).
 *
 * A placement (`afterId`, `beforeId`, `position`) moves the section within its tab; its neighbors are section ids.
 */
export interface BrandKitSectionWrite extends Placement {
  key?: string
  sectionName?: string
  tab?: string
  /** Markdown. Replaces the section's whole body. */
  body?: string
  width?: 'full' | 'half'
  /**
   * The `version` you read. If the section changed since, the WHOLE write is refused with a `ConflictError` whose
   * `conflicts` lists each stale section's current `{ key, version, body }`, and nothing is written.
   */
  expectedVersion?: number
  /** Restore this earlier version's body, as a new version. Not combined with `body`. */
  revertTo?: number
}

/** A knowledge-base item (body truncated to a preview), as embedded in `getBrandKit`. */
export interface BrandKitKnowledge {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This knowledge item in the app. */
  appUrl: string
  title: string | null
  sourceType: string | null
  sourceUrl: string | null
  contentPreview: string | null
  /** `pending`, `processing`, `ready` (searchable) or `failed`. Search reads only ready items. */
  status: 'pending' | 'processing' | 'ready' | 'failed'
}

/** A knowledge-base item in the dedicated list/get surface (metadata). */
export interface BrandKnowledgeItem {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  title: string | null
  sourceType: string | null
  sourceUrl: string | null
  createdAt: string | null
  updatedAt: string | null
  /** `pending`, `processing`, `ready` (searchable) or `failed`. Search reads only ready items. */
  status: 'pending' | 'processing' | 'ready' | 'failed'
  /** Plain words for the person when `status` is `failed`: what happened, then what to do. */
  failureReason: string | null
  /** How far an unsettled item is: pages read, a recording being transcribed, then parts made searchable. Absent when unknown or settled. */
  progress?: { unit: 'pages' | 'parts' | 'transcript'; done: number; total: number }
  /** What processing the item cost: the hold while it works, the charge once ready, released when failed. Absent for a free item. */
  charge?: Charge
}

/** A knowledge item with its stored body (a capped anchor; use search for depth). */
export interface BrandKnowledgeDetail extends BrandKnowledgeItem {
  content: string | null
}

/** Result of `listBrandKnowledge`: a page of items, how many there are in all, and the next page's cursor. */
export interface BrandKnowledgeListResult extends Paged {
  items: BrandKnowledgeItem[]
  total: number
}

/** One ranked chunk match from `searchBrandKnowledge`. */
export interface BrandKnowledgeMatch {
  /** The parent item id (fetch the whole item with getBrandKnowledge). */
  knowledgeId: string | null
  title: string | null
  /** The matching chunk content. */
  content: string
  similarity: number
  sourceUrl: string | null
  chunkIndex: number | null
}

/** How a knowledge item is ingested. */
export type BrandKnowledgeSourceType = (typeof KNOWLEDGE_SOURCE_TYPES)[number]

/** Input for `addBrandKnowledge`. */
export interface AddBrandKnowledgeInput {
  sourceType: BrandKnowledgeSourceType
  /** text source: the note body. */
  text?: string
  /** url / youtube source: the link. */
  url?: string
  /** file source: the library file to add, by the outputId `createUpload` answered (or the id of any file already in the library). */
  outputId?: string
  /** file source: base64-encoded file bytes (small files only). */
  fileData?: string
  /** file source: a hosted URL the server fetches (use this OR fileData; needed for large files and video/audio). */
  fileUrl?: string
  /** file source: the file extension (no dot), e.g. "pdf". Inferred from fileUrl when omitted. */
  fileExt?: string
  /** Optional explicit title (else derived from the content). */
  title?: string
}

/** Options for `searchBrandKnowledge`. */
export interface SearchBrandKnowledgeOptions {
  /** Max matches to return (1-50, default 8). */
  limit?: number
  /** Minimum cosine similarity (0-1, default 0.45). */
  threshold?: number
}

export interface BrandKitSuggestion {
  id: string
  target: (typeof import('./contract.generated.js').BRAND_KIT_SUGGESTION_TARGETS)[number]
  sectionId: string | null
  proposed: unknown
  current: unknown
  currentVersion?: number
  createdAt: string
}

/** Full brand kit as returned by `getBrandKit` (the whole document). */
export interface BrandKit extends BrandKitSummary {
  import?: BrandImportOutcome
  suggestions: BrandKitSuggestion[]
  /** The brand's websites, in order. The first is the primary site, where logos, colors and fonts come from. */
  websiteUrls: string[]
  /**
   * Where VISUAL extraction (logos from every website, colors and fonts from the primary) has got to: 'idle', 'extracting',
   * 'reviewing', 'complete', 'failed'. Poll it after `createBrandKit({ extract: true })` or `extractBrandKit`.
   */
  extractionStatus?: string | null
  /**
   * Where the ANALYSIS has got to: the job that reads every website and the kit's own YouTube and Instagram posts
   * and fills empty sections or proposes revisions to filled sections. 'queued' includes waiting for new accounts' posts and transcripts; null means
   * the kit has never been analyzed. Poll it alongside `extractionStatus`.
   */
  analysisStatus?: 'queued' | 'running' | 'done' | 'failed' | null
  /** The user-facing reason the last extraction failed, when it did. */
  extractionError?: string | null
  sourceType: string | null
  /** The kit's logos, in the kit's order. */
  logos: BrandKitLogo[]
  brandColors: BrandColor[]
  /** The kit's fonts; null when none is set. */
  typography: BrandTypography | null
  /** On a read of the whole kit: the uploaded fonts its typography names. Every one of the account's is on `listBrandKits`. */
  uploadedFonts?: UploadedFont[]
  socialAccounts: BrandKitSocialAccount[]
  /** The kit's other brand media, in the kit's order. */
  assets: BrandKitAsset[]
  sections: BrandKitSection[]
  brandAccounts: BrandKitAccount[]
  inspirationAccounts: BrandKitAccount[]
  knowledge: BrandKitKnowledge[]
  /**
   * What the last import left alone when it linked accounts: those already tracked as the other kind, kept as they
   * were. Null when it left none.
   */
  accountsLinkReport: BrandKitAccountsLinkReport | null
  /**
   * Only on the answer to a create or an import that linked accounts: the accounts it asked for that were already
   * tracked as the other kind. They were left as they were and are not linked to this kit.
   */
  accountsKept?: BrandKitKeptAccount[]
}

/** The accounts a brand kit import kept as they were because they were already tracked as the other kind. */
export interface BrandKitAccountsLinkReport {
  kept: BrandKitKeptAccount[]
}

/** One account a create or import left as it was, because it was already tracked as the other kind. */
export interface BrandKitKeptAccount {
  trackedAccountId: string
  platform: string
  handleOrUrl?: string
  /** The kind the account is already tracked as. */
  keptAs: (typeof TRACKED_ACCOUNT_TYPES)[number]
}

/** How a logo is laid out, and the colors it is drawn in. */
export type LogoLayout = (typeof LOGO_LAYOUTS)[number]
export type LogoColorMode = (typeof LOGO_COLOR_MODES)[number]

/** A kit's logo, as a full read carries it. Its place among the others is the list's order. */
export interface BrandKitLogo {
  id?: string
  url: string
  name?: string
  /** The kit's cover: exactly one logo is primary. */
  isPrimary: boolean
  /** The logo chosen for compact places (the kit's header, tiles); at most one per kit. */
  isDisplay?: boolean
  /** @deprecated Use `layout` and `colorMode`. */
  type?: 'full' | 'icon' | 'wordmark'
  layout?: LogoLayout
  colorMode?: LogoColorMode
  width?: number
  height?: number
  aspectRatio?: string
  isFavorited?: boolean
  /** Where the artwork sits inside the file, in file pixels, when the file has empty margins. Read only. */
  contentBox?: { x: number; y: number; width: number; height: number; fileWidth: number; fileHeight: number }
}

/** A kit's other brand media, as a full read carries it. */
export interface BrandKitAsset {
  id?: string
  /** The stored file's short id; absent for an asset with no stored file (an outside url). */
  shortId?: string
  url: string
  name?: string
  type?: string
  width?: number
  height?: number
  aspectRatio?: string
  /** A video's poster frame. */
  thumbnailUrl?: string
  isFavorited?: boolean
}

/** A social account the kit names. */
export interface BrandKitSocialAccount {
  platform: string
  handle?: string
  url?: string
  accountId?: string
  accountName?: string
  /** The account's current picture. */
  avatarUrl?: string
  followerCount?: number
}

/**
 * A logo as written: its media by `url`, or by `outputId` to bring in something not in the kit yet (the server copies
 * its bytes into the kit's storage). One of the two is required.
 */
export interface BrandKitLogoInput {
  url?: string
  outputId?: string
  name?: string
  isPrimary?: boolean
  isDisplay?: boolean
  layout?: LogoLayout
  colorMode?: LogoColorMode
  width?: number
  height?: number
  aspectRatio?: string
}

/** An asset as written, by `url` or `outputId` as a logo is. */
export interface BrandKitAssetInput {
  url?: string
  outputId?: string
  name?: string
  type?: string
  width?: number
  height?: number
  aspectRatio?: string
}

/** The roles a palette names. A color without one is an extra swatch. */
export type BrandColorRole = 'primary' | 'secondary' | 'tertiary' | 'accent'

/** One palette color. `hex` is six-digit `#RRGGBB`; the server stores it uppercase. */
export interface BrandColor {
  hex: string
  name?: string
  role?: BrandColorRole
}

/** A kit's fonts, by family name. A field that is not set is absent. */
export interface BrandTypography {
  titleFont?: string
  bodyFont?: string
  /** 100 to 900. */
  titleWeight?: number
  bodyWeight?: number
  otherFonts?: string[]
  /** Fonts the site or a caller asked for that we do not have, until one is chosen. */
  fontsToReview?: BrandFontToReview[]
}

/** A role holding a similar font in place of one we do not have. */
export interface BrandFontToReview {
  role: 'title' | 'body'
  original: string
  /** Three similar families, the one the kit holds first. */
  similar: string[]
}

/** Identity fields writable via `updateBrandKit` (allow-listed server-side). */
export interface UpdateBrandKitInput {
  resolveSuggestions?: ToolInput<'update_brand_kit'>['resolveSuggestions']
  /** Archive the kit. Not combined with any other field. */
  archive?: true
  name?: string
  /** The brand's websites, primary first. REPLACES the list; `[]` clears it. Stored only: pass `extract` to import. */
  websiteUrls?: string[]
  /** The palette. REPLACES the list: send every color, `[]` to clear. Each role is held by at most one color. */
  brandColors?: BrandColor[]
  /**
   * The fonts. MERGES: a font left out keeps its value, `null` or `''` clears that font, and `typography: null`
   * clears both, so setting the title font alone keeps the body font.
   */
  typography?: {
    titleFont?: string | null
    bodyFont?: string | null
    titleWeight?: number | null
    bodyWeight?: number | null
    otherFonts?: string[] | null
  } | null
  /**
   * Brand media. A patch REPLACES the list, so pass the whole set; `[]` clears it. These are reconciled into
   * `brand_kit_assets` rather than written as columns, which is why they are not simple fields.
   *
   * An entry names its media by `url`, OR by `outputId` to bring in something not in the kit yet: a
   * generation token (`"<id>"`, or `"<id>-2"` for variation 2 of a batch) whose bytes the server COPIES into
   * the kit's own storage. Copied rather than referenced, so trashing the generation later cannot empty the
   * kit. An `outputId` entry is not idempotent (it means "bring this in"), which does not bite in the
   * read-modify-write flow this contract implies, because reads hand back stored urls.
   *
   * Logos also carry `name`, `isPrimary`, `isDisplay`, `layout` and `colorMode`. Exactly one logo ends up primary: it
   * is the kit's cover, so if a list names none, the first wins. The list's order is the kit's order.
   */
  logos?: BrandKitLogoInput[]
  assets?: BrandKitAssetInput[]
  /** Moves of single logos and assets, applied in order, without resending a list. Not for a list this patch sends. */
  moveItems?: ToolInput<'update_brand_kit'>['moveItems']
  /**
   * Section content: the sections you name, and only those. ALL OR NOTHING and written before anything else in the
   * patch, so a stale `expectedVersion` refuses the whole patch. Read the keys and versions with
   * `getBrandKit(id, { detail: 'summary' })` or a filtered read.
   */
  sections?: BrandKitSectionWrite[]
  /**
   * Only `true` is meaningful: it makes this the default kit and un-defaults every other one. Passing `false`
   * would leave the account with no default at all, which the brand switcher cannot resolve, so to MOVE the
   * default you name the kit that should hold it.
   */
  isDefault?: boolean
  /**
   * Linked tracked accounts, declarative: pass the whole set and what is absent is unlinked. Undefined leaves
   * a list untouched, `[]` clears it.
   *
   * The two lists mean opposite things and stay separate: `brandAccounts` are the brand's own profiles, linked to this
   * kit as its brand side, `inspirationAccounts` are competitors and creators they watch.
   *
   * An entry is either a tracked account by any reference (id, short id, profile link, handle, platform id), or `{ platform?, handleOrUrl }` to ADD a profile that
   * is not tracked yet. Adding one is what STARTS ingestion: it sets the account pending, and the dispatcher
   * drains pending accounts every 5 minutes. A full profile url carries its own platform, so `platform` is
   * only needed for a bare handle.
   */
  brandAccounts?: BrandKitAccountInput[]
  inspirationAccounts?: BrandKitAccountInput[]
  /**
   * Refresh sources after applying this patch: colors and fonts from the primary website, logos and analysis from every website
   * and the kit's own readable accounts. Empty fields fill, differing filled fields become suggestions, and logos append.
   * Returns immediately; an active run returns 409.
   */
  extract?: boolean
}

/** Fields accepted when creating a brand kit. */
/** A new kit. It cannot be made the default in the same call: `isDefault` is for `updateBrandKit`. */
export interface CreateBrandKitInput extends Omit<UpdateBrandKitInput, 'isDefault' | 'resolveSuggestions' | 'moveItems'> {
  /** Optional when a website or a social profile is given: it then defaults to the first site's hostname or the @handle. */
  name?: string
  /** Caller-minted id, so a create can be made idempotent. Must be a UUID. */
  id?: string
  /** Free-text provenance ('manual', 'wizard', 'mcp', ...). Defaults to 'manual'. */
  sourceType?: string
  /**
   * Import the kit right away from its websites and its own YouTube and Instagram accounts. Returns at once; poll
   * `extractionStatus` and `analysisStatus`.
   */
  extract?: boolean
}

/** What happened to one queued job. `deduped` means an identical job was already running, not a failure. */
export type JobEnqueueOutcome =
  | { status: 'enqueued'; msgId: number }
  | { status: 'deduped' }
  | { status: 'unconfigured' }

/**
 * What an import started. `extract` is null when the kit has no website; `synthesis` is null when it has nothing to
 * analyze (no website, no own YouTube or Instagram account). `error` is set when the kit was created but its import
 * could not be queued; retry with `extractBrandKit`.
 */
export interface BrandImportOutcome {
  extract: JobEnqueueOutcome | null
  synthesis: JobEnqueueOutcome | null
  error?: string
}

/** An account to link: an existing tracked-account id, or a profile to ADD by handle or url. */
export type BrandKitAccountInput = string | { platform?: string; handleOrUrl: string }

/** A media item's type. A transcript is not a library file, so a listing refuses it (read it with `getTranscript`). */
export type MediaType = 'image' | 'video' | 'audio' | 'doc' | 'other' | 'transcript'

/** The types a media listing filters by. */
export { MEDIA_LIST_TYPES }
export type MediaListType = (typeof MEDIA_LIST_TYPES)[number]

/**
 * The parts a media listing reads: every library file (`all`, the default), or one partition of them: `creations`
 * (studio generations), `uploads` (files the user uploaded), `exports` (renders of their projects); or `stock`, the
 * stock catalog, which is not the account's files and is never part of `all`. Each listed item names where it is, in
 * its `source`.
 */
export { MEDIA_LIST_SOURCES }
export type MediaListSource = (typeof MEDIA_LIST_SOURCES)[number]

/** The parts of the stock catalog a stock read names, in its `collection`. */
export const MEDIA_STOCK_COLLECTIONS = STOCK_COLLECTIONS
export type MediaStockCollection = (typeof MEDIA_STOCK_COLLECTIONS)[number]

/** The shapes a stock photo or video read can be narrowed to, in its `orientation`. */
export const MEDIA_STOCK_ORIENTATIONS = STOCK_ORIENTATIONS
export type MediaStockOrientation = (typeof MEDIA_STOCK_ORIENTATIONS)[number]

/** The license a stock item is used under; `attribution` is the credit to show where credit is required. */
export interface MediaStockLicense {
  clearedForEndUsers: boolean
  requiresCredit: boolean
  attribution?: string
}

/**
 * Where a media item lives: a listing's partitions, and for a single read `stock` (stock media the user has used)
 * and `files` (any stored file the library shows). A get without a source finds the item in whichever library holds
 * it.
 */
export type MediaSource = MediaListSource | 'stock' | 'files'

/** One variation (output) of a studio generation. */
export interface MediaVariation {
  /** This output's media reference (`a1B2c3D4-2`): pass it anywhere one output is wanted. */
  mediaId: string
  url: string | null
  status: string
  isFavorited: boolean
  isArchived: boolean
  /**
   * MEASURED PIXEL GEOMETRY of this slot's image. `content` is the ARTWORK's bounds within the file (its
   * alpha bounds), so a padded logo can be placed and aligned by what is VISIBLE rather than by its file
   * rectangle. Absent until the asset has been measured. The same field appears on a media-batch item, so
   * the CLI and the MCP report identical facts.
   */
  geometry?: {
    width: number
    height: number
    content?: { x: number; y: number; width: number; height: number }
  }
  /**
   * The recorded facts of an audio file, on an audio item's variations only. Each field is present only when known.
   * Read it with `describeAudioFacts`.
   */
  audio?: AudioFacts
}

/**
 * What the library recorded about one audio file. `mimeType` is the container (for example `audio/mpeg`), not the
 * codec. `derivedBitrateKbps` is DERIVED: size x 8 / duration / 1000, the file's mean rate including container
 * overhead, not the encoder's setting. It is present only when both the size and a positive duration are known.
 * `codec`, `sampleRate` (Hz) and `channels` are the stream facts the file states, recorded when the file is registered
 * or the next time it is measured; absent until then, which means unknown, never zero.
 */
export interface AudioFacts {
  sizeBytes?: number
  mimeType?: string
  durationSeconds?: number
  derivedBitrateKbps?: number
  codec?: string
  sampleRate?: number
  channels?: number
}

/** What a generation is: 'creation' (the default), 'sheet' (a reference sheet) or 'look'. An item's `origin`, and the `origin` filter of `listMedia`. */
export type MediaOrigin = 'creation' | 'sheet' | 'look'

/**
 * One atomic library asset as returned by `listMedia`. The grain is a VARIATION (an individual media file),
 * not a whole generation: a studio generation with N variations lists as N items sharing one `id`, each with
 * its own `mediaId`.
 */
/** Where a file that is not in the cloud is, and whether it can be read there now. */
export interface ComputerFile {
  /**
   * `available`: it can be read there. `drive_offline`: its drive is not connected. `missing`: it was moved, deleted or
   * changed; importing it from its new path reconnects the item. `needs_access`: the app may not read it yet. `offline`:
   * the computer has not answered lately, so the state is not known.
   */
  state: 'available' | 'drive_offline' | 'missing' | 'needs_access' | 'offline'
  computer: string | null
  drive: string | null
}

export interface MediaSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Absent for a stock item, which has no page of its own until it is used. */
  appUrl?: string
  /** What the file is: image, video or audio. Null for a file that is none of them (a document) or whose type is not known. */
  kind: MediaKind | null
  model: string | null
  prompt: string | null
  /** A library file's status; null for a stock item, which no generation made. */
  status: string | null
  createdAt: string | null
  /**
   * THE reference to this item, and the one to pass back anywhere: the short id, plus `-<n>` for output n of a
   * generation with several (`a1B2c3D4-2`). Nothing takes or prints a 0-based slot.
   */
  mediaId: string
  /** This variation's resolved URL (null only in a detail view whose slots have no media yet). */
  url: string | null
  /** Only for a file that stays on a person's computer, whose `url` is null. */
  onComputer?: ComputerFile
  /** Total variations in the parent generation this variation belongs to (1 for uploads); null for a stock item. */
  generationSize: number | null
  /** Whether THIS variation is favorited (studio per-slot; uploads are go-forward, false); null for a stock item in a list. */
  isFavorited: boolean | null
  /** For a creation, what the generation is: 'creation' (default), 'sheet' (a reference sheet) or 'look'. Null for anything a generation did not make (an upload, an export, stock). */
  origin: MediaOrigin | null
  /** Sheet type when origin is 'sheet' (character, weapon, location, etc.); else null. */
  sheetType: string | null
  /** Which part of the library this item is in; self-describing. */
  source: MediaSource
  /**
   * What the item is called, on every item: a library file's display name (null when it has none), a stock item's
   * description, then its credit line, then its provider label. Never a storage address.
   */
  name: string | null
  /** The file's name, which a download saves under: one a person gave, or one made for a creation. */
  fileName: string | null
  /** What a person or an agent said this file is, set with `updateMedia`; null when nothing was said, and always null for a generation or a stock item. */
  description: string | null
  /** The account's tags on the item, by name. */
  tags: string[]
  /** The file's size in bytes, as the library shows it and the storage meter counts it; listings only. */
  sizeBytes?: number
  /** Duration in seconds for a single-file item (uploads video/audio); null otherwise. */
  durationSeconds: number | null
  /**
   * The asset this item's file belongs to: the same id `getProject` reports as a clip's `source.assetId`, so a clip can be
   * matched to the library item it was cut from, and `getMedia` / `getMediaBatch` accept it as a `mediaId`. Null when
   * the file is not one of our registered objects; absent from a server that predates it.
   */
  assetId?: string | null
  /**
   * The smallest copy the library keeps of this image, for drawing it small; null when it keeps none. Present only
   * when the listing was asked for small copies (`smallCopies`). Never a substitute for `url` when the file itself is
   * wanted: to download, deliver or show it large.
   */
  smallUrl?: string | null
  /** Stock only: the part of the stock catalog the item came from. */
  collection?: MediaStockCollection
  /** Stock only: the source id and the label a person reads. */
  provider?: string
  providerLabel?: string
  /** Stock only: the credited person or account, their page, and the item's page at the provider. */
  creator?: string | null
  creatorUrl?: string | null
  sourcePageUrl?: string | null
  /** Stock only: the license it is used under; null for an item cached before licenses were kept. */
  license?: MediaStockLicense | null
  /** Stock only: a small rendition for showing many at once. */
  previewUrl?: string | null
  /** Stock only: pixel size as the provider reports it. */
  width?: number | null
  height?: number | null
}

/**
 * One input a generation was made FROM: what Studio lists under "References" for it, read by the same rule. Pass
 * `url` back as a reference to make another like it.
 */
export interface GenerationReference {
  /** What the input was to the generation, in the app's words: "Reference 1", "Start frame", "Audio", an element's name. */
  label: string
  type: (typeof MEDIA_KINDS)[number]
  /** Its role (`reference`, `subject`, `first_frame`, `last_frame`, `motion`, `audio`, ...); null on an older row. */
  role: string | null
  /** The file, as a url you can fetch. */
  url: string
}

/** Full studio output detail as returned by `getMedia`. */
export interface MediaItem extends MediaSummary {
  script: string | null
  aspectRatio: string | null
  resolution: string | null
  duration: number | null
  /** What it cost, for a studio output; null for anything that was not charged as a generation (an upload). */
  charge: Charge | null
  /** The generation's outputs, or only the one a `-<n>` reference named; each carries its own `mediaId`. */
  variations: MediaVariation[]
  /** Output-level representative still (video poster / optimized image preview), or null. */
  thumbnailUrl: string | null
  /** What it was made FROM (its input references). Present on a creation; absent on an upload, stock, or an older server. */
  references?: GenerationReference[]
}

/**
 * ZOOM: a rectangle in an image's own pixels to cut from the original and return at the detail it has, never
 * enlarged. Clamped to the file, so "the right half" needs no exact size. A clip's frames, and a region of them, are
 * seen with `view`.
 */
export interface MediaRegion {
  x: number
  y: number
  width: number
  height: number
}

/**
 * What `updateMedia` changes on a stored file: its name, its description, or both. A field left out is left alone;
 * an empty `description` clears it. At least one is required.
 */
export interface UpdateMediaInput {
  /** The name the library shows and downloads save under. Any stored file, generated outputs included. */
  name?: string
  /** Free text about the file. An empty string clears it. */
  description?: string
  /** The item's whole set of media tags, by name; an empty list removes them all. Any media item can be tagged. */
  tags?: string[]
}

/** One requested item for `getMediaBatch`: a raw URL, or a media reference; either a region. */
export type MediaBatchItem = ({ url: string } | { mediaId: string }) & { region?: MediaRegion }

/**
 * One resolved item from `getMediaBatch`, uniform across the url and mediaId
 * paths. `url` is the single thing to fetch (the MCP turns it into an image
 * block); `ok` is false with an `error` when the item could not be resolved.
 */
export interface ResolvedMediaBatchItem {
  ok: boolean
  /** The account's tags on the item, by name. */
  tags: string[]
  /** What a person or an agent said this item is, with update_media. Null when nothing was said; the machine `summary` is separate. */
  description: string | null
  /** Where this item opens in the app. Absent for a url that is not one of the account's media items. */
  appUrl?: string
  /** The item's 8-character public id. Absent for a url that is not one of the account's media items. */
  shortId?: string
  /** Echo of the requested item, to correlate results with inputs. */
  input: MediaBatchItem
  /** The media itself (image master, or video master). */
  url: string | null
  /** Only for a file that stays on a person's computer, whose `url` is null. */
  onComputer?: ComputerFile
  /**
   * The still image to view for this item: the image itself for images, the
   * poster still for a video's primary variation, null when no still is available
   * (audio, transcript, non-primary video variation, raw video url). The MCP turns
   * this into an image block; SDK/CLI just surface the URL.
   */
  imageUrl: string | null
  /**
   * The same picture as `imageUrl` as its small pre-generated `preview.webp` derivative, when one exists.
   *
   * ⭐⭐⭐ **FETCH THIS BEFORE `imageUrl`, AND NEVER COMPUTE IT.** A master is routinely two to three
   * megabytes, which no inline-image budget can admit against a 1 MB host result ceiling, so reading the
   * master is how an agent ends up with no vision at all. Deriving the path yourself does not work either:
   * these are capability URLs whose token names ONE object, so a rewritten path is refused with 403. The
   * server mints this against a derivative it has confirmed exists.
   *
   * Null when no derivative has been written, in which case `imageUrl` is the only answer.
   */
  previewUrl: string | null
  /**
   * The same picture at 512px, for a caller inlining bytes under a token ceiling.
   *
   * ⭐ PREFER THIS OVER `previewUrl` WHEN YOU ARE ATTACHING BYTES. A 1600px preview encodes to roughly
   * 500 KB against a ~900 KB allowance for an entire tool result, so exactly one fits and everything
   * after it is dropped. Measured on a real four-variation generation: the model saw one of four pictures
   * the person could see.
   *
   * ⚠️ Null for anything generated before the vision pipeline shipped. Fall back to `previewUrl`.
   */
  visionUrl: string | null
  /**
   * Which library this item came from: `creations`, `uploads` or `stock`. Null when nothing maps.
   *
   * ⭐ Resolved from the storage spine, so a raw `{ url }` item carries it too. A consumer needs it to decide
   * whether "generate this again" is a sensible offer: only a creation was ever generated.
   */
  source: (typeof FOLDER_QUERY_SOURCES)[number] | null
  /**
   * The model's DISPLAY NAME and brand marks, resolved from the registry.
   *
   * ⛔ `model` below is a RAW ID. Never render it as a label: `gpt-image-2.5-flare` reads enough like one
   * that substituting it turns a lookup failure into a cosmetic bug nobody can diagnose, which is exactly
   * how the generation chip came to flicker between kebab case and title case.
   *
   * ⭐ Null means RENDER NO CHIP. An upload, a browser-side operation with no registry row, and any
   * sentinel the resolver has not been taught all land here; a missing chip is visibly missing where a
   * wrong one is not.
   */
  modelName: string | null
  modelBrandColor: string | null
  modelIconKey: string | null
  /** What the file is: image, video or audio. Null for a file that is none of them or whose type is not known. */
  kind: MediaKind | null
  model: string | null
  prompt: string | null
  /**
   * The reference of exactly what this item shows: the output's full `<id>-<n>` when its generation has several,
   * so sending it back names the same output. A bare id for a generation resolves to its primary output, named
   * here in full. Null for a url that is not one of the account's items.
   */
  mediaId: string | null
  /** The references of the generation's other outputs, when a bare id resolved to its primary. */
  otherMediaIds: string[]
  /** What the generation was made FROM (its input references), when the item is a creation. */
  references?: GenerationReference[]
  /**
   * MEASURED PIXEL GEOMETRY from the storage spine. Absent for an asset that is not ours or not yet measured.
   *
   * `content` is the ARTWORK's bounds within the file (its alpha bounds). For a padded logo these differ
   * sharply from the file rectangle, and using the file rectangle is what makes a placed logo look wrong:
   * the true aspect is the artwork's, and aligning the file edge leaves a visible gap the width of the
   * transparent margin. This is the same measurement the editor's selection, snapping and align-to-page use.
   */
  geometry?: {
    width: number
    height: number
    /** Alpha bounds in SOURCE pixels. Equals the full frame for an image with no transparent margin. */
    content?: { x: number; y: number; width: number; height: number }
  }
  /**
   * MEASURED LENGTH in seconds, for anything time-based: video, audio, and whatever comes later.
   *
   * Absent for an asset that is not ours or not yet measured. This was missing entirely for audio, which made
   * `editAudio` uncallable without downloading the file first, because it REQUIRES a `durationSeconds` to
   * price the job and no read returned one.
   */
  durationSeconds?: number
  /**
   * The recorded facts of an audio file, the same object `MediaVariation.audio` carries (size, container, duration and a
   * derived mean bitrate), each present only when known. Absent for anything but audio. Read it with `describeAudioFacts`.
   */
  audio?: AudioFacts
  /**
   * The asked-for `region`, cut from the original image: `dataUrl` is the crop (`data:image/webp;base64`).
   * `pixelsPerSourcePixel` is 1 at full detail, less when the region was too large to return whole: a source point x
   * lies at (x - region.x) * it.
   */
  crop?: { dataUrl?: string; width: number; height: number; region: MediaRegion; pixelsPerSourcePixel: number }
  /** Why the region could not be cut, when the item itself resolved. */
  cropError?: string
  error?: string
}

/** Result of `getMediaBatch`: one resolved entry per requested item, in order. */
export interface MediaBatchResult {
  items: ResolvedMediaBatchItem[]
}

/** Options for `listMedia`. */
export interface ListMediaOptions extends PageOptions, SortOptions<MediaSort> {
  /** Which media to read; every library file when omitted. `stock` reads the stock catalog and needs a `collection`. */
  source?: MediaListSource
  /** Stock only, and required with it. Which part of the stock catalog to read. */
  collection?: MediaStockCollection
  /** Stock only. Describe what to find. Omit it to read the collection's featured items. */
  query?: string
  /** Stock photos and videos only. Narrow the results to one shape. Omit it to read every shape. */
  orientation?: MediaStockOrientation
  /** One type, or several (sent comma-separated). */
  contentType?: MediaListType | MediaListType[]
  /** A listed file exists once its generation completed, so this takes only `completed`. */
  status?: 'completed'
  /** Creations only: what the generation is, the same word an item's `origin` says. */
  origin?: MediaOrigin
  /** When true, only favorited files that are not archived. */
  favorited?: boolean
  /** When true, only archived files. */
  archived?: boolean
  /** Only files carrying these media tags, by name: any of them, or all with `tagMatch`. Not for stock or computer. */
  tags?: string[]
  /** `any` (the default) or `all` of `tags`. */
  tagMatch?: TagMatch
  /** Computer only: the `ref` of a listed folder, to read what is inside it. With neither `folder` nor `path`, the folders the user shared with agents are listed. */
  folder?: string
  /** Computer only: a folder on the computer by path (`~` is the home folder), read after the app asks its person when nothing they allowed covers it. Never with `folder`. */
  path?: string
  /** Computer only: the computer's name, needed when more than one has the ContentHero app open. */
  computer?: string
  /** Give each image its `smallUrl`: the smallest copy the library keeps, for drawing it small. */
  smallCopies?: boolean
}

/** Result of `listMedia`: a page of the library's files, in the order asked for. */
export interface MediaListResult extends Paged {
  media: MediaSummary[]
  /** Source `computer` only: the entries of one folder level (`media` is then empty). */
  computerItems?: ComputerListItem[]
}

/** One entry of a computer listing: a folder or a file the user shared with agents. Its `ref` opens a folder (`folder`) or adds the entry (`localRef`). */
export interface ComputerListItem {
  name: string
  kind: 'folder' | 'file'
  mediaKind?: 'image' | 'video' | 'audio'
  sizeBytes?: number
  /** ISO 8601, UTC. */
  modifiedAt: string
  ref: string
}

/** Media kinds that semantic library search can return / filter by. */
export type MediaKind = (typeof MEDIA_KINDS)[number]

/** A scene within a video asset that matched a media search, with its own relevance. */
export interface SearchMediaScene {
  /** Scene start within the asset, in milliseconds. */
  startMs: number
  /** Scene end within the asset, in milliseconds. */
  endMs: number
  /** Cosine relevance of this scene to the query (0..1). */
  relevance: number
}

/** One asset (a single variation) returned by semantic library search. */
export interface SearchMediaResult {
  /** The asset's media reference: pass it to getMedia, favorite, a folder, anywhere one item is wanted. Null when it could not be named. */
  mediaId: string | null
  /** This asset in the app, when it could be named. */
  appUrl?: string
  kind: MediaKind | null
  /** A resolved, usable URL for the asset (a cached edit proxy for stock). */
  url: string | null
  /** The vision description of the asset. */
  summary: string | null
  /** What a person wrote about this item with update_media. */
  description?: string | null
  /** The account's tags on the item, by name. */
  tags: string[]
  /** The machine's words for the file. */
  keywords: string[]
  /** Best cosine relevance of this asset to the query (0..1). */
  relevance: number
  /** For videos, the specific scenes that matched, best first (empty for image/audio). */
  scenes: SearchMediaScene[]
  /**
   * The smallest copy the library keeps of this image, for drawing it small; null when it keeps none. Present only
   * when the listing was asked for small copies (`smallCopies`). Never a substitute for `url` when the file itself is
   * wanted: to download, deliver or show it large.
   */
  smallUrl?: string | null
}

/** Options for searchMedia. */
export interface SearchMediaOptions extends PageOptions {
  /** Restrict results to these media kinds. Omit to search all kinds. */
  kinds?: MediaKind[]
  /** Restrict results to media carrying these media tags, by name: any of them, or all with `tagMatch`. */
  tags?: string[]
  /** `any` (the default) or `all` of `tags`. */
  tagMatch?: TagMatch
  /** Give each image its `smallUrl`: the smallest copy the library keeps, for drawing it small. */
  smallCopies?: boolean
}

/** Result of `searchMedia`: a page of matches, most relevant first. */
export interface SearchMediaPage extends Paged {
  results: SearchMediaResult[]
  /**
   * Why the search came back with no rows, when the server can say: the code names the cause and the message says it
   * in words. Absent when rows came back (and from an older server).
   */
  emptyReason?: EmptyReason
}

// ─── Library folders (Unified Content Library, Phase D) ──────────────────────

export type FolderType = (typeof FOLDER_TYPES)[number]

/** The smart-folder query spec = the same filters the library search bar produces. */
export interface SmartFolderQuery {
  text?: string
  kinds?: MediaKind[]
  sources?: Array<(typeof FOLDER_QUERY_SOURCES)[number]>
  facets?: Record<string, string>
  tags?: string[]
  favoritedOnly?: boolean
  sort?: (typeof FOLDER_QUERY_SORTS)[number]
}

export interface Folder {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string
  type: FolderType
  query: SmartFolderQuery | null
  parentId: string | null
  icon: string | null
  color: string | null
  createdAt: string
  updatedAt: string
}

/** A built-in derived folder (recents, favorites, edits, canvas, posts). */
export interface DerivedFolder {
  key: string
  name: string
}

/**
 * Result of `listFolders`: a page of the account's own folders, and the built-in derived folders beside it (a fixed
 * set, the same on every page).
 */
export interface FolderListResult extends Paged {
  folders: Folder[]
  derived: DerivedFolder[]
}

/** One item inside a folder: media (variation-atomic) or an entity (project/post, manual folders only). */
export type FolderItem =
  | {
      type: 'media'
      kind: MediaKind | null
      mediaId: string | null
      appUrl?: string
      url: string | null
      /** The smallest copy kept of an image, when the folder was read with `smallCopies`; as on `MediaSummary`. */
      smallUrl?: string | null
      summary: string | null
      /** What a person wrote about this item with update_media. */
      description?: string | null
      /** The account's tags on the item, by name. */
      tags: string[]
      /** The machine's words for the file. */
      keywords: string[]
      isFavorited: boolean
      relevance?: number
    }
  | { type: 'project' | 'card'; id: string; name: string; subtype: string | null }

/** Options for `getFolder`. */
export interface GetFolderOptions extends PageOptions {
  /** Give each image its `smallUrl`: the smallest copy the library keeps, for drawing it small. */
  smallCopies?: boolean
}

/** Result of `getFolder`: the folder (null for a derived key) and a page of its contents. */
export interface FolderContents extends Paged {
  folder: Folder | null
  items: FolderItem[]
}

export interface CreateFolderInput {
  name: string
  type?: FolderType
  query?: SmartFolderQuery
  parentId?: string | null
}

export interface UpdateFolderInput {
  name?: string
  /**
   * MOVES the folder: a folder has exactly ONE parent, so setting this takes it out of wherever it was.
   * That is a different relationship from `addItems`, where an item gains a pointer and keeps the ones it
   * already had.
   */
  parentId?: string | null
  query?: SmartFolderQuery | null
  icon?: string | null
  color?: string | null
  /**
   * File these items. A DELTA, not a list to replace: folder membership is many-to-many, so a declarative
   * list would silently unfile everything absent from it.
   */
  addItems?: FolderItemRef[]
  /** Unfile these items. Only the pointer goes; the asset is never touched. */
  removeItems?: FolderItemRef[]
  /** Move one item within this manual folder: after or before another of its items, or to an end. */
  moveItem?: FolderItemMove
  /** Apply this patch to several folders. Attribute fields (name, query, icon, color) need one. */
  folderIds?: string[]
}

/**
 * An item to file into (or out of) a manual folder, named the way it is named everywhere else: a media item by its
 * `mediaId` (`a1B2c3D4-2` for one output of several), a project or a card by its id.
 */
export type FolderItemRef = { mediaId: string } | { projectId: string } | { cardId: string }

/** A move within a manual folder: the item, and the items it lands after or before (each named as `addItems` names one), or an end. */
export interface FolderItemMove {
  item: FolderItemRef
  after?: FolderItemRef
  before?: FolderItemRef
  position?: PlacementEnd
}

/** Fields to begin an upload. The size is required: the store chooses how the file is uploaded from it. */
export interface CreateUploadInput {
  fileName: string
  contentType: string
  sizeBytes: number
  /** The SHA-256 of the file's bytes, hex. Bytes the account already holds are then answered without an upload. */
  sha256?: string
}

/** One PUT of the whole file to `url`, with exactly these headers. */
export interface SingleUploadTarget {
  mode: 'single'
  url: string
  headers: Record<string, string>
  expiresAt: string
}

/**
 * The file in parts, each signed on request with `signUploadParts`. The part size and the part count come from the
 * server, never from documentation: part `n` is bytes `(n - 1) * partSize` up to `n * partSize` of the file, the
 * last part ending at its end.
 */
export interface MultipartUploadTarget {
  mode: 'multipart'
  partSize: number
  partCount: number
  /** When this session stops accepting parts and is cleaned up. */
  expiresAt: string
}

/** Where the bytes of an upload go: a temporary write permission, not a media address. */
export type UploadTarget = SingleUploadTarget | MultipartUploadTarget

/** A begun upload: the output id the finished media will have, and the target its bytes go to. */
export interface BegunUpload {
  outputId: string
  upload: UploadTarget
  alreadyExisted?: never
}

/** The account already holds these exact bytes: the file that has them, with nothing to send or complete. */
export interface HeldUpload extends UploadedMedia {
  alreadyExisted: true
  upload?: never
}

/** What beginning an upload answers. `HeldUpload` only when `sha256` was sent. */
export type CreateUploadResult = BegunUpload | HeldUpload

/** One part's upload target: PUT the part's bytes to `url` with exactly these headers, and keep the ETag of the answer. */
export interface SignedUploadPart {
  partNumber: number
  url: string
  headers: Record<string, string>
}

/** A part that was uploaded: its number and the ETag header the store answered its PUT with, exactly as received. */
export interface CompletedUploadPart {
  partNumber: number
  etag: string
}

/** What `abortUpload` answers. */
export interface AbortUploadResult {
  aborted: true
}

/** How far an upload has come, as `upload` reports it. */
export interface UploadProgress {
  outputId: string
  uploadedBytes: number
  totalBytes: number
  /** Multipart only: how many parts the store holds so far (those it held when a resumed upload began, plus those sent), of `partCount`. */
  storedParts?: number
  partCount?: number
  /** The part that just finished, with its ETag. Absent for a single upload. */
  part?: CompletedUploadPart
}

/** A part the store already holds for a multipart upload, as the server records it. */
export interface ListedUploadPart {
  partNumber: number
  etag: string
  sizeBytes: number
}

/** What `listUploadParts` answers: the plan of a multipart upload and the parts stored so far, by part number. */
export interface UploadPartsListing {
  partCount: number
  partSize: number
  uploaded: ListedUploadPart[]
}

/** Options of the one-call `upload`. */
export interface UploadOptions {
  fileName: string
  contentType: string
  /** Heard as the upload begins (0 bytes) and after each part. */
  onProgress?: (progress: UploadProgress) => void
  /** Cut the upload; it is then aborted at the server like any other failure. */
  signal?: AbortSignal
  /**
   * The output id of a multipart upload begun earlier: carry it on. The server is asked which parts the store holds,
   * the file is checked against the size the upload was begun with, and only the missing parts are signed and sent.
   * Give the same file. The upload must have been kept: set `abortOnFailure: false` on the first run.
   */
  resume?: string
  /** A font file only, and required for one: the person confirmed they have the right to use it. */
  fontRightsConfirmed?: boolean
  /** Abort the session at the server when the upload fails for good (default true). False keeps it, so `resume` can carry on. */
  abortOnFailure?: boolean
  /** Parts sent at once (default: the client's own bound). */
  concurrency?: number
  /** Tries per part before the upload fails (default: the client's own bound). */
  attempts?: number
  /** Wait before a part's first retry, doubled for each one after (default: the client's own bound). */
  retryDelayMs?: number
}

/**
 * Fields to import a remote URL as first-class media. `url` is a file address (an image, video or audio file), which
 * imports free, or a supported page address (a YouTube video, an Instagram post), whose video is downloaded into the
 * library: the most it may cost is held and what arrived is charged. Price it first with `estimateImportCost`.
 */
export interface ImportInput {
  url: string
  contentType?: string
  fileName?: string
  /** A page address only: the most detail to take, the video's shorter side in pixels (default 1080). `estimateImportCost` lists the levels the page offers with their prices. */
  resolution?: number
}

/** A file or folder on the user's computer, added to the library while it stays on that computer. */
export interface LocalImportInput {
  /** A path, from a folder the user allowed in the app. Exactly one of this and `localRef`. */
  localPath?: string
  /** The `ref` of an entry `listMedia` gave with source `computer`. Exactly one of this and `localPath`. */
  localRef?: string
  /** The computer's name, needed when more than one has the ContentHero app open. */
  computer?: string
}

/** An add the user's computer has been asked for. Follow it with `getStatus` or `waitForStatus`, kind `'add'`. */
export interface LocalImportStarted {
  jobId: string
  kind: 'add'
  status: 'processing'
  computer: string
}

/** What adding a path would take, answered by the computer itself. Nothing is added. */
export interface LocalImportEstimate {
  getCost: true
  creditsEstimate: number
  computer: string
  fits: boolean
  fileCount: number
  totalBytes: number
  /** About how much storage the add would use. */
  storageBytes: number
  /** Why it would not fit, when `fits` is false. */
  reason?: string
}

/**
 * An import that has been accepted and is running. The server fetches the url in a background job, so the answer
 * arrives through the generation status: `import` waits for it, `startImport` hands this back at once.
 */
export interface ImportStarted {
  outputId: string
  status: 'processing'
  shortId: string
  appUrl: string
}

/** Where an import's bytes already live, when the account already held them. */
export interface ImportDuplicate {
  /** The library item holding them, or null when they belong to something that is not one (an export, a look). */
  outputId: string | null
  shortId: string | null
  appUrl: string | null
  url: string
  objectName: string
  role: string | null
  ownedBy: string | null
  /** The name asked for, when the held file already has a name a person gave and keeps it. */
  nameNotApplied?: string
}

/** A finalized upload/import: a first-class media output (referenceable by outputId). */
export interface UploadedMedia {
  outputId: string
  /** The name the file was uploaded with, as the library shows it. Absent from older servers. */
  fileName?: string | null
  /** The account already held these exact bytes, and this names the file that has them: nothing was uploaded. */
  alreadyExisted?: true
  /** With `alreadyExisted`: the name sent, when the held file already has one a person gave and keeps it. */
  nameNotApplied?: string
  /** The upload's 8-character public id, used in app links and shown to people; `outputId` stays the UUID. */
  shortId: string
  /** Null for a font: its file has no address. */
  url: string | null
  /** Where the upload opens in the app. */
  appUrl: string | null
  /** A font file only: the family it joined. `catalog` means ContentHero already serves it: name it as it is. */
  font?: { family: string; status: 'added' | 'replaced' | 'unchanged' | 'catalog' }
  /**
   * What the bytes ARE: `'image' | 'video' | 'audio' | 'document'`.
   *
   * ⚠️ Without this a caller cannot tell an mp4 from a png, so anything wanting to SHOW what landed has to
   * guess from the url's extension, and that guess renders a video as a broken image. Absent from older
   * servers, which is why it is optional rather than required.
   */
  contentType?: string
}

/**
 * The result of importing a remote URL.
 *
 * ⚠️ Separate from `UploadedMedia` because `outputId` can be NULL here and cannot there. An upload
 * always creates a row; an import may create nothing, because the server dedups on content hash and the same
 * bytes twice give one library item rather than two. Widening `UploadedMedia` instead would force every
 * upload caller to handle a null that its path can never produce.
 */
export interface ImportedMedia {
  /**
   * The library item, or null.
   *
   * Null means the bytes are already the account's but belong to something that is not a library item, such
   * as an export from a project. There is nothing to reference by id in that case.
   */
  outputId: string | null
  url: string
  /** Where the item opens in the app; null exactly when `outputId` is. */
  appUrl: string | null
  /** The item's 8-character public id; null exactly when `outputId` is. */
  shortId: string | null
  /** True when nothing was created because the account already held these exact bytes. NOT an error. */
  alreadyExisted: boolean
  /** What the bytes already ARE, when `alreadyExisted`, so a caller can say which thing rather than "duplicate". */
  existing?: { objectName: string; role: string | null; ownedBy: string | null; nameNotApplied?: string }
  /**
   * What the bytes ARE: `'image' | 'video' | 'audio' | 'document'`.
   *
   * ⚠️ ABSENT ON THE DUPLICATE PATH. Nothing was created, so the bytes may belong to something that is not
   * a library item at all, and asserting a type for a thing we did not make would be a guess. Also absent
   * from older servers.
   */
  contentType?: string
  /**
   * What it cost, from a page address (a video page whose download is charged for what arrived). Absent for a file
   * address, which imports free, and from an older server.
   */
  charge?: Charge
}

/** The operation a model performs within its content type. */
export type { ModelKind } from './medium.js'
import type { ModelKind } from './medium.js'

/**
 * A model's capability surface, as advertised by the discovery endpoint. Typed
 * loosely (an index signature for the long tail) because the full contract is
 * validated server-side; the fields below are the stable ones clients reason
 * about.
 */
interface ModelChoice { supported: string[]; default?: string; locked?: boolean; lockedValue?: string }

export interface ModelCapabilities {
  kind: ModelKind
  outputType: 'image' | 'video' | 'audio' | 'text' | 'voice'
  promptMode: 'required' | 'optional' | 'none'
  /**
   * How to write this model's prompt text, in principles. For a speech model it is how to direct delivery
   * inside the script. Read it before writing text for the model; absent means the model has no guidance
   * beyond its request shape.
   */
  promptGuide?: string
  inputTypes?: string[]
  /** The sheet pipeline only: how many panels a sheet may hold. The range is the registry's, so read it here. */
  panelCount?: { min: number; max: number }
  draftUpgrade?: { providerModelId: string; resolution: string; validForSeconds: number }
  quality?: ModelChoice
  outputFormat?: ModelChoice
  background?: ModelChoice
  settings?: Array<{
    key: string; label: string; shortLabel?: string; info?: string
    appliesWhen?: 'speech' | 'referenceVideo' | 'gif' | 'proVoiceClone'
  } & (
    { control: 'select'; default: string; options: Array<{ value: string; label: string }>; allowCustom?: boolean }
    | { control: 'slider'; default: number; min: number; max: number; step: number; display?: string }
    | { control: 'toggle'; default: boolean; resolutionWhenEnabled?: string }
  )>
  imageOutput?: {
    editFormats: string[]
    transparentFormats: string[]
    gif?: {
      frameCountKey: string; frameDurationKey: string; frameSizeKey?: string
      sheet?: {
        maxSide: number; maxPixels: number; maxAspect: number; multiple: number
        packings: Array<{ min: number; max: number; columns: number; rows: number }>
      }
    }
  }
  modelParams?: Record<string, unknown>
  [key: string]: unknown
}

/**
 * How to address a model's references in the prompt (from get_model). Tells an
 * agent the scheme the model actually binds, so references are tagged correctly.
 */
export interface PromptReferences {
  /** 'numbered_tag' (@Image1) | 'named_tag' (@name) | 'numbered_prose' ("image 1") | 'descriptive' | 'none'. */
  scheme: 'numbered_tag' | 'named_tag' | 'numbered_prose' | 'descriptive' | 'none'
  /** Whether the model semantically binds the addressing (vs positional-only). */
  honored: boolean
  /** The model's multi-reference buckets and the token to use for each ({n}/{name}). */
  inputs: Array<{ for: string; token: string | null; max: number }>
  /** One-sentence guidance for weaving references into the prompt. */
  instruction: string
}

/** A model in the discovery catalog returned by `listModels` / `getModel`. */
/** What the registry says an audio model does, beyond generating (`model_providers.edit_operation`). */
export type ModelEditOperation = 'isolate' | 'enhance' | 'split' | 'change_voice'

export interface ModelInfo {
  modelId: string
  displayName: string
  /**
   * Brand accent (hex) and the stable brand-family key that maps to an icon.
   *
   * ⭐ THEY TRAVEL WITH THE NAME because every consumer that renders one renders all three: a chip is a
   * glyph, an accent and a label. `displayName` was public and these were not, so a caller could name a
   * model and could not draw it.
   *
   * ⚠️ `iconKey` IS A BRAND FAMILY, NOT A MODEL ID. Four GPT Image models share `openai`. Null means
   * render no glyph rather than guess one.
   */
  brandColor: string | null
  iconKey: string | null
  description: string | null
  contentType: (typeof MEDIA_KINDS)[number]
  kind: ModelKind
  /**
   * The audio operation the registry assigns this model (`isolate`, `enhance`, `split` or `change_voice`); null for
   * every model with none. It names the agent tool of an audio model that is not a plain generation.
   */
  editOperation?: ModelEditOperation | null
  tags: string[]
  /** True for the default model of its content type. */
  isDefault?: boolean
  capabilities: ModelCapabilities
  /** How to address references in the prompt (present on getModel; optional on list items). */
  promptReferences?: PromptReferences
  /** The sheet pipeline only (`getModel('reference-sheets')`): every sheet type `generateReferenceSheet` takes. */
  sheetTypes?: ReferenceSheetTypeInfo[]
}

// ---------------------------------------------------------------------------
// Content pipeline (posts)
// ---------------------------------------------------------------------------

/** Platforms a card or one of its posts may target. */
export type PostPlatform = (typeof PLATFORMS_OR_GENERAL)[number]

/**
 * 🚨 `CardStatus` IS GONE, AND SO IS THE COLUMN BEHIND IT. A card has no status.
 *
 * It carried no information and where it was set it was wrong. Publishing deliberately never wrote it
 * (`published_at IS NOT NULL` is the canonical indicator), so almost every row read `draft` regardless of
 * what the card actually was, and the handful that did not contradicted their own timestamps.
 *
 * ⭐ A CARD'S STATE IS FOUR FACTS THAT ALREADY EXIST: `stageId` (the pipeline position the user controls),
 * `scheduledAt`, `publishedAt` and `archivedAt`. Read those instead.
 */

/**
 * A stage. Stages are per-account customizable (renamed, reordered,
 * added, removed), so resolve one with `listStages` rather than assuming
 * fixed names. The `id` is the only fully stable handle; `slug` is frozen at
 * creation and `name` is a display label.
 */
/**
 * How a picture is cropped: the one shape every framed picture uses (a cover, an avatar look). `x`, `y`, `width` and
 * `height` are fractions of the picture as it appears upright, `rotation` is a quarter turn count in degrees (0, 90,
 * 180 or 270), and `v` is the version, always 1. The frame's shape is not stored: a cover is 16:9, so the crop must
 * match it, and a crop that does not is refused. `width` is 1 over the zoom.
 */
export interface CropValue {
  v: 1
  x: number
  y: number
  width: number
  height: number
  rotation: number
}

/**
 * A SPACE: the planner's top-level container. Space > Stage > Card > Post.
 *
 * A space is ACCOUNT-owned, not user-owned, so every member of an account sees the same spaces. Each
 * space has its own stages, so two spaces can both hold a stage called `Published` without collision.
 */
export interface Space {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  accountId: string
  name: string
  coverUrl: string | null
  /** How the cover is cropped to 16:9. Null shows it centered. */
  coverCrop: CropValue | null
  isFavorite: boolean
  /** ISO timestamp when the space was archived, or null while it is active. */
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  /**
   * Live cards on the board, ARCHIVED EXCLUDED. Present on both `listSpaces` and `getSpace`, and the
   * two agree by construction: they ask the same question so an agent never sees two numbers for one
   * board.
   */
  cardCount?: number
}

/** Options for `listSpaces`. */
export interface ListSpacesOptions extends PageOptions, SortOptions<SpaceSort> {
  /** `true` lists ONLY archived spaces. Archived spaces are excluded by default, matching the grid. */
  archived?: boolean
  /** Only favorited spaces. */
  favorited?: boolean
  /** A space name search. */
  search?: string
}

/** Result of `listSpaces`: a page of the account's spaces, each with its live card count. */
export interface SpaceListResult extends Paged {
  spaces: Space[]
}

export interface Stage {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string
  slug: string | null
  color: string | null
}

/**
 * ⛔ `isDefault` WAS REMOVED FROM `Stage`, AND IT NEVER MEANT "THE DEFAULT STAGE".
 *
 * It meant "came from the seeded stage set", so it was true on 5 of 5 stages in one space, 6 of 6 in
 * another and 77 of 79 in a third, and a CLI column headed DEFAULT told users every column was the default
 * one. The underlying `stages.is_default` was nullable, defaulted to false and carried no unique
 * constraint, so nothing ever stopped them all being true.
 *
 * Nothing branched on it in either repository. The rule it appeared to describe, which stage a card lands
 * in when none is named, is answered by ORDER: the server returns the first stage in board order.
 */

/** A post as returned by `listCards` (the list projection). */
export interface CardSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  title: string
  platform: string | null
  stageId: string | null
  boardOrder: number | null
  contentType: string | null
  coverUrl: string | null
  isFavorite: boolean
  /** When the card was archived; `null` is live. The stored fact. */
  archivedAt: string | null
  /** Derived from `archivedAt` for convenience. There is no such column. */
  isArchived: boolean
  folderId: string | null
  scheduledAt: string | null
  publishedAt: string | null
  publishUrl: string | null
  /** The slug the card's blog post publishes under; null lets the post's slug be written for it. */
  blogSlug: string | null
  createdAt: string | null
  updatedAt: string | null
  /** Distinct platforms this card has posts for. */
  platforms: string[]
}

/** An asset attached to a post. */
export interface CardAsset {
  id: string
  assetType: string | null
  /**
   * An inspiration post's tracked-content id: what `getContent` takes, and the same `contentId` that attached it.
   * Null for every other kind.
   */
  contentId: string | null
  /** A linked project's id: what `getProject` takes, and the same `projectId` that attached it. Null otherwise. */
  projectId: string | null
  /** A generation's output id: what `outputId` attached it with. Null for every other kind. */
  outputId: string | null
  assetUrl: string | null
  /**
   * Where the attached thing opens in the app: an inspiration post's page, a project's editor or canvas, a file's media
   * page. Link a reference by this. Null for an outside link, and on an older server.
   */
  appUrl?: string | null
  displayName: string | null
  /**
   * For an `inspiration` asset: every scalar triage fact the tracked post carries, so ten linked
   * outliers can be ranked without a `getContent` per link. Null for every other asset kind.
   */
  inspiration?: CardAssetInspiration | null
}

/** Scalar triage facts for an inspiration (tracked post) attached to a card. */
export interface CardAssetInspiration {
  platform: string | null
  contentType: string | null
  creator: string | null
  handle: string | null
  publishedAt: string | null
  durationSeconds: number | null
  viewCount: number | null
  likeCount: number | null
  commentCount: number | null
  /** Instagram-only in practice; null is honest absence, not zero. */
  shareCount: number | null
  playCount: number | null
  followerCount: number | null
  outlierScore: number | null
  engagementRate: number | null
  /** Whether `getContent` with a transcript grain will return anything. */
  hasTranscript: boolean
  /** Whether THIS account holds a Break It Down analysis for the post. Null when unknown. */
  hasBreakdown: boolean | null
}

/** One post: a card's publication on one platform, bound to a connected account. */
export interface Post {
  id: string
  connectedAccountId: string | null
  platform: string | null
  format: string | null
  status: string | null
  scheduledAt: string | null
  publishedAt: string | null
  /**
   * Per-platform/per-format publish config: the publish payload for this
   * post (mediaItems, caption, thumbnails, privacy, etc.). The shape per
   * platform/format comes from getPlatform. Null when not yet set.
   */
  platformSettings: Record<string, unknown> | null
}

/** Full card detail as returned by `getCard`, with its assets and posts. */
export interface CardDetail extends CardSummary {
  notes: string | null
  /** The open comment threads on the card, in one line that names `listComments`. Absent when none is open. */
  commentSummary?: string
  /**
   * The value to hand back as `expectedRevision` when writing `notes`.
   *
   * ⭐⭐⭐ **A CARD'S NOTES HAVE FOUR INDEPENDENT WRITERS** (the board's panel, this SDK, the CLI, and the
   * in-app agent), and each of them reads the document, edits it, and writes it back WHOLE. Whoever wrote
   * last used to win, silently, with a success response: measured 2026-09-19 with two writers holding one
   * read, and the first writer's paragraph was simply gone while both calls returned 200.
   *
   * Read this, compose the new notes from what you read, and send it back. The write lands only if the
   * card still carries it. If it does not, the server answers **409** with the current `notes` and
   * `revision` in the body, which is everything needed to merge and retry without a second fetch.
   *
   * ⛔ **NEVER INFER THE NEXT VALUE BY ADDING ONE.** The revision advances only when `notes` actually
   * changes, so a title edit or an identical save leaves it alone and a caller counting for itself would
   * be permanently one ahead.
   */
  revision: number
  metadata: Record<string, unknown> | null
  assets: CardAsset[]
  /** ⚠️ `posts`, NOT `destinations`. The type was ALREADY `Post`; only the field name lagged.
   *  A card publishes one or more POSTS, each with its own platform-specific settings. */
  posts: Post[]
  /** Tag names on the post (organizational). */
  tags: string[]
}

/** An account tag (the organizational tag library). */
export interface Tag {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  name: string
  /** Where the tag is used: cards and posts, or media items. */
  context: TagContext
  isDefault: boolean
  isSystem: boolean
}

/** Where a tag is used. The same name in two contexts is two separate tags. */
export type TagContext = (typeof TAG_CONTEXT_KEYS)[number]

/** How a filter with several tags reads: any of them, or all of them. */
export type TagMatch = (typeof TAG_MATCHES)[number]

/** Options for listTags. */
export interface ListTagsOptions extends PageOptions {
  /** Only one context's tags. Omit for all. */
  context?: TagContext
}

/** One uploaded font: what it can draw. Its files have no address. */
export interface UploadedFont {
  family: string
  /** Upright weights. */
  weights: number[]
  italicWeights: number[]
  /** Scripts some face of it cannot write. */
  missingScripts: string[]
  /** The catalog font that stands in where this one may not travel. */
  similarFont: string
}

/** Result of `listTags`: a page of the account's tags, by name. */
export interface TagListResult extends Paged {
  tags: Tag[]
}

/** The space a scoped read resolved to. */
export interface ResolvedSpace {
  id: string
  name: string
}

/** Result of `listCards`: a page of cards, how many there are in all, the next page's cursor, and the SCOPE it answers about. */
export interface CardListResult extends Paged {
  /** ⚠️ `cards`, NOT `posts`. This has always held CARDS. `Post` now means a publish DESTINATION,
   *  and the stale name is what let an app-side realtime binding subscribe to the wrong table. */
  cards: CardSummary[]
  total: number
  /**
   * ⭐⭐⭐ THE SPACE THIS LIST IS AN ANSWER ABOUT. This read is scoped to ONE space and falls back to the
   * account's default when none is named, so without this a list of the wrong board is indistinguishable
   * from a list of the right one. Measured 2026-09-14: a caller passing `space_id` where the parameter is
   * `spaceId` got a complete-looking list of a different board and concluded the filter was ignored.
   *
   * Null when every space was asked for (`spaceId: 'all'`).
   */
  space: ResolvedSpace | null
}

/**
 * Result of `listStages`: a space's stages in order, and the SCOPE they belong to.
 *
 * ⭐⭐⭐ THIS USED TO BE A BARE `Stage[]`. A bare array has nowhere to say which board it came from, and
 * this read falls back to the account's default space when none is named, so both surfaces rendered stages
 * with no indication of whose they were.
 *
 * ⚠️ THE NAME CANNOT BE DERIVED FROM THE ROWS. A `Stage` carries its `spaceId`, so a populated list could
 * have been labeled from its first row. An EMPTY list carries nothing, and the empty case is the one that
 * misleads, so the scope is returned alongside rather than inferred from them.
 */
export interface StageListResult extends Paged {
  stages: Stage[]
  /** The board these stages belong to; null only for an account with no space yet, whose list is empty. */
  space: ResolvedSpace | null
}

/** Options for `listCards`. */
export interface ListCardsOptions extends PageOptions, SortOptions<CardSort> {
  /**
   * `true` lists ARCHIVED cards instead of live ones. Archived are excluded by default.
   *
   * ⚠️ THIS REPLACED `status`, WHICH WAS THE ONLY WAY TO SEE ARCHIVED CARDS. Archive is its own field now,
   * so without this the archive would have become unreachable through the API.
   */
  archived?: boolean
  platform?: string
  /** A stage id, slug, or name; resolved against your stages server-side. */
  stage?: string
  isFavorite?: boolean
  /** Only cards carrying this tag. */
  tag?: string
  search?: string
  /**
   * Which SPACE's board to list, or `'all'` for every space. Omitted means the account's DEFAULT space, not
   * every space.
   *
   * ⚠️ A LIST WITHOUT THIS IS SCOPED, NOT COMPLETE. Cards on any other board are absent with nothing in the
   * response saying so, and `search` misses them too. Get an id from `listSpaces()`.
   */
  spaceId?: string
}

/** Options for {@link ContentHeroClient.listStages}. */
export interface ListStagesOptions extends PageOptions {
  /**
   * Which SPACE's stages. Omitted means the account's default space. Stages are
   * per-space, so two spaces can each have a stage called "Published" with
   * different ids.
   */
  spaceId?: string
}

/**
 * Fields to create a post. `stage` accepts a stage id, slug, or name. A placement (`afterId`, `beforeId`, `position`)
 * puts it in its column.
 */
export interface CreateCardInput extends Placement {
  /** Working notes on the card. Plain text or markdown. */
  notes?: string | null
  /** How the cover is cropped to 16:9, as a crop value. Null centers it. */
  coverCrop?: CropValue | null
  title: string
  platform: PostPlatform
  /** What kind of content the card holds, in a word. */
  contentType?: string
  /**
   * Which board the card is created on. Omitted means the account's DEFAULT space.
   *
   * 🚨 **THIS WAS MISSING WHILE EVERY OTHER SPACE-AWARE CALL HAD IT**, so the one write that PLACES a
   * card was the one that could not choose where. `listCards`, `listStages`, `createStage` and
   * `updateCard` all take a space; a card created through the SDK, the MCP or the CLI silently landed
   * on the default board. `updateCard` could then MOVE it, which is what made the gap read as closed.
   *
   * ⚠️ The stage decides the space when `stage` is a stage ID, and the server rejects a `spaceId` that
   * disagrees with it rather than picking one.
   */
  spaceId?: string | null
  stage?: string | null
  /** A public URL for the post cover (the card thumbnail). */
  coverUrl?: string | null
  /** A media token (short id, output id or first 8 characters, optionally with "-N") for the cover; resolved to its URL. */
  coverOutputId?: string | null
  /** Tag names to set on the post (must already exist; replaces the set). */
  tags?: string[]
  /**
   * The card's posts. DECLARATIVE and keyed by PLATFORM: pass the whole set, and a platform no
   * longer present is detached. `[]` clears them.
   */
  posts?: PostInput[]
  /**
   * The post's assets. DECLARATIVE, and **the array ORDER IS the carousel order**. Keep an existing asset
   * by `id`, add a new one by `assetUrl` / `outputId`; anything absent is removed. `[]` clears them.
   */
  assets?: CardAssetInput[]
}

/** Fields to update a post. `stage` accepts a stage id, slug, or name. */
/** One post, keyed by platform. */
export interface PostInput {
  platform: PostPlatform
  format?: string
  connectedAccountId?: string | null
  /** Per-post override. Omitted, the card's own `scheduledAt` applies. */
  scheduledAt?: string | null
  platformSpecificData?: Record<string, unknown> | null
  status?: string
}

/** One asset on a post: keep an existing one by `id`, or add a new one by `assetUrl` / `outputId`. */
/**
 * One entry in a card's declarative `assets` list: `{ id }` keeps an existing asset at this position; anything else
 * ADDS one, naming EXACTLY ONE reference.
 */
export interface CardAssetInput {
  /** Keep an existing asset, at this position in the order. */
  id?: string
  /**
   * Add media in ContentHero by its output id: a generation, a file uploaded from a device (`upload`), or
   * one imported from a url (`import`). "<id>-2" is variation 2 of a batch.
   */
  outputId?: string
  /** Add a link by its url. Nothing is copied; to keep a copy of a file on the web, import it and add its `outputId`. */
  assetUrl?: string
  /**
   * Add an inspiration post, shown on the card's Inspiration tab: a tracked post's content id, as `listContent` and
   * `getContent` use it, and as `getCard` returns an inspiration asset's `assetId`.
   */
  contentId?: string
  /** Add a link to an editor or canvas project: its project id. */
  projectId?: string
  /** Accepted and not needed: the kind is read from what the entry points at. Never `inspiration` or a project type: the server refuses it, naming `contentId` or `projectId`. */
  assetType?: string
  displayName?: string
  metadata?: Record<string, unknown> | null
}

/**
 * One in-place edit to a card's notes, for `UpdateCardInput.notesEdits`. `append` adds its text to the
 * end exactly as given (no separator is inserted); `find` must match exactly one place, and `replace`
 * swaps that occurrence (`""` deletes it).
 */
export type NotesEdit = { append: string } | { find: string; replace: string }

/**
 * A change to a card. A placement (`afterId`, `beforeId`, `position`) moves it within its column, or within the column
 * it is moving to when `stage` changes too.
 */
export interface UpdateCardInput extends Placement {
  /** The card's status. */
  status?: string
  /** The card's script, or null to clear it. */
  script?: string | null
  title?: string
  platform?: PostPlatform
  /** A stage id, slug, or name; resolved in the space the card is landing in. */
  stage?: string | null
  /**
   * MOVE the card to another space. A space id or slug.
   *
   * 🚨 A MOVE, NOT A FIELD WRITE. `cards_stage_in_space_fkey` is composite on `(stage_id, space_id)`, so
   * the card's stage must already belong to its new space IN THE SAME STATEMENT; writing the space alone
   * is not a state the database will hold. Sent WITHOUT `stage`, the card lands in the target's stage
   * whose SLUG matches its current one, and failing that in the target's first stage.
   */
  spaceId?: string | null
  isFavorite?: boolean
  coverUrl?: string | null
  /** A media token (short id, output id or first 8 characters, optionally with "-N") for the cover; resolved to its URL. */
  coverOutputId?: string | null
  /** How the cover is cropped to 16:9, as a crop value. Sent alone, it reframes without replacing the image. */
  coverCrop?: CropValue | null
  /** What the card is (reel, lesson, ad, banner). Free text; the board does not branch on it. */
  contentType?: string | null
  /** Tag names to set on the post (must already exist; replaces the set). */
  tags?: string[]
  scheduledAt?: string | null
  publishedAt?: string | null
  publishUrl?: string | null
  /** The slug the card's blog post publishes under: lowercase words joined by single hyphens, at most 60 characters. `null` clears it. */
  blogSlug?: string | null
  notes?: string | null
  /**
   * The `revision` you read from `getCard` before composing `notes`. **REQUIRED whenever `notes` is
   * present**, and the request is refused outright without it rather than defaulting to "whatever is
   * there now", because a caller that cannot name a revision has not read the document.
   *
   * On a mismatch the server answers **409** carrying the current `notes` and `revision`, so the retry
   * needs no extra fetch: merge your change onto what came back, then send it with the revision that
   * came back.
   *
   * Only `notes` is guarded. Every other field on this input is last-write-wins, which is correct for a
   * title or a status and wrong for a document people append to.
   *
   * Optional with `notesEdits`: given, the edits land only on that revision (a mismatch is the same 409);
   * absent, they apply to the notes as they are when the call arrives.
   */
  expectedRevision?: number
  /**
   * Change `notes` in place without resending them. Each edit is `{ append }`, which adds to the end, or
   * `{ find, replace }`, where `find` must match exactly one place in the current notes. Edits apply in
   * order, all or none, and the server refuses the whole call naming the failing edit when one cannot
   * apply. Cannot be combined with `notes`.
   */
  notesEdits?: NotesEdit[]
  metadata?: Record<string, unknown> | null
  /**
   * The card's posts. DECLARATIVE and keyed by PLATFORM: pass the whole set, and a platform no
   * longer present is detached. `[]` clears them.
   */
  posts?: PostInput[]
  /**
   * The post's assets. DECLARATIVE, and **the array ORDER IS the carousel order**. Keep an existing asset
   * by `id`, add a new one by `assetUrl` / `outputId`; anything absent is removed. `[]` clears them.
   */
  assets?: CardAssetInput[]
}

/** One post's publish outcome. */
export interface PublishPostResult {
  success: boolean
  platform: string
  /** ⚠️ Renamed from `destinationId` (2026-08-26). A publish destination IS a post now. */
  postId: string | null
  url?: string
  error?: string
}

/** The result of `publishPost`: one outcome per post, plus tallies. */
export interface PublishResult {
  cardId: string
  results: PublishPostResult[]
  publishedCount: number
  failedCount: number
}

// ---------------------------------------------------------------------------
// Inspiration / research reads
// ---------------------------------------------------------------------------

/** A tracked account: an inspiration creator or one of the caller's brand accounts. */
export interface TrackedAccount {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  platform: string | null
  /** Platform-level account id (the shared key into tracked content). */
  accountId: string | null
  handle: string | null
  name: string | null
  avatarUrl: string | null
  followerCount: number | null
  lastSyncedAt: string | null
  syncStatus: string | null
  accountType: string | null
}

/** Result of `listTrackedAccounts`: a page of the accounts the caller tracks. */
export interface TrackedAccountListResult extends Paged {
  trackedAccounts: TrackedAccount[]
}

/** A piece of tracked content: the list projection. */
export interface ContentSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  platform: string | null
  contentType: string | null
  title: string | null
  url: string | null
  thumbnailUrl: string | null
  viewCount: number | null
  likeCount: number | null
  commentCount: number | null
  shareCount: number | null
  durationSeconds: number | null
  outlierScore: number | null
  engagementRate: number | null
  viewsPerFollower: number | null
  publishedAt: string | null
  sourceCreator: string | null
  accountHandle: string | null
}

/** One spoken word of a word-timed transcript, in milliseconds from the start of the media. */
export interface ContentTranscriptWord {
  startMs: number
  endMs: number
  text: string
}

/** One timed slice of a transcript. */
export interface ContentTranscriptSegment {
  startMs: number
  endMs: number
  text: string
  speaker: string | null
  /** Each word said in the segment, with its own start and end. Only at the `words` grain, on a word-timed post. */
  words?: ContentTranscriptWord[]
}

/**
 * A post's transcript, at the grain that was asked for.
 *
 * `status` distinguishes outcomes that used to collapse into an empty string: `complete`, `not_applicable`
 * (asked, and there is nothing to transcribe), `failed` (asked, and it broke, so it will be retried),
 * `processing`, and `absent` (never asked).
 */
export interface ContentTranscript {
  status: string
  language: string | null
  /** Present at the `text` grain. */
  text?: string | null
  /** Present at the `segments` and `words` grains. */
  segments?: ContentTranscriptSegment[]
  /** True when a window or a search narrowed what came back, so an empty list is not "nothing exists". */
  windowed?: boolean
  /**
   * Only at the `words` grain: whether the post's transcript is timed word by word. False means its segments are timed
   * and its words are not, so no segment carries `words`.
   */
  wordTimed?: boolean
  /** Only when `status` is `absent` or `failed`: the call that reads this post's words. */
  next?: string
}

/** Full detail for one tracked post. */
export interface ContentDetail extends ContentSummary {
  description: string | null
  hashtags: string[]
  keywords: string[]
  mentions: string[]
  audioInfo: Record<string, unknown> | null
  followerCountSnapshot: number | null
  /** Present only when a transcript grain was requested. */
  transcript?: ContentTranscript
  /** Always present: availability at minimum, plus `data` when analysis content was requested. */
  analysis: ContentAnalysis
  /** Whether the post's scenes exist (`analyzeContent` kind `scenes`). Availability only. Absent on older servers. */
  scenes?: ContentScenes
  /**
   * The post's videos (`analyzeContent` kind `video`), in the shape that answers with: where they stand together and
   * each video with its state and its audio map summary, plus its cut list when `getContent` was asked for `cuts`
   * and its audio map window when asked for `audioMap`. Absent on older servers.
   */
  video?: ContentVideos
  /**
   * The post's slides in order: each one's `mediaId`, its type and its position. `view` takes the position as `slide`
   * and returns an image slide's image. Empty for a post that stores no slides. Absent on older servers.
   */
  slides?: ContentSlide[]
}

/** One slide of a carousel or image post, as `getContent` reports it. */
export interface ContentSlide {
  /** The slide's position, which `view` takes as `slide`. */
  order: number
  type: 'image' | 'video'
  /** The slide's file as every media read names it. Null for a slide whose file is not a stored item. */
  mediaId: string | null
}

/** A post's videos, as `analyzeContent` kind `video` and `getContent` report them. */
export interface ContentVideos {
  /** Where the post's videos stand together. */
  copy: ContentVideoCopy
  /** Each video, in slide order. */
  videos: ContentVideo[]
}

/**
 * Whether a post's scenes (its scene map) exist. `complete` when stored, `running` while
 * being prepared; `wait` says whether a worker has it yet, how many jobs are ahead (approximate), and what it waits for,
 * `failed` when the last run gave up (`error` says why), `unavailable` when the post cannot have
 * them (`reason` says why: no video, or longer than the 4-hour limit), `absent` when none was asked for.
 */
export type ContentScenes =
  | { status: 'complete'; sceneCount: number; detail?: ContentScenesDetail }
  | { status: 'running'; wait?: JobWait }
  | { status: 'failed'; error: string }
  | { status: 'unavailable'; reason: string }
  | { status: 'absent' }

/** A post's scenes, when `getContent` was asked for them with `scenes: 'map'`. */
export interface ContentScenesDetail {
  /** What the whole post shows, in a sentence or two. */
  summary: string | null
  /** False when the post has no timed transcript, so every scene's `said` is null ("unknown", not "silent"). */
  timedTranscript: boolean
  /**
   * How finely `said` is placed: `word` places each word in the scene it was said in; `phrase` places each caption
   * phrase (a few seconds each) in the one scene holding its midpoint, so a scene shorter than a phrase can read as
   * having nothing said. Null without a timed transcript.
   */
  saidTiming: 'word' | 'phrase' | null
  /** True when `startMs`/`endMs` narrowed the list; `sceneCount` is always the whole post's. */
  windowed: boolean
  scenes: ContentScene[]
}

/**
 * One scene: its range, what happens in it, and what is said. Descriptions only: see a scene's frames with `view`
 * (`contentId`, and `atSec` at its start or anywhere in its range).
 */
export interface ContentScene {
  index: number
  startMs: number
  endMs: number
  description: string
  /** What is said in this scene, joined; null without a timed transcript (see `saidTiming`). */
  said: string | null
}

/** What `analyzeContent` makes: `breakdown` (the default), `scenes`, or `video` (the post's video for analysis). */
export type ContentAnalysisKind = (typeof ANALYSIS_KINDS)[number]

/**
 * The most detail a post's analysis copy is fetched at, as a ceiling on the video's shorter side: the best the
 * platform offers up to it is downloaded. Only with kind `video`.
 */
export type ContentVideoResolution = (typeof ANALYSIS_COPY_RESOLUTIONS)[number]

/** What `estimateAnalysisCost` reports: the price, and for kind `video` the detail stored, offered and on offer. */
export interface ContentAnalysisCostEstimate extends CostEstimate {
  /** The ceiling asked for, in pixels on the video's shorter side (kind `video`, when one was asked). */
  resolution?: number
  /** Kind `video`: each video's stored detail (null when none is stored) and the detail its platform offers. */
  videos?: Array<{ slide?: number; stored: number | null; offered: number[] }>
  /** Kind `video`: each ceiling that would bring more detail than is stored, with what it would cost now. */
  upgrades?: Array<{ resolution: number; creditsEstimate: number }>
}

/**
 * Where a post's video copy stands: `ready` to read, `pending` while it downloads (ask again with kind `video` to
 * follow it, free), `failed` with why, `unavailable` with why there is no video to copy, `absent` when it was never
 * downloaded (`analyzeContent` kind `video` downloads it).
 */
export type ContentVideoCopy =
  /**
   * `resolution` is the stored copy's detail, its shorter side in pixels (absent on older servers); `upgrading`, while
   * a copy with more detail is being fetched, names the most detail it is fetched at: this one stays readable meanwhile.
   */
  | { status: 'ready'; resolution?: number; upgrading?: { resolution: number } }
  /** Being downloaded: since when, by when, and while it transfers, how far (`progress`). */
  | PendingPart
  | { status: 'failed'; error: string }
  | { status: 'unavailable'; reason: string }
  | { status: 'absent' }

/** Where a video changes scene: each boundary in seconds, its strength, and the length measured. */
export interface ContentVideoCuts {
  boundaries: number[]
  scores: number[]
  durationSec: number
}

/** One video a post holds, in its own shared analysis copy. */
export interface ContentVideo {
  /** The carousel slide it is, by 0-based slide order. Absent for a post's one video (a reel, a YouTube video). */
  slide?: number
  copy: ContentVideoCopy
  /**
   * Its cut list, free, once its copy is stored. Absent while it downloads, when it could not be measured yet, and from
   * `getContent` unless `cuts` was asked.
   */
  cuts?: ContentVideoCuts
  /**
   * Its audio map, free, made once its copy is stored: `pending` while it is being made, `unavailable` with why. Ready,
   * it always carries `summary`, and `window` when `getContent` was asked for `audioMap`. Absent while the video has
   * no stored copy and no map.
   */
  audioMap?: AudioMapAnswer
}

export interface AudioMapSpan {
  fromSec: number
  toSec: number
}

/** The stems a recording separates into, in their order: a stem's index is its part wherever it is stored. */
export type AudioStem = 'vocals' | 'drums' | 'bass' | 'other'

/**
 * What was measured of one sound candidate, never what it is called: its envelope, where its energy sits in frequency
 * and how that moves, how noisy or tonal it is, its pitch when it has one, and how wide it sits in the stereo field.
 */
export interface AudioMapSoundDescriptors {
  /** From onset to peak. */
  attackMs: number
  /** From peak down 20 dB; null when it does not fall that far before the next sound or the end. */
  decayMs: number | null
  peakDb: number
  /** Spectral centroid at the start, at the peak and at the end. */
  centroidHz: { start: number; peak: number; end: number }
  bandwidthHz: number
  /** 0 tonal to 1 noise. */
  flatness: number
  /** Pitch contour across the sound, null where unpitched; null for a sound with no pitch at all. */
  pitchHz: (number | null)[] | null
  /** Share of its energy below 250 Hz, 0 to 1. */
  lowBandShare: number
  /** 0 mono to 1 wide; null for a mono source. */
  stereoWidth: number | null
}

/**
 * One sound CANDIDATE: an onset that rose above its stem's own recent floor, in the stem it is loudest in, with its
 * level alone, above that floor and against the voice, and its measured descriptors. A candidate, not a finding: the
 * reader decides what it is.
 */
export interface AudioMapSound {
  atSec: number
  endSec: number
  stem: AudioStem
  levelDb: number
  /** How far it rose above its stem's recent floor. */
  riseDb: number
  /** Its level minus the voice's around it; null when no one speaks near it. */
  vsVoiceDb: number | null
  /** Its signed offset from the nearest beat in milliseconds (negative: early); null without a beat near it. */
  beatOffsetMs: number | null
  /** The repetition pattern it belongs to, numbered from 1 (sounds sharing a number repeat as one figure); null when it repeats in none. */
  pattern: number | null
  descriptors: AudioMapSoundDescriptors
}

export interface AudioMapMusic {
  present: boolean
  tempoBpm: number | null
  beatsSec: number[]
  key: string | null
  mode: 'major' | 'minor' | null
  levelDb: number | null
}

/** How the music sits under the voice: its level with and without speech, and how far it drops under speech. */
export interface AudioMapDucking {
  musicUnderSpeechDb: number
  musicWithoutSpeechDb: number
  dropDb: number
}

/**
 * How far the voice sits over everything else while it speaks: the vocals' level over speech, the other stems' combined
 * level over the same frames, and the gap. Bed and gap are null when nothing sounds under the voice.
 */
export interface AudioMapVoiceOverBed {
  voiceUnderSpeechDb: number
  bedUnderSpeechDb: number | null
  voiceOverBedDb: number | null
}

/** The mix's loudness (EBU R128): integrated over the video, and short-term on a fixed step. Null where silent. */
export interface AudioMapLoudness {
  integratedLufs: number | null
  shortTerm: { atSec: number; lufs: number | null }[]
}

/** Each stem's level across the video; null for a stem that holds no sound. */
export interface AudioMapLevels {
  vocalsDb: number | null
  drumsDb: number | null
  bassDb: number | null
  otherDb: number | null
}

/**
 * A stretch of a post video's audio map, in the video's own seconds: speech clipped to it, sound candidates overlapping
 * it (at their own times), beats and short-term loudness inside it; music, ducking, voice over bed, integrated loudness
 * and levels are whole-video facts. `durationSec` is the window's own length; the video's is the summary's.
 */
export interface AudioMapWindow {
  fromSec: number
  toSec: number
  durationSec: number
  speech: AudioMapSpan[]
  sounds: AudioMapSound[]
  music: AudioMapMusic
  ducking: AudioMapDucking | null
  /** Null or absent where not measured: too little speech, or an analysis made before it was. */
  voiceOverBed?: AudioMapVoiceOverBed | null
  loudness: AudioMapLoudness
  levels: AudioMapLevels
}

/** A post video's audio map in a line: how much speech, how many sound candidates, its music, ducking and loudness. */
export interface AudioMapSummary {
  durationSec: number
  speechSec: number
  soundCount: number
  music: { present: boolean; tempoBpm: number | null; key: string | null; mode: 'major' | 'minor' | null }
  /** How far music drops under speech; null without music under speech. */
  duckingDropDb: number | null
  /** How far the voice sits over everything else while it speaks; null or absent when not measured or nothing sounds under it. */
  voiceOverBedDb?: number | null
  integratedLufs: number | null
}

/**
 * A heard window drawn as one picture (`view` with `sound`, of a source's window or a range of your edit): its frames
 * along the top, the spoken words under them, then one spectrogram strip per stem in `stems` order (log frequency over
 * `frequencyHz`, low at the bottom), all on one time axis in the file's seconds. Each of the window's sound candidates
 * (`audioMap.window.sounds`) is marked on the strip of the stem it is loudest in, numbered in that list's order.
 * Pending while the audio map or its stems are being made.
 */
export type EvidenceSheet =
  | {
      status: 'ready'
      fromSec: number
      toSec: number
      width: number
      height: number
      dataUrl: string
      frames: { atSec: number }[]
      words: { atSec: number; text: string }[]
      /** Why the words row is empty when speech is detected but the file has no transcript (and how one is made). */
      wordsNote?: string
      stems: AudioStem[]
      frequencyHz: { min: number; max: number }
      soundsMarked: number
    }
  | (PendingPart & { reason: string })
  | { status: 'unavailable'; reason: string }

/**
 * A post video's audio map as a reader gets it: `view` carries `window` only, `getContent` always `summary` (and
 * `window` when asked). Made automatically and free once the video's copy is stored; `pending` while it is made.
 */
export type AudioMapAnswer =
  | {
      status: 'ready'
      /** The map's format. A version this client does not know reads as newer (`isNewerAudioMap`); absent is the current one. */
      version?: number
      summary?: AudioMapSummary
      window?: AudioMapWindow
      /** What the user was charged for making this analysis, in credits: present only when they were. */
      cost?: { credits: number }
    }
  | PendingPart
  | FailedPart
  | { status: 'unavailable'; reason: string }

/**
 * Result of `analyzeContent` with `kind: 'video'`: every video the post holds (its one video, or each video slide of a
 * carousel), each in its own shared, platform-owned analysis copy, which the reading tools use. Nothing lands in the
 * caller's library and nothing counts against their storage. A post with no video is refused with why (its images
 * are already stored and readable).
 */
export interface ContentVideoResult extends ContentVideos {
  contentId: string
  /** The post's short id and its page in the app. */
  shortId: string
  appUrl: string
  kind: 'video'
  /** Set when a resolution was asked for and nothing more was on offer, so nothing was downloaded. */
  notice?: string
  /** What it cost: held on the most the downloads may move, charged for what arrived. */
  charge: Charge
}

/** Result of `analyzeContent` with `kind: 'scenes'`. The scenes themselves are read with `getContent`. */
export interface ContentScenesResult {
  contentId: string
  /**
   * The post's short id, which `getStatus` follows this job by (with its kind), and its page in the app. Absent from an
   * older server.
   */
  shortId?: string
  appUrl?: string
  kind: 'scenes'
  scenes: ContentScenes
  /** What it cost: held while the scenes are made, charged once when stored, free when they already existed. */
  charge?: Charge
}

/**
 * A post's Break It Down analysis (one per post, read by everyone). Availability is always reported; the
 * content is opt-in (a full analysis is ~60KB). `transcriptSegments` is excluded from `analysis: 'full'`
 * because the transcript has its own opt-in surface with windowing and search; name it explicitly to pull it.
 */
export interface ContentAnalysis {
  /**
   * `complete` when stored, `running` while one is being made; `wait` says whether a worker has it yet, how many jobs
   * are ahead (approximate), and what it waits for, `failed` when the last run gave up (`error` says why), `absent`
   * when none was asked for. `analyzeContent` creates one.
   */
  status: 'complete' | 'running' | 'failed' | 'absent'
  /** Only when `running`: where the job stands. Absent from an older server. */
  wait?: JobWait
  /** Only when `failed`. */
  error?: string
  analyzedAt?: string
  model?: string | null
  /** The section names `analysisSections` accepts. Listed even when data was not requested. */
  sections?: string[]
  /** The requested sections, keyed by name. */
  data?: Record<string, unknown>
}

/** Result of `analyzeContent`: the post's analysis with every section, or `status: 'running'` while it is made. */
export interface ContentAnalysisResult {
  contentId: string
  /**
   * The post's short id, which `getStatus` follows this job by (with its kind), and its page in the app. Absent from an
   * older server.
   */
  shortId?: string
  appUrl?: string
  analysis: ContentAnalysis
  /** What it cost: held while it runs, charged once when stored, free when it already existed. */
  charge?: Charge
}

/** One tracked account with its performance. */
export interface TrackedAccountDetail {
  account: TrackedAccount
  contentCount: number
  totals: { views: number; likes: number; comments: number }
  averages: { views: number | null; engagementRate: number | null; outlierScore: number | null }
  topContent: ContentSummary[]
  recentContent: ContentSummary[]
}

/** Which ownership tiers a content read spans. */
export type ContentScope = (typeof CONTENT_SCOPES)[number]

/** Options for `listContent`. */
export interface ListContentOptions extends PageOptions, SortOptions<ContentSort> {
  /**
   * `inspiration` = creators they watch, `brand` = their own accounts, `all` = both (the default).
   */
  scope?: ContentScope
  platform?: string
  /** A specific content type, or `posts` for the Instagram feed-post group (image, carousel, video). */
  contentType?: string
  outlierScoreMin?: number
  outlierScoreMax?: number
  viewsMin?: number
  viewsMax?: number
  durationMin?: number
  durationMax?: number
  subscribersMin?: number
  subscribersMax?: number
  /** ISO timestamps. More specific than `publicationDate` and wins over it. */
  publishedAfter?: string
  publishedBefore?: string
  /** A window keyword: week, month, 3months, 6months, year, 2years. */
  publicationDate?: string
  /**
   * Finds posts by meaning and keyword; results are only the posts judged relevant, ranked by relevance. Any other
   * `sort` reorders the same relevant set. A post's own link finds that post.
   */
  search?: string
  /**
   * Your tracked accounts, each by any reference to it: its id or short id, its profile link, its handle, or the
   * platform's own id for it. One that names none of yours resolves to nothing rather than widening the query.
   */
  accountIds?: string[]
  /** Only the one-off posts the caller saved by url. */
  addedByYou?: boolean
  /** Scope to the accounts linked to this brand kit. */
  brandKitId?: string
  favorited?: boolean
}

/** Options for `getContent`. */
export interface GetContentOptions {
  /**
   * `none` (default), `text` for the flat transcript, `segments` for the timed form, or `words` for the segments with
   * each word's own start and end, where the post is word-timed.
   */
  transcript?: (typeof TRANSCRIPT_GRAINS)[number]
  /** Segment window, in milliseconds from the start of the media. Implies the `segments` grain. */
  startMs?: number
  endMs?: number
  /** Case-insensitive substring; returns only the segments containing it. Implies the `segments` grain. */
  transcriptSearch?: string
  /** `none` (default) reports availability only; `full` returns every section except `transcriptSegments`. */
  analysis?: (typeof ANALYSIS_GRAINS)[number]
  /** Return only these analysis sections (see `ContentAnalysis.sections` for what exists). */
  analysisSections?: string[]
  /**
   * The post's scenes (made by `analyzeContent` kind `scenes`). `none` (default) reports availability; `map` adds
   * each scene's range, what happens and what is said. Scenes are descriptions only: a scene's frames come from
   * `view`. `startMs`/`endMs` narrow the scenes (and then do not imply transcript segments).
   */
  scenes?: (typeof SCENE_GRAINS)[number]
  /**
   * Add each downloaded video's cut list (`ContentDetail.video`): the seconds where its picture changes, measured once
   * and free. `startMs`/`endMs` narrow the lists (and then do not imply transcript segments). Each video's state is
   * reported either way.
   */
  cuts?: boolean
  /**
   * Add each video's audio map window (`ContentVideo.audioMap.window`): speech, sound candidates, music, loudness and levels. Its
   * summary is reported either way. `startMs`/`endMs` narrow the window (and then do not imply transcript segments).
   */
  audioMap?: boolean
}

/** The platforms an account can be tracked on (the server's own list, which it validates against). */
export const TRACKABLE_PLATFORMS = SOCIAL_PLATFORMS
export type TrackablePlatform = (typeof TRACKABLE_PLATFORMS)[number]

/** One account to track: a handle or a profile URL. A URL states its platform; a bare handle needs one. */
export interface TrackAccountInput {
  platform?: TrackablePlatform
  handleOrUrl: string
}

/** Input for `addTrackedAccounts`. */
export interface AddTrackedAccountsInput {
  /** The accounts to track, in the order they are listed. */
  accounts: TrackAccountInput[]
  /** Which list they join: `inspiration` (the default, the creators watched) or `brand` (the owner's own). */
  accountType?: (typeof TRACKED_ACCOUNT_TYPES)[number]
  /** Also link each account to this brand kit. */
  brandKitId?: string
}

/** A tracked account as `addTrackedAccounts` answers it: as the list shows it, with how it came to be tracked. */
export interface AddedTrackedAccount extends TrackedAccount {
  /** `added` (new), `restored` (tracked before and stopped), or `alreadyTracked`. */
  outcome: 'added' | 'restored' | 'alreadyTracked'
}

/** A plan-limit refusal beside results: the message for a person, its numbers, and the ways out. */
export interface PlanLimitRefusal {
  code: 'plan_limit'
  /** Written for a person: relay it as is. */
  error: string
  feature: string
  current: number
  limit: number
  /** The first plan that raises this limit; null at the top plan. */
  plan: string | null
  actions: LimitAction[]
}

/** Result of `addTrackedAccounts`. */
export interface AddTrackedAccountsResult {
  /** Every account now tracked, in the order asked. */
  trackedAccounts: AddedTrackedAccount[]
  /** The accounts the plan's limit refused, as asked. */
  refused: Array<{ platform: string; handleOrUrl: string }>
  /** Why they were refused, when any was; null otherwise. */
  refusal: PlanLimitRefusal | null
}

/** Options for `listTrackedAccounts`. */
export interface ListTrackedAccountsOptions extends PageOptions {
  /** Narrow to one tier. Omitted, both come back. */
  accountType?: (typeof TRACKED_ACCOUNT_TYPES)[number]
  /** Scope to the accounts linked to this brand kit. */
  brandKitId?: string
}

/** Result of `listContent`: a page of content, how many there are in all, and the next page's cursor. */
export interface ContentListResult extends Paged {
  content: ContentSummary[]
  total: number
  /**
   * Each `accountIds` entry that named none of your tracked accounts in this view, with the server's reason. The list
   * answers with what the others matched; absent when every id named an account (and from an older server).
   */
  accountIdsNotFound?: AccountIdNotFound[]
  /**
   * Why a `search` came back with no rows, when the server can say: the code names the cause and the message says it in
   * words. Absent when rows came back (and from an older server).
   */
  emptyReason?: EmptyReason
}

/** Why a content search answered with nothing. */
export type EmptyReasonCode =
  | 'noMatch'
  | 'rankerUnavailable'
  | 'postNotFound'
  | 'notAPostLink'
  | 'postOutsideList'

/** The cause of an empty content search, in a code a program can branch on and a sentence a person can read. */
export interface EmptyReason {
  code: EmptyReasonCode
  message: string
}

/** An `accountIds` filter entry that named no account. */
export interface AccountIdNotFound {
  id: string
  reason: string
}

// ---------------------------------------------------------------------------
// Connected accounts (publish targets)
// ---------------------------------------------------------------------------

/**
 * A connected social account: a publish target. Read-only (connecting an account
 * is a web-only OAuth flow). The safe projection only; no tokens are ever exposed.
 */
export interface ConnectedAccount {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  platform: string | null
  accountId: string | null
  accountName: string | null
  accountHandle: string | null
  accountUrl: string | null
  connectionStatus: string | null
  connectionType: string | null
  /** What this connection can do (publish, analytics, ...); platform-shaped. */
  capabilities: Record<string, unknown> | null
  isDefault: boolean
  lastSyncedAt: string | null
  lastValidatedAt: string | null
  createdAt: string | null
}

/** Result of `listConnectedAccounts`: a page of the account's connected social accounts, default first. */
export interface ConnectedAccountListResult extends Paged {
  connectedAccounts: ConnectedAccount[]
}

// ---------------------------------------------------------------------------
// Publish platforms (what a post can target)
// ---------------------------------------------------------------------------

/** One selectable format for a platform (e.g. reel, short, story, thread). */
export interface PlatformFormatInfo {
  value: string
  label: string
}

/**
 * A publish target in the catalog (an item of get_schema kind 'platform'): the platform, its
 * formats, and whether the caller has an active connected account for it. Call
 * getPlatform for the full per-format request shape.
 */
export interface PlatformSummary {
  platform: string
  name: string
  formats: PlatformFormatInfo[]
  /** Whether the caller can publish here now (has an active connected account). */
  connected: boolean
}

/**
 * One platform's full publishing shape (the getPlatform result): the fields,
 * options, and limits a post requires per format, which a client fills as a
 * post's platformSettings.
 */
export interface PlatformSchema {
  platform: string
  name: string
  formats: string[]
  postingModes: string[]
  /** Constrained-field option sets (e.g. visibility, privacyLevel, categoryId). */
  enums: Record<string, readonly unknown[]>
  characterLimits: Record<string, number> | null
  /** Per-format field template: field names + default values (File handles stripped). */
  fieldTemplatesByFormat: Record<string, Record<string, unknown>>
}

// ---------------------------------------------------------------------------
// Style libraries (shared code that projects pin and import, published in frozen versions)
// ---------------------------------------------------------------------------

/** A style library: shared code an account publishes in versions. It has no page in the app, so no `appUrl`. */
export interface StyleLibrary {
  id: string
  /** The 8 character short id: another way to name the library beside its id and its name. */
  shortId: string
  name: string
  description: string | null
  /** The newest version, or null for a style library that has none yet. */
  latestVersion: number | null
  /** How many elements the newest version provides. */
  elementCount: number
  /** ISO timestamp when it was archived, or null while it is live. */
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

/** A published version without its code: what a reader needs to choose one. A published version never changes. */
export interface StyleLibraryVersionSummary {
  version: number
  notes: string | null
  contentHash: string
  /** Each module's name and size in bytes. */
  modules: Array<{ name: string; bytes: number }>
  createdAt: string
  createdBy: string | null
  /** The project and revision the version was published from, when it was. */
  sourceProjectId: string | null
  sourceRevision: number | null
}

/** What every element of a version names: its module and the named export of that module that is the element. */
export interface StyleLibraryElementBase {
  /** Unique in the version: lowercase words joined by hyphens. */
  name: string
  /** Its title in the panel, in Title Case. */
  title: string
  module: string
  export: string
  description: string
  tags: string[]
}

/** A placeable clip a version provides. */
export interface StyleLibraryCodeElement extends StyleLibraryElementBase {
  kind: 'code'
  category: string
  durationSeconds: number
  previewSecond: number
  coverage: 'full' | 'partial'
  widthFraction: number | null
  heightFraction: number | null
  resize: 'scale' | 'reflow'
  /** Each prop's control, as the agent contract describes. */
  propsSchema: Record<string, unknown>
}

/** A transition a version provides. */
export interface StyleLibraryTransitionElement extends StyleLibraryElementBase {
  kind: 'transition'
  family: 'opacity' | 'transform' | 'mask'
  durationSeconds?: number
}

/** One entry of a version's element manifest. */
export type StyleLibraryElement = StyleLibraryCodeElement | StyleLibraryTransitionElement

/** One module of a version as a manifest holds it: its size and the names it exports. */
export interface StyleLibraryModuleInfo {
  name: string
  bytes: number
  exports: Array<{ name: string; kind: string }>
}

/** The version a read selected: the manifest and every module's exports. `code` holds only the module the read named. */
export interface StyleLibraryVersion extends Omit<StyleLibraryVersionSummary, 'modules'> {
  modules: StyleLibraryModuleInfo[]
  elements: StyleLibraryElement[]
  /** The named module's source by name; absent when the read named no module. */
  code?: Record<string, string>
}

/** A project that pins a style library, and the version it pins. */
export interface PinningProject {
  projectId: string
  title: string | null
  version: number
}

/** `getStyleLibrary`: the style library with its versions (newest first, a page at a time) and the version it selected. */
export interface StyleLibraryDetail extends StyleLibrary {
  /** The version asked for, else the newest; null for a library with no version yet. */
  version: StyleLibraryVersion | null
  versions: StyleLibraryVersionSummary[]
  /** Pass as `cursor` for the next page of versions; null on the last. */
  versionsNextCursor: string | null
  /** The projects of the account that pin this style library. */
  pinnedBy: PinningProject[]
}

/** A style library a project pins, as `getProject` reports it. */
export interface ProjectStyleLibrary {
  id: string
  name: string
  /** The pinned version. */
  version: number
  /** The newest version, or null when the pinned style library can no longer be read. */
  latestVersion: number | null
  /** Each version newer than the pinned one, oldest first, with its notes. */
  newerVersions: Array<{ version: number; notes: string | null }>
}

/** Options for `listStyleLibraries`. */
export interface ListStyleLibrariesOptions extends PageOptions, SortOptions<StyleLibrarySort> {
  /** `true` lists ONLY archived style libraries. Archived ones are left out by default. */
  archived?: boolean
  /** A style library name search. */
  search?: string
  /** `account` lists only the account's own libraries, `system` only ContentHero's. Both are listed by default. */
  scope?: 'account' | 'system'
}

/** Result of `listStyleLibraries`: a page of the account's style libraries. */
export interface StyleLibraryListResult extends Paged {
  styleLibraries: StyleLibrary[]
}

/** Options for `getStyleLibrary`: `limit` and `cursor` page the versions. */
export interface GetStyleLibraryOptions extends PageOptions {
  /** The version to read; the newest when absent. */
  version?: number
  /** A module of that version to read with its code; no code is sent without it. */
  module?: string
}

/** One inline module of a publish: its whole `code`, `edits` against the base version's copy (update only), or null to drop it. */
export type StyleLibraryModuleEntry = { code: string } | { edits: unknown } | null

/** Modules of one project, read from its saved state. The `revision` guards against a project that changed. */
export interface StyleLibraryFromProject {
  projectId: string
  modules: string[]
  revision?: number
}

/** What a publish is made of, the same on create and on update. A field left out is not sent. */
export interface StyleLibraryPublishSources {
  notes?: string
  modules?: Record<string, StyleLibraryModuleEntry>
  fromProject?: StyleLibraryFromProject
  /** The version's elements. Left out keeps the base version's; a list replaces them; an empty list clears them. */
  elements?: StyleLibraryElement[]
}

/** Input to `createStyleLibrary`. With `modules`, `fromProject` or `elements` it publishes version 1. */
export interface CreateStyleLibraryRequest extends StyleLibraryPublishSources {
  name: string
  description?: string
}

/** Input to `updateStyleLibrary`: at least one change. */
export interface UpdateStyleLibraryRequest extends StyleLibraryPublishSources {
  /** A string, or null or an empty string to clear it; left out leaves it. */
  description?: string | null
  /** The version a publish builds on. */
  baseVersion?: number
}

// ---------------------------------------------------------------------------
// Favorites & archive (universal set/clear across asset types)
// ---------------------------------------------------------------------------

/** The asset types that can be favorited. */
export type FavoriteAssetType = (typeof FAVORITE_ASSET_TYPES)[number]

/** The asset types that can be archived. */
export type ArchiveAssetType = (typeof ARCHIVE_ASSET_TYPES)[number]

/**
 * The target of a favorite / unfavorite call: a media item by its `mediaId` (one output, `a1B2c3D4-2`, an upload,
 * stock), or any other item by its `assetType` and `id`. A bare id for a generation with several outputs is refused
 * with the outputs listed, because it names none of them.
 */
export type FavoriteInput = ({ mediaId: string } | { assetType: FavoriteAssetType; id: string }) & {
  /** Defaults to true. Pass false to clear the favorite. */
  favorited?: boolean
}

/** The kinds `share` names by `assetType` and `id`. Media is named by its media ids instead. */
export type ShareAssetType = 'project'

/** Make an item's public link, or revoke it (`share`), named by its `assetType` and `id`. Today a project's live link. */
export interface ShareItemInput {
  assetType: ShareAssetType
  /** The item's id. */
  id: string
  /** Defaults to true. Pass false to revoke the link; a revoked link stays dead. */
  shared?: boolean
}

/** A project's public live link as it now stands. */
export interface ProjectShare {
  shared: boolean
  /** The public address, which shows the project as it is now; null when it is not shared. */
  shareUrl: string | null
}

/** Share media made in Studio as one public link (`share`). */
export interface ShareMediaInput {
  /**
   * One or more outputs of the caller's finished generations, by the media ids every media read prints. One output
   * is its generation's link, opened at that output; several are a new link to them as a set. To stop sharing, one id
   * names its generation's link.
   */
  mediaIds?: string[]
  /** A title for a set of two or more. */
  title?: string
  /** Defaults to true. Pass false to stop sharing: one media id, or the link as `shareUrl`. A stopped link never opens again. */
  shared?: boolean
  /** With `shared: false`, the media link to stop: a generation's page or a set's. */
  shareUrl?: string
}

/** The target of a `share` call: media by its media ids (or a media link to stop), or any other item by `assetType` and `id`. */
export type ShareInput = ShareMediaInput | ShareItemInput

/** A public link to media made in Studio, or that it stopped. */
export interface MediaShare {
  shared: boolean
  /** The public page; null once it is no longer shared. */
  shareUrl: string | null
  /** The media the page shows, in order: every one named, less any that could not be shared. None once stopped. */
  mediaIds: string[]
}

/** The target of an archive / unarchive call: an item by its `assetType` and `id`. A media file is trashed instead. */
export type ArchiveInput = {
  assetType: ArchiveAssetType
  id: string
  /** Defaults to true. Pass false to restore. */
  archived?: boolean
}

/** The asset types that can be permanently deleted. */
export type DeleteAssetType = (typeof DELETE_ASSET_TYPES)[number]

/** The target of a `delete` call. `confirm: true` is required: the delete is permanent. */
export type DeleteInput = {
  assetType: DeleteAssetType
  id: string
  confirm: true
}

export interface DeleteResult {
  deleted: true
  assetType: DeleteAssetType
  /** The deleted item's UUID (a template's id). */
  id: string
  /** Said when something survives the delete (an avatar's looks). */
  message?: string
}

/** A media file to move to the Trash, or to restore from it. */
export interface TrashInput {
  mediaId: string
  /** Defaults to true. Pass false to restore. */
  trashed?: boolean
}

// ---------------------------------------------------------------------------
// Editor / canvas ops (programmatic parity with the manual UI + in-app agent)
// ---------------------------------------------------------------------------

/** Which write model a project's composition uses: 2D canvas layers or a 1D editor timeline. */
export type EditorSurface = (typeof PROJECT_TYPES)[number]

/** One op in the shared editor/canvas op vocabulary. Opaque here: shaped by the reducer for the
 *  project's type (canvas layer/slide ops, or timeline clip ops). Every op has an `op` name. */
export interface EditorOp {
  op: string
  /**
   * Optional client-generated stable id (uuid) for this op. When omitted, `applyEditorOps` generates one
   * for you ONCE per call, before sending, and repeats it on every retry of that call. It is the op's identity across
   * its whole lifecycle: the server persists it, the unique-per-project constraint makes a retried op idempotent
   * (the replay returns the committed revision, and an op that started a job returns its handle again), and a live
   * editor client uses it to ignore the broadcast echo of its own edit.
   */
  opId?: string
  [key: string]: unknown
}

/** Input to `applyEditorOps`. */
export interface ApplyEditorOpsInput {
  /** The project to edit. Its `type` selects the op vocabulary (canvas layers vs timeline clips). */
  projectId: string
  /** The ops to apply, in order. */
  ops: EditorOp[]
  /**
   * The project revision you last read: the one contract of `updateProject` and `applyEditorOps`. An edit built on an
   * older revision still applies when no change since touched what it touches, and the result says it was rebased.
   * When one did, nothing is written and a `ConflictError` carries `currentRevision` and `overlap`: read the project
   * again and redo the edit; the client never retries it. When omitted, the edit applies to the project as it is.
   */
  expectedRevision?: number
  /** A short human intent for the edit (attribution + observability). */
  userIntent?: string
  /**
   * Apply the ops without saving them: the result says what the batch would do (each op applied or refused, and every
   * clip a delete would remove beyond the ones it names) and the project is left unchanged.
   */
  dryRun?: boolean
  /*
    ⛔ `includeRenderUrl` WAS RETIRED ON 2026-10-04, with `renderUrl` on the result and on ProjectDetail.
    It made an edit (and a read) render and SAVE a cover, and the url it returned was the stored address, which an
    API key cannot download. See the result with `view({ projectId, render: true })`.
  */
}

/**
 * A finding from the compiler about one clip's or layer's code. The app compiles the code whenever an op writes it:
 * an error refuses the op, and a warning lets it apply while naming what may go wrong. Code an op only carries (an
 * undo puts it back) applies either way, with its findings, so an undo never fails over code the project already held.
 */
export interface CodeDiagnostic {
  /** The clip on a timeline, or the layer on a canvas, whose code it is. */
  itemId: string
  severity: 'error' | 'warning'
  /** The kind of finding, for a caller that branches on it. The app can add kinds; `message` always explains. */
  code: string
  /** The finding, written for the code's author. */
  message: string
  /** 1-based. Absent for a finding about the code as a whole. */
  line?: number
  /** 1-based. */
  column?: number
  /** The author's line as written, indentation kept so `column` points into it. */
  snippet?: string
}

/** The per-op outcome (type-agnostic; created ids normalized across project types). */
export interface EditorOpResult {
  op: string
  /** The op's stable id (the one you sent, or the one generated for you), echoed back for every op. */
  opId: string
  ok: boolean
  error?: string
  warnings?: string[]
  createdIds?: string[]
  /** For an async effect op (remove_background, separate_layers): the studio_outputs id of the dispatched job. Wait
   *  on it with `getStatus` and kind `'output'` (its record, and so its short id, is written when the job runs).
   *  Present only on a successfully-dispatched async op. */
  generatingOutputId?: string
  /** That job's result in the app, beside `generatingOutputId`. Absent from an older server. */
  generatingAppUrl?: string
  /** For `copy_project_modules`: the modules copied into this project, by name. */
  copiedModules?: string[]
  /** For `copy_project_modules`: the modules not copied, each with the reason. Present when any was refused. */
  refusedModules?: Array<{ name: string; reason: string }>
  /** Clips the op removed beyond the ones it named: each with its track and why (taken by linkage with a removed
   *  main-track clip or cut with it on a linked track, the rest of a group, a removed clip's caption, or anchored to a
   *  moment that was cut). On every delete, possibly empty;
   *  on another op only when it removed something. Absent from an older server. */
  removedWith?: Array<{ clipId: string; trackId: string; reason: 'linked' | 'group' | 'caption' | 'anchored' }>
  /** Tracks the op left empty and so removed. Present with `removedWith`. */
  removedTracks?: string[]
  /** The compiler's findings for code this op wrote or carried. An error among them is why `ok` is
   *  false; warnings ride on an op that applied. */
  diagnostics?: CodeDiagnostic[]
}

/** Result of `applyEditorOps`: the new revision + per-op results. */
export interface ApplyEditorOpsResult {
  // No `surface`: it equaled the project's `kind` once the vocabularies converged, and returning the same
  // value under two names is what this change removed.
  revision: number
  results: EditorOpResult[]
  /**
   * What the batch left wrong, or possibly wrong, that the project did not hold before it: a clip reading what a module
   * no longer provides, a module's change reaching the clips that import it, a compiler warning in code it reached.
   * Present only when the batch added any.
   */
  documentWarnings?: DocumentFinding[]
  /** Present when the edit was built on an older revision and applied anyway: the revision it was built on and the one it was applied over. */
  rebased?: { fromRevision: number; overRevision: number }
  /** True when the batch ran as a dry run: the results say what it would do, and nothing was saved. */
  dryRun?: true
}

/**
 * One problem the project's code or modules hold, as the editor's problems list shows it: the same derivation for an
 * edit's `documentWarnings` and a read's `findings`.
 */
export interface DocumentFinding {
  /** The clip, the project module (by its name without the `@project/` prefix), the pinned style library (by its name without the `@style/` prefix) or the track it is in. */
  subject: { clipId: string } | { module: string } | { styleLibrary: string } | { trackId: string }
  severity: 'error' | 'warning' | 'info'
  /** The compiler's code for it, as `missing-export`, `missing-member` or `unused-module`. */
  code: string
  message: string
  /** 1-based, on the subject's own code. */
  line?: number
  column?: number
  snippet?: string
  source: 'compile' | 'reference' | 'render' | 'purity' | 'geometry'
}

/**
 * A project's type: an editor project (video timeline) or a canvas project (slides and layers).
 *
 * Named `type` since sdk 0.4.16 (2026-09-27). It was `kind`, then `surface`; neither read as what it is.
 */
export type ProjectType = (typeof PROJECT_TYPES)[number]

/** Lightweight project list item (spans both types), from `listProjects`. */
export interface ProjectSummary {
  id: string
  /** The item's 8-character public id, used in app links and shown to people; `id` stays the UUID. */
  shortId: string
  /** This item in the app: open it in the browser. Built from the id alone: the API path on the app host. */
  appUrl: string
  /** 'editor' or 'canvas'. */
  type: string
  title: string
  orientation: string
  width: number
  height: number
  thumbnailUrl: string | null
  /** How the cover is chosen: 'auto' follows the composition, 'frame' is a chosen moment, 'upload' an image. */
  coverSource: 'auto' | 'frame' | 'upload'
  /** The chosen frame when `coverSource` is 'frame' (a canvas slide's index among its visible slides); else null. */
  coverFrame: number | null
  isArchived: boolean
  isFavorited: boolean
  createdAt: string | null
  updatedAt: string | null
}

/**
 * A project's full detail, from `getProject` (read-before-write) and returned by `createProject`. Extends
 * the summary with the composition `state` + `revision` (pass the revision back as `applyEditorOps`'s
 * `expectedRevision`) plus the link fields.
 */
/** One clip group on the timeline: its members share a groupId, and the ordinal/name are stamped on each.
 *  Rolled up by get_project so you can list groups + resolve members without scanning every clip. */
export interface GroupSummary {
  id: string
  /** Stable "Group N" number, assigned at creation and never renumbered. */
  ordinal: number | null
  /** Optional user/agent-set name (via update_group); null means show "Group {ordinal}". */
  name: string | null
  memberClipIds: string[]
}

/**
 * A clip as a timeline summary read lists it (`ProjectDetail.state.tracks[].items[]` at the default detail). `disabled`
 * is present only when the clip is switched off, and then it does not play.
 */
export interface ProjectSummaryClip {
  id: string
  type: string
  from: number
  durationInFrames: number
  trackId: string
  startFromSeconds?: number
  speed?: number
  disabled?: true
  /** Level in dB, present only when not 0; `null` means muted. Audio and video clips only. */
  volume?: number | null
  /** Fade lengths in seconds, present only when set above 0. Audio and video clips only. */
  fadeInSeconds?: number
  fadeOutSeconds?: number
  groupId?: string
  groupOrdinal?: number
  [key: string]: unknown
}

/**
 * A track as a timeline summary read lists it. `isPrimary`, `muted` and `hidden` are each present only when set: a
 * muted track keeps its picture and loses its sound, a hidden track contributes neither picture nor sound.
 */
export interface ProjectSummaryTrack {
  id: string
  name: string
  trackType?: string
  isPrimary?: true
  muted?: true
  hidden?: true
  items: ProjectSummaryClip[]
  transitions?: unknown
}

export interface ProjectDetail extends ProjectSummary, ProjectSettings {
  revision: number
  /** The open comment threads on the project, in one line that names `listComments`. Absent when none is open. */
  commentSummary?: string
  /** The full composition state (`{ slides }` for canvas, `{ tracks }` for the editor timeline). */
  state: unknown
  /** Timeline clip groups rolled up from the clips. Empty for canvas. Use to list/target groups
   *  (update_group to rename, update_clips with `groupId` to bulk-edit a whole group). */
  groups: GroupSummary[]
  assetReferences: unknown
  brandKitId: string | null
  exportedCardId: string | null
  exportedUrl: string | null
  shareId: string | null
  /** The project's public live link, which shows the project as it is now; null when it is not shared (`share`). */
  shareUrl: string | null
  favoritedAt: string | null
  archivedAt: string | null
  /**
   * The scope the read applied, present only when `state` is PART of the document: a timeline's frame window and
   * track (`fromFrame`/`toFrame`/`trackId`, for the summary and `detail: 'full'` alike), or the one canvas slide it
   * found (`slideId`). Never write a scoped `state` back as if it were the whole composition.
   */
  scope?: ProjectReadScope
  /**
   * What the project's code and modules hold that is wrong or unused, over the whole project. Editor projects with code
   * only; absent when there are none.
   */
  findings?: DocumentFinding[]
  /**
   * The coordinate space LAYER GEOMETRY is expressed in. This is NOT `width`/`height`.
   *
   * `width`/`height` are the project's OUTPUT resolution (what a render produces). Layer boxes and
   * positions are in PREVIEW dims, the project scaled to a 960px longest edge, so a 2168x1152 project has
   * a 960x510 layer space. The two differ by 2.26x there, and nothing in the response previously said so,
   * which meant an external caller sizing a layer from `width`/`height` was silently wrong: an oversized
   * box is valid input, so no error was ever raised.
   *
   * Use it for any absolute geometry, and pass it as layerWidth/layerHeight for a FULL-FRAME layer.
   */
  compositionSpace?: { width: number; height: number }
  /** The style libraries the project pins, each with the newest version and the notes of the versions after the pinned one. Absent when it pins none. */
  styleLibraries?: ProjectStyleLibrary[]
}


/**
 * Where a summarized clip's content comes from (gap closure D6): a file (its `assetId`, the id `view` and `getMedia`
 * take, and the window of the file it plays, in the file's seconds) or code (the project modules it imports). Text and
 * shape clips have none. `assetId` is absent for a file that is not one of the account's stored objects.
 */
export type ClipSourceSummary =
  | { kind: 'file'; assetId?: string; inSec: number; outSec: number }
  | { kind: 'code'; imports: string[] }

/** Where one second of a recording plays on the timeline: every clip cut from it that plays it, and the frame. */
export interface SourceTime {
  atSec: number
  frames: Array<{ clipId: string; frame: number }>
}

/**
 * One module of a project in the index (`ProjectParts.modulesIndex`): `usedBy` counts the clips that reach it, directly
 * or through other modules; `unused` is true when none does; `bytes` is the size of its source. Never its code.
 */
export interface ModuleIndexEntry {
  name: string
  usedBy: number
  unused: boolean
  bytes: number
}

/** A part a `getProject` read named. */
export type ProjectPartName = 'clips' | 'modules' | 'sourceTimes' | 'modulesIndex'

/**
 * A `getProject` read that names parts (`clipIds`, `moduleNames`, `sourceAssetId` with `atSec`): the project named and
 * exactly those parts, nothing else of the document; `parts` says which. `state.clips` holds each clip named (its
 * summary line, or every property and its code at `detail: 'full'`, with the modules it imports), `state.modules` each
 * module named with its code, `state.missing` the names that named nothing. `sourceTimes` places each second asked:
 * every clip cut from that recording that plays it and its frame, none where it was cut out. `findings` lists only the
 * problems of what was returned. Tell it from a whole read with `isProjectParts`.
 */
export interface ProjectParts {
  id: string
  shortId: string
  appUrl: string
  type: string
  title: string
  revision: number
  /** The rate every frame number here counts at. */
  fps: number
  parts: ProjectPartName[]
  /** The layer space a full clip's geometry is in (`ProjectDetail.compositionSpace`), with full clips only. */
  compositionSpace?: { width: number; height: number }
  state?: { clips?: Array<Record<string, unknown>>; modules?: Record<string, string>; modulesNotIncluded?: unknown[]; missing?: string[] }
  sourceTimes?: SourceTime[]
  /** The modules' index (`GetProjectOptions.modulesIndex`): each one's name, use and size, without code. */
  modulesIndex?: ModuleIndexEntry[]
  findings?: DocumentFinding[]
}

/** Whether a `getProject` answer is a read of named parts rather than the whole project. */
export function isProjectParts(p: ProjectDetail | ProjectParts): p is ProjectParts {
  return Array.isArray((p as ProjectParts).parts)
}

/** Options for `getProject`. */
export interface GetProjectOptions {
  detail?: (typeof DETAIL_LEVELS)[number]
  fromFrame?: number
  toFrame?: number
  trackId?: string
  slideId?: string
  /**
   * Read exactly these clips and nothing else of the project (`ProjectParts`): each clip's summary line, or every
   * property and its code with the modules it imports at `detail: 'full'`. Not with a frame window, track or slide.
   */
  clipIds?: string[]
  /** Read exactly these project modules' code (`ProjectParts`). */
  moduleNames?: string[]
  /** With `atSec`: where those seconds of this asset play on the timeline (`ProjectParts.sourceTimes`). */
  sourceAssetId?: string
  atSec?: number[]
  /** Read the index of the project's modules (`ProjectParts.modulesIndex`): name, use and size, without code. A part, read alone like the others. */
  modulesIndex?: boolean
}

/** What a `getProject` read was narrowed to (see `ProjectDetail.scope`). */
export interface ProjectReadScope {
  fromFrame?: number
  toFrame?: number
  trackId?: string
  slideId?: string
}

/** One live participant in `view`: who is present and on what surface/scope. */
export interface LiveContextParticipant {
  userId: string
  sessionId: string
  /** The surface they are on: 'canvas' | 'editor' | 'studio' | 'content' | future surfaces. */
  surface: string
  projectId: string | null
  cardId: string | null
  /** ISO timestamp of their last activity. */
  updatedAt: string
}

/**
 * Something a `view` answer carries that is not ready yet (gap closure D3): a render's page, a sound analysis, an evidence
 * sheet's frames. It says since when, by when it is expected (from how long the same work recently took; absent when
 * nothing measured says), the exact inputs that read it again (`readWith`: a render's id and page, never the request
 * that started it, which would render it again), and why it has not ended when it is blocked or late.
 */
export interface PendingPart {
  status: 'pending'
  since: string
  expectedBy?: string
  readWith?: { renderId: string; page?: number }
  reason?: string
  /** What a running job last reported of its work: its stage and, while it moves bytes, how far. Absent when it reported nothing. */
  progress?: PendingProgress
  /** What the user pays when the work is done, in credits: present only for work that is priced. */
  price?: { credits: number }
}

/**
 * A running job's last report, a few seconds old at most. `bytes` never goes down within a job and never passes
 * `totalBytes`. `totalBytes` is present only when the source states its size: absent, how far along it is cannot be said,
 * so show that it is working, never a guessed share.
 */
export interface PendingProgress {
  /** The step it is in, such as `downloading` or `storing`. */
  stage?: string
  /** 0 to 1 through the current step, when the step can say. */
  fraction?: number
  /** Bytes moved so far. */
  bytes?: number
  /** The whole transfer's size, when the source states it. */
  totalBytes?: number
  /** The measured rate, in bytes per second. */
  rateBytesPerSec?: number
  /** Seconds left at the current rate, when the size is known. */
  etaSec?: number
  /** The try in progress, counted from 1, and how many it may make. */
  attempt?: number
  maxAttempts?: number
  /** When the job last reported, so a quiet job can be told from a stuck one. */
  reportedAt?: string
}

/** A file a blocked render names, as the person knows it: its media id and its name, either null when it could not be read. */
export interface MediaLabel {
  mediaId: string | null
  name: string | null
}

/**
 * The files a render the user's computer did not finish names, beyond its reason: `stalled`, the files the computer
 * could not read, each with why in the computer's words; `localOnly`, the files the cloud cannot draw instead because
 * each original is only on a computer, with no uploaded copy the cloud's render would read. The one shape the server
 * builds and every surface reads. `cloudOnly`, the parts of the work no computer draws (the sound alone of a range, a
 * score's bake), each in words: kept on the computer, they are refused rather than drawn in the cloud unasked.
 */
export interface BlockedDetail {
  stalled?: Array<MediaLabel & { reason: string }>
  localOnly?: MediaLabel[]
  cloudOnly?: string[]
}

/**
 * Why a render could not be made, on `rendered.error`, `renderedSound.error` and `clip.error`. `render_busy` means
 * rendering has no room right now and carries `retryAfterSeconds`, the whole seconds (at least one) after which the same
 * request is worth sending again; `view` waits that out itself when the caller's `wait` allows, and otherwise returns
 * the error with the field untouched. `device_blocked` means the user's own computer, where the render was kept, did not
 * finish it: not a failure, and nothing was spent. It carries `reason`; `stalled`, the files the computer could not read
 * and why; `localOnly`, the files whose original is only on that computer, which the cloud cannot draw; `cloudOnly`, the
 * parts of the work only the cloud draws; and when the
 * cloud could draw it, `retryWith` (the `maxCredits` to call again with, once the user agrees) and `cloud` (what it would
 * cost there, when it can be told).
 */
export interface RenderError extends BlockedDetail {
  code: string
  message: string
  retryAfterSeconds?: number
  reason?: string
  retryWith?: { maxCredits?: number }
  cloud?: { credits: number; estimatedSeconds: number }
}

/** Something a `view` answer carries that could not be made, with why. */
export interface FailedPart {
  status: 'failed'
  since: string
  reason: string
}

/** One change the server made to a request, with why: what was asked, what was used. */
export interface Adjustment {
  field: string
  asked: unknown
  used: unknown
  reason: string
}

/**
 * The live part of a `view`: what the user is looking at.
 *
 * `context` is the most-recent-active session's context: a discriminated `{ surface, ...surfaceState }` object carrying
 * the focus (e.g. `focusedSlideId`, `playheadFrame`) and current selection, with a short-lived `snapshotUrl` of the live
 * viewport ONLY when the read was made with `capture: true`. Null when no session is live.
 */
export interface LiveViewResult {
  context: Record<string, unknown> | null
  /** Metadata for that default participant, or null when no one is live. */
  participant: LiveContextParticipant | null
  /** Every currently-live participant, most-recent first, for multi-human callers. */
  participants: LiveContextParticipant[]
}

/**
 * The result of `view` (gap closure D4): the parts the request named, each present only when asked.
 *
 * - `live` (`LiveViewResult`): what the user is looking at, for a view that renders nothing and names no source, or one
 *   that adds `live: true` to a render.
 * - `rendered`: the picture or sound job answer: `{ renderId, status: 'ready' | 'pending' | 'failed', since, readWith?
 *   (while pending), reason?, expiresAt, kind, ... }`. A picture carries its page's images (`dataUrl`, `frames`, or
 *   `sheets`), `sampled: { count, frames }` (what was drawn), `adjusted?: Adjustment[]` (what the server changed, with
 *   why), `width`, `height`, `pixelsPerCompositionUnit`, `region?`, `scope?` and `missingIds?` (a render narrowed by
 *   `trackIds`/`clipIds`). A sound carries its measurement, `leveled: false` (before an
 *   export's delivery leveling), `audioMap` (`AudioMapAnswer`) and `sheet` (`EvidenceSheet`) on the first page, both
 *   on the sound's own seconds from the range's start; a pending one names the render to read in `readWith`.
 * - `renderedSound`: when `video` was asked on a surface that cannot take video, the range's frames come back in
 *   `rendered` and its sound measurement here.
 * - `clip`: a source (`assetId`, `mediaUrl` or `contentId`): `{ url | contentId and slide?, type, fromSec?, toSec?,
 *   durationSeconds?, layout?, page?, pages?, sampled?: { count, atSec? }, adjusted?, pixels?: { width, height,
 *   pixelsPerSourcePixel, region? }, missingAtSec?, keyframes?: [{ atSec?, dataUrl }], sheets?: [{ atSec: number[],
 *   columns, rows, width, height, dataUrl }], keyframeError?, sound?, audioMap?, sheet?, picture?, error?: { code,
 *   message } }`. Its frames come in pages, each image naming its seconds; `sampled.count` is how many were drawn across
 *   every page (`sampled.atSec` only on a page whose frames could not be read). `sound`, `audioMap` and `sheet` are the
 *   sound part: present only when `sound` was asked, over the window named, on the first page. A post is named by its
 *   `contentId` (and `slide`) in place of a `url`. An image slide of a carousel comes back as `type: 'image'` with its one
 *   image in `keyframes` (no `atSec`), at the `width` asked.
 * - `picture` (and `clip.picture` for a source): the picture analysis asked by `find`, `where` and `picture`
 *   (`PicturePart`, `ProjectPicturePart`), or why there is none yet.
 */
export interface ViewResult {
  live?: LiveViewResult
  rendered?: Record<string, unknown>
  renderedSound?: Record<string, unknown>
  clip?: Record<string, unknown>
  /** A project window's picture analysis, from its clips' sources (a source's rides on `clip.picture`). */
  picture?: ProjectPicturePart
  /** A project window's level reading (`levels`): each sounding clip as heard, and where anyone speaks. */
  levels?: LevelsPart
  /**
   * A comment thread (`commentId`): the thread as `listComments` reports it, plus `shown`: what was drawn on the
   * images in `rendered` (`kind`, `frames`, `span`, `slideId`, `drawn`, `clips`, `note`).
   */
  comment?: Record<string, unknown>
}

/** A located box, normalized to the frame. */
export interface PictureBox {
  x: number
  y: number
  w: number
  h: number
}

/** One clip a project's moment or track plays on, in timeline frames. */
export interface PictureOnTimeline {
  clipId: string
  trackId: string
  fromFrame: number
  toFrame: number
}

/** What found a moment or a thing, one vocabulary for `find` and `where`: the picture, text on screen, the spoken words, the open-vocabulary detector, the pointer detector. */
export type PictureFoundBy = 'picture' | 'screen' | 'words' | 'detector' | 'pointer'

/** A moment `find` names: its span, its best sample, and what found it (`picture`, `screen` or `words`). */
export interface PictureMoment {
  fromSec: number
  toSec: number
  peakSec: number
  score: number
  by: Array<Extract<PictureFoundBy, 'picture' | 'screen' | 'words'>>
  /** The on-screen text that matched, when the screen found it. */
  screenText?: string
  timeline?: PictureOnTimeline[]
}

/** A keyframe of a track: its box at that second, between two the box moves in a straight line. */
export interface PictureKeyframe extends PictureBox {
  atSec: number
  score?: number
  label?: string
}

/**
 * One thing followed through the frames: its span, how each edge was placed, its median box, what found it, and its
 * keyframes. `path` `frame` means the keyframes are cut from a box on every frame; `sample`, that they are the frames the source read.
 */
export interface PictureTrack {
  fromSec: number
  toSec: number
  edges: [string, string]
  box: PictureBox
  score: number
  label?: string
  by?: Array<Extract<PictureFoundBy, 'detector' | 'screen' | 'pointer'>>
  path?: 'frame' | 'sample'
  boxes: PictureKeyframe[]
}

/** The frame that confirms a candidate, and the seed a track of it is followed from: a second of the source and a box on its frame. */
export interface PictureSeed {
  atSec: number
  box: PictureBox
}

/**
 * One thing a `where` found: its span, edges, one `box` (the median, never the keyframes: a `track` answers the box on
 * every frame), what found it, its `id` (pass it as `track`), its `confidence` (0 to 1) and the `check` frame to view
 * to confirm it.
 */
export interface PictureCandidate extends Omit<PictureTrack, 'boxes'> {
  id: string
  confidence: number
  check: PictureSeed
}

/** A frame of a project's timeline and the clip that plays it there. */
export interface PictureOnFrame {
  clipId: string
  trackId: string
  frame: number
}

/**
 * A candidate on a project's timeline: where it plays as spans of timeline frames on the clips that play it
 * (`timeline`), never as seconds of its source, and its `check` frame on a clip. Its `id` is the source's, passed to
 * `track` unchanged.
 */
export interface ProjectCandidate extends Omit<PictureCandidate, 'fromSec' | 'toSec' | 'check'> {
  timeline: PictureOnTimeline[]
  check: PictureOnFrame & { box: PictureBox }
}

/** A keyframe of a project's track: its box on a frame of the clip that plays it. */
export interface ProjectKeyframe extends PictureOnFrame, PictureBox {
  score?: number
  label?: string
}

/** One thing followed through a project's frames: where it plays, and its keyframes on the frames of the clips that play them. */
export interface ProjectTrack extends Omit<PictureTrack, 'fromSec' | 'toSec' | 'boxes'> {
  timeline: PictureOnTimeline[]
  boxes: ProjectKeyframe[]
}

/** Where a screen recording's pointer rests: its span, its shape (`kind`) and its box. */
export type PicturePointerRest = { fromSec: number; toSec: number; kind: string } & PictureBox

/** A part of a picture answer that is not there, with why. */
export type PictureNotReady = PendingPart | FailedPart | { status: 'unavailable'; reason: string }

/**
 * A source's picture analysis over a window (`find`, `where`, `picture`), or why there is none yet. Every list in it
 * pages by one cursor: a page holds `limit` of each, and `nextCursor`, passed back as `cursor`, reads the next page of
 * all of them. `cost.credits` is what the user was charged for answering it, when they were charged. Times are the source's seconds.
 */
export type PicturePart =
  | {
      status: 'ready'
      version: number
      source: { durationSec: number; width: number; height: number; frameRate: number; stepSec: number }
      /** `full`, or `shots` (coarse: one picture per shot) while the full analysis is made, which `remeasuring` follows. */
      tier: 'shots' | 'full'
      remeasuring?: PendingPart | FailedPart
      find?: { query: string; moments: PictureMoment[] } | PictureNotReady
      /** Candidates, best first: for a phrase (`query`), or for a class of thing the file's own scan tracked (`detector`). */
      where?: { query: string; candidates: PictureCandidate[] } | { detector: (typeof PICTURE_DETECTORS)[number]; candidates: PictureCandidate[] } | PictureNotReady
      /** One thing followed from its seed: a track per stretch it is seen. */
      track?: { seed: PictureSeed; tracks: PictureTrack[] } | PictureNotReady
      picture?: {
        fromSec: number
        toSec: number
        cuts: number[]
        fades: unknown[]
        black: unknown[]
        camera: unknown[]
        text: Array<{ fromSec: number; toSec: number; text: string } & PictureBox>
        faces: Array<{ fromSec: number; toSec: number } & PictureBox>
        /** Where a screen recording's pointer rests; none on footage with no pointer. */
        pointer: PicturePointerRest[]
      }
      nextCursor?: string
      cost?: { credits: number }
    }
  | PictureNotReady

/** A span of timeline frames on the clip that plays it. */
type PictureOnClip<T> = PictureOnTimeline & T

/** A project window's picture analysis on the timeline: every time a span of timeline frames, on the clip that shows it. */
export interface ProjectPictureWindow {
  /** Frames where a source's own picture cuts, as the timeline shows them. */
  cuts: number[]
  fades: Array<PictureOnClip<{ direction: 'in' | 'out'; color: 'black' | 'white' }>>
  black: PictureOnTimeline[]
  camera: Array<PictureOnClip<{ move: string }>>
  text: Array<PictureOnClip<{ text: string } & PictureBox>>
  faces: Array<PictureOnClip<PictureBox>>
  pointer: Array<PictureOnClip<{ kind: string } & PictureBox>>
}

/**
 * A source's part as a project answers it: a moment carries its timeline beside its seconds; where, track and the
 * analysis are in timeline frames only (a thing the edit cut out is not in them), and a source has no cursor of its own.
 */
export type ProjectSourcePart =
  | (Omit<Extract<PicturePart, { status: 'ready' }>, 'picture' | 'nextCursor' | 'where' | 'track'> & {
      where?: { query: string; candidates: ProjectCandidate[] } | { detector: (typeof PICTURE_DETECTORS)[number]; candidates: ProjectCandidate[] } | PictureNotReady
      /** The seed where it plays (absent when the edit cut that second out), and what it followed. */
      track?: { seed: { box: PictureBox } & Partial<PictureOnFrame>; tracks: ProjectTrack[] } | PictureNotReady
      picture?: ProjectPictureWindow
    })
  | PictureNotReady

/**
 * One stretch of a clip as heard: timeline frames `[fromFrame, toFrame)` and its loudness in LUFS, null for silence.
 */
export type LevelStretch = [fromFrame: number, toFrame: number, lufs: number | null]

/** One sounding clip of a level reading. */
export interface ClipLevels {
  clipId: string
  trackId: string
  /** The clip's type (`audio`, `video`, a graphic's `code`, ...). */
  type: string
  /** True when the clip's transcript has words in the window: it carries a voice. */
  voice: boolean
  /** Where it sounds in the window: timeline frames `[from, to)`. */
  span: [number, number]
  /** Its loudness as heard (after its volume, volume keyframes, fades and mute), in stretches; null when none of it is known. */
  level: LevelStretch[] | null
  /** Its mean loudness while anyone speaks, and while no one does; null when silent there or there are no such frames. */
  whileSpeech: number | null
  withoutSpeech: number | null
  /** Why its level, or part of it, is not known. Absent when all of it is. */
  unknown?: string
}

/**
 * A project window's level reading (`view` with `levels`): every sounding clip's loudness as heard, from the saved
 * project's plan and its sources' stored loudness, and where anyone speaks. Frames are the timeline's own.
 */
export type LevelsPart =
  | {
      status: 'ready'
      fps: number
      /** The window read: timeline frames `[fromFrame, toFrame)`. */
      window: { fromFrame: number; toFrame: number }
      /** Where anyone speaks: timeline frames `[from, to)`. */
      speech: Array<[number, number]>
      clips: ClipLevels[]
    }
  | { status: 'unavailable'; reason: string }

/**
 * A project window's picture analysis: each source its clips play, by its `assetId`, with its part (every moment and
 * track naming the clips it plays on), the clips the analysis does not see and why (`no_file`: code, text or a shape;
 * `still`: an image; `not_stored`: a file not stored here), one `nextCursor` for every list, and `cost.credits` when the user was charged.
 */
export type ProjectPicturePart =
  | {
      status: 'ready'
      version: number
      fps: number
      fromFrame: number
      toFrame: number
      sources: Array<{ assetId: string; part: ProjectSourcePart }>
      /** The edit's own cuts, in timeline frames: where a clip starts where the one before it ends without playing on from it. Pages with the other lists. */
      editCuts?: number[]
      unseen: Array<PictureOnTimeline & { why: 'no_file' | 'still' | 'not_stored' }>
      nextCursor?: string
      cost?: { credits: number }
    }
  | { status: 'unavailable'; reason: string }

/** The classes of thing a source's own analysis tracks, which `view`'s `detector` takes. */
export type ViewDetector = (typeof PICTURE_DETECTORS)[number]

/** What `view`'s `track` takes: a candidate's id from a `where` answer, or a time of the source and a box on its frame (normalized to the frame, inside it). */
export type ViewTrackInput = string | PictureSeed

/** Options for `view`. */
export interface ViewInput {
  /** Scope to a specific project's presence (editor/canvas). Omit for the caller's most-recent surface anywhere. */
  projectId?: string
  /**
   * Opt in to vision: also ping the live tab for a fresh viewport screenshot at read time, returned as a
   * short-lived `snapshotUrl`. Default false = structured-only (fast, never touches the live page). To see the
   * COMPOSED OUTPUT (not the user's screen) use `render` instead.
   */
  capture?: boolean
  /**
   * Opt in to a render of your work so you can verify it while iterating, without exporting. `true` renders the
   * current focus point as one image. For an editor timeline, name several frames as a list (`frames`), as a rate over
   * a range (`perSecond` with `fromFrame`/`toFrame`), or as a count spread over a range (`count`); you get exactly the
   * frames you name. Frames that fit one response come back one by one; more come back as contact sheets, each frame
   * numbered under its tile, split into pages. Set `sound` to render a range's mix and measure it instead. A render is a
   * job: the answer carries `rendered.renderId`, what finished within the wait, and which pages are ready; read the
   * rest with `renderId` and `page`. Ephemeral (counts against no quota) and does not need a live tab. To see and hear
   * a source rather than your edit, name a clip of yours with `assetId` or `mediaUrl`, or a tracked post's video with
   * `contentId` (and `slide` for a carousel).
   */
  render?: boolean
  /** Editor: which single timeline frame. Omit to render the current playhead frame. */
  frame?: number
  /** Canvas: which slide (id). Omit to render the focused slide. */
  slideId?: string
  /** Canvas: which slide (1-based index; alternative to `slideId`). */
  slideIndex?: number
  /** Add what the user is looking at (`live`) to a render. A view that renders nothing returns it already. */
  live?: boolean
  /**
   * Render only these tracks (every clip on them) and clips, picture and sound, on the timeline's own frame numbers,
   * leaving the project untouched. Either or both; the union draws. The answer echoes `scope` and any `missingIds`.
   */
  trackIds?: string[]
  clipIds?: string[]
  /** Start timeline frame of the range (edit space), for several frames, sound or video. Omit to start at the beginning. */
  fromFrame?: number
  /** End timeline frame of the range. Omit to run to the end. */
  toFrame?: number
  /**
   * How many frames to spread from the first frame of the range, or of a source's window, to its last, both included.
   * Omit for one frame at the focus point, or about one a second of a range.
   */
  count?: number
  /** Editor: exactly these timeline frames, in this order. */
  frames?: number[]
  /** How many frames to take per second of the range, or of a source's window, stepping from its first frame. */
  perSecond?: number
  /** Where a render, video or sound draws: 'device' (the default without `maxCredits`) is the user's own computer, free; one that cannot take it returns the call at once with the reason and the cloud's cost. 'cloud' draws it in the cloud, which needs `maxCredits`. */
  placement?: 'device' | 'cloud'
  /** The most credits the user agreed to spend on a cloud render. Without it nothing is drawn in the cloud, even at a quote of 0. */
  maxCredits?: number
  /**
   * `frames` returns each frame as its own image; `sheets` tiles them into contact sheets, an edit's frames numbered and
   * a source's labeled with its second under each tile. Omit to choose by how many fit one response.
   */
  layout?: (typeof RENDER_LAYOUTS)[number]
  /**
   * Hear and measure sound: your edit's range mixed as an export mixes it, instead of its picture, by fromFrame and
   * toFrame; or a source's window as it is, by fromSec and toSec, beside any frames asked for. Either is measured the
   * same way (integrated loudness, true peak, loudness range, sample peak, where sounds start, stereo width, band
   * balance), with a waveform and spectrogram picture and a short-lived link to the audio. A source's sound comes back
   * as `clip.sound`; alone, it returns no frames unless `atSec`, `count` or `perSecond` names some. Either is also
   * analyzed (`audioMap`) and drawn as its evidence sheet (`sheet`) on the first page.
   */
  sound?: boolean
  /**
   * Watch the range play with its sound, to judge motion, timing, transitions and pacing. Takes fromFrame and toFrame,
   * or a source's window. Where video cannot be received, the range's frames come back in `rendered` and its sound
   * measurement in `renderedSound`.
   */
  video?: boolean
  /**
   * See a comment thread where it was written, by the id `listComments` reports: its text and the frames its anchor
   * points at, with the commented spot drawn on them. Takes `projectId`, `width` and `live`; `renderId`, `page` and
   * `wait` read frames still rendering. Comment threads on a project someone else owns come back as text only.
   */
  commentId?: string
  /** Read a render already started, by the `rendered.renderId` it returned. Pass only `page` (and `wait`) with it. */
  renderId?: string
  /** Which page of a render, or of a source's frames, to read, starting at 1. */
  page?: number
  /** How long to wait for results before answering, in seconds. What is not ready by then is read later with `renderId`. */
  wait?: number
  /**
   * The width in pixels of each image returned, the crop's when a `region` is named. Height follows the aspect ratio.
   * Anything the server changed is listed in `adjusted`.
   */
  width?: number
  /**
   * Render only this rectangle, in composition units (`ProjectDetail.compositionSpace`), to inspect detail. Without
   * `width` it comes back at native pixels; `rendered` reports `pixelsPerCompositionUnit`. For a source, the rectangle
   * is in its own pixels.
   */
  region?: CompositionRegion
  /** A clip of yours to see and hear, by its asset id: the id `getProject` reports in a clip's `source`. */
  assetId?: string
  /** A clip of yours to see and hear, by its media URL, rather than your edit. Or pass `assetId` or `contentId`. */
  mediaUrl?: string
  /**
   * A tracked post's video to see and hear, by its content id, once `analyzeContent` kind `video` has downloaded it.
   * Or pass `assetId` or `mediaUrl`.
   */
  contentId?: string
  /** Which video of a carousel post, by the slide `analyzeContent` reports for it. Only with `contentId`. */
  slide?: number
  /** Start of a source's window, in its own seconds. Omit to start at its beginning. */
  fromSec?: number
  /** End of a source's window, in its own seconds. Omit to run to its end. */
  toSec?: number
  /** Frames at exactly these seconds of a source, instead of spread across a window. Not with `count` or `perSecond`. */
  atSec?: number[]
  /** What to look for in the picture of a source's window or a project's window (`VIEW_PICTURE_INPUT_TEXT.find`). */
  find?: string
  /** With `find` or `detector`: where each thing may be in the frame, as candidates to confirm (`VIEW_PICTURE_INPUT_TEXT.where`). */
  where?: boolean
  /** The window's picture analysis: cuts, fades, black, camera movement, text on screen, faces and the pointer. */
  picture?: boolean
  /** How loud each sounding clip of the project is heard over `fromFrame` to `toFrame`, read without a render (`LevelsPart`). */
  levels?: boolean
  /** The class of thing `where` answers from the file's own analysis, or that a given `track` box is followed as (`VIEW_PICTURE_INPUT_TEXT.detector`). */
  detector?: ViewDetector
  /** One thing to follow on every frame of a source's window: a candidate's id, or a seed you found yourself (`VIEW_PICTURE_INPUT_TEXT.track`). */
  track?: ViewTrackInput
  /** How many items of each list a page of `find`, `where` or `picture` holds (`VIEW_PICTURE_INPUT_TEXT.limit`). */
  limit?: number
  /** The `nextCursor` of the answer before, to read the next page of every list (`VIEW_PICTURE_INPUT_TEXT.cursor`). */
  cursor?: string
}

/** A rectangle in composition units: the space layer geometry is expressed in (`ProjectDetail.compositionSpace`). */
export interface CompositionRegion {
  x: number
  y: number
  width: number
  height: number
}

/** A resolved selected editor timeline clip, threaded so you see the selection without a `getProject` hop. */
export interface EditorSelectedItem {
  id: string
  type: string
  trackId?: string
  /** Timeline start frame (edit space). */
  from: number
  durationInFrames: number
  /** Resolved media URL for image/video/audio clips, so you can fetch the raw clip directly. */
  mediaUrl?: string
}

/**
 * ⛔ `LiveContextRender` WAS DELETED HERE ON 2026-09-21. DO NOT RE-ADD IT.
 *
 * It described the `rendered` key inside `ViewResult.context` (then named `LiveContextResult`), which is deliberately typed
 * `Record<string, unknown>` because the context is discriminated by surface. So the interface could
 * never be referenced by anything: git history confirms it was introduced in ONE commit (the
 * visual-preview surface) and `rendered?: LiveContextRender` never existed in any commit. It was
 * BORN ORPHANED, not replaced and not broken by a later edit.
 *
 * ⭐⭐⭐ AND BEING UNREFERENCED IS EXACTLY WHY IT WENT STALE. It still said the render tier was
 * `'still' | 'filmstrip'` two days after that pair was renamed to `'image' | 'video'` on the
 * REQUEST side of this same file (see `GetLiveContextOptions.render.mode`), because no compiler and
 * no test could disagree with it. **AN UNENFORCEABLE MIRROR OF A SERVER SHAPE IS NOT
 * DOCUMENTATION, IT IS A SECOND SOURCE OF TRUTH THAT NOTHING KEEPS HONEST.**
 *
 * The render payload's real shape is owned by the server (`lib/context/live-context-render.ts`),
 * and the MCP formatter reads it STRUCTURALLY (`dataUrl` for one frame, `frames[]` for several)
 * rather than by any declared tier field, so nothing needed this type to begin with. If `context`
 * is ever narrowed into a real discriminated union, type the render key THERE, as a member of that
 * union, where the compiler can hold it to the server.
 */

/** Filters for `listProjects`. */
export interface ListProjectsInput extends PageOptions, SortOptions<ProjectSort> {
  /** 'archived' -> only archived; 'favorited' -> favorited + not archived; omitted -> not archived. */
  filter?: (typeof PROJECT_FILTERS)[number]
  /** Restrict to one type. Omitted returns both. */
  type?: ProjectType
  /** Case-insensitive title search. */
  search?: string
}

/** Result of `listProjects`: a page of project summaries. */
export interface ProjectListResult extends Paged {
  projects: ProjectSummary[]
}

/** Input to `createProject`. All optional; the server applies the same defaults as the in-app new-project
 *  flow (16:9 landscape, an `editor` project, an empty composition the app lazy-inits). */
export interface CreateProjectInput {
  type?: ProjectType
  title?: string
  orientation?: string
  width?: number
  height?: number
  /** Frames per second for an editor project: 24, 25, 30, 50 or 60. Defaults to 30. */
  fps?: 24 | 25 | 30 | 50 | 60
  brandKitId?: string
  /**
   * The card this project is for: the new project is linked to it in the same call, so the card opens the edit from
   * the moment it exists. Also needs the `planner:write` scope; a card that is not the caller's fails the call before
   * any project is made.
   */
  cardId?: string
}

/** A source for `importProject`: a PowerPoint / Google Slides file URL, or a Canva design id. */
export type ImportProjectSource =
  | { type: 'pptx'; fileUrl: string }
  | { type: 'canva'; designId: string }

/** Input to `importProject`. Creates a new canvas project from the imported deck. */
export interface ImportProjectInput {
  source: ImportProjectSource
  /** Title for the created project. Defaults to 'Imported deck'. */
  title?: string
  /** Optional slide count for an early page-cap check. */
  pageCount?: number
  /** The card this project is for: linked to it in the same call (needs `planner:write` too). */
  cardId?: string
}

/**
 * How a project's cover is chosen: `'auto'` follows the composition, `{ frame }` is a chosen moment (a canvas
 * slide's index among its visible slides), `{ mediaId }` an image from the library.
 */
export type ProjectCoverChoice = 'auto' | { frame: number } | { mediaId: string }

/**
 * A change to a project's own fields, for `updateProject`. A PATCH: a field left out is left alone. `brandKitId` and
 * `coverPosition` take `null` to clear them.
 */
export interface UpdateProjectInput {
  title?: string
  orientation?: string
  width?: number
  height?: number
  /** The caller's own brand kit to associate, or null for none. */
  brandKitId?: string | null
  /** Where the cover is framed, as percentages of its width and height, or null for the default framing. */
  coverPosition?: { x: number; y: number } | null
  cover?: ProjectCoverChoice
  /** Video projects: the frame rate. Every frame number in the timeline converts with it, so clips keep their timing. */
  fps?: 24 | 25 | 30 | 50 | 60
  /** Video projects: the delivery loudness. */
  loudness?: Loudness
  /** Video projects: the magnetic main track. Turning it on closes the main track's gaps in the same edit. */
  magneticTrack?: boolean
  /** Video projects: whether other tracks follow the main track's ripple and delete. */
  linkage?: boolean
  /** Video projects: which kinds of track linkage reaches; a kind left out is left alone. */
  linkedTracks?: Partial<LinkedTracks>
  /**
   * The project revision you last read, the same contract as `applyEditorOps`. It guards the settings in the document
   * (canvas size, frame rate, loudness, editing): a change built on an older revision applies when no change since
   * touched the same setting, and otherwise throws a `ConflictError` with `currentRevision` and `overlap`, writing
   * nothing, the title included. The title, brand kit and cover are fields of the project, not versioned, and it does
   * not guard them.
   */
  expectedRevision?: number
}

/**
 * A video project's settings besides its canvas size (which is `width`, `height` and `orientation`), as `getProject`
 * reads them and `updateProject` returns them. They belong to the project, not the caller: every collaborator and every
 * export follows them, they travel with versions and duplicates, and changing one is an edit that undo reverses.
 * Absent on a canvas project.
 */
export interface ProjectSettings {
  /** The frame rate. Every frame number in the timeline counts at it. */
  fps?: number
  /** The delivery loudness, heard in the editor and followed by its exports. */
  loudness?: Loudness
  /** The magnetic main track: moving, trimming or deleting a clip on the main track closes the gap it leaves. */
  magneticTrack?: boolean
  /** Whether other tracks follow the main track's ripple and delete. */
  linkage?: boolean
  /** Which kinds of track linkage reaches. */
  linkedTracks?: LinkedTracks
}

/** A project as `updateProject` returns it: its summary and its settings, as they now stand. */
export type ProjectWithSettings = ProjectSummary & ProjectSettings

/** Which kinds of track a linked edit reaches. */
export interface LinkedTracks {
  media: boolean
  audio: boolean
  text: boolean
}

/**
 * A delivery loudness: a target integrated loudness in LUFS, or 'off' to keep the mix as it was mixed. The server
 * refuses a number outside the range it accepts, and its refusal states that range.
 */
export type Loudness = number | 'off'

/** A saved version of a project, as the version history lists it and a save returns it. */
export interface ProjectVersion {
  id: string
  /** The document shape the version holds. */
  kind: 'tracks' | 'slides'
  createdBy: string | null
  /** The display name of whoever saved it. */
  authorName: string | null
  label: string | null
  /** What saved it (`manual` for a save someone asked for). */
  triggerReason: string
  sizeBytes: number | null
  /** The project revision the version was taken at. */
  revision: number | null
  createdAt: string
}

/** Result of `listProjectVersions`: a page of a project's saved versions, newest first. */
export interface ProjectVersionListResult extends Paged {
  versions: ProjectVersion[]
}

/** One export of a project, as `listExports` gives it. */
export interface ProjectExport {
  exportId: string
  /** The export's 8-character public id; `exportId` stays the UUID. */
  shortId: string
  /** This export in the app (it opens its project). */
  appUrl: string
  /** 'completed', or a status the server is still working through ('pending' | 'rendering' | 'transferring'). */
  status: string
  exportType: string | null
  title: string | null
  /** The delivered file; null until the export completes, and for one saved on the user's computer (`savedPath`). */
  outputUrl: string | null
  /** For an export saved on the user's computer: nothing was uploaded, so it has no links. */
  location?: 'computer'
  /** Where on that computer it was saved. */
  savedPath?: string
  /** The name of the computer it was saved on. */
  computer?: string
  /** The export's poster; for a running export, its project's current cover. */
  thumbnailUrl: string | null
  fileSizeBytes: number | null
  durationSeconds: number | null
  /** Where it is delivered, as it was asked for. */
  destination: string | null
  shareId: string | null
  /** Its public share page, once it has completed. */
  shareUrl: string | null
  createdAt: string
  /** How its loudness came out. Absent or null until it finishes, and for an export with no mix (a still, a package, a subtitle file). */
  loudness?: ExportLoudness | null
}

/** A page of a project's exports, newest first. */
export interface ExportListResult extends Paged {
  exports: ProjectExport[]
}

/** The version `createProjectVersion` stored, in the shape a list gives it. */
export type CreatedProjectVersion = ProjectVersion

/** Result of `restoreProjectVersion`: the project's new revision, and the document shape restored. */
export interface RestoredProjectVersion {
  revision: number
  kind: string
}

/** Input to `undo`. Both optional. */
export interface UndoInput {
  /** The revision the caller last saw: the undo is refused with a 409 when the project has moved since. */
  expectedRevision?: number
  /** A specific revision to reverse. Omitted, the most recent edit. */
  revision?: number
}

/** Input to `redo`. */
export interface RedoInput {
  /** A specific revision to re-apply. Omitted, the edit most recently undone. */
  revision?: number
  /** The revision the caller last saw: the redo is refused with a 409 when the project has moved since. */
  expectedRevision?: number
}

/** Result of `undo` or `redo`: an undo is itself an edit, with its own revision. */
export interface UndoResult {
  /** The revision the undo or redo created. */
  revision: number
  /** The revision it reversed. */
  undidRevision: number
  label: string
}

/** Options for starting a project export. All optional; defaults: format 'mp4', 720p, watermark on. */
export interface StartExportInput {
  /** A format the export catalog lists (`getExportFormats`): video, stills, documents, and for an editor project its sound, subtitles and transcript. */
  format?: string
  /** Video resolution (mp4): '480p'|'720p'|'1080p'|'2k'|'4k'. 1080p+ is plan-gated. */
  resolution?: string
  /** Video quality (mp4): 'low'|'recommended'|'high'. */
  quality?: string
  /** Keep the watermark. Removing it is plan-gated. Defaults true. */
  watermark?: boolean
  /**
   * Canvas only, every format: the ids of the slides to export, as `getProject` returns them. Output follows the deck
   * order; a hidden slide is exported only when named. Omitted, every visible slide.
   */
  slides?: string[]
  /** Video and sound rendered on the user's computer are saved there and not uploaded; true stores the file and answers a download URL. */
  link?: boolean
  /** Video and sound rendered on the user's computer: a folder there to save the file in ('default' for the one they last used). */
  saveTo?: string
  /** Editor still (png/jpg) only: the timeline frame to render. Clamped to the composition length. Defaults 0. */
  frame?: number
  /** Subtitles (srt, vtt) only: the longest a line may be, 20 to 80 characters. Defaults 42. */
  maxCharsPerLine?: number
  /** Subtitles (srt, vtt) only: lines per subtitle card, 1 to 4. Defaults 2. */
  maxLinesPerCard?: number
  /** Subtitles (srt, vtt) only: name who speaks, when the captions hold more than one speaker. Defaults false. */
  showSpeakers?: boolean
  /** Transcripts (txt, docx, rtf, md, html) only: start each paragraph with its timecode. */
  timecodes?: boolean
  /** Rendered exports (video and sound) only: this export's loudness, in place of the project's own. Omitted, the project's. */
  loudness?: Loudness
  /**
   * Video, sound, picture and document exports only: where it renders. 'device' (the default) is the user's own computer, which is free; if it cannot take
   * the export now, the call is refused at once with the reason and what the cloud would cost, and nothing renders. 'cloud' spends
   * the user's credits and records your call as their approval, so name it only after the user agrees.
   */
  placement?: 'device' | 'cloud'
  /** Video, sound, picture and document exports only: run nothing and answer what the export would cost on each (`ExportQuote`). Use `getExportCost`. */
  getCost?: boolean
}

/** What one export would cost where it could run: the user's computer (free) and the cloud (credits). Both are estimates. */
export interface ExportQuote {
  getCost: true
  device: {
    free: true
    /** About how long it takes on the user's computer. */
    estimatedSeconds: number
    /** Present when the computer cannot take the export now: why. */
    blocked?: { reason: string; message: string }
  }
  cloud: { credits: number; estimatedSeconds: number }
}

/** Options for exporting an app item as pictures, one per part. All optional. */
export interface StartAppExportInput {
  /** The parts to picture, as the app's schema lists them (a tier list: each tab by its short id or UUID, or `standings`). Omitted, every part in order. */
  parts?: string[]
  /** A picture format the export catalog lists. Defaults to 'png'. */
  format?: string
  /** The picture's size rung. A picture is never larger than the item's own size. Omitted, the best the plan allows; naming one above the plan is refused. */
  resolution?: string
  /** Keep the watermark. Defaults true; removing it is plan-gated. */
  watermark?: boolean
  /** A manual library folder to file the pictures into. Omitted, they are filed at the top of the library. */
  folderId?: string
  /** Where the pictures go besides the library: `local`, `google-drive` or `add-to-post`. Omitted, nowhere else. */
  destination?: 'local' | 'google-drive' | 'add-to-post'
  /** With `add-to-post`: the planner cards the pictures attach to, each by its short id or UUID. */
  postIds?: string[]
  /** With `google-drive`: the connected drive to save into. Omitted, the default one. */
  driveAccountId?: string
  /** Where the pictures are drawn: 'device' (the default) is the user's own computer, free; 'cloud' spends credits and records your call as the user's approval. */
  placement?: 'device' | 'cloud'
  /** Run nothing and answer what the pictures would cost on each (`ExportQuote`). Use `getAppItemExportCost`. */
  getCost?: boolean
}

/** How an export's loudness came out, once it has finished. */
export interface ExportLoudness {
  /** What the export was asked to deliver at. */
  target: Loudness
  /** 'leveled': gain was applied to reach the target; 'unchanged': nothing was changed, because the mix already met the target or had no sound to level; 'off': no target was asked for. */
  outcome: 'leveled' | 'unchanged' | 'off'
  /** The gain applied, in dB, when leveled. */
  gainDb: number | null
  /** How far the limiter pulled peaks down, in dB, when it had to. */
  peakReductionDb: number | null
  deliveredLufs: number | null
  deliveredTruePeakDbtp: number | null
  /** The one line the app shows people about it. */
  summary: string
}

/** An export job. `mp4` starts as 'rendering' (poll it); canvas still/doc formats return 'completed'. */
export interface ExportJob {
  exportId: string
  /** The export's 8-character public id, used in app links and shown to people; `exportId` stays the UUID. */
  shortId: string
  /** This export in the app (it opens its project). */
  appUrl: string
  /** 'pending' | 'rendering' | 'transferring' | 'completed' | 'failed'. */
  status: string
  /** The final file URL, present when status is 'completed'. */
  outputUrl?: string | null
  /** The export's public share page, present once status is 'completed'. Every export has one. */
  shareUrl?: string | null
  errorMessage?: string | null
  /** What it cost: free when it ran on the user's computer, the credits charged when a cloud render was paid for. */
  charge?: Charge
  /** Present when the user's computer could not take or finish the export and the cloud was not named: why, and what the cloud would cost. Ask the user, then export again with placement 'cloud'. */
  blocked?: { reason: string; message: string; cloud?: { credits: number; estimatedSeconds: number } }
  /** The item that stopped a failed export, when one did: `errorMessage` names it for a person, without its id. */
  itemId?: string
  /** Overall progress, 0 to 1, across every stage of the export. Never lower than an earlier read. */
  progress?: number
  /** The stage that progress was reached in, a label beside the number. */
  stage?: string | null
  /** When a running export is expected to finish (ISO 8601), once that can be said. */
  estimatedFinishAt?: string
  /** For an export saved on the user's computer: nothing was uploaded, so it has no links. */
  location?: 'computer'
  /** Where on that computer it was saved. */
  savedPath?: string
  /** The name of the computer it was saved on. */
  computer?: string
  /**
   * What the code warned about: the compiler's findings before the render, and what the render itself found. A
   * warning stops nothing; the code drew, though perhaps not as its author meant. Absent when nothing did.
   */
  warnings?: CodeDiagnostic[]
  /** How its loudness came out. Absent or null until it finishes, and for an export with no mix (a still, a package, a subtitle file). */
  loudness?: ExportLoudness | null
}

/** One format in the export catalog. */
export interface ExportFormatSpec {
  format: string
  /** The project types that can export this format. */
  projectTypes: ProjectType[]
  /** true = async render job (poll it); false = returned completed immediately. */
  async: boolean
  description: string
  options: string[]
}

/** What a tab's `{item}` segment names, in the link contract. */
export interface LinkTabItem {
  id: string
  /** Allowed values, when the item is a fixed view rather than an id. */
  values?: string[]
}

/** A query parameter a page reads from a link, in the link contract. */
export interface LinkParam {
  /** What it does for the person. */
  means: string
  /** The values it accepts; absent when it takes a free value (described in `value`). */
  values?: string[]
  value?: string
}

/** One linkable noun: `{origin}/{noun}/{id}[/{tab}[/{item}]]`. */
export interface LinkNoun {
  noun: string
  /** The API resource whose items it addresses: an item's `id` or `shortId` fits `{id}`. */
  resource: string
  /** What `{id}` accepts. */
  id: string
  /** What the address opens. */
  opens: string
  /** The page's tabs in order; the first is the default, which is the bare address. Absent: no tabs. */
  tabs?: string[]
  tabItems?: Record<string, LinkTabItem>
  /** Query parameters the page reads. */
  params?: Record<string, LinkParam>
}

/** One section page: `{origin}/{section}[/{tab}[/{item}]]`. */
export interface LinkSection {
  section: string
  opens: string
  tabs: string[]
  /** The tab the bare path shows; null when it shows the tab last used (then spell the tab). */
  defaultTab: string | null
  tabItems?: Record<string, LinkTabItem>
  /** Query parameters the page reads. */
  params?: Record<string, LinkParam>
}

/**
 * The authoring guide for a clip's code, from `getCodeGuide`: what the sandbox has, the composition's units, the brand
 * prop names, the size limit, the workflow and examples. The app builds it from the sandbox's own manifest, so it
 * cannot teach what the sandbox lacks. `markdown` is the whole guide as one document; the other fields are the same
 * facts, structured.
 */
export interface CodeGuide {
  /** Changes whenever anything in the guide does, so two readings can be told apart. */
  version: string
  markdown: string
  /** The composition's longest edge, in the units a clip's box is measured in. */
  compositionLongestEdge: number
  /** The largest code accepted, in UTF-8 bytes. */
  maxCodeBytes: number
  /** What each importable module provides: its names, or `any` for a package whose every export is open. */
  modules: Array<{ module: string; names: string[] | 'any' }>
  /** Names code can use without importing them, with the module each comes from (null for the sandbox's own). */
  noImportNeeded: Array<{ name: string; module: string | null }>
  /** Globals and APIs code cannot use, with why. */
  notAvailable: Array<{ name: string; module: string | null; reason: string }>
  /** Calls the compiler warns about, with what to use instead. */
  clockCalls: Array<{ call: string; instead: string }>
  /** Brand prop names, and the brand value each takes. */
  brandProps: Array<{ prop: string; takes: string }>
  examples: Array<{ name: string; title: string; description: string; code: string }>
}

/** One effect, as `listEffects` lists it (motion graphics 7.25, 7.37). */
export interface EffectSummary {
  /** The effect's function name, as code imports it and a clip stores it. */
  name: string
  /** Its group: Color, Blur & Shadow, Reveal, Transform, Distort, Stylize, Generate. */
  group: string
  description: string
  /** Where code imports it from. */
  importPath: string
  /** Whether a video or image clip can carry it. */
  onClips: boolean
  /** When a clip cannot: the grading control that already does its job. */
  gradedBy?: string
}

/** Every effect the app has, from `listEffects`. */
export interface EffectList {
  effects: EffectSummary[]
  /** The elements code gives `effects` to. */
  codeHosts: string[]
}

/** One parameter of an effect, as the effect's own schema states it. */
export interface EffectParamSchema {
  type: string
  default?: unknown
  min?: number
  max?: number
  step?: number
  description?: string
  [field: string]: unknown
}

/** One effect in full, from `getEffect`. */
export interface EffectDetail extends EffectSummary {
  backend: string
  /** Always null: an effect names no external page. Read the entry's own description, parameters and defaults. */
  documentation: string | null
  params: Record<string, EffectParamSchema>
  /** Parameters that draw something sensible as they are; some effects draw nothing, or refuse, without them. */
  defaults: Record<string, unknown>
  /** On a clip, the parameters that keyframe, at `effects.<id>.<param>`. */
  keyframeable: string[]
}

/** The link contract, from `getLinkFormats`: how to build any address in the app from a noun and an id. */
export interface LinkFormats {
  /** The app's origin, for `{origin}`. */
  origin: string
  grammar: string[]
  nouns: LinkNoun[]
  sections: LinkSection[]
}

/** The export-format catalog, from `getExportFormats`. */
export interface ExportFormatCatalog {
  formats: ExportFormatSpec[]
  resolutions: string[]
  qualities: string[]
}

/** Who normally writes a field. `editable` fields have an inspector control; `system` fields are written by the
 *  engine or set on create (media, generation markers, provenance); `structural` fields (timing, grouping, cut
 *  state) are owned by their ops. Any declared field except `id` and `type` is accepted by an update op. */
export type EditorFieldClass = 'editable' | 'system' | 'structural' | 'transient'

/** One field on a layer/clip type (from the type-discovery catalogs, generated from the editor's document schemas). */
export interface EditorTypeProp {
  name: string
  /** A human-readable type hint (e.g. 'string', 'number', "'left' | 'center' | 'right'"). */
  type: string
  description?: string
  class?: EditorFieldClass
  /** A create must carry it. */
  required?: boolean
  /** The control's range; a value outside it is refused. */
  min?: number
  max?: number
  /** The only values accepted; any other is refused. */
  options?: (string | number)[]
}

/** A layer/clip type and its editable props. */
export interface EditorTypeSpec {
  type: string
  description: string
  props: EditorTypeProp[]
  /** Which shared prop groups this type also accepts (keys of `sharedProps`). */
  supports: string[]
  /** A copy-pasteable minimal item skeleton for creating this type. */
  example?: Record<string, unknown>
  /** The stored item's full JSON Schema, control ranges included. Present only when asked for (`{ jsonSchema: true }`). */
  jsonSchema?: Record<string, unknown>
}

/** What a type-catalog read may add. */
export interface TypeCatalogOptions {
  /** Include each type's full JSON Schema. Most of the catalog's size, so off by default. */
  jsonSchema?: boolean
}

/** How to CREATE clips + tracks (the creation ops of update_timeline), documented alongside the edit ops. */
export interface EditorCreationSpec {
  description: string
  ops: { op: string; shape: string; description: string }[]
}

/** A timeline track type and the clip types it holds. */
export interface EditorTrackSpec {
  trackType: string
  description: string
  holds: string[]
}

/** Shared prop groups reused across visual types (referenced by each type's `supports`). */
export interface EditorSharedProps {
  base: EditorTypeProp[]
  /** Entrance and exit animations. */
  animation?: EditorTypeProp[]
  /** Template provenance and artboard geometry. */
  template?: EditorTypeProp[]
  transform: EditorTypeProp[]
  decoration: EditorTypeProp[]
  adjust: EditorTypeProp[]
}

/** The whole canvas schema, from `getLayerTypes({ detail: 'full' })`. Makes `update_canvas` self-describing. */
export interface LayerTypeCatalog {
  projectType: 'canvas'
  description: string
  sharedProps: EditorSharedProps
  layerTypes: EditorTypeSpec[]
  /** The update_canvas op vocabulary: every layer + slide op an agent can emit, with its field signature. */
  ops?: EditorCreationSpec
}

/** The whole editor timeline schema, from `getTimelineTypes({ detail: 'full' })`. Makes `update_timeline`
 *  self-describing. */
export interface TimelineTypeCatalog {
  projectType: 'editor'
  description: string
  sharedProps: EditorSharedProps
  clipTypes: EditorTypeSpec[]
  trackTypes: EditorTrackSpec[]
  /** How to CREATE clips and tracks, using each clipType `example`. */
  creation?: EditorCreationSpec
  /** The EDIT ops of update_timeline, with each field signature. */
  editOps?: EditorCreationSpec
  /** The presets the animation and transition ops accept. */
  animations?: AnimationCatalog
}

/** A preset add_animation, add_transition or apply_combo accepts. */
export interface AnimationPreset {
  presetKey: string
  name: string
  /** How long it runs when applied without a length, in seconds; null for a move that runs to the end of its clips. */
  defaultDurationSeconds: number | null
}

/** The presets by where they apply. */
export interface AnimationCatalog {
  description: string
  in: AnimationPreset[]
  out: AnimationPreset[]
  transition: AnimationPreset[]
  combo: AnimationPreset[]
}

/** One update_timeline op as the schema's index lists it. */
export interface TimelineOpIndexEntry {
  op: string
  shape: string
  /** Whether the op creates clips and tracks or edits them. */
  use: 'create' | 'edit'
}

/**
 * The INDEX of the editor timeline schema, from `getTimelineTypes()`: every update_timeline op with its shape, and every
 * clip and track type. Small enough to read whole; read one entry in full with `{ name }`, or everything with
 * `{ detail: 'full' }`. The whole schema is larger than one MCP tool result carries, which is why it reads in two steps.
 */
export interface TimelineSchemaIndex {
  projectType: 'editor'
  description: string
  /** What holds for every op, so one op read in full is enough to use it. */
  rules: string[]
  clipTypes: Array<Pick<EditorTypeSpec, 'type' | 'description' | 'supports'>>
  trackTypes: EditorTrackSpec[]
  ops: TimelineOpIndexEntry[]
}

/** One op in full, from `getTimelineTypes({ name })`. */
export interface TimelineOpEntry extends TimelineOpIndexEntry {
  entry: 'op'
  description: string
}

/** One clip type in full, with the shared field groups it has, from `getTimelineTypes({ name })`. */
export interface TimelineClipTypeEntry {
  entry: 'clipType'
  clipType: EditorTypeSpec
  sharedProps: Partial<EditorSharedProps>
}

/** The presets, from `getTimelineTypes({ name: 'animations' })`. */
export interface TimelineAnimationsEntry extends AnimationCatalog {
  entry: 'animations'
}

/** One entry of the timeline schema, by name. */
export type TimelineSchemaEntry = TimelineOpEntry | TimelineClipTypeEntry | TimelineAnimationsEntry

/** One update_canvas op as the schema's index lists it. */
export interface LayerOpIndexEntry {
  op: string
  shape: string
}

/**
 * The INDEX of the canvas schema, from `getLayerTypes()`: every update_canvas op with its shape, every layer type, and
 * the rules every op follows. Read one entry in full with `{ name }`, or everything with `{ detail: 'full' }`.
 */
export interface LayerSchemaIndex {
  projectType: 'canvas'
  description: string
  /** What holds for every op, so one op read in full is enough to use it. */
  rules: string[]
  layerTypes: Array<Pick<EditorTypeSpec, 'type' | 'description' | 'supports'>>
  ops: LayerOpIndexEntry[]
}

/** One canvas op in full, from `getLayerTypes({ name })`. */
export interface LayerOpEntry extends LayerOpIndexEntry {
  entry: 'op'
  description: string
}

/** One layer type in full, with the shared field groups it has, from `getLayerTypes({ name })`. */
export interface LayerTypeEntry {
  entry: 'layerType'
  layerType: EditorTypeSpec
  sharedProps: Partial<EditorSharedProps>
}

/** One entry of the canvas schema, by name. */
export type LayerSchemaEntry = LayerOpEntry | LayerTypeEntry

/**
 * What a schema read asks for, timeline or canvas alike: the index (nothing), one entry (`name`), or the whole schema
 * (`detail`).
 */
export interface EditorSchemaOptions extends TypeCatalogOptions {
  /** One op or type to read in full; for the timeline, `animations` reads the presets. */
  name?: string
  /** `full`: the whole schema in one read. */
  detail?: 'full'
}

/**
 * The order of the values in each word, silence and audio event row of a word-mode transcript (`TranscriptResult.fields`):
 * one compact form, the legend said once per answer. Times are the SOURCE media's ms; frames are ABSOLUTE timeline
 * frames (feed them straight into update_timeline split and range ops).
 */
export interface TranscriptFields {
  words: readonly ['text', 'startMs', 'endMs', 'startFrame', 'endFrame', 'speakerId', 'confidence']
  silences: readonly ['startMs', 'endMs', 'startFrame', 'endFrame']
  audioEvents: readonly ['text', 'startMs', 'endMs', 'startFrame', 'endFrame', 'speakerId']
}

/** A spoken word: text, source ms, timeline frames, diarized speaker (when known), 0-1 confidence (when known). */
export type WordTuple = [text: string, startMs: number, endMs: number, startFrame: number, endFrame: number, speakerId: string | null, confidence: number | null]
/** A derived dead-air gap between words, already inset to the cuttable region: source ms and timeline frames. */
export type SilenceTuple = [startMs: number, endMs: number, startFrame: number, endFrame: number]
/** A non-speech audio event: its text, source ms, timeline frames and speaker. */
export type AudioEventTuple = [text: string, startMs: number, endMs: number, startFrame: number, endFrame: number, speakerId: string | null]

/** One timeline clip's transcript segment: the words spoken within it plus its current enabled/disabled state. */
export interface TranscriptSegment {
  /** The timeline clip id, targetable by update_timeline disable_ranges / set_disabled / delete_ranges. */
  clipId: string
  /** Whether the clip is currently excluded from the render (disabled). */
  disabled: boolean
  /** Why it was disabled ('silence' | 'manual' | 'agent'), when known. */
  disabledReason: string | null
  /** The freeform note an agent left explaining this cut, when present. */
  disabledNote: string | null
  /** Start of this clip's slice within its SOURCE media, in milliseconds. */
  sourceStartMs: number
  /** End of this clip's slice within its SOURCE media, in milliseconds (exclusive). */
  sourceEndMs: number
  /** The clip's start position on the TIMELINE, in frames (source range maps onto [fromFrame, fromFrame+durationFrames)). */
  fromFrame: number
  /** The clip's length on the TIMELINE, in frames. */
  durationFrames: number
  /** The words spoken within this clip, space-joined. Empty for a silence gap or untranscribed clip. */
  text: string
  /** Word-level timing (granularity 'word' only), scoped to the requested window when given: rows in `fields.words` order. */
  words?: WordTuple[]
  /** Derived dead-air gaps within this clip (granularity 'word' only): rows in `fields.silences` order. */
  silences?: SilenceTuple[]
  /** Non-speech audio events within this clip (granularity 'word' only; empty for pre-token-store media): `fields.audioEvents` order. */
  audioEvents?: AudioEventTuple[]
}

export interface TranscriptResult {
  projectId: string
  /**
   * The project's current optimistic-concurrency revision. Pass it straight back as `applyEditorOps` /
   * update_timeline's `expectedRevision` to make a follow-up edit fail on a concurrent change instead of
   * clobbering it. `expectedRevision` is optional, so omit it to just apply to the current revision.
   */
  revision: number
  fps: number
  /** true when at least one clip's source media had a stored transcript. */
  mediaTranscribed: boolean
  /** How many segments match, across every page. */
  segmentCount: number
  /** A page of them, in timeline order. */
  segments: TranscriptSegment[]
  /** The next page's cursor (pass it back as `cursor`), or null on the last. */
  nextCursor: string | null
  /** In word mode: the order of the values in each word, silence and audio event row. */
  fields?: TranscriptFields
  /** The distinct diarized speakers present across the returned transcript, sorted. */
  speakers?: string[]
  /** Present only when nothing has been transcribed yet, explaining the empty result. */
  note?: string
}

/** The order of the values in each row of a media transcript read (`MediaTranscriptResult.fields`). Times are the recording's own ms. */
export interface MediaTranscriptFields {
  words: readonly ['text', 'startMs', 'endMs', 'speakerId', 'confidence']
  audioEvents: readonly ['text', 'startMs', 'endMs', 'speakerId']
}

/** A spoken word of a media read: text, the recording's own ms, diarized speaker (when known), 0-1 confidence (when known). */
export type MediaWordTuple = [text: string, startMs: number, endMs: number, speakerId: string | null, confidence: number | null]
/** A non-speech audio event of a media read: its text, the recording's own ms and speaker. */
export type MediaAudioEventTuple = [text: string, startMs: number, endMs: number, speakerId: string | null]

/**
 * The words of one recording within a window of its own seconds (`getTranscript` with `mediaId`), whether or not any
 * timeline plays that span. Times are in the recording's own clock. `words`, `audioEvents` and `fields` come with
 * `granularity: 'word'`; `audioEvents` ride the first page only. `wordCount` counts the whole span across pages.
 */
export interface MediaTranscriptResult {
  mediaId: string
  /** false when the recording has no transcript yet; the span's text and words are then empty. */
  mediaTranscribed: boolean
  /** The span read, in ms of the recording (`endMs` is null when the span runs to the end). */
  startMs: number
  endMs: number | null
  wordCount: number
  /** The span's words, space-joined. */
  text: string
  fields?: MediaTranscriptFields
  words?: MediaWordTuple[]
  audioEvents?: MediaAudioEventTuple[]
  nextCursor: string | null
  speakers?: string[]
  note?: string
}

/** Options of a timeline transcript read (`getTranscript` with a project). */
export interface ProjectTranscriptOptions {
  search?: string
  /** Source-media window in ms (with `endMs`). */
  startMs?: number
  endMs?: number
  granularity?: (typeof TRANSCRIPT_GRANULARITIES)[number]
  paceThresholdMs?: number
  paddingStartMs?: number
  paddingEndMs?: number
  /** How many segments a page holds. */
  limit?: number
  /** The `nextCursor` of the page before. */
  cursor?: string
}

/** Options of a recording's transcript read (`getTranscript` with a media id). */
export interface MediaTranscriptOptions {
  /** Where in the recording the window begins, in the recording's own seconds (inclusive). */
  startSeconds?: number
  /** Where the window ends, in the recording's own seconds (exclusive). */
  endSeconds?: number
  granularity?: (typeof TRANSCRIPT_GRANULARITIES)[number]
  /** How many words a page holds (word mode). */
  limit?: number
  /** The `nextCursor` of the page before. */
  cursor?: string
}

/**
 * What `getTranscript` takes when the caller has not yet chosen the way to address the words: exactly one of `projectId`
 * (the words as a timeline plays them) or `mediaId` (the words of one recording). The client refuses any other mix
 * before it sends a request.
 */
export interface TranscriptQuery extends ProjectTranscriptOptions, MediaTranscriptOptions {
  projectId?: string
  mediaId?: string
}

// ---------------------------------------------------------------------------
// Tier lists (boards of library media ranked into tiers, with tabs and standings)
// ---------------------------------------------------------------------------

/** A tier list as a listing shows it. */
export interface TierList {
  id: string
  shortId: string
  name: string
  description: string | null
  width: number
  height: number
  showPoints: boolean
  /** The image shown on the board's card, or null for the board preview. */
  coverUrl?: string | null
  /** Where the cover is framed, as percentages from 0 to 100; null with no cover. */
  coverPosition?: { x: number; y: number } | null
  favorited: boolean
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  appUrl: string
}

/** One tier of a board. */
export interface TierListTier {
  id: string
  shortId: string
  label: string
  name: string
  points: number
  color: string
}

/** One tab of a board. Its `revision` counts every change to the tab's items. */
export interface TierListTab {
  id: string
  shortId: string
  name: string
  revision: number
  appUrl: string
}

/** One piece of media placed on a tab. A null `tierId` is Unranked. */
export interface TierListItem {
  id: string
  shortId: string
  tabId: string
  tierId: string | null
  label: string | null
  caption: string | null
  mediaId: string | null
  kind: 'image' | 'video' | null
  url: string | null
  thumbnailUrl: string | null
  inTrash: boolean
  width: number | null
  height: number | null
}

/** One label's standing across every tab of a board. */
export interface TierListStanding {
  label: string
  rank: number
  tied: boolean
  total: number | null
  counts: Array<{ tierId: string; count: number }>
  unranked: number
  placements: number
  /**
   * The tiebreak that put this standing behind the one above it when the points were level: `countback` (more
   * placements in the better tiers) or `position` (placed further left within the same tiers). Null when the points
   * separated them, for the first standing, and for a tie.
   */
  settledBy: 'countback' | 'position' | null
}

/** A board with its tiers, tabs, one tab's items and the standings. */
export interface TierListDetail extends TierList {
  tiers: TierListTier[]
  tabs: TierListTab[]
  tab: TierListTab
  items: TierListItem[]
  standings: TierListStanding[]
}

// ---------------------------------------------------------------------------
// Blind tests (comparisons of what different models made, played without knowing which made what)
// ---------------------------------------------------------------------------

/** What every blind test read carries. */
export interface BlindTestFields {
  id: string
  shortId: string
  name: string
  description: string | null
  steps: Array<(typeof BLIND_TEST_STEPS)[number]>
  archived: boolean
  favorite: boolean
  createdAt: string
  updatedAt: string
  appUrl: string
}

/** A blind test as a listing shows it. */
export interface BlindTestSummary extends BlindTestFields {
  contestantCount: number
  roundCount: number
  entryCount: number
  playable: boolean
  /** Up to four cleaned copies from the first round with a picture, in an order unrelated to who made what. */
  cover: Array<{ url: string; width: number | null; height: number | null }>
}

/** One entry of a round, as the person who built the test sees it. Who made it is sealed unless `includeAnswers` was asked for. */
export interface BlindTestEntry {
  id: string
  kind: (typeof BLIND_TEST_ENTRY_KINDS)[number]
  mediaId: string | null
  media: { url: string; width: number | null; height: number | null; durationSeconds: number | null } | null
  text: string | null
  /** The state of the cleaned copy a player is served. Null for a text entry. */
  rendition: { state: (typeof BLIND_TEST_RENDITION_STATES)[number]; error: string | null } | null
  answer: { set: boolean; contestantId?: string; origin?: (typeof BLIND_TEST_ANSWER_ORIGINS)[number] }
}

/** A blind test with its contestants, rounds and entries, and whether it can be played. */
export interface BlindTest extends BlindTestFields {
  contestants: Array<{ id: string; name: string; modelId: string | null; color: string }>
  rounds: Array<{ id: string; name: string; brief: string | null; entries: BlindTestEntry[] }>
  playable: { ok: boolean; problems: Array<{ rule: (typeof BLIND_TEST_PLAYABLE_RULES)[number]; message: string; roundId?: string; entryId?: string }> }
}

// ---------------------------------------------------------------------------
// Apps (the items the generic app calls read and write)
// ---------------------------------------------------------------------------

/** What an app's item reads back, in full and as a listing row. */
export interface AppItemTypes {
  'tier-list': { item: TierListDetail; row: TierList }
  'blind-test': { item: BlindTest; row: BlindTestSummary }
}

/** One app of the catalog. */
export interface AppIndexEntry {
  id: AppId
  name: string
  noun: string
  blurb: string
  exportable: boolean
}

/** One app's schema, as `getAppSchema` answers it: every part as JSON Schema, with the notes an agent needs. */
export interface AppSchema extends AppIndexEntry {
  itemKey: string
  listKey: string
  audience: 'staff' | 'everyone'
  list: { filters: Record<string, unknown>; sorts: string[]; defaultSort: { sort: string; order: SortOrder } }
  get: { options: Record<string, unknown> }
  create: { item: Record<string, unknown> }
  update: { changes: Record<string, unknown>; applyOrder: string[] }
  export?: { body: Record<string, unknown> }
  notes: string[]
}

/** Options for `listAppItems`. */
export interface ListAppItemsOptions<A extends AppId = AppId> extends PageOptions, SortOptions<AppItemSort> {
  /** `true` lists ONLY archived items. */
  archived?: boolean
  /** A name search. */
  search?: string
  /** The filters this app adds, as its schema lists them. */
  filters?: AppInputs[A]['filters']
}

/** Result of `listAppItems`. */
export interface AppItemListResult<A extends AppId = AppId> extends Paged {
  items: Array<AppItemTypes[A]['row']>
}

/** Where a tier, tab or item goes among its siblings: next to one, or at an end. */
export interface TierListPlacement {
  afterId?: string
  beforeId?: string
  position?: 'top' | 'bottom'
}

// ---------------------------------------------------------------------------
// Comments (threads on a project or a card)
// ---------------------------------------------------------------------------

/** What a comment thread hangs from. */
export type CommentAssetType = (typeof COMMENT_ASSET_TYPES)[number]
/** Which threads a listing reads. */
export type CommentStatus = (typeof COMMENT_STATUSES)[number]
/** What a comment on a project points at: the picture, chosen clips, or a stretch of one track. */
export type CommentAnchorTarget = (typeof COMMENT_ANCHOR_TARGETS)[number]
/** What the `comment` tool does. */
export type CommentAction = (typeof COMMENT_ACTIONS)[number]

/** One message of a thread. */
export interface CommentMessage {
  authorClientName?: string | null
  authorChannel?: 'mcp' | 'cli' | 'api' | null
  authorConnection?: 'oauth' | 'api_key' | 'in_app' | null
  /** Display identity with tooltipLabel naming the author and known person, without channel or credential labels. */
  authorIdentity?: import('./comment-author.js').CommentIdentity

  id: string
  /** Empty for a message its author deleted: the row stays so the thread has no gap. */
  body: string
  /** Null for an API key or a deleted author. Both author ids null means a former member. */
  authorUserId: string | null
  /** The API key that wrote it, or null for a person or a deleted key. */
  authorApiKeyId: string | null
  authorName: string
  authorPhotoUrl: string | null
  /** Null when a person wrote it; the surface (`connector` or `in_app`) when an agent did. */
  writtenByAgent: 'connector' | 'in_app' | null
  /** The people the message names, by user id. */
  mentions: string[]
  createdAt: string
  editedAt: string | null
  deleted: boolean
}

/** What a comment on a project points at, with the clips it covered when placed and the clips it covers now. */
export interface CommentAnchor {
  target: CommentAnchorTarget
  startSec: number | null
  endSec: number | null
  /** The seconds at the project's frame rate. Null for a canvas design. */
  startFrame: number | null
  endFrame: number | null
  slideId: string | null
  /** The spot or box corner, as fractions of the picture (0 to 1). A pin has `w` and `h` of 0. */
  x: number | null
  y: number | null
  w: number | null
  h: number | null
  trackId: string | null
  /** The clips the anchor covered when it was placed, top first. */
  clipIdsThen: string[]
  /** The clips it covers in the project as saved now. */
  clipIdsNow: string[]
  /** The project revision `clipIdsThen` was computed against. */
  revisionThen: number
}

/** A thread: its first message and every reply, with the anchor on a project. Named by the id of its first message. */
export interface CommentThread {
  id: string
  assetType: CommentAssetType
  /** The project or card the thread is on. */
  targetId: string
  resolved: boolean
  resolvedAt: string | null
  resolvedByUserId: string | null
  /** Open, and the latest message was written by a person: someone owes an answer. */
  needsReply: boolean
  /** The people the latest person's message names, by user id. Empty means no one in particular. */
  addressedTo: string[]
  anchor: CommentAnchor | null
  messages: CommentMessage[]
  createdAt: string
}

/** Options for `listComments`. */
export interface ListCommentsOptions extends PageOptions, SortOptions<CommentSort> {
  assetType: CommentAssetType
  id: string
  /** Default `open`. */
  status?: CommentStatus
  needsReply?: boolean
  mentionsMe?: boolean
  /** A project: only threads pointing at or after / before these seconds. */
  fromSec?: number
  toSec?: number
  /** A canvas design: only threads on this slide. */
  slideId?: string
}

/** Result of `listComments`. */
export interface CommentListResult extends Paged {
  threads: CommentThread[]
}

/** Where a comment on a project points. */
export interface CommentAnchorInput {
  target: CommentAnchorTarget
  startSec?: number
  endSec?: number
  slideId?: string
  x?: number
  y?: number
  w?: number
  h?: number
  clipIds?: string[]
  trackId?: string
}

/** Start a thread on a project or a card. */
export interface CreateCommentRequest {
  assetType: CommentAssetType
  id: string
  body: string
  mentions?: string[]
  /** A project's comment points at something; a card's has no anchor. */
  anchor?: CommentAnchorInput
  /** A project: the revision the anchor was placed against; a project that has moved on is refused (409). */
  expectedRevision?: number
}

/** Reply to a thread. */
export interface ReplyToCommentRequest {
  body: string
  mentions?: string[]
}

/** Resolve or reopen a thread, with an optional closing note written as a reply. */
export interface ResolveCommentRequest {
  resolved: boolean
  note?: string
}
