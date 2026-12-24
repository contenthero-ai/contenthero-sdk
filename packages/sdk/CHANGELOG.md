# Changelog

## Unreleased

## 0.4.68

- `onComputer` on a media item (list, single read and `getMediaBatch`): for a file that stays on a person's computer, its computer, drive and state (`available`, `drive_offline`, `missing`, `needs_access`, `offline`). `describeComputerFile` puts it in words. Importing a moved file from its new path reconnects the same item.
- **Breaking:** `listKlingElements`, `getKlingElement`, `createKlingElement`, `updateKlingElement` and their types are removed, and `delete` no longer takes `kling_element`. Saved Kling elements are managed in Studio; `references.klingElements` still takes one by id, or inline.
- Breaking: `delete({ assetType, id, confirm: true })` permanently deletes a brand kit, project, export, template, folder, space, tag, avatar or Kling element, and replaces `deleteProject`, `deleteExport`, `deleteTemplate`, `deleteFolder`, `deleteSpace`, `deleteTag`, `deleteAvatar` and `deleteKlingElement`. `DELETE_ASSET_TYPES` lists the kinds.

## 0.4.67

- `uploadedFonts` on `listBrandKits` (every font the account uploaded) and on `getBrandKit` (the ones that kit uses). `upload` and `completeUpload` take `fontRightsConfirmed` for a font file, which joins the account's fonts and answers `font`; its `url` and `appUrl` are null.

## 0.4.66

- `exportProjectAndWait` and `exportAppItemAndWait`: when reading the export's status fails, they throw `GenerationInterruptedError` with the export's id (`pendingJob(err)`), so a running export is followed and not started twice.
- `ProjectExport` carries `location`, `savedPath` and `computer` for an export saved on your computer. `listExports` now lists those.
- A brand kit's `typography` takes and returns `titleWeight`, `bodyWeight` and `otherFonts`. `fontsToReview` names each font we do not have, with similar ones. A weight the font lacks is refused.

## 0.4.65

- `ViewInput.maxCredits`: a cloud render is drawn only with the credits the person agreed to.
- `list` of a computer's files: the description of `path` now says the app's question has two answers, Allow (the folder stays allowed until the person removes it) and Don't Allow. The "allow once" answer is gone.

## 0.4.64

- `targetsOf`: a tool that takes one id or a list takes exactly one of the two.
- `listedInputSchema` and `inputReferences`: a tool's long input fields are listed in a short form, and `get_schema` kind `input` answers their full shape. Validation is unchanged.

## 0.4.63

- Voices: `listVoices` takes `scope: 'library'` to search the ElevenLabs Voice Library, with filters; `getVoice` reads any voice by id and `saveVoice` keeps one in the account. `rateMultiplier`, when set, multiplies the price of a generation with that voice.
- `download` of a tracked carousel with videos answers one zip of every stored slide (videos and images), named `-carousel`, in place of a link per video; `DownloadFile.missing` names each slide it could not hold, with why.
- `PendingPart.progress` (new `PendingProgress` type) declares what a running job reports: its stage, `bytes` and, when the source states it, `totalBytes`. `Generation.pending` carries it while an import runs, and a post's video copy that is downloading is a `PendingPart`. Bytes never go down within a job and never pass the total.
- `estimateImportCost(url, resolution?)` and `ImportInput.resolution`: the most detail an import of a video page takes; the cost answer carries `quote` with the levels the page offers and their prices. `download` also takes a tracked post (a short lived save link from its stored copy).
- `addBrandKnowledge` answers the item with its `status` (`pending`, `processing`, `ready`, `failed`) and `failureReason`, and no longer returns `{ item, charge }`: the `AddBrandKnowledgeResult` type is removed and `charge` is read from the item once it is ready or failed. `BrandKnowledgeItem` gains `status`, `failureReason` and `charge`. `AddBrandKnowledgeInput` gains `outputId` (the library file `createUpload` answered) and drops `tags`. Breaking for typed consumers; this ships as a patch release.

## 0.4.62

- Apps: `listApps`, `getAppSchema`, `listAppItems`, `getAppItem`, `createAppItem`, `updateAppItem`, `exportAppItem`, `getAppItemExportCost` and `exportAppItemAndWait` serve every app of the Apps page (staff only while they are built).
- Removed the tier list methods and their input types; use the app methods with the app `tier-list`. A tier list export takes `parts` in place of `tabs`. The tier list write scope is now `apps:write`. Breaking for typed consumers; this ships as a patch release.
- `transcribe` with `contentId` reads the post's captions, with no download, at the price of a video link. New `wordTimed` asks for word-by-word timing from the downloaded video; `slide` implies it. The default price of a post changes from per length to flat.
- `ContentTranscript.next` names the call that reads an absent or failed transcript.

## 0.4.61

- `listMedia` with `source: 'computer'` takes `path`: a folder on the user's computer by path (`~` is the home folder). The app asks the person the first time; a folder they allow can be browsed further with its refs.
- `import` takes `localPath` (and `computer`): a file or folder inside a folder the user approved in the desktop app is added from their computer.
- Removed project ducking: `ProjectSettings.ducking`, `UpdateProjectInput.ducking`, the `Ducking`, `DuckingChange` and `DuckingParams` types and `describeDucking`. A project no longer lowers sound under speech; levels are set with clip volume and volume keyframes. `updateProject` with `ducking` is refused. Breaking for typed consumers; this ships as a patch release.

## 0.4.60

