# Changelog

## Unreleased

## 0.3.59

- `media list` marks a file missing from its computer and `media get` says where it is. Importing a moved file from its new path reconnects the same item.
- **Breaking:** the `kling-element` command group is removed, and `delete` no longer takes it. `--kling-element <id>` and `--inline-kling-element` stay.
- Breaking: `contenthero delete <assetType> <id> --yes` replaces `project delete`, `export delete`, `template delete`, `folder delete`, `space delete`, `tag delete`, `avatar delete` and `kling-element delete`, and also deletes a brand kit.

## 0.3.58

- `brand-kit list` also lists the fonts the account uploaded, `brand-kit get` the ones that kit uses, and `upload --confirm-font-rights` uploads font files.

## 0.3.57

- `export`, `app export` and `import --local-path`: when a status read fails after the job started, the job's id is printed, and the exit code says it is still running.
- `export list` lists exports saved on your computer, with the path, and `export get` prints that path.
- `brand-kit create` and `brand-kit update` take `--title-weight`, `--body-weight` and `--other-font`.

## 0.3.56

- `media update --tags` sets an item's tags, and `media list` and `media search` take `--tags` to filter by them.
- `view` takes `--max-credits`: a cloud render is drawn only with the credits you agreed to, and every render answer states the credits spent.
- `export` of a video or sound file rendered on your computer saves it there and uploads nothing. `--link` uploads it for a download URL, and `--save-to <folder>` names the folder.

## 0.3.55

- `export` takes `--slides <id,id>` on a canvas project: only those slides are exported.

## 0.3.54

- Voices: `voice list --library` searches the ElevenLabs Voice Library, `voice get` reads any voice and the new `voice save` keeps one in the account.
- `import` takes `--resolution <pixels>` for a video page and `--cost` lists the levels the page offers. `download` takes a tracked post.
- `contenthero brandkit knowledge add` answers the item and its status, and no longer prints a cost row at add time (the item carries it once ready or failed).

## 0.3.53

- `contenthero app schema|list|get|create|update|export` works on every app (staff only). The `tier-list` command group is removed.
- `transcribe --content-id` reads the post's captions with no download; `--word-timed` asks for word-by-word timing.
- `content get` names the next step for an absent or failed transcript.

## 0.3.52

- `media list --source computer` takes `--path <path>`: a folder on your computer by path (`~` is your home folder). The app asks you the first time; a folder you allow can be browsed further with its refs.
- `import` takes `localPath` (and `computer`): a file or folder inside a folder the user approved in the desktop app is added from their computer.
## 0.3.51

- `export` of pictures and `tier-list export` take `--placement` and `--get-cost`.
- A render refused because the computer cannot take it now prints the cloud's cost, and the JSON error carries its `code`, `reason` and `cloud` quote.

- `view` takes `--placement device|cloud`. A computer that cannot draw refuses the call at once with the reason and what the cloud would cost.

