# Changelog

## Unreleased

## 0.4.70

- `update_brand_kit` asks the agent to offer to save a rule or fact that will hold beyond the current piece.
- `list_media` and `get_media` say where a file that stays on a computer is and whether it is missing. `import` with the new path of a moved file reconnects the same item. `get_media` no longer prints `[object Object]` for such a file.
- **Breaking:** the four Kling element tools are removed, and `delete` no longer takes `kling_element`. `generate_video` still takes `klingElements`, inline or saved by id.
- Breaking: one `delete` tool (`assetType`, `id`, `confirm: true`) replaces `delete_project`, `delete_export`, `delete_template`, `delete_folder`, `delete_space`, `delete_tag`, `delete_avatar` and `delete_kling_element`, and also deletes a brand kit.

## 0.4.69

- `list_brand_kits` answers every font the account uploaded and `get_brand_kit` the ones that kit uses, both as `uploadedFonts`; font files upload through `create_upload` and `complete_upload` with `fontRightsConfirmed`.

- `export` and `import`: when a status read fails after the job started, the answer is the job's id and how to follow it, never a retry that would make a second one.
- `list_exports` lists exports saved on your computer, with the path.

## 0.4.68

- Tags on media: `update_media` takes `tags`, `list_media` and `search_media` filter by them, and results list each item's tags. Search results and folder items name the machine's words `keywords`.
- `view` takes `maxCredits`: a cloud render is drawn only with the credits you agreed to, and every render answer states the credits spent.

## 0.4.67

- `import` takes `localRef`, so a file listed from the computer can be added. `update_folder` and `update_card` take `folderId` or `folderIds` (`cardId` or `cardIds`), exactly one.
- Shorter tool list: descriptions are tightened and long input shapes are read with `get_schema` kind `input`. No tool or parameter changed. New dark server icon.

## 0.4.66

- Voices: `list_voices` searches the ElevenLabs Voice Library with `scope: library`, `get_voice` reads any voice and the new `save_voice` keeps one. Any voice id works for speech and lip sync, and `archive` removes a saved voice.
- `download` of a tracked carousel with videos answers one zip of every stored slide, and names each slide it could not hold (`missing`).
- `import` takes `resolution`, and its `getCost` answers `quote` (levels and prices). `download` takes a tracked post: a short lived save link, free.
- `add_brand_knowledge` answers the item with its status at once and takes `outputId`; it no longer reports a charge in the answer. Read the item with `get_brand_knowledge` for its status and cost. `tags` is no longer accepted.

## 0.4.65

- `list_app_items`, `get_app_item`, `create_app_item` and `update_app_item` serve every app, described by `get_schema` kind `app`; `export` takes `app` and `itemId`. Staff only: hidden from other callers.
- Removed `list_tier_lists`, `get_tier_list`, `create_tier_list`, `update_tier_list` and `export_tier_list`.
- `transcribe` with `contentId` reads the post's captions with no download; `wordTimed` asks for word-by-word timing.
- `get_content` names the next step for an absent or failed transcript.

## 0.4.64

- `list_media` with `source` computer takes `path`: a folder on the user's computer by path (`~` is the home folder). The app asks the person the first time; a folder they allow can be browsed further with its refs.
- `import` takes `localPath` (and `computer`): a file or folder inside a folder the user approved in the desktop app is added from their computer.
## 0.4.63

- The model widget shows HappyHorse with its own mark.
- A deployment other than production can name its media host (`mediaHost` when hosted, `CONTENTHERO_MEDIA_HOST` locally), so previews, the widget and the instructions follow it.

## 0.4.62

- `get_brand_kit` returns open `suggestions`; `update_brand_kit` takes `resolveSuggestions` to approve or reject them. `extract: true` refreshes every source and suggests changes to filled fields.
- `delete_export` permanently deletes one export and its file (`confirm: true` required; one still running is refused). `copy_project_modules` and `create_template` (from an item) take a short project id.
- Framing is a crop: `create_card`, `update_card`, `create_space` and `update_space` take `coverCrop` (was `coverPosition`), and `update_avatar` takes `imageCrop`. `null` centers the picture.

## 0.4.61