- Picture exports (png, jpg) and tier list exports take `placement`, and `getTierListExportCost(tierListId, input)` answers what a tier list's pictures would cost on the user's computer and in the cloud.
- `view` takes `placement` (`device`, the user's own computer and the default, or `cloud`). A computer that cannot draw a render, video or sound refuses the call at once with the reason and what the cloud would cost.

- `startExport` takes `placement` (`device`, the user's own computer and the default, or `cloud`) and `getExportCost(projectId, input)` answers what a video or sound export would cost on each. A computer that cannot take the export is refused at once with the reason and the cloud's cost; a failed export carries `blocked` with the same.

## 0.4.59

- `getBrandKit` returns the brand kit's open `suggestions`, and `updateBrandKit` takes `resolveSuggestions` (approve or reject, with an optional edited value) to settle them. `extract: true` now refreshes every source and turns changes to filled fields into suggestions.

## 0.4.58

- `deleteExport(exportId)` permanently deletes one export and its file.
- Framing is a crop: cards and spaces carry `coverCrop` (a crop value, was `coverPosition`) and an avatar carries `imageCrop`; `null` centers the picture. Breaking for typed consumers; this ships as a patch release.

## 0.4.57

- `view` takes `commentId`: the frames a comment thread points at, with its spot drawn on them (a pin for a point, an outline for an area, the commented clips outlined and numbered, the span along the bottom), and the thread's text in `comment`. It takes `projectId`, `width`, `live` and the `renderId`/`page`/`wait` read-back; the read-back keeps the thread so the marks are drawn on frames that arrive later. A thread on a project someone else owns comes back as text with the render's error.
- Every delete in `applyEditorOps` reports what it removed beyond the clips it named: `removedWith` (each clip with its track and why: taken by linkage with a removed main-track clip, the rest of a group, a removed clip's caption, or anchored to a moment that was cut) and `removedTracks`; the printed result lists them under "Also removed". `withLinked: false` on a delete removes only the named clips. `dryRun: true` applies a batch without saving it and answers what it would do.
- `listComments` and `comment` read and write the comment threads on a project or a card: start a thread (a project's is pinned to a moment, a spot or clips), reply, resolve and reopen. `getProject` and `getCard` carry a `commentSummary` line (open threads and the ones waiting on a person). Writing needs the new `comments:write` scope.
- A template's category is stored in one form: ContentHero's take a fixed list, and the user's own take any name, stored as its slug (a name meaning one of ContentHero's categories, in any case, spacing or plural, is stored as that category). Templates carry `categoryLabel`, the name to show, and `listTemplateCategories` gives each category's `label`. A filter by category matches the same slug.

## 0.4.56

- An upscale no longer has to name `upscaleFactor`: a model that scales by a fixed amount takes none, and a model with a factor choice uses its default. The server says which factors a model accepts when one is wrong.

## 0.4.55

- `getAvatar` lists the avatar's `sheets`, each with the `sheetId` and `itemIndex` that `updateAvatar` takes. New `updateAvatar` ops: `remove_sheet` takes a sheet off an avatar, and `move` turns a look into a sheet or a sheet image into a look. `remove_look` and `removeAvatarLook` take a look off the avatar and keep its image in the library, for every kind of look: they used to trash the image, and failed on a look filed from an existing image. `removeAvatarLook` answers `removed` instead of `deleted`. A name given to `add_look` is now kept on the look.
- `edit_audio` in-place cost previews quote the clips' own job plan (one job per source for enhance), the same number the run charges; `durationSeconds` is a file-mode input only.

## 0.4.54

- `get_transcript` tells a caller who names a tracked post to read it with `get_content` and its transcript grain, instead of answering that the media was not found.

## 0.4.53

- `voiceSettings` takes `cloneStrength` (0 to 1) for a professional voice clone on Eleven v4, and a setting can declare `appliesWhen: 'proVoiceClone'`, so a control shows only for such a voice.

## 0.4.52

- `startTierListExport` and `exportTierListAndWait`: render tier list tabs as PNGs on the server, one picture per tab, like other exports. Staff only.

## 0.4.51

- `ProjectSummaryClip` lists `volume` (dB, when not 0; `null` when muted), `fadeInSeconds` and `fadeOutSeconds` (when above 0) for audio and video clips, so `get_project` at the default detail shows clip sound.

## 0.4.50

- `addAvatarSheets` and the `add_sheet` avatar op: attach images you already own to an avatar as sheets. Each answer carries the sheet as the sheets list returns it, and `skipped` lists request positions.

## 0.4.49

- BREAKING: reference boards are now reference sheets, no aliases. `generateBoard` is `generateReferenceSheet` (and its wait and cost variants), `boardType`, `boardTypes` and `boardName` are `sheetType`, `sheetTypes` and `sheetName`, `getModel('reference-boards')` is `getModel('reference-sheets')`, the route is `/api/v1/studio/reference-sheet`, and the media `origin` value `board` is `sheet`.
- `generateReferenceSheet` takes `panelCount` and `aspectRatio`; `getModel('reference-sheets')` reports the panel range, each sheet type's default count and ratio, and the ratios the sheet model offers. A count or ratio outside them is refused naming the real limits.

## 0.4.48

- `TierListStanding.settledBy`: which tiebreak put a standing behind the one above it when the points were level, `countback` or `position` (placed further left within the same tiers), or null.

## 0.4.47

- Tier lists: `listTierLists`, `getTierList`, `createTierList` and `updateTierList`, with the `TierList`, `TierListTier`, `TierListTab` and `TierListItem` types. Staff only for now: the server refuses other callers.
- The contract carries a tool's `audience` and the staff-only values of a vocabulary (`staffValues`).

## 0.4.46

- Effect entries no longer carry an external documentation link: `EffectDetail.documentation` is null, and the entry's own description, parameters and defaults say what it does.
- Doc comments of the effect list and of a stock item's provider fields no longer name the rendering engine or list provider ids; they describe the effect and the source in general terms.

## 0.4.45

- Annotations: `openWorldHint` is now true on every tool that sends input to a third-party provider or fetches an address the caller names (19 tools, listed in the contract). Update, restore and archive tools stay destructive; `update_timeline` and `update_canvas` stay non-idempotent.
- `medium` module: `planMediumCall`, `toolForModel`, `isBoardModel`, `matchingToolSentence`, `operationInputs`, `HOMES` and `MODEL_KINDS`. One planner for the MCP and the CLI: the model's registry kind decides the request, and fields a kind does not take are refused with a model-specific error. `ModelInfo.kind` also reads `background-removal` and `layer-separation`.
- Contract sync: `generate_image` `upscaleFactor`, `boardType` and `boardName`; `generate_video` `upscaleFactor`, `sourceDurationSeconds`, `script`, `voiceId`, `voiceName` and `audioDurationSeconds`. The `generate_board`, `upscale` and `generate_lip_sync` tools are gone from the contract.
- Contract sync (fdfb327513b5): `generate_video` `keyframes`, `voices` and `keepOriginalSound`.
- `describePromptReferenceTags`: the registry's prompt tags, one wording for the MCP and the CLI.
- Contract sync: `klingElements[].video` and `klingElements[].voice` on `generate_video`.
- `References.keyframes` and `References.voices` (`ReferenceVoice`: name and audio), `ReferenceKlingElement.video` and `.voice`.
- `describeInputModes` (marks modes the registry declares exclusive), `describeInputRules` (keyframes, voices, video subjects, shared input budget, frame count by duration, name rules, declared settings) and, in `describeInputLimits`, the video pool, the reference video length and what a video subject must be. One wording for the MCP and the CLI.

## 0.4.36

- `TemplateKind` and the `listTemplates` search wording: logos by kind, a logo found by any of its names, a logo's id is its slug.
- `ResolvedMediaBatchItem.audio`: the recorded facts of an audio file in a batch read, the same `AudioFacts` as `MediaVariation.audio`.
- `MediaVariation.audio` carries an audio item's recorded facts as the app reads them (`sizeBytes`, `mimeType`, `durationSeconds`, `derivedBitrateKbps`, each only when known), and `describeAudioFacts` words them. The bitrate is derived from size and duration; codec, sample rate and channels are not recorded.
- `ProjectSummaryTrack` and `ProjectSummaryClip` type a timeline summary, with `muted` and `hidden` on a track and `disabled` on a clip, each present only when set. The get_project description names them.
- `TemplateKind` includes `logo`, as the app's kind list does: `listTemplates({ kind: 'logo' })` types.
- Breaking (hard cutover, no alias): `createMediaUpload`, `completeMediaUpload` and `uploadMedia` are replaced by the
  upload session. `createUpload` (the size is required) answers a target that is either one URL or a part plan,
  `signUploadParts` signs parts on demand, `completeUpload(outputId, parts?)` finishes, `abortUpload` cancels, and
  `upload(data, options)` does all of it in one call: parts a few at a time, each retried on its own and signed just
  before it is sent, and an abort when it fails.
- `listUploadParts(outputId)` answers the plan and the parts the store holds. `upload` option `resume` is the output id of
  an upload begun earlier: the server's record decides which parts are missing, the file is checked against the size the
  upload was begun with, and only the missing parts are sent. A failure after the upload began is an `UploadFailedError`
  carrying `outputId` and `resumable` (keep the session with `abortOnFailure: false`). Progress states `storedParts`
  of `partCount`.
- Breaking: `importMedia` is `import`, `startImport` takes `ImportInput` (was `ImportMediaInput`).
- Exports the tool texts `CREATE_UPLOAD_TEXT`, `SIGN_UPLOAD_PARTS_TEXT`, `COMPLETE_UPLOAD_TEXT` and
  `UPLOAD_PARAMETER_TEXT`, and the upload bounds `UPLOAD_PART_CONCURRENCY`, `UPLOAD_ATTEMPTS` and
  `UPLOAD_RETRY_DELAY_MS`. A server that still answers the older single-URL shape is read as a single target.

## 0.4.35

- Style libraries: `listStyleLibraries`, `getStyleLibrary` (a page of versions, or one version with its code),
  `createStyleLibrary` and `updateStyleLibrary`, with their types, the `styleLibraries` sort in `LIST_SORTS`, and
  `'style_library'` as an `archive` asset type. There is no delete.
- `getProject` reports the style libraries a project pins (`ProjectStyleLibrary`), and `describeStyleLibraryPins`
  prints them for every surface.
- The approved tool texts are exported once: `LIST_STYLE_LIBRARIES_TEXT`, `GET_STYLE_LIBRARY_TEXT`,
  `CREATE_STYLE_LIBRARY_TEXT`, `UPDATE_STYLE_LIBRARY_TEXT` and `STYLE_LIBRARY_PARAMETER_TEXT`.

## 0.4.34

- `view` takes `detector` (`pointer` or `face`) and `track` (a candidate's id, or a time and a box), declared by
  `ViewInput`, `ViewDetector` and `ViewTrackInput`; `VIEW_PICTURE_INPUT_TEXT` gains `track` and `detector`, and its
  `where` and `picture` texts are the approved W60 and W63 wording.
- The picture answer types follow the server: `where` holds `candidates` (`PictureCandidate`: an id, a confidence and a
  check frame, with `by`, `label`, `path` and keyframes), a source part may hold `track`, the picture window lists the
  `pointer`, a project part has `ProjectSourcePart` and `ProjectPictureWindow`, and `PictureFoundBy` is the one
  found-by vocabulary. `where.tracks` is gone.
- A `where` candidate carries one `box` (its median) and its `check`, never the track's keyframes (`PictureCandidate`
  no longer has `boxes`); the box on every frame is what `track` answers. A project's `where` and `track` answer on the
  timeline, as its `picture` does: `ProjectCandidate` and `ProjectTrack` hold `timeline` spans on clips and keyframes
  on frames of the clips that play them (`PictureOnFrame`, `ProjectKeyframe`), never source seconds. A source's
  `picture` may be `unavailable` with why when a stored piece cannot be read.
- `AudioMapWindow.durationSec` is the window's own length (it was the video's, which read as the window's);
  `describeAudioMapWindow` prints `audio map, A to B:`. A ready `EvidenceSheet` may carry `wordsNote`, and
  `describeEvidenceSheet` prints it when the words row is empty because the file has no transcript.
- `getProject` answers a read that names parts with `ProjectParts` (`isProjectParts` tells it from a whole read), with
  `sourceTimes` inside. A picture answer is typed (`PicturePart`, `ProjectPicturePart`): sources by `assetId`, clips by
  `clipId`, unseen clips with why, `find`'s `by` as `picture`, `screen` or `words`, one `nextCursor`. `view` takes `limit`
  and `cursor`; a transcript pages by cursor, its words, silences and events as rows in the order `fields` names.
  `describePicturePart` and `describeProjectPicture` say what is not ready and what it cost.
- An answer states a cost only when the user is charged, in credits: `cost.credits` on a user-paid answer and
  `price.credits` on a priced pending part. `cost.usd` is gone, and the "(free)" labels on the audio map and the cut list
  go, since a price is data.

## 0.4.33

- `ViewInput` takes `find`, `where` and `picture`: a source's or a project window's picture analysis (moments ranked by
  what is seen, read and said; where a thing is on screen; cuts, camera, text and faces). `ViewResult.picture` carries
  the answer, or a pending part while the analysis runs.
- `VIEW_PICTURE_INPUT_TEXT` describes the three inputs once for every surface; `view`'s description asks the picture
  before frames.

## 0.4.32

- `ViewResult` answers with the parts a view names (`live`, `rendered`, `renderedSound`, `clip`); `isSourceView` is
  gone. New inputs `live`, `trackIds`, `clipIds`; answers carry `adjusted`, `sampled`, `scope`, `cost`, a source's
  `pixels`, and a pending part's `since`, `expectedBy`, `readWith` and `reason` (`describePending`).
- `getProject` takes `clipIds`, `moduleNames`, and `sourceAssetId` with `atSec`; `ProjectDetail` carries `sourceTimes`
  and `findings`, and a clip's source names its `assetId`.
- New: `DocumentFinding`, `ApplyEditorOpsResult.documentWarnings`, `describeFinding`, `describeDocumentFindings`; edits
  and reads name what the project's code and modules hold that is wrong or unused.
- New: `tool-text.ts` holds the descriptions of view, get_project, update_timeline and update_canvas, once for every
  surface.
- `transcriptionSource` names a post by its short id and page; `itemHandle` is the one handle formatter.

## 0.4.31

- Removed: `isOwn` on `ContentSummary` (and so on content reads). Whose a post is reads from its account's
  `accountType`; `scope` still narrows a content list by kind.
- `UpdateBrandKitInput.brandAccounts` is again described as the brand's own profiles, linked to the kit as its brand
  side. Linking an account to a side tracks it as that kind.

## 0.4.30

- New: an older client never misreads a newer server's audio map. `AudioMapAnswer` ready may carry `version`;
  `isNewerAudioMap` (with `KNOWN_AUDIO_MAP_VERSION`) treats an unknown version or status as newer, and
  `describeAudioMap` and `describeContentVideo` then say so in one line (`NEWER_FORMAT_LINE`) instead of throwing.
  `describeContentVideoWindow(video)` gives a post video's window lines, the one copy the MCP and CLI share.
- New: `client: { channel, version }` sends `X-ContentHero-Channel` and `X-ContentHero-Client` on every request.
  `observeResponses(listener)` hears each request (`ResponseEvent`: sent, answered with its body, or failed), and
  `AnswerTally` keeps them for one unit of work to tell a formatting fault after the server answered from a failed
  request. An upload's failed PUT is now a `ContentHeroError` with its status.
- Breaking: `EditAudioRequest.enhanceClips` is now `inPlace`, since it starts a split as well as an enhancement, and
  `EnhanceClipsJob` is now `InPlaceAudioJob`. No alias: the API no longer reads `enhanceClips`.
- New: `addTrackedAccounts({ accounts, accountType?, brandKitId? })` tracks social accounts by handle or profile URL
  (`TrackAccountInput`; `TRACKABLE_PLATFORMS` names the platforms), in the `inspiration` list by default or the owner's
  own (`brand`). Inspiration accounts count toward the plan's limit: as many as fit are tracked, the rest come back in
  `refused` with the `refusal` (`PlanLimitRefusal`), and when none fit it throws `PlanLimitError`. Each tracked account
  comes back as `listTrackedAccounts` shows it, with its `outcome` (`added`, `restored`, `alreadyTracked`).
  `removeTrackedAccount(id)` stops tracking one and keeps its posts; adding it again restores it. Both require
  `inspiration:write`. `describeLimit` also takes a returned refusal.
- New: `editAudio` operation `split` (`EditAudioOperation` gains `'split'`): the recording's four stems, `vocals`,
  `drums`, `bass` and `other` (`AudioStem`). On a file (`sourceUrl`, one of your stored audio or video files) it answers
  `processing`, and the finished generation has four `outputs`, each naming its `stem` (`GenerationOutput.stem`). In
  place (`projectId` with `clipIds` or `inPlace`), one job per source recording: each clip is muted and its stems are
  placed under it, each on its own track. Free today (`estimateEditAudioCost` asks the registry). A file split refuses a
  `projectId`.
- New: a post video's audio map, made automatically and free once its copy is stored (`analyzeContent` kind
  `video`): where speech is, the music's tempo, beats and key, how far the music drops under speech, the mix's
  loudness, each stem's level, and every sound candidate with what was measured of it (its stem, level, rise over its
  stem's floor, level against the voice, and descriptors: attack, decay, peak, centroid, bandwidth, flatness, pitch, low
  band share, stereo width), never a name. `getContent` reports each video's `audioMap` summary on `ContentVideo` (so
  does `analyzeContent` kind `video`); `GetContentOptions.audioMap` adds its window, narrowed by `startMs`/`endMs` like
  `cuts`. `view` on a post's video carries `context.clip.audioMap` with the window read, and a heard window
  (`sound`) also `context.clip.sheet`, its evidence sheet (`EvidenceSheet`): the frames, the spoken words and a
  spectrogram strip per stem on one time axis, the sound candidates marked. Types: `AudioMapAnswer`,
  `AudioMapSummary`, `AudioMapWindow`, `AudioMapSound`, `AudioMapSoundDescriptors`, `AudioMapMusic`, `AudioMapDucking`,
  `AudioMapLoudness`, `AudioMapLevels`, `AudioMapSpan`, `AudioStem`, `EvidenceSheet`. Renderers: `describeAudioMap`,
  `describeAudioMapSummary`, `describeAudioMapWindow`, `describeAudioMapSound`, `describeEvidenceSheet`;
  `describeContentVideo` appends the summary.