- `export` takes `--placement device|cloud` and `--get-cost` (what the export would cost on the user's computer and in the cloud). A computer that cannot take the export fails at once with the reason and the cloud's cost.

## 0.3.50

- `brandkit update --resolve-suggestions <json>` approves or rejects suggested changes; `--extract` refreshes every source.
- `export delete <exportId> --yes` permanently deletes one export and its file.
- Framing is a crop: `card create`, `card update`, `space create` and `space update` take `--cover-crop <json>`, and `avatar update` takes `--image-crop <json>`. The value is a crop as JSON, or `null` to center the picture; a malformed crop is refused before any request.

## 0.3.49

- `view --comment <id>` shows a comment thread: its text and the frames it points at with the commented spot drawn on them. `--width`, `--live` and the `--render-id`/`--page`/`--wait` read-back work with it; `--save` writes the marked images.
- `project apply --dry-run` applies the ops without saving them and prints what they would do, including every clip a delete would remove beyond the ones it names. Each delete's result lists what it removed beyond the clips it named, and `withLinked: false` on a delete removes only the named clips.
- `comments list`, `comments create`, `comments reply`, `comments resolve` and `comments reopen` work with the comment threads on a project or a card. `project get` and `card get` print a comment summary line.
- `template list` and `template get` show each template's category by its label.

## 0.3.48

- `avatar get` lists the avatar's sheets with the ids `update_avatar` takes. `avatar look remove` takes the look off the avatar and keeps its image in the library, for every kind of look, instead of trashing it.

## 0.3.47

- `generate --voice-settings <json>`: delivery dials for speech as JSON, including `cloneStrength` for a professional voice clone, as `get_model` lists them for the voice.

## 0.3.46

- `tier-list export`: render tier list tabs as PNGs on the server, one picture per tab, filed in the library. Staff only, like the rest of `tier-list`.

## 0.3.45

- `card update --blog-slug`: name the address a card's blog post publishes under before the video is out, so links made ahead of time are right.

## 0.3.44

- `avatar sheet add`: attach images you already own to an avatar as sheets.

## 0.3.43

- BREAKING: reference boards are now reference sheets, no aliases. `--type` now names a sheet type (`sheetType`), `model get reference-sheets` lists them, and the media `origin` filter value `board` is `sheet`.
- `generate image --panel-count` for a reference sheet model (`--aspect-ratio` is checked against the sheet model's ratios); `model get reference-sheets` shows the panel range and each type's defaults.

## 0.3.42

- `tier-list` commands: list, get, create and update (staff only: the server refuses other callers). `favorite` and `archive` take a tier list.
- BREAKING: one generate command per medium, no aliases. `generate image` and `generate video` run every model of their medium by the model's registry kind: generate, upscale, background removal, layer separation, lip sync and (image) reference boards. Removed `generate board`, `generate lip-sync` and `upscale` (121 leaf commands to 118). `model get` shows a "Run with" row.
- `generate video --keyframe` (repeatable), `--voice name:url` (repeatable) and `--keep-original-sound`.
- `model get` prints a "Reference tags" row from the registry's prompt tags.
- `generate video --inline-kling-element <json>` (repeatable) defines a Kling element in the call, including its `video` or `voice`; saved ones keep `--kling-element`.
- `model get` prints input modes (marking exclusive ones) and the input rules a model declares, in the SDK's shared words.

## 0.3.33

- `template list`: `--kind logo` lists logos, and `--search` also matches a logo's other names.
- `media get` prints an audio item's recorded facts per variation (type, size, duration, and the mean bitrate labeled as derived from size and duration).
- `project get` carries `muted`, `hidden` and `disabled` from the summary, each only when set (JSON output; the tests pin it).
- `template list --kind logo` is accepted, as the app does.
- Breaking (hard cutover, no alias): the top-level `contenthero upload <file...>` replaces `media upload`. It takes
  several files, shows a progress line for each, sends large files in parts, and names any file that failed while
  the others still upload. `--name` and `--content-type` go with one file.
  `--resume <outputId>` finishes an upload that stopped midway, sending only the parts the store does not hold; a
  failed upload prints the line that resumes it.

## 0.3.32

- New group `contenthero style-library list|get|create|update`, and `contenthero archive style-library <id>`.
  `project get` prints the style libraries a project pins. Uses sdk 0.4.35.

## 0.3.31

- `view` takes `--detector` and `--track` (a candidate's id, or a seed as JSON), and its `--where` and `--picture` help reads the approved W60 and W63 wording.
- `view` and `project get` say the same as the MCP through the SDK's describers: each fact once, the picture's not-ready
  parts and next page, and `--limit` and `--cursor`; a cost shows only when the user is charged, in credits. Uses sdk 0.4.34.

## 0.3.30

- `view` takes `--find`, `--where` and `--picture`. Uses sdk 0.4.33.

## 0.3.29

- `project get` takes `--clips`, `--modules`, `--source-asset` with `--at-sec`, and prints where those seconds play
  and the project's problems; `project apply` prints what an edit left in the project.
- `context` prints what a view changed, the scope drawn, its cost and a pending part's read-again inputs.
- `transcribe` names a post by its short id and page. Uses sdk 0.4.32.

## 0.3.28

- Tracked-account tables and details show the account's kind (`brand` or `inspiration`) instead of `yours` and
  `watching`. Content tables drop the OWN column, and `content get` drops its "Own account" row.
- `brand-kit --brand-account` help: the brand's own profile, linked to this kit as its brand side. Uses sdk 0.4.31.

## 0.3.27

- New: a CLI older than the server never crashes on its answer. When formatting fails after the server answered, the
  answer goes to stdout as JSON with a line on stderr saying to update, and the CLI exits 6. Requests name this version
  (`X-ContentHero-Client`).
- Breaking: `audio enhance-clips` and `audio split-clips` send the in-place flag by its new API name, `inPlace`
  (their flags are unchanged). Earlier CLI versions' in-place commands no longer work, since the API no longer reads
  `enhanceClips`.
- New: `contenthero tracked-account add <profile...>` tracks social accounts (a profile url, or `platform:handle`
  for a bare handle; `--kind`, `--brand-kit`), printing each with how it came to be tracked and any the plan's limit
  refused, with the ways to continue. `contenthero tracked-account remove <id>` stops tracking one and keeps its
  posts.
- New: `contenthero audio split <source>` separates a stored audio or video file into vocals, drums, bass and other
  (four files; `--duration`, `--cost`, `--no-wait`, `--timeout`, as `audio enhance`), and `contenthero audio
  split-clips <projectId>` does it to clips in place (`--clips`, as `audio enhance-clips`): each clip is muted and its
  stems are placed under it, each on its own track.
- New: a post video's audio map, made automatically and free once `content analyze --kind video` has stored its
  copy: speech, music tempo, beats and key, how far the music drops under speech, the mix's loudness, each stem's
  level, and every sound candidate with what was measured of it, numbered and never named. `content get` and `content analyze
  --kind video` print each video's summary; `content get --audio-map` adds its window, narrowed by
  `--start-ms`/`--end-ms` (which then do not imply transcript segments). `view --content-id` prints the map for the
  window read, or that it is still being measured; with `--sound` it also describes the window's evidence sheet (the
  frames, the spoken words and a spectrogram strip per stem on one time axis), which `--save` writes after the
  keyframes.

## 0.3.26

- Breaking: a post's scenes are descriptions only. `content get --scenes` takes `map`; `frames` is refused with the
  step that replaces it, and the map prints no frame urls. It names `contenthero view --content-id <id> --at-sec
  <seconds>` for a scene's frames. `content analyze --kind scenes` maps the post's scenes.
- Breaking (hard cutover, no hidden alias): `project export <projectId>` is the top-level `contenthero export
  <projectId>`, the counterpart of `contenthero import`, named after the MCP's `export`. Its options are unchanged;
  `project export get` and `project export list` are `export get` and `export list`.
- `transcribe --content-id <id>` transcribes a tracked post's video word by word once `content analyze --kind video`
  has downloaded it (`--slide <n>` for a carousel's video, 0-based); `--cost` prices it first. It waits while a long
  video runs by asking again, which is free (exit 4 when still running at the end of the wait; `--no-wait` returns at
  once; `--timeout`). The audio URL is now optional, as one of the two sources.
- New: `contenthero download <id> [path]` writes any file of yours (a generation, one of its outputs, an upload, an
  import, a library file, or a project's export) to disk, streamed from its save link: `path` is the file for one
  file, the directory for several; by default the current directory under the server's names. Never spends.
- `media get --save` streams each output to disk through the same writer, instead of holding each file in memory,
  and names it with the extension its type calls for.
- `view --content-id <id>` sees and hears a tracked post's video once `content analyze --kind video` has downloaded it;
  beside it, `--slide <n>` names the carousel's video slide (0-based, as content analyze reports it), where without a
  post it stays a canvas slide id. `--at-sec <list>` takes frames at named seconds of any source, `--per-second`
  spreads them across a source's window, and `--sound` measures a source's window as it is, beside any frames: its
  measurement, where its sounds start, and its audio link print, and `--save` writes its picture after the keyframes.
- `content get` prints the post's videos with their states, and `--cuts` adds each downloaded video's cut list,
  measured once and free (`--start-ms`/`--end-ms` narrow the lists and then do not imply transcript segments).
- A carousel video is labeled with the 0-based `slide` that `view` takes beside its count from 1.

## 0.3.25

- Breaking (hard cutover, no alias): one command `import` replaces `media import` and `project import`, named after
  the MCP's `import`, and always brings something into your own library or a new project. `contenthero import <url>`
  brings a file (free) or a video page on a supported site (spends) into the library; `--pptx <url>` or
  `--canva <id>` makes a new canvas project (with `--title`, `--card`). `--cost` prints what either would spend and
  runs nothing.
- `content analyze --kind video` downloads every video a tracked post holds, its one video or each video slide of a
  carousel, into shared analysis copies (never your library), charged for what the downloads moved, prints each
  video (by slide for a carousel) with its state and its cut list once stored, and waits while they download (exit 4
  when still downloading; `--no-wait` returns at once). A post with no video says so: its images are already stored
  and readable. `--cost` prices it.
- `model get` prints the model's input limits (file sizes, reference lengths, and reference video plus output
  together).
- `content analyze` waits through the SDK's one wait (`waitForStatus`) instead of a loop of its own, and exits 4 when
  the analysis is still running at the end of the wait.
- Fixed: `content list --account` says each id that named no account of yours instead of silently matching nothing.
- Fixed: every command that starts or finishes a background job prints its short id and app link, and its `Next` is
  a `contenthero status` command the server accepts (a full id comes with its `--kind`). `project export --wait` that
  times out names the export and exits 4 instead of failing; `project export` and `project export get` print the
  export the same way. A new avatar or brand kit names `contenthero status` for its wait.
- Fixed: `status` with several ids prints each one's answer. An id that names no job of yours prints its reason
  instead of failing the others; the exit code is 1 when any id failed or could not be answered for.

## 0.3.24

- Breaking (hard cutover, no hidden alias): `generation-status get` is `status <ids...>`, named after the MCP's
  `get_status`. It reads any background job (a generation or an edit's output, an export, a brand kit read, an
  avatar, a content analysis, a transcript) by its id alone; `--kind` is for a full UUID, a transcript, or an id the
  server says is ambiguous. `--no-wait` and `--timeout` are unchanged, and so are the exit codes (1 failed, 4 still
  running).
- A running export and a running Break It Down name `contenthero status <id> --kind export|content` for the wait;
  `project export get` reads one export.
- Breaking (hard cutover, no hidden alias): `media share` and `project share` are one `share <assetType> [ids...]`,
  named after the MCP's `share`: `share media <mediaIds...>` (with `--title`, or `--off` and `--link` to stop a
  link) and `share project <id>` (with `--off` to revoke). Each kind keeps its scope: `studio:write` for media,
  `editor:write` for a project.
- Breaking (hard cutover, no hidden alias): `project version save` is `project version create`, named after the MCP's
  `create_project_version`.

## 0.3.23

- Breaking: a project's settings are read by `project get` and changed by `project update`, which takes `--fps`,
  `--loudness`, `--magnetic-track` / `--no-magnetic-track`, `--linkage` / `--no-linkage` and `--linked-tracks`.
  `project settings get|update` is removed.

- Breaking (hard cutover, no hidden aliases): commands are named after the MCP tools they run.
  `context` is `view`; `project export-status` is `project export get`; `project exports` is `project export list`;
  `project transcript` is `project transcript get`; `project undo` and `project redo` are `project edit undo` and
  `project edit redo`; `project version rename <projectId> <versionId> <label>` is
  `project version update <projectId> <versionId> --label <label>`; `tag remove` is `tag delete`; `card publish` is
  `post publish`; `generation status` is `generation-status get`; `schema <kind>` is `schema get <kind>`.
  `project export <projectId>` still runs an export.
- Breaking: `project version copy` is removed. A copy from a saved version is
  `project duplicate <projectId> <versionId>`.
- New: `view --video` watches a range (here, its frames and its sound measured), and `view --asset <id>` or
  `view --media-url <url>` with `--from-sec` and `--to-sec` sees a raw source clip; `--save` writes its keyframes.
- Breaking: `media watch` is removed: get_media no longer reads a clip's frames; use `view --asset <id>` or
  `view --media-url <url>`. `view --region` on a clip is in the clip's own pixels and cuts each of its frames.
  `media zoom` cuts a region of an image.

## 0.3.22

- Breaking: a project's delivery loudness is a project setting. `project settings get` prints it and
  `project settings update --loudness <lufs|off>` changes it. `project export` drops `--no-normalize-loudness` and
  takes `--loudness <lufs|off>`, one export's loudness in place of the project's. `project export` and
  `project export-status` print how a finished export's loudness came out, in the app's one line.
- `media share --off` stops sharing: one media id, or the link with `--link`.
- New: `project exports <projectId>` lists a project's exports, newest first, a page at a time.
- New: `project share <projectId> [--off]` makes or revokes a project's public live link; `media share <mediaIds...>
  [--title]` shares outputs of finished generations as one link. `project get` prints a project's link, and a completed
  export prints its share page.

- Breaking: `preview` is removed with the preview video. `context --render` with `--from-frame`, `--to-frame` and
  `--count` renders frames across a range, which is how an agent judges motion.
- The help names the API's renamed scopes: `brand:write`, `library:write`, and `inspiration:write` for
  `tracked-account update`.
- Breaking: every hand-arranged list moves by `--after <id>`, `--before <id>` or `--position top|bottom`, one wording
  from `withPlacementFlags`: `card create` and `card update`, `stage create` and `stage update`, `brand-kit update`
  (the kit among yours), `avatar update`, `template create` and `template update`. `stage update` loses `--to-start` and
  `--to-end` (use `--position top` or `bottom`).
- Breaking: `brand-kit reorder` is removed (the API refuses the whole-list reorder); move one kit with `brand-kit update`.
- New: `tracked-account update <id>` moves a tracked account within its list.
- New: `folder update --move-item <ref>` with `--move-after`, `--move-before` or `--move-position` moves one item in a
  manual folder. `brand-kit update --sections` entries may carry `afterId`, `beforeId` or `position`.
- `card list --sort position` reads one stage's own order (with `--stage`).

- `brand-kit create` and `brand-kit update` take `--display-logo <ref>`: one of the `--logo` refs, sent as that logo's
  `isDisplay`, the logo for the kit's compact places.
- Breaking: `--json` output follows the API's camelCase response fields (templates, Kling elements, brand kit media,
  project versions, `movedCards` on `stage delete`).
- Breaking: no manual position. `stage list` and `stage delete` drop their ORDER column (the rows are the board's
  order), `stage update` prints the stage and its `--json` is the stage alone (no `respaced`).
- `brand-kit create --logo` sends `isPrimary` (was `is_primary`) on the first logo only; `--asset` entries carry none.

- Breaking: `media list` follows the library-file contract. `--source` is `all` (the default), `creations`, `uploads`
  or `exports` (`stock` is refused); `--type` takes `image`, `video`, `audio`, `doc` and `other`, comma-separated
  (`transcript` is refused); `--kind` is `creation`, `board` or `look` (no `upload`: use `--source uploads`); `--status`
  is gone (a listed file is always completed). It takes `--sort` (`createdAt`, `fileName`, `sizeBytes`) and `--order`.
  `--favorite` and `--archived` apply to every file. `--human` shows each file's source and size.
- Breaking: every sortable list (`card list`, `project list`, `space list`, `content list`) takes `--sort` (a field the
  API declares for that list) and `--order` (`asc` | `desc`); a field the list does not have is a usage error.
  `content list` loses `--asc`, and its sort fields are the API's: `relevance` (with `--search` only), `outlierScore`,
  `publishedAt`, `viewCount` and `engagementRate` (were `score`, `date`, `views`, `engagement`).
- Breaking: every growable list pages. `tag list`, `avatar list`, `voice list`, `brand-kit list`, `kling-element list`,
  `connected-account list`, `tracked-account list`, `stage list`, `space list` and `folder list` take `--limit` and
  `--cursor`, end their `--human` output with `More: --cursor <cursor>` when a next page exists, and print the whole
  page under `--json` (items under their own key, and `nextCursor`), where most printed a plain array before.
- Breaking: `space list --archived` lists only archived spaces (it included them before); `space list` gains
  `--favorite` and `--search`. A space's card count is `cardCount` in `--json` (was `postCount`).
- `card list` takes `--tag`, and `--space all` for every space.
- New: `project update` (title, orientation, size, `--brand-kit`, `--cover`, `--cover-position`), `project duplicate`,
  `project settings get|update` (a video project's timeline settings), `project version list|save|restore|copy|rename|delete`
  (the version history), and `project undo` / `project redo`.
- Requires the unreleased `@contenthero/sdk` (sort and order, the paged lists, the new project methods).

## 0.3.21

- Breaking: the clip type `graphic` is retired and renamed `code`: a code clip or code layer is a video, audio or image
  whose content is code. `template list --kind` takes `code` (was `graphic`), and `schema code` prints the code guide
  (was `schema graphic`); the old values are refused.
- Breaking: the error code `GRAPHIC_FAILED` is `CODE_FAILED`, and the live-context error code `graphic_failed` is
  `code_failed`.
- Breaking: templates no longer carry `render_backend`, `lottie_url` or `lottie_recolor` in `--json`; `skeleton.type` is
  `video` or `shape` (was `graphic` or `shape`).
- The help text and the compiler findings say code where they said graphic (`Code warnings:`, `Code:`,
  `- code in <id> ...`).
- `template create` and `template update` describe `--emoji` and `--shape` by where their values are listed instead of
  an example value.
- Requires `@contenthero/sdk` 0.4.24 (`getCodeGuide`).

## 0.3.20

- Breaking: every paged list (`media list`, `media search`, `folder get`, `card list`, `content list`,
  `brand-kit knowledge list`, `template list`, `project list`) takes `--limit` and `--cursor`; `--offset` is gone. Under
  `--human` a page that has a next one ends with `More: --cursor <cursor>`.
- Breaking: the JSON of `media list`, `media search`, `folder get` and `project list` is the whole page (its items under
  `media`, `results`, `items` or `projects`, and `nextCursor`), where it was a plain array before.
- `media list --human` cuts a long file name the way it cuts a prompt.
- Requires `@contenthero/sdk` 0.4.23.