- `view` takes `commentId`: the frames a comment thread points at, with its spot drawn on them, and the thread's text. See a thread the way its author saw it, by the id `list_comments` reports.
- `update_timeline` takes `dryRun`: it applies the ops without saving them and answers what they would do. Every delete's result lists what it removed beyond the clips it named ("Also removed"), and `withLinked: false` on a delete removes only the named clips without changing the project's linkage setting.
- `list_comments` and `comment` read and write comment threads on a project or a card (start, reply, resolve, reopen); `get_project` and `get_card` print how many threads are open and how many wait on a person. Writing needs the `comments:write` scope.
- `list_templates` and `get_template` show each template's category by its label, with the slug a category filter also takes. A category filter matches a name as typed (`Calls to Action` finds the CTA templates).

## 0.4.60

- `get_avatar` prints the avatar's sheets with the `sheetId` and `itemIndex` that `update_avatar` takes; the listing printed looks only.
- `get_avatar` lists the avatar's sheets, each with the `sheetId` and `itemIndex` that `update_avatar` takes. `update_avatar` gains `remove_sheet` (take a sheet off an avatar) and `move` (a look becomes a sheet, a sheet image becomes a look). `remove_look` takes a look off the avatar and keeps its image in the library, for every kind of look; it used to trash the image and failed on a look filed from an existing image. A name given to `add_look` is now kept on the look.

## 0.4.59

- A test holds the server's tool listing to the contract, so a listing that drifts from the published tools fails before release.

## 0.4.58

- `generate` passes `voiceSettings` to speech models, including `cloneStrength` for a professional voice clone, as `get_model` lists it for the voice.

## 0.4.57

- `export_tier_list`: render tier list tabs as PNGs on the server, one picture per tab. Staff only, like the other tier list tools.

## 0.4.56

- Tests only: the `get_project` description assertion matches the current wording. No change to the server.

## 0.4.55

- `update_avatar` takes an `add_sheet` op: attach images the account already owns to the avatar as sheets.

## 0.4.54

- BREAKING: reference boards are now reference sheets, no aliases. `generate_image` takes `sheetType` and `sheetName` in place of `boardType` and `boardName`, `get_model('reference-sheets')` lists the sheet types, and the media `origin` value `board` is `sheet`.
- `generate_image` takes `panelCount` (and `aspectRatio`) for a reference sheet model; any other model refuses `panelCount`. `get_model('reference-sheets')` prints the panel range, each type's default count and ratio, and the ratios offered.

## 0.4.53

- `list_tier_lists`, `get_tier_list`, `create_tier_list` and `update_tier_list` (staff only: the hosted server hides them from other callers, and the server refuses their calls).

## 0.4.52

- Annotations: `openWorldHint` is now true on every tool that sends input to a third-party provider or fetches an address the caller names (19 tools, listed in the contract). Update, restore and archive tools stay destructive; `update_timeline` and `update_canvas` stay non-idempotent.
- BREAKING: one generate tool per medium, no aliases. `generate_image` and `generate_video` run every model of their medium by the model's registry kind: generate, upscale, background removal, layer separation, lip sync and (image) reference boards. Removed `generate_board`, `upscale` and `generate_lip_sync` (110 tools to 107). Sources go in `referenceImages`, `referenceVideos` and `referenceAudio`. `get_model` and `list_models` name the tool that runs each model.
- `generate_video` accepts `keyframes`, `voices` and `keepOriginalSound`, sent as `references.keyframes`, `references.voices` and `parameters.keepOriginalSound`.
- `generate_video` accepts `klingElements[].video` and `klingElements[].voice` (from the synced contract).
- `get_model` prints the registry's Kling 4.0 fields: keyframe, voice and video subject counts, the shared input budget, the video limits, the frame count by duration, the name rules, whether input modes are exclusive, and declared settings. The words come from the SDK, shared with the CLI.

## 0.4.43

- `list_templates` wording: logos are listed only with kind logo, search finds a logo by name or alias, a logo's id is its slug.
- `get_media` prints an audio item's recorded facts (size, container, duration and a derived mean bitrate) from the batch read, in the wording the CLI shares (`describeAudioFacts`); only the facts known are said.
- `get_project` description: the summary also lists whether a track is muted or hidden and whether a clip is disabled, as the app's summary now shows (a mechanical accuracy edit).
- `list_templates` accepts `kind: "logo"`, as the app does (it was refused before reaching the server).
- Breaking (hard cutover, no alias): `create_upload` and `complete_upload` replace `create_media_upload` and
  `complete_media_upload`, and the new `sign_upload_parts` signs the parts of a multipart upload. `create_upload`
  takes the size of each file; `complete_upload` takes the ETags for a multipart one..