## 0.4.29

- Breaking: a post's scenes are descriptions only. `GetContentOptions.scenes` is `'none' | 'map'`; `'frames'` is
  gone, and the API refuses it (400) with the step that replaces it. `ContentScene` loses `frameUrl`: each scene is its
  range, what happens and what is said. See a scene's frames with `view` (`contentId`, and `atSec` at its start or
  anywhere in its range). `analyzeContent` kind `scenes` maps the post's scenes and stores no frames.
- `transcribe` takes a tracked post: `contentId` (and `slide`, a carousel's 0-based video slide) instead of
  `audioUrl`, once `analyzeContent` kind `video` has downloaded its video. It is transcribed word by word: the post's
  one video becomes its live transcript, which `getContent` then reads word-timed; a carousel slide's stays with that
  slide. Charged once, to whoever asks first, for what was heard; free once the words exist or are being made. A long
  video answers `status: 'running'`: asking again with the same post follows it, free. A post that cannot be
  transcribed is refused with why (422, its `code` in the body: `video_not_downloaded`, `video_downloading`,
  `slide_required`, `not_a_video_slide`, `no_video`; 404 `post_not_found`).
- New: `estimateTranscribeCost({ contentId, slide })` prices a post's transcription (`TranscribeCostEstimate`). An audio
  file still cannot be priced in advance.
- Breaking (types): `TranscribeRequest` is `TranscribeAudioRequest | TranscribePostRequest`, and `Transcription` is
  `CompletedTranscription | RunningTranscription | FailedTranscription`, discriminated by `status`. `outputId` is
  absent for a post (its words live on the post), `language` may be null, and a post's answer carries `contentId` and
  `slide`.
- New: `download(id)` hands back any file of the caller's (a generation, `-<n>` for one output, an upload, an import, a
  library file, or an export) as `{ files: [{ mediaId?, name, url }] }`: each url is a save link that names the file,
  needs no sign-in and does not expire. Never spends. `NotFoundError` when the id names nothing of the caller's,
  `ConflictError` when the file is not made yet. `DownloadFile` and `DownloadResult` are exported.