- `sign_upload_parts` also lists the parts the store already holds, so an agent that lost its state can finish.

## 0.4.42

- New tools `list_style_libraries`, `get_style_library` (optional `version`), `create_style_library` and
  `update_style_library`, in the approved words. `archive` takes `style_library`. `get_project` prints the style
  libraries a project pins. Uses sdk 0.4.35.

## 0.4.41

- `view` takes `detector` and `track`, and its `where` and `picture` inputs read the approved W60 and W63 wording.
- Each fact is printed once per answer. `view` says where a source's audio window is instead of listing it again; a
  source's or project's picture says what is not ready, what it cost and the next page; `limit` and `cursor` reach the
  client. `get_project` prints a parts read as those parts alone. `get_transcript` prints each clip once, in word mode its
  words, silences and events as rows in the order `fields` names, and the next page; it takes `limit` and `cursor`.
- An answer states a cost only when the user is charged, in credits. Uses sdk 0.4.34.

## 0.4.40

- `view` takes `find`, `where` and `picture` and prints a source's or a project window's picture part. Uses sdk 0.4.33.

## 0.4.39

- `view` and `get_project` take the new inputs (`live`, `trackIds`, `clipIds`; `clipIds`, `moduleNames`,
  `sourceAssetId` with `atSec`) and print what the server changed, the scope drawn, the cost, and a pending part's
  readWith; their descriptions and `update_timeline`'s and `update_canvas`'s are the approved 2026-10-13 texts, and the
  edit tools point at get_schema instead of listing operations.
- Edits print what they left in the project ("Left in the project by this edit:"), and `get_project` prints the
  project's problems ("Problems in the project:").
- `transcribe` names a post by its short id and page. Uses sdk 0.4.32.

## 0.4.38

- Tracked accounts are labeled by their kind (`[brand]` or `[inspiration]`) instead of `[yours]` and `[watching]`;
  content lines no longer carry `[yours]`. `list_content` no longer promises `isOwn`.
- `create_brand_kit` and `update_brand_kit` `brandAccounts`: "The brand's own profiles, linked to this kit as its brand
  side." The sentence saying linking does not mark ownership is gone. Uses sdk 0.4.31.

## 0.4.37

- New: a connector older than the server never crashes on its answer. When formatting fails after the server answered,
  any tool returns the answer itself (as text and `structuredContent`) with a line saying to update the connector, as
  a success. A fault no tool caught goes through the same path. Requests name this version (`X-ContentHero-Client`).
- Breaking: `edit_audio`'s `enhanceClips` input is now `inPlace`, since it starts a split as well as an enhancement.
  No alias: `enhanceClips` is no longer read.
- New: `add_tracked_account` tracks social accounts by handle or profile URL (a list, with `accountType` and
  `brandKitId`), and `remove_tracked_account` stops tracking one and keeps its posts. Inspiration accounts count toward
  the plan's limit: the ones past it are listed as not tracked, with the refusal and the ways to continue. Both
  require the `inspiration:write` scope. An empty `list_tracked_accounts` now points to `add_tracked_account`.
- New: `edit_audio` operation `split`: vocals, drums, bass and other as four files (FILE mode, polled with
  `get_status`, each output named by its stem), or four tracks in place (each clip muted, its stems under it; one job per source,
  every outputId listed). `get_status` names each of a split's outputs by its stem.
- New: a post video's audio map, made automatically and free once `analyze_content` kind `video` has stored its
  copy: speech, music tempo, beats and key, how far the music drops under speech, the mix's loudness, each stem's
  level, and every sound candidate with what was measured of it (stem, level, rise, level against the voice, attack,
  decay, centroid, bandwidth, flatness, pitch, low band share, stereo width), numbered and never named. `get_content`
  and `analyze_content` kind `video` print each video's summary; `get_content` `audioMap` adds its window, narrowed by
  `startMs`/`endMs`. `view` on a post's video prints the map for the window read, or that it is still being measured;
  a heard window (`sound`) attaches its evidence sheet as an image: the frames, the spoken words and a spectrogram
  strip per stem on one time axis, each sound candidate marked by its number.

## 0.4.36

- Breaking: a post's scenes are descriptions only. `get_content` `scenes` takes `'none'` or `'map'`; `'frames'` is
  gone, with its inlined frame images. The map shows each scene's range, what happens and what is said, and names
  `view` (`contentId`, `atSec` in the scene's range) for its frames. `analyze_content` kind `scenes` maps the post's
  scenes: each one's range, what happens and what is said in it.
- Breaking (hard cutover, no alias): the tool `export_project` is `export`, the counterpart of `import`: a project
  into a file. Its inputs and answers are unchanged; its title is Export.
- `transcribe` takes a tracked post's video: `contentId` (and `slide` for a carousel's video) instead of `audioUrl`,
  once `analyze_content` kind `video` has downloaded it, transcribed word by word. `getCost` prices a post first; an
  audio file still cannot be priced in advance. The post's one video becomes its transcript, which `get_content` then
  returns word-timed with `transcript='segments'`. A long video returns running with how to follow it (call again
  with the same post, free); a failed one says so. The title is now Transcribe.
- New tool `download` (read-only, never spends): any file of the account's, or a project's export, named by its
  media id or export id, answered as each file's name and a save link that names the file, needs no sign-in and does
  not expire (`structuredContent.files`).
- `view` sees and hears a tracked post's video: `contentId` (and `slide` for a carousel) once `analyze_content` kind
  `video` has downloaded it. `atSec` takes frames at named seconds of any source, `perSecond` spreads them across a
  source's window, and `sound` measures a source's window as it is, beside any frames. The answer names a post by its
  contentId and slide, shows its frames as images labeled with their time, and its sound as the edit's sound render
  is shown: its measurement, where its sounds start in the source's own seconds, and its waveform and spectrogram as
  an image. A post or a sound that cannot be read says why.
- `get_content` reports each of the post's videos with its state, and `cuts` adds each downloaded video's cut list,
  measured once and free (`startMs`/`endMs` narrow the lists). A video never downloaded says analyze_content kind
  video downloads it.
- A carousel video is labeled with the 0-based `slide` that `view` takes beside its count from 1.

## 0.4.35

- Breaking (hard cutover, no alias): one tool `import` replaces `import_media` and `import_project`, and always brings
  something into your own library or a new project. Pass exactly one source: `url` (a file, free, or a video page on a
  supported site, which spends) becomes library media; `pptxUrl` or `canvaDesignId` becomes a new canvas project
  (free; `title`, `cardId`). `getCost` prices either first. A media import still running is followed with
  `get_status`. A page address import reports what it cost.
- `analyze_content` gains kind `video`: it downloads every video a tracked post holds, its one video or each video
  slide of a carousel, into shared analysis copies, which the reading tools use (never your library or your
  storage), charged for what the downloads moved, free when the copies exist or are being made. It reports each
  video, by slide for a carousel, with its state and its free cut list once stored (`structuredContent.videos`). A
  post with no video says so: its images are already stored and readable. A copy still downloading is followed by
  asking again with the same kind, which is free. `getCost` prices it.
- `get_model` lists the model's input limits (file sizes, reference lengths, and reference video plus output
  together), which it left out, so a request is shaped within them instead of refused.
- Fixed: `list_content` says each `accountIds` entry that named no account of yours, one line each, instead of
  silently matching nothing for it; the posts the other ids matched still list.
- Fixed: every tool that starts or finishes a background job names the job by an id `get_status` takes, with its
  link, finished or still running. `export_project` finished inside the call now names the export (its id, link and
  share page) beside the file it draws, as `get_export` does. A still-running generation, board, edit, upscale, lip
  sync, enhancement, import or editor effect names its short id, or its full id with `kind: "output"` (a full id alone
  was refused), and its link; a running export, Break It Down or scene map names its short id and link. A new avatar
  or brand kit names `get_status` for its wait.
- Fixed: the generation card's own poll passes `kind: "output"`, so a card holding an output's full id finishes.
- `generate_board` and `export_project` wait within the call as the other job tools do.
- Fixed: `get_status` with several ids answers each one on its own line. An id that names no job of yours reads
  `not found` with the server's reason, naming the id; the others still answer. It is an error only when no id
  answered.

## 0.4.34

- Breaking (hard cutover, no alias): `get_generation_status` is `get_status`. It checks any background job
  (generations and edits, exports, brand kit reads, avatars, content analysis, transcripts) and takes `ids`, each the
  id its starting call returned, with `kind` only for a full UUID, a transcript, or an id the server says is
  ambiguous. It still blocks up to about 40 seconds by default, `wait: false` still snapshots, and a generation still
  answers with its files. The generation card polls it.