- New: `transcriptionSource`, `describeTranscribeCost` and `describeTranscriptionState`, a transcription's source, price
  and state in the words the MCP and the CLI print.
- `view` sees and hears a tracked post's video as a source: `contentId` (and `slide`, the carousel's 0-based video
  slide, as `analyzeContent` reports it) once `analyzeContent` kind `video` has downloaded it. Frames of any source
  come at named seconds (`atSec`), spread across the window (`count`), or `perSecond` across it (with `fromSec` and
  `toSec`). `sound` works on any source: `context.clip.sound` measures the window as it is (loudness, stereo, bands,
  onsets in the source's own seconds, a waveform and spectrogram picture, a short-lived audio link), or says why it
  could not (`no_sound`, `window_too_long`, `empty_window`, `sound_unavailable`). A post comes back named by
  `contentId` and `slide`, never its copy's address, and a post that cannot be read says why in `clip.error`.
- New: `describeSourceSound(sound)`, a source's sound in the words the MCP and the CLI print. `describeClip` names a
  post by its contentId and slide. `describeSoundMeasurement` also reads a source's sound, which carries no job state.
- `getContent` reports the post's videos (`ContentDetail.video`, the `ContentVideos` shape `analyzeContent` kind
  `video` answers with), and `cuts: true` adds each downloaded video's cut list, measured once and free;
  `startMs`/`endMs` narrow the lists (and then do not imply transcript segments). `ContentVideos` is exported.