- Waiting is `get_status`'s, everywhere: `export_project`, `list_exports` and a running export name
  `get_status` with kind `export` for the wait, and `get_export` reads one export (its file, state and details). A
  Break It Down still running names `get_status` with kind `content`, then `analyze_content` reads it at no charge.
- Breaking (hard cutover, no alias): `share_media` and `share_project` are one `share` tool, as `favorite` and
  `archive` are. Media is named by `mediaIds` (with `title`, or `shareUrl` to stop a link); anything else by
  `assetType` and `id`, today `project`. `shared: false` stops sharing either. Each kind keeps its scope:
  `studio:write` for media, `editor:write` for a project. It is in the media group, beside `favorite` and `archive`.
- Breaking (hard cutover, no alias): `save_project_version` is `create_project_version`, the verb every tool that
  makes a new item uses.
- Breaking (hard cutover, no alias): `list_project_exports` is `list_exports`, pairing with `get_export`. It takes
  `projectId` as an input, as `list_stages` takes `spaceId`, and still pages by cursor.

## 0.4.33

- Breaking: a project's settings are read by `get_project` and changed by `update_project`. `update_project` takes
  `fps`, `loudness`, `magneticTrack`, `linkage` and `linkedTracks` beside the title, size, brand kit and cover, and
  both tools report the settings. `get_timeline_settings` and `update_timeline_settings` are removed. `update_timeline`
  carries content only: `set_frame_rate` is no longer one of its operations.

- Breaking (hard cutover, no alias): `get_context` is `view`. It also takes `video` (watch a range play; here it
  returns frames across the range and the sound measured), and `assetId` or `mediaUrl` with `fromSec` and `toSec` to
  see a raw source clip, whose keyframes come back as images labeled with their time in the clip. `count` and `width`
  shape a clip's keyframes too. The descriptions that named `get_context` name `view`.
- Breaking: `get_media` no longer reads a clip's frames: its items drop `fromSec`, `toSec`, `frames` and
  `frameWidth`, and its `region` zooms an image only. Use `view`, whose `region` on a source clip is in the clip's own
  pixels and cuts each of its frames; a view clip says how a region maps back, or why it was not cut.
- Breaking: `restore_project_version` takes no `action`: it only restores. A copy from a saved version is
  `duplicate_project` with `versionId`.

## 0.4.32

- Breaking: a project's delivery loudness is a project setting. `get_timeline_settings` reads `loudness` and
  `update_timeline_settings` changes it: a target in LUFS, or `off`. `export_project` drops `normalizeLoudness` and
  takes `loudness`, one export's loudness in place of the project's. `get_export`, `export_project` and
  `list_project_exports` print how a finished export's loudness came out, in the app's one line.
- `share_media` stops sharing with `shared: false`, naming a generation by one media id or any media link as `shareUrl`.
- New: `list_project_exports` lists a project's exports, newest first, with each finished one's download and share
  page and each running one's status.
- New: `share_project` makes a project's public live link, or revokes it with `shared: false`; `share_media` shares
  outputs of finished generations as one link. `get_project` reports a project's link, and `get_export` a completed
  export's share page.

- Breaking: the preview video is retired. `get_preview` is removed, and `get_context` takes no `mode`: no agent can
  receive video over MCP, so the render's description says frames across a range are how an agent judges motion.
- The tool descriptions name the API's renamed scopes: `brand:read`, `brand:write`, `library:write`, and
  `inspiration:write` for `update_tracked_account`.