- `ContentVideoCopy` gains `absent`: never downloaded (`analyzeContent` kind `video` downloads it).
- `contentVideoLabel` gives a carousel video's 0-based `slide` beside its count from 1 (`Slide 3 (slide: 2)`), the
  number `view` takes.

## 0.4.28

- New: `analyzeContent(contentId, { kind: 'video' })` downloads every video a tracked post holds, its one video or
  each video slide of a carousel, into shared, platform-owned analysis copies, which the reading tools use; nothing
  lands in the library or counts against storage. It answers where the videos stand together (`copy`: `ready`,
  `pending`, `failed`, `unavailable`) and `videos`, each video in slide order (`slide`, 0-based, absent for a post's
  one video) with its own `copy` and, once stored, its free cut list (`cuts`), with the charge (held on the most the
  downloads may move, charged for what arrived). A post with no video is refused with why: its images are already
  stored and readable. Asking again with the same kind follows a pending copy and is free.
  `estimateAnalysisCost(contentId, { kind: 'video' })` prices it. `ContentAnalysisKind` gains `'video'`;
  `ContentVideoResult`, `ContentVideo`, `ContentVideoCopy` and `ContentVideoCuts` are exported, and
  `contentVideoLabel`, `describeContentVideo` and `describeContentVideoCuts` say each video in the words the MCP and
  the CLI print.
- New: `estimateImportCost(url)` prices a url import and runs nothing, as `importMedia` takes it (0 for a file
  address).
- `importMedia` takes a video page address on a supported site as well as a file address: the page's video is
  downloaded into the library, holding the most it may cost and charging what arrived. `ImportedMedia.charge` reports
  what it cost.
- New: `describeInputLimits(capabilities)`, one line per input limit a model declares (file sizes, reference
  lengths, and reference video plus output together), so the MCP and the CLI state them in the same words.
- New: `ContentListResult.accountIdsNotFound`, each `accountIds` entry that named none of your tracked accounts in
  the view, with the server's reason (the list still answers with the rest), and `describeAccountIdsNotFound` to say
  them. `AccountIdNotFound` is exported.
- Fixed: a wait that ends with the job still running names it as the start did. `GenerationTimeoutError` and
  `GenerationInterruptedError` carry `shortId` and `appUrl` when the start returned them (`generateAndWait`,
  `generateBoardAndWait`, `importMedia`, `exportProjectAndWait`, whose timeout now names the export instead of
  "generation"). `pendingJob(err)` returns `{ outputId, shortId?, appUrl? }`; `pendingOutputId` is derived from it.
- New: `statusTarget(job)`, the one rule for how `getStatus` follows a job (its short id alone, else its full id with
  its kind), and `statusTargetOf(status)` for reading a status again. `SubmittedJob` and `WaitCall` are exported.
- New fields, from the server (absent from an older one): `shortId` on `GenerateResult`, `Generation`,
  `EnhanceClipsJob` (with `appUrl`) and `Transcription` (with `appUrl`); `shortId` and `appUrl` on
  `ContentAnalysisResult` and `ContentScenesResult`; `generatingAppUrl` on `EditorOpResult`.
- Fixed: `describeEditorOps` named an editor effect's job by its full id with no kind, a wait the status route
  refuses. It names each job with its kind and its link, and takes `{ waitCall }` so each surface prints its own call.
- Fixed: one id the server cannot answer for no longer fails a read of several. `waitForStatus` hands it back in its
  own place as `state: 'unanswered'` with the server's reason and `httpStatus` (404 when it names no job of yours,
  400 when it needs its kind or is not an id, 403 when the key lacks the scope), and every other id still answers.
  Only what would fail every id alike (the key refused, the rate limit, no answer at all) still throws.
- New: `getStatuses(targets)`, the instant snapshot of several ids under the same per-id rule. `JobStatusUnanswered`
  and `JobStatusResult` (a `JobStatus` or a `JobStatusUnanswered`) are exported.
- Breaking (types only): `waitForStatus` returns `JobStatusResult[]`; narrow on `state !== 'unanswered'` before
  reading `kind` or `detail`.

## 0.4.27

- New: `getStatus(id, { kind? })` reads any background job (an output, an export, a brand kit read, an avatar, a
  content analysis, a transcript) from `GET /api/v1/status/{id}`, as a `JobStatus` whose `detail` is the kind's own
  resource. `waitForStatus(targets, options)` waits for several under one deadline and hands each back finished or as
  last read. `JobKind`, `JOB_KINDS`, `JobState`, `JobStep`, `JobStatus`, `JobTarget` and `TranscriptJobDetail` are
  exported.
- Breaking: `waitForGenerations` is removed; `waitForStatus` replaces it. `waitForGeneration` (behind
  `generateAndWait`, `generateBoardAndWait` and `importMedia`) now reads the status route, so the server alone
  decides when a generation is done.
- Docs: `startExport`, `listExports`, `exportProjectAndWait` and `analyzeContent` name `getStatus` for waiting;
  `getExport` reads one export.
- Breaking (hard cutover, no alias): `shareMedia` and `shareProject` are one `share(input)`, reaching
  `POST /api/v1/share` (was `/api/v1/media/share` and `/api/v1/projects/{projectId}/share`). Media is named by
  `mediaIds` (with `title`, or `shareUrl` to stop a link); anything else by `assetType` and `id`, today `'project'`.
  `shared: false` stops sharing either. Each kind keeps its scope: `studio:write` for media, `editor:write` for a
  project. `ShareInput`, `ShareItemInput` and `ShareAssetType` are exported; `ShareProjectInput` is removed.
- Breaking (hard cutover, no alias): `saveProjectVersion` is `createProjectVersion`, and `SavedProjectVersion` is
  `CreatedProjectVersion`.
- Breaking (hard cutover, no alias): `listProjectExports(projectId, page)` is `listExports(projectId, page)`, and
  `ProjectExportListResult` is `ExportListResult`. It still pages by cursor.

## 0.4.26

- Breaking: a project's settings are read by `getProject` and changed by `updateProject`. `ProjectDetail` gains
  `loudness`, `magneticTrack`, `linkage` and `linkedTracks` (`ProjectSettings`, beside `fps`); `UpdateProjectInput`
  gains `fps`, `loudness`, `magneticTrack`, `linkage` and `linkedTracks`, and `updateProject` returns the project with
  its settings (`ProjectWithSettings`). The settings belong to the project and are shared by everyone who edits it;
  a change is an edit that `undo` reverses. `getTimelineSettings`, `updateTimelineSettings`, `TimelineSettings` and
  `TimelineSettingsChange` are removed. Snapping, skimming, follow playhead and skip disabled clips are the editor's
  own, per person, and reach no tool.

- Breaking (hard cutover, no alias): `getContext` is `view`, reading `GET /api/v1/view` (was `/api/v1/context`).
  `GetContextInput` is `ViewInput` and `LiveContextResult` is `ViewResult`. `ViewInput` gains `video` (watch a range
  play; where video cannot be received the frames come back in `rendered` and the sound measured in `renderedSound`),
  and `assetId` or `mediaUrl` with `fromSec` and `toSec` to see a raw source clip, which comes back as
  `context.clip`. `sound` is sent as given: the server now renders it without `render`.
- New: `describeClip` says what a raw clip a view read is, the window read, and why it or its keyframes could not be
  read.
- Breaking: `getMediaBatch` no longer reads a clip's frames: `MediaBatchItem` drops `fromSec`, `toSec`, `frames` and
  `frameWidth` (`MediaClipWindow` is removed), and `ResolvedMediaBatchItem` drops `keyframes` and `keyframeError`; its
  `region` zooms an image only. Use `view`: `ViewInput.region` on a source clip is in the clip's own pixels and cuts
  each of its frames, and `context.clip` carries `crop` or `cropError`. New: `describeCrop` says how a region maps
  back, or why it was not cut, in one wording for get_media and a view clip; `describeClip` includes it.