- Breaking: every hand-arranged list moves by neighbor or end, one wording from `placementInput()`: `afterId`, `beforeId`,
  or `position` (`top` | `bottom`). `create_card` and `update_card`, `create_stage` and `update_stage`,
  `update_brand_kit` (the kit among the caller's) and its section entries (within their tab), `update_avatar`,
  `create_template` and `update_template` take it. `update_stage` no longer reads an empty string as an edge: an end is
  `position`.
- Breaking: `update_brand_kit` drops `orderedIds` (the whole-list reorder is retired); `brandKitId` is required.
- New: `update_tracked_account` moves a tracked account within its list. `update_folder` takes `moveItem` to move one
  item within a manual folder.
- `list_cards` takes `sort` `position`: one stage's own order, which needs `stage`.

- `create_brand_kit` and `update_brand_kit` logo entries take `isDisplay`: the logo for the kit's compact places, at most
  one per kit.
- Breaking: the brand kit tools' logo entries take `isPrimary` (was `is_primary`), the name the API reads.
- No manual position: `create_stage` and `update_stage` no longer print `Position:`, and `update_stage` no longer
  reports a renumbered board (the API carries no position; `list_stages` returns the board in order).
- Templates, Kling elements and project versions are read by the API's camelCase fields; a brand kit's full read
  carries its logos, assets and social accounts camelCase.

- Breaking: `list_media` follows the library-file contract. `source` is `all` (the default), `creations`, `uploads` or
  `exports` (`stock` is gone); `contentType` is a list of `image`, `video`, `audio`, `doc` and `other` (`transcript` is
  gone); `status` is gone (a listed file is always completed). It takes `sort` (`createdAt`, `fileName`, `sizeBytes`)
  and `order`. `favorited` and `archived` apply to every file. Each line shows the file's size and source, and the page
  no longer says newest first.
- Breaking: every sortable list tool (`list_cards`, `list_projects`, `list_spaces`, `list_content`) takes `sort` (the
  fields the API declares for that list, from the SDK's `LIST_SORTS`) and `order` (`asc` | `desc`). `list_content`'s
  `sortBy` and `sortOrder` are gone; its fields are `relevance` (with a search only), `outlierScore`, `publishedAt`,
  `viewCount` and `engagementRate`.
- Breaking: every growable list tool pages. `list_tags`, `list_avatars`, `list_voices`, `list_brand_kits`,
  `list_tracked_accounts`, `list_connected_accounts`, `list_kling_elements`, `list_stages`, `list_spaces` and
  `list_folders` take `limit` and `cursor`, and end with the next page's cursor when there is one.
- Breaking: `list_spaces` takes `archived` (only archived spaces; was `includeArchived`), `favorited` and `search`.
- `list_cards` takes `isFavorite` and `tag`, and `spaceId` `all` for every space; a list across every space says so.
- `list_content` names its page as posts, in the order asked for (it said outliers by score whatever the sort).
- New tools: `update_project` (title, size, brand kit, cover and its framing), `duplicate_project`,
  `get_timeline_settings` / `update_timeline_settings`, the version history (`list_project_versions`,
  `save_project_version`, `restore_project_version` with `action` restore or copy, `update_project_version`,
  `delete_project_version`), and `undo_project_edit` / `redo_project_edit`.
- Requires the unreleased `@contenthero/sdk` (sort and order, the paged lists, the new project methods).

## 0.4.31

- Breaking: the clip type `graphic` is retired and renamed `code`: a code clip or code layer is a video, audio or image
  whose content is code. `list_templates` takes `kind` `code` (was `graphic`), and `get_schema` takes kind `code` for
  the code guide (was `graphic`); the old values are refused. The `timeline` and `layer` kinds no longer list a
  `graphic` type.
- Breaking: the error code `GRAPHIC_FAILED` is `CODE_FAILED`, and the live-context error code `graphic_failed` is
  `code_failed`.
- Breaking: templates no longer carry `render_backend`, `lottie_url` or `lottie_recolor`, and `get_template` no longer
  prints a `Lottie file:` line (a Lottie template is code that plays its file, which its props hold). `skeleton.type` is
  `video` or `shape` (was `graphic` or `shape`).
- The tool descriptions, the effect list and the compiler findings say code where they said graphic (`Code warnings:`,
  `Code:`, `- code in <id> ...`). `create_template`'s `emoji` and `shape` name where their values are listed instead of
  an example value.
- Requires `@contenthero/sdk` 0.4.24 (`getCodeGuide`).

## 0.4.30

- Breaking: every paged listing tool (`list_media`, `search_media`, `get_folder`, `list_cards`, `list_content`,
  `list_brand_knowledge`, `list_templates`, `list_projects`) takes `limit` and `cursor`; `offset` is gone and is refused
  as an undeclared input. A page that has a next one ends with `More: pass cursor "<cursor>".`, and says nothing on the
  last. `search_media`, `get_folder` and `list_projects` page for the first time; `limit` is capped at 100 everywhere
  but `list_templates` (500).
- `list_media` cuts a long file name the way it cuts a prompt.
- Requires `@contenthero/sdk` 0.4.23.