- Breaking: `copyProjectVersion` is removed. A copy from a saved version is `duplicateProject(projectId, { versionId })`.
  `restoreProjectVersion` sends no body: the version route only restores.
- Breaking: `renameProjectVersion(projectId, versionId, label)` is `updateProjectVersion(projectId, versionId, { label })`,
  named after the MCP tool `update_project_version`.

## 0.4.25

- Breaking: a project's delivery loudness is a project setting. `TimelineSettings.loudness` (`Loudness`: a target
  integrated loudness in LUFS, or `'off'`) is read by `getTimelineSettings` and changed by `updateTimelineSettings`;
  unlike the other settings it belongs to the project, so every collaborator and every export follows it.
  `StartExportInput.normalizeLoudness` is removed: `loudness` sets one export's loudness in place of the project's.
  `ExportJob.loudness` and `ProjectExport.loudness` (`ExportLoudness`) report how a finished export's loudness came
  out, with `summary` as the one line the app shows; `describeExportLoudness` and `withExportLoudness` print it, and
  `describeLoudness` prints a setting.
- `shareMedia` stops sharing with `shared: false`: a generation's link by one media id, or any media link as
  `shareUrl`. `MediaShare` gains `shared`, and its `shareUrl` is null once stopped.
- New: `listProjectExports(projectId, { limit, cursor })` reads a project's exports a page at a time, as the editor's
  Exports tab lists them (`ProjectExport`, `ProjectExportListResult`), each with `appUrl` and, once finished,
  `shareUrl`.
- New: share links reach the API. `shareProject(projectId, { shared })` makes a project's public live link or revokes
  it (`editor:write`); `shareMedia({ mediaIds, title })` shares outputs of finished generations, one as its
  generation's link and several as a new set (`studio:write`). `ProjectDetail.shareUrl` and `ExportJob.shareUrl` (once
  completed) read the links. One wording for them: `describeProjectShare`, `describeProjectShareLink`,
  `describeExportShareLink`, `describeMediaShare`.

- Breaking: the preview video is retired. `createPreview`, `getPreview` and their types (`PreviewInput`, `PreviewJob`,
  `PreviewPreparing`, `PreviewStart`, `PreviewStatus`) are removed with `/api/v1/preview`. `GetContextInput.mode` is
  removed: images are the render's only medium, and frames across a range are how an agent judges motion. A render's
  `rendered` no longer reports a `mode`.
- Scope names in the docs follow the API's rename: `brand:read` (was `brandkit:read`), `brand:write` (was
  `brandkit:write`), `library:write` (was `assets:write`); `updateTrackedAccount` needs `inspiration:write`.
- Breaking: every hand-arranged list moves by neighbor or end, with one `Placement` (`afterId`, `beforeId`, or
  `position: 'top' | 'bottom'`, `PLACEMENT_ENDS`); neighbors and an end together are refused. `createCard` and
  `updateCard` (within the column, or the column it moves to), `createStage` and `updateStage`, `updateBrandKit` (the
  kit among the caller's) and each section write (within its tab, neighbors are section ids), `updateAvatar`,
  `createTemplate` and `updateTemplate` (a placement alone is a move) take it. A stage's edge is `position`, no
  longer a null neighbor.
- Breaking: `reorderBrandKits` is removed (the API refuses `orderedIds`); move one kit with `updateBrandKit`.
- Breaking: `TemplateFields.orderKey` is removed (the API refuses it).
- New: `updateTrackedAccount` moves a tracked account within its list (`PATCH /api/v1/accounts/{id}`).
- New: `updateFolder`'s `moveItem` (`FolderItemMove`) moves one item within a manual folder.
- `LIST_SORTS.cards` adds `position`: one stage's own order, top first; it needs a stage.

- Breaking: every response field is camelCase, as the API now declares it.
  - `TemplateSummary`/`Template`: `propsSchema`, `durationFrames`, `widthFraction`, `heightFraction`, `thumbnailUrl`,
    `previewUrl`, `codeMd5`, `sourceTemplateId`, `sourceTemplateVersion`, `archivedAt`, `groupKey`, `subgroupKey`,
    `createdAt`, `updatedAt`; the six artboard columns are one `artboard: { width, height, content: { x, y, width,
    height } } | null` (`TemplateArtboard`). `user_id`, `created_by`, `order_key` and `featured_rank` are gone.
  - `KlingElement`: `inputUrls`, `inputVideoUrl`, `previewUrl`, `createdAt`, and `updatedAt`.
  - `BrandKit.logos`, `assets` and `socialAccounts` are typed (`BrandKitLogo`, `BrandKitAsset`, `BrandKitSocialAccount`)
    with `isPrimary`, `isDisplay`, `aspectRatio`, `isFavorited` and `avatarUrl` (was `profile_image_url`). Logo and
    asset inputs are typed too (`BrandKitLogoInput`, `BrandKitAssetInput`) and send `isPrimary`, `isDisplay` and
    `aspectRatio`; the API refuses the snake spellings.
  - `ProjectVersion`: `createdBy`, `authorName`, `triggerReason`, `sizeBytes`, `createdAt`; a save returns the same
    shape (`SavedProjectVersion`).
  - `deleteStage` reads `movedCards`.
- Breaking: a manual position is never on the API, since a list comes back in its order and a move names neighbors.
  `sortOrder` is gone from `Stage`, `CardAsset` and `BrandKitSection`; `Folder.position` and the folder inputs'
  `position` are gone. `updateStage` returns the `Stage` (no `respaced`).
- Breaking: an editor op's id is `opId` (was `op_id`), which `applyEditorOps` mints when an op has none.

- Breaking: `listMedia` follows the library-file contract. `source` is `all` (the default when none is named),
  `creations`, `uploads` or `exports` (`MEDIA_LIST_SOURCES`); `stock` and `files` are for a single read only.
  `contentType` takes `image`, `video`, `audio`, `doc` and `other` (`MEDIA_LIST_TYPES`), not `transcript`. `kind` is
  `creation`, `board` or `look` (no `upload`: that is `source: 'uploads'`). `status` takes only `completed`. It sorts by
  `sort` and `order` (`LIST_SORTS.media`: `createdAt`, `fileName`, `sizeBytes`; `fileName` is refused for creations).
- `MediaSummary` carries `sizeBytes`; `MediaType` adds `doc` and `other`; `MediaSource` adds `exports`.
- New: `describeFileSize`, a file size in the units the app shows.
- Breaking: every sortable listing sorts by `sort` (a field of that list) and `order` (`asc` | `desc`), declared once in
  `LIST_SORTS` (`cards`, `projects`, `spaces`, `content`) with `SORT_ORDERS`; `CardSort`, `ProjectSort`, `SpaceSort` and
  `ContentSort` are typed from it. `listCards`, `listProjects`, `listSpaces` and `listContent` take them (`SortOptions`).
  `CONTENT_SORTS` is gone, and `listContent`'s `sortBy` / `sortOrder` are gone: the content fields are `relevance`
  (with a search only), `outlierScore`, `publishedAt`, `viewCount` and `engagementRate`.
- Breaking: every growable listing pages by cursor. `listAvatars`, `listVoices`, `listBrandKits`, `listTags`,
  `listTrackedAccounts`, `listConnectedAccounts`, `listKlingElements`, `listStages`, `listSpaces`, `listFolders` and
  `listTemplateCategories` take `limit` and `cursor` and return their items under their own key with `nextCursor`
  (`AvatarListResult`, `VoiceListResult`, `BrandKitListResult`, `TagListResult`, `TrackedAccountListResult`,
  `ConnectedAccountListResult`, `KlingElementListResult`, `StageListResult`, `SpaceListResult`, `FolderListResult`,
  `TemplateCategoryListResult`), where most returned a plain array before.
- Breaking: `ContentListResult` holds its items under `content` (was `outliers`). Tracked accounts arrive under
  `trackedAccounts` and connected accounts under `connectedAccounts`, as the API now sends them.
- Breaking: `Space.postCount` is `cardCount`. `listSpaces` takes `archived` (only archived spaces; was
  `includeArchived`), `favorited` and `search`.
- `listCards` takes `tag`, and `spaceId: 'all'` for every space; `CardListResult.space` is then null.
- Every wire name is camelCase, as the API now requires (an old name is refused with a 400): `listCards` sends
  `spaceId` and `isFavorite`, `listStages` `spaceId`, `listTrackedAccounts` `accountType` and `brandKitId`, `listContent`
  its filters (`contentType`, `outlierScoreMin`, `publishedAfter`, `accountIds` and the rest), `getContent` `startMs`,
  `endMs` and `transcriptSearch`; stage and space writes send `spaceId`, `afterId`, `beforeId`, `targetStageId`,
  `coverUrl`, `coverPosition` and `duplicateFrom`.
- New: `updateProject` (title, orientation, width, height, `brandKitId`, `coverPosition`, `cover`), `duplicateProject`,
  `getTimelineSettings` / `updateTimelineSettings`, the version history (`listProjectVersions`, `saveProjectVersion`,
  `restoreProjectVersion`, `copyProjectVersion`, `renameProjectVersion`, `deleteProjectVersion`), and `undo` / `redo`.
  `ProjectSummary` carries `coverSource` and `coverFrame`, as the API sends them.

## 0.4.24

- Breaking: the clip type `graphic` is retired and renamed `code`: a code clip or code layer is a video, audio or image
  whose content is code. `TemplateKind` is `'code' | 'shape' | 'emoji'` (was `'graphic'`), so `listTemplates` takes
  `kind: 'code'`.
- Breaking: `getGraphicGuide` is `getCodeGuide`, and reads `GET /api/v1/editor/code-guide` (was `graphic-guide`).
  `GraphicGuide` is `CodeGuide`, `GraphicDiagnostic` is `CodeDiagnostic`, `describeGraphicWarnings` is
  `describeCodeWarnings`, `withGraphicWarnings` is `withCodeWarnings`, and the effect list's `graphicHosts` is
  `codeHosts`.
- Breaking: the error code `GRAPHIC_FAILED` is `CODE_FAILED`, and the live-context error code `graphic_failed` is
  `code_failed`.
- Breaking: `TemplateSummary` drops `render_backend`, `lottie_url` and `lottie_recolor`. `skeleton.type` is
  `'video' | 'shape'` (was `'graphic' | 'shape'`); an animated emoji template is `{ type: 'video', emoji }`. A template
  is an emoji when `skeleton.emoji` is set, a shape when `skeleton.type` is `'shape'`, and code otherwise.
  `TemplateFields` (`code`, `lottie`, `emoji`, `shape`) is unchanged.
- The words printed for compiler findings: `Graphic warnings:` is `Code warnings:`, `Graphic code:` is `Code:`, and each
  finding reads `- code in <id> ...` (was `- graphic <id> ...`).

## 0.4.23

- Breaking: every paged listing pages by cursor. `listMedia`, `searchMedia`, `getFolder`, `listCards`, `listContent`,
  `listBrandKnowledge`, `listTemplates` and `listProjects` take `limit` and `cursor` (the shared `PageOptions`); `offset`
  is gone. Each returns its items under its own key with `nextCursor` (the shared `Paged`), null on the last page.
  `hasMore` is gone: a null `nextCursor` says it. `total` stays on cards, content and brand knowledge.
- Breaking: `listMedia` returns `MediaListResult` (`{ media, nextCursor }`), `searchMedia` returns `SearchMediaPage`
  (`{ results, nextCursor }`), `getFolder` returns `FolderContents` (`{ folder, items, nextCursor }`) and `listProjects`
  returns `ProjectListResult` (`{ projects, nextCursor }`), where they returned a plain array before.
