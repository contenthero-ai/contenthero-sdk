import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ContentHeroError, ServiceUnavailableError } from '@contenthero/sdk'
import {
  outlierListResult,
  modelResult,
  generationStatusResult,
  generationBatchResult,
  getStatusCall,
  pendingResult,
  inPlaceAudioResult,
  completedResult,
  generationWidgetData,
  pollAfterSecondsFor,
  audioResult,
  completedExportResult,
  exportJobResult,
  idOf,
  tagListResult,
  errorResult,
  editorOpsResult,
  transcriptResult,
  transcribeCostResult,
  modelListResult,
} from './format.js'

/** A generation's outputs from their urls, in slot order, named the way the server names them (7.44). */
function outs(urls: readonly string[], id = 'Gen12345') {
  return urls.map((url, i) => {
    const mediaId = urls.length > 1 ? `${id}-${i + 1}` : id
    return { mediaId, status: 'succeeded', url, appUrl: `https://app.contenthero.ai/media/${mediaId}` }
  })
}


/**
 * A running generation must report the slots that have already landed.
 *
 * `outputUrls` fills in slot by slot, so a 4-image batch routinely has finished assets while
 * `status` is still 'processing'. The formatter used to discard them and say only "still
 * processing", which made every caller block on the slowest slot even though the finished images
 * were already visible in the app's own grid.
 */

function gen(overrides = {}) {
  return {
    outputId: 'o1',
    status: 'processing',
    contentType: 'image',
    modelId: 'gpt-image-2',
    outputs: outs([]),
    error: null,
    createdAt: '2026-08-29T00:00:00Z',
    completedAt: null,
    ...overrides,
  }
}

const body = (r) => r.content.map((c) => c.text).join('\n')

test('a running generation reports the urls it already has', () => {
  const out = body(generationStatusResult(gen({ outputs: outs(['https://a/1.png']) })))
  assert.match(out, /https:\/\/a\/1\.png/)
  assert.match(out, /1 image ready/)
  assert.match(out, /still processing/)
})

test('a partial result is never mistaken for a finished one', () => {
  // The whole point of the change is that a caller can act early. It must NOT be able to conclude
  // the set is complete, or it would silently drop the slots still running.
  const out = body(generationStatusResult(gen({ outputs: outs(['https://a/1.png']) })))
  assert.doesNotMatch(out, /^Done\./m)
  assert.match(out, /NOT the full set/)
  assert.match(out, /poll_after_seconds/)
})

test('a running generation with no urls yet is unchanged', () => {
  const out = body(generationStatusResult(gen()))
  assert.match(out, /is still processing/)
  assert.doesNotMatch(out, /Partial/)
  assert.doesNotMatch(out, /ready/)
})

test('a completed generation still uses the Done header', () => {
  const out = body(
    generationStatusResult(gen({ status: 'settled', outputs: outs(['https://a/1.png', 'https://a/2.png']) })),
  )
  assert.match(out, /^Done\. 2 images/)
  assert.doesNotMatch(out, /Partial/)
})

test('a failed generation is unaffected and stays an error', () => {
  const r = generationStatusResult(gen({ status: 'failed', error: 'boom' }))
  assert.equal(r.isError, true)
  assert.match(body(r), /failed: boom/)
})

test('the batch form also surfaces partial urls', () => {
  const out = body(
    generationBatchResult([
      gen({ outputId: 'a', outputs: outs(['https://a/1.png']) }),
      gen({ outputId: 'b' }),
      gen({ outputId: 'c', status: 'settled', outputs: outs(['https://c/1.png']) }),
    ]),
  )
  assert.match(out, /- a: processing, 1 ready so far \| Gen12345 https:\/\/a\/1\.png/)
  assert.match(out, /- b: processing \[poll_after_seconds/)
  assert.match(out, /- c: settled \| Gen12345 https:\/\/c\/1\.png/)
})

/**
 * The async handoff must name the argument the tool actually takes.
 *
 * `get_status` requires `ids`, an ARRAY of 1 to 8, even for a single job. The handoff used to read "call the
 * status tool with this outputId", so an agent following it literally sent `{ outputId }` and the schema
 * rejected the call. Found by driving the MCP as an ordinary user on
 * 2026-08-31. These tests assert the printed CALL, not prose, because prose is what drifted.
 */

test('the status call names ids and passes an array, even for one id', () => {
  const call = getStatusCall(['o1'])
  assert.match(call, /^get_status \{ ids: \["o1"\] \}$/)
  // The singular must not appear as an argument name anywhere in the call.
  assert.doesNotMatch(call, /outputId:/)
})

test('the status call carries every id in one call', () => {
  assert.match(getStatusCall(['a', 'b', 'c']), /ids: \["a", "b", "c"\]/)
})

test('a still-rendering job hands back a callable get_status', () => {
  // Only the full id is known: it needs its kind, or the status route refuses it.
  const out = body(pendingResult({ outputId: 'vid-7' }, 15))
  assert.match(out, /get_status \{ ids: \["vid-7"\], kind: "output" \}/)
  assert.doesNotMatch(out, /with this outputId/)
  // The short id is followed alone, and the job's link rides with it.
  const named = body(pendingResult({ outputId: 'vid-7', shortId: 'Vd7kLm2n', appUrl: 'https://app/media/Vd7kLm2n' }, 15))
  assert.match(named, /outputId Vd7kLm2n \(appUrl https:\/\/app\/media\/Vd7kLm2n\)/)
  assert.match(named, /get_status \{ ids: \["Vd7kLm2n"\] \}/)
})

test('in-place enhancement hands back every outputId in one callable form', () => {
  const out = body(
    inPlaceAudioResult({
      jobs: [
        { outputId: 'j1', clipIds: ['c1', 'c2'], windows: 2 },
        { outputId: 'j2', clipIds: ['c3'], windows: 1 },
      ],
    }),
  )
  assert.match(out, /get_status \{ ids: \["j1", "j2"\], kind: "output" \}/)
})


/**
 * A FINISHED GENERATION CARRIES THE ASSET, NOT JUST A LINK TO IT.
 *
 * ## The defect
 *
 * 🚨 **AN AGENT THAT GENERATED AN IMAGE COULD NOT SEE IT.** `completedResult` returned a header, an outputId
 * and numbered urls, so the model had metadata and nothing else. Measured 2026-09-19 in a real session:
 * Claude replied "I can't see the image myself, only the metadata", and the link beside it was already dead
 * because ChatGPT had appended `utm_source=chatgpt.com` to a presigned URL and invalidated its signature.
 *
 * ⭐ The machinery was already here and wired to other tools: `mediaBatchResult` and `viewResult`
 * have pushed image blocks for a while. Generation, the one surface where a user most wants to SEE the
 * output, was the only one that did not.
 *
 * ## Why the mediums differ, and why that is not arbitrary
 *
 * MCP's content union is `text | image | audio | resource_link | resource`.
 *
 * ⛔⛔ **ONLY A FIRST-CLASS BLOCK RENDERS. A `resource_link` DOES NOT**, measured in both ChatGPT and Claude
 * in production on 2026-09-19. So an image is EMBEDDED (from its small `.preview.webp` sibling) and also
 * linked for full resolution. Video has no block of its own and would be megabytes of base64 repeated
 * through the rest of the conversation, so it is a link alone and the human clicks through.
 */

const baseGen = {
  outputId: 'o1',
  modelId: 'nb2',
  status: 'settled' as const,
  createdAt: 't',
  completedAt: 't',
  error: null,
}

test('🚨 EVERY variation in a batch comes back, not just the first', () => {
  /*
    ⛔ THE CAP THIS REPLACED MADE A FOUR-VARIATION BATCH SHOW ONE VARIATION. That is not a smaller version
    of the feature, it is a broken one: comparing the variations is the entire reason to generate four.
  */
  const urls = ['a', 'b', 'c', 'd'].map((n) => `https://media.contenthero.ai/u/${n}.png?t=tok`)
  const res = completedResult(
    { ...baseGen, contentType: 'image', outputs: outs(urls) } as never,
    urls.map((uri, i) => ({ kind: 'link' as const, uri, mimeType: 'image/png', name: `o1-${i + 1}.png` })),
  )
  const links = res.content.filter((c) => c.type === 'resource_link')
  assert.equal(links.length, 4, 'all four variations must be attached')
  // Distinct names, or a batch reads as four copies of one thing.
  assert.equal(new Set(links.map((l) => l.name)).size, 4)
  // The text still leads, so a text-only host loses nothing.
  assert.equal(res.content[0].type, 'text')
  assert.match(res.content[0].text, /outputId o1/)
})

test('⭐ an image comes back as a BLOCK AND a link; video links only', () => {
  /*
    ⛔⛔ THIS TEST ASSERTED THE OPPOSITE UNTIL 2026-09-19, under the name "media is LINKED, never embedded
    as base64". The reasoning was that base64 is charged to the user's context on every later turn and
    `get_media` already exists for when an agent needs to look. Both halves are true and neither answers the
    question the user actually asked, which was to SEE the image.

    🚨 MEASURED IN PRODUCTION, IN BOTH HOSTS: a `resource_link` DOES NOT RENDER. ChatGPT showed a "View the
    generated image" hyperlink that opened a NEW TAB. Claude showed nothing at all: no image, no link, no
    output id. The feature did not work.

    ⭐ So an image gets BOTH: a block, built from the small `.preview.webp` sibling so it costs a few hundred
    tokens rather than megabytes, and the capability link for full resolution. Video keeps link-only, since
    MCP has no video block and base64 video in a transcript is not a trade worth making.
  */
  const imageRes = completedResult(
    { ...baseGen, contentType: 'image', outputs: outs(['https://media.contenthero.ai/u/a.png?t=tok']) } as never,
    [
      { kind: 'bytes', type: 'image', data: 'AAAA', mimeType: 'image/webp' },
      { kind: 'link', uri: 'https://media.contenthero.ai/u/a.png?t=tok', mimeType: 'image/png', name: 'o1.png' },
    ],
  )
  assert.ok(imageRes.content.some((c) => c.type === 'image'), 'an image MUST render inline')
  assert.ok(imageRes.content.some((c) => c.type === 'resource_link'), 'and keep its full-resolution link')

  const videoRes = completedResult(
    { ...baseGen, contentType: 'video', outputs: outs(['https://media.contenthero.ai/u/a.mp4?t=tok']) } as never,
    [{ kind: 'link', uri: 'https://media.contenthero.ai/u/a.mp4?t=tok', mimeType: 'video/mp4', name: 'o1.mp4' }],
  )
  assert.ok(!videoRes.content.some((c) => c.type === 'image'), 'video must not embed bytes')
  assert.ok(videoRes.content.some((c) => c.type === 'resource_link'))
})

test('⛔ video attaches as a resource_link, because MCP has no video block', () => {
  /*
    Embedding it would put megabytes of base64 into every subsequent turn. The link is the right carrier,
    and it is only acceptable because the url behind it is a capability url: no expiry, and appended query
    parameters cannot invalidate it.
  */
  const res = completedResult(
    { ...baseGen, contentType: 'video', outputs: outs(['https://media.contenthero.ai/u/v.mp4?t=tok']) } as never,
    [{ kind: 'link', uri: 'https://media.contenthero.ai/u/v.mp4?t=tok', mimeType: 'video/mp4', name: 'o1.mp4' }],
  )
  const link = res.content.find((c) => c.type === 'resource_link')
  assert.ok(link, 'expected a resource_link block')
  assert.equal(link.mimeType, 'video/mp4')
  assert.match(link.uri, /\?t=/)
  assert.ok(!res.content.some((c) => c.type === 'image'), 'video must not be downgraded to a poster only')
})

test('no attachment still returns the text result, so a fetch failure never fails a generation', () => {
  /*
    ⛔ A generation that SUCCEEDED must never be reported as failed because we could not inline a preview of
    it. This is the shape the caller got before attachments existed, and it has to remain valid.
  */
  const res = completedResult(
    { ...baseGen, contentType: 'image', outputs: outs(['https://media.contenthero.ai/u/a.jpg']) } as never,
  )
  assert.equal(res.content.length, 1)
  assert.equal(res.content[0].type, 'text')
  assert.equal(res.isError, false)
})

test('placement notes survive alongside the attachment', () => {
  // The text half carries chaining ids an agent needs for its next call; attaching bytes must not drop it.
  const res = completedResult(
    {
      ...baseGen,
      contentType: 'image',
      outputs: outs(['https://media.contenthero.ai/u/a.jpg']),
      placement: { projectType: 'canvas', layerId: 'L1', slideId: 'S1' },
    } as never,
    [{ kind: 'bytes', type: 'image', data: 'QUJD', mimeType: 'image/jpeg' }],
  )
  assert.match(res.content[0].text, /canvas layer \(id L1\)/)
  assert.ok(res.content.some((c) => c.type === 'image'))
})


// ---------------------------------------------------------------------------
// The model chip
// ---------------------------------------------------------------------------

/**
 * ⛔⛔⛔ **THE CHIP SHOWS NOTHING RATHER THAN THE MODEL ID.**
 *
 * `generationWidgetData` used to compute `modelName: displayName ?? gen.modelId`, fed by a catalog fetch
 * in the server whose `catch` returned the id. `gpt-image-2` reads like a label, so every failure of that
 * unrelated network call surfaced as a chip flickering between kebab case and title case, with nothing
 * logged. A sentinel that collapses "I could not resolve this" into a plausible answer moves the defect
 * into every caller.
 *
 * ⚠️ This test fails if anyone reintroduces the `?? gen.modelId` fallback, which is the only reason it
 * asserts a null rather than simply asserting the happy path.
 */
test('🚨 an unresolved model name renders NOTHING, never the raw id', () => {
  const data = generationWidgetData({
    ...baseGen,
    modelId: 'gpt-image-2',
    contentType: 'image',
    outputs: outs(['https://media.contenthero.ai/u/a.png?t=tok']),
  } as never)
  assert.equal(data.modelName, null, 'no display name means no chip')
  assert.notEqual(data.modelName, 'gpt-image-2', 'the id must never stand in for the label')
  // The id itself stays on the payload: it is the machine-readable key, just not the label.
  assert.equal(data.modelId, 'gpt-image-2')
})

test('the chip carries what the registry resolved, not what the widget could guess', () => {
  const data = generationWidgetData({
    ...baseGen,
    modelId: 'gpt-image-2',
    contentType: 'image',
    outputs: outs(['https://media.contenthero.ai/u/a.png?t=tok']),
    modelDisplayName: 'GPT Image 2',
    modelBrandColor: '#10A37F',
    modelIconKey: 'openai',
    displayAspect: '9:16',
    prompt: 'a yoga pose',
  } as never)
  assert.equal(data.modelName, 'GPT Image 2')
  assert.equal(data.modelBrandColor, '#10A37F')
  // ⚠️ The icon key is a BRAND FAMILY, not the model id. Keying a glyph off the id would need a new entry
  // per model and would miss every model added to the registry after the last deploy.
  assert.equal(data.modelIconKey, 'openai')
  assert.equal(data.displayAspect, '9:16')
  assert.equal(data.prompt, 'a yoga pose')
})

/**
 * ⭐ **THE ONE PLACE THE ID IS STILL AN ACCEPTABLE FALLBACK.**
 *
 * The text block's reader is the model, for whom `gpt-image-2` is a true and directly useful token. The
 * chip's reader is a person, for whom the same string is an unexplained failure wearing a label's clothes.
 * Same value, opposite correct behavior, which is why this is asserted rather than left to be "fixed" later
 * into consistency with the test above.
 */
test('the TEXT header still names the id when nothing resolved, because a model reads it', () => {
  const res = completedResult({
    ...baseGen,
    modelId: 'gpt-image-2',
    contentType: 'image',
    outputs: outs(['https://media.contenthero.ai/u/a.png?t=tok']),
  } as never)
  assert.match(res.content[0].text, /from gpt-image-2/)
})

test('a resolved name reaches the text header too', () => {
  const res = completedResult({
    ...baseGen,
    modelId: 'gpt-image-2',
    contentType: 'image',
    outputs: outs(['https://media.contenthero.ai/u/a.png?t=tok']),
    modelDisplayName: 'GPT Image 2',
  } as never)
  assert.match(res.content[0].text, /from GPT Image 2/)
})


// ---------------------------------------------------------------------------
// The pending state
// ---------------------------------------------------------------------------

/**
 * ⭐⭐⭐ **A SLOW GENERATION SHOWS PLACEHOLDERS INSTEAD OF A PARAGRAPH.**
 *
 * A job that outran the smart wait used to return one sentence asking the agent to poll. Every video takes
 * that path, so the person who waited longest got the least. It now also carries a widget payload the
 * frame can draw placeholder cards from, at the right shape and the right count.
 */
test('a pending generation binds the widget and says how many are coming', () => {
  const res = pendingResult({ outputId: 'o-slow' }, 15, {
    contentType: 'video',
    modelId: 'seedance-2',
    displayAspect: '9:16',
    expected: 4,
  })
  const sc = res.structuredContent as Record<string, unknown>
  assert.equal(sc.status, 'processing')
  assert.equal(sc.expected, 4)
  assert.equal(sc.displayAspect, '9:16')
  assert.deepEqual(sc.items, [], 'nothing has landed yet')
  assert.ok(res._meta?.['ui/resourceUri'], 'the widget must be bound or nothing renders')
})

/**
 * ⛔⛔ **THE PROSE MUST SURVIVE, WORD FOR WORD.**
 *
 * It is what a host without MCP Apps renders, and it is what the AGENT reads to know it has to poll. An
 * agent that stopped polling because the sentence was replaced by a payload it cannot see would leave a
 * charged generation unclaimed. The widget is added ALONGSIDE it, never instead of it.
 */
test('the pending text still tells the agent to poll', () => {
  const withWidget = pendingResult({ outputId: 'o-slow' }, 15, { contentType: 'video', modelId: 'seedance-2', expected: 1 })
  const textOnly = pendingResult({ outputId: 'o-slow' }, 15)
  assert.equal(withWidget.content[0].type, 'text')
  assert.equal(
    withWidget.content[0].text,
    textOnly.content[0].text,
    'adding the widget must not change one character of what the agent reads',
  )
  assert.match(withWidget.content[0].text, /get_status \{ ids: \["o-slow"\], kind: "output" \}/)
})

/**
 * ⚠️ A count of zero would draw a grid with nothing in it, which reads as broken rather than busy.
 */
test('at least one placeholder is always promised', () => {
  const sc = pendingResult({ outputId: 'o' }, 15, { contentType: 'image', modelId: 'm', expected: 0 })
    .structuredContent as Record<string, unknown>
  assert.equal(sc.expected, 1)
})

/**
 * ⛔ NO MODEL NAME ON THE PENDING PATH, DELIBERATELY. Resolving one would mean a network call from inside
 * a catch block, which is the exact shape that produced a chip flickering between kebab case and title
 * case. The widget polls and the name arrives with the first response.
 */
test('the pending chip is empty rather than guessed', () => {
  const sc = pendingResult({ outputId: 'o' }, 15, { contentType: 'image', modelId: 'gpt-image-2', expected: 2 })
    .structuredContent as Record<string, unknown>
  assert.equal(sc.modelName, null)
  assert.notEqual(sc.modelName, 'gpt-image-2')
  assert.equal(sc.modelId, 'gpt-image-2', 'the id still travels; it is just not a label')
})

test('video is polled less often than image, because it takes longer', () => {
  assert.ok(pollAfterSecondsFor('video') > pollAfterSecondsFor('image'))
})


/**
 * ⭐ THE OPEN BUTTON'S URL IS THE SERVER'S, AND IT RIDES ON ITS OUTPUT.
 *
 * The app owns its URLs and returns one per output. This module used to compose them itself, and its format
 * drifted from the app's; then they were paired by index, and a failed output shifted every later link (7.44).
 * Each tile now opens the link its own output carries, so output 3 opens output 3 even after output 2 failed.
 */
test('each tile opens the link its own output carries, past a failed one', () => {
  const outputs = outs(['https://a/1.png', 'https://a/2.png', 'https://a/3.png'], 'Gen12345')
  const failed = { mediaId: 'Gen12345-2', status: 'failed', url: null, appUrl: 'https://app.contenthero.ai/media/Gen12345-2' }
  const data = generationWidgetData({
    outputId: 'cfe3bafb-ddc5-4e51-bae6-68ec61112a23',
    appUrl: 'https://app.contenthero.ai/media/Gen12345',
    status: 'settled',
    contentType: 'image',
    modelId: 'm',
    outputs: [outputs[0]!, failed, { ...outputs[2]!, mediaId: 'Gen12345-3', appUrl: 'https://app.contenthero.ai/media/Gen12345-3' }],
  } as Generation)
  assert.deepEqual(
    data.items.map((it) => [it.reference, it.openUrl]),
    [
      ['Gen12345-1', 'https://app.contenthero.ai/media/Gen12345-1'],
      ['Gen12345-3', 'https://app.contenthero.ai/media/Gen12345-3'],
    ],
  )
})

test('with no server link, a tile offers no Open rather than a guessed one', () => {
  const data = generationWidgetData({
    outputId: 'o',
    status: 'settled',
    contentType: 'image',
    modelId: 'm',
    outputs: [{ mediaId: 'Gen12345', status: 'succeeded', url: 'https://a/1.png' }],
  } as unknown as Generation)
  assert.equal(data.items[0]!.openUrl, null)
})



/**
 * ⚠️ THE REASSURANCE MUST MATCH THE MEDIUM.
 *
 * Every pending result said "This is normal for video", including image jobs, where it reads as the server
 * describing something other than what was asked for. `shape` is present exactly when the medium is known.
 */
test('an image job is not told that slowness is normal for video', () => {
  const img = pendingResult({ outputId: 'o' }, 5, { contentType: 'image', modelId: 'gpt-image-2', expected: 3 })
  assert.ok(!img.content[0].text.includes('normal for video'))
  assert.match(img.content[0].text, /Still rendering \(outputId o\)\. Call/)
})

test('a video job still gets the reassurance, because for video it is true', () => {
  const vid = pendingResult({ outputId: 'o' }, 15, { contentType: 'video', modelId: 'seedance-2', expected: 1 })
  assert.match(vid.content[0].text, /This is normal for video\./)
})

/**
 * ⚠️ The shapeless form is what a host without app support sees, and it cannot know the medium, so it keeps
 * the generic wording rather than silently dropping a reassurance that is usually right.
 */
test('with no shape the wording is unchanged', () => {
  assert.match(pendingResult({ outputId: 'o' }, 15).content[0].text, /This is normal for video\./)
})


// ---------------------------------------------------------------------------
// The payload shape
// ---------------------------------------------------------------------------

/**
 * ⭐⭐⭐ **A GENERATION IS THE CASE WHERE EVERY ITEM AGREES, NOT A MODE ANYONE SETS.**
 *
 * The payload used to BE a generation: one outputId, one contentType, one chip, one aspect shared by every
 * tile. That shape is the reason nothing but a generation could render, and why `generate_audio` was
 * text-only for the life of this widget. Items with their own medium and shape is what lets an upload, an
 * export and a mixed library set use the same viewer.
 */
test('a generation emits items that all share its medium and shape', () => {
  const data = generationWidgetData(
    {
      ...baseGen,
      outputId: 'o1',
      contentType: 'image',
      displayAspect: '9:16',
      outputs: outs(['https://media.contenthero.ai/a.png', 'https://media.contenthero.ai/b.png']),
      appUrls: ['https://app.contenthero.ai/media/o1-1', 'https://app.contenthero.ai/media/o1-2'],
    } as never,
  )
  assert.equal(data.items.length, 2)
  for (const it of data.items) {
    assert.equal(it.contentType, 'image')
    assert.equal(it.displayAspect, '9:16')
    assert.ok(it.openUrl, 'every output has a server link, so every item knows where to open')
  }
  // The shared values stay too: their PRESENCE is what tells the widget to lay this out as a row.
  assert.equal(data.displayAspect, '9:16')
  assert.equal(data.contentType, 'image')
})

/**
 * ⚠️ AUDIO HAS NO SHAPE, and null is the honest answer rather than a default square. A tile with no ratio
 * falls back to a bounded box instead of cropping against one nobody established.
 */
test('audio items carry a null shape, not a guessed one', () => {
  const r = audioResult(
    { outputId: 'aud', outputs: outs(['https://media.contenthero.ai/a.mp3']) } as never,
    'https://app.contenthero.ai',
  )
  const sc = r.structuredContent as { items: Array<{ contentType: string; displayAspect: unknown }> }
  assert.equal(sc.items[0]!.contentType, 'audio')
  assert.equal(sc.items[0]!.displayAspect, null)
})

/**
 * ⛔⛔ **THE OLD SHAPE MUST KEEP RENDERING.**
 *
 * Results already sitting in people's conversations carry `outputs` with a shared `contentType`, and the
 * host re-renders them with whatever bundle is current. Dropping the old reader would blank every card
 * anybody generated before this change, which is a regression nobody would attribute to a payload rename.
 *
 * ⚠️ This asserts the NORMALIZER, which is the widget's own `itemsOf` logic restated here because the
 * widget has no test runner. That restatement is the weakness; it is recorded rather than hidden.
 */
test('the old outputs shape still yields items', () => {
  const legacy = {
    outputId: 'o1',
    contentType: 'image' as const,
    displayAspect: '16:9',
    outputs: [{ url: 'https://media.contenthero.ai/a.png', name: 'o1-1', studioUrl: '/studio?output=o1' }],
  }
  const items = legacy.outputs.map((o) => ({
    url: o.url,
    name: o.name,
    contentType: legacy.contentType,
    displayAspect: legacy.displayAspect,
    openUrl: o.studioUrl,
  }))
  assert.equal(items[0]!.contentType, 'image')
  assert.equal(items[0]!.displayAspect, '16:9')
  assert.equal(items[0]!.openUrl, '/studio?output=o1')
})


/**
 * ⛔⛔ **AN EXPORT RENDERS, AND IT IS NOT REFERENCEABLE.**
 *
 * Someone waited for a render, so they should see it. But an exportId is not an outputId: no generate tool
 * resolves one, so Animate, Edit and Recreate would emit messages the agent cannot act on and a person
 * cannot tell were never going to work. The ABSENCE of `reference` is what hides those verbs, so it is
 * asserted rather than left to be added later by someone tidying up.
 */
test('a completed mp4 export renders, with no reference and no destination', () => {
  const res = completedExportResult(
    { exportId: 'exp-1', status: 'completed', outputUrl: 'https://media.contenthero.ai/e.mp4' },
    'mp4',
  )
  const sc = res.structuredContent as { items: Array<{ contentType: string; reference?: unknown; openUrl?: unknown }> }
  assert.ok(res._meta?.['ui/resourceUri'], 'a finished render must be visible')
  assert.equal(sc.items[0]!.contentType, 'video')
  assert.equal(sc.items[0]!.reference, null, 'an exportId is not something generate_* can name')
  assert.equal(sc.items[0]!.openUrl, null, "an export's home is a download, not a library detail view")
})

/** The timeline's sound (7.67) plays where a generated sound plays; subtitles and transcripts have no element. */
test("a completed sound export plays; a subtitle or transcript export stays a download link", () => {
  for (const fmt of ['mp3', 'aac', 'wav']) {
    const res = completedExportResult({ exportId: 'exp-2', status: 'completed', outputUrl: 'https://media.contenthero.ai/e.m4a' }, fmt)
    const sc = res.structuredContent as { items: Array<{ contentType: string }> }
    assert.equal(sc.items[0]!.contentType, 'audio', fmt)
  }
  for (const fmt of ['srt', 'vtt', 'txt', 'docx']) {
    const res = completedExportResult({ exportId: 'exp-3', status: 'completed', outputUrl: 'https://media.contenthero.ai/e.srt' }, fmt)
    assert.equal(res.structuredContent, undefined, fmt)
    assert.match((res.content[0] as { text: string }).text, /Download: https:\/\/media\.contenthero\.ai\/e\.srt/)
  }
})

/**
 * ⚠️ pdf and pptx have no element, and a multi-slide png export comes back as a ZIP. A tile for any of them
 * shows a broken picture where the text already gives a working download link.
 */
test('formats the widget cannot draw stay text', () => {
  for (const fmt of ['pdf', 'pptx']) {
    const res = completedExportResult(
      { exportId: 'exp-1', status: 'completed', outputUrl: 'https://media.contenthero.ai/e.pdf' },
      fmt,
    )
    assert.equal(res._meta, undefined, `${fmt} must not claim a widget`)
  }
})

/**
 * ⛔ `get_export` READS BY ID ALONE, so it cannot know the format and can never render. That is why the two
 * builders are separate names rather than one with a flag: the completeness guard reads a shared builder as
 * "this tool emits a widget", and an invariant that has to be argued with is not one.
 */
test('a poll reports and never displays', () => {
  const res = exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: 'https://x/e.mp4' })
  assert.equal(res._meta, undefined)
  assert.equal((res as { structuredContent?: unknown }).structuredContent, undefined)
})

/** 2026-12-21 rDLZhTfA: an export saved on the user's computer said "Download: null". It says where it was saved, and on which computer. */
test('an export saved on a computer says where and on which computer, never a null link', () => {
  const saved = exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: null, location: 'computer', savedPath: '/Volumes/Media/QA/Film (3).mp4', computer: 'Studio Mac' })
  const prose = (saved.content[0] as { text: string }).text
  assert.match(prose, /Saved on the computer "Studio Mac" at \/Volumes\/Media\/QA\/Film \(3\)\.mp4\./)
  assert.doesNotMatch(prose, /null|Download:/)
  const unnamed = (exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: null, location: 'computer', savedPath: '/tmp/a.mp4' }).content[0] as { text: string }).text
  assert.match(unnamed, /Saved on the user's computer at \/tmp\/a\.mp4\./)
  const linkless = (exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: null }).content[0] as { text: string }).text
  assert.doesNotMatch(linkless, /null/)
  const uploaded = (exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: 'https://x/e.mp4' }).content[0] as { text: string }).text
  assert.match(uploaded, /Download: https:\/\/x\/e\.mp4/)
})

/** An unfinished export reports the server's one progress number and the stage it was reached in, as the app shows them. */
test('an unfinished export reports its overall progress and its stage', () => {
  const res = exportJobResult({ exportId: 'exp-1', status: 'transferring', progress: 0.874, stage: 'leveling' })
  assert.match((res.content[0] as { text: string }).text, /^Export exp-1 is transferring \(87%, leveling\)\. Still working\./)
  const bare = exportJobResult({ exportId: 'exp-1', status: 'rendering' })
  assert.match((bare.content[0] as { text: string }).text, /^Export exp-1 is rendering\. Still working\./)
  // The wait is get_status's; get_export reads the file once it is done.
  assert.match((bare.content[0] as { text: string }).text, /Wait with get_status \{ ids: \["exp-1"\], kind: "export" \}, then get_export reads its download URL\./)
})

/**
 * ⭐ PROSE NAMES AN ITEM WITH ITS LINK, ONE SPELLING EVERYWHERE, so an agent reading text can hyperlink any item.
 * The link is the server's; with none, the id stands alone rather than a guessed url.
 */
test('an item is named by its id and then its appUrl', () => {
  assert.equal(idOf({ id: 'c1', appUrl: 'https://app.contenthero.ai/cards/c1' }), 'id c1, appUrl https://app.contenthero.ai/cards/c1')
  assert.equal(idOf({ id: 'c1' }), 'id c1')
  assert.equal(idOf({ id: 'uuid-1', shortId: 'c1' }), 'id c1')
  assert.equal(idOf({ id: 'uuid-1', shortId: null }), 'id uuid-1')
  assert.equal(idOf({ id: 'uuid-1', shortId: 'c1', appUrl: 'https://app/c1' }, 'media'), 'media c1, appUrl https://app/c1')
  const out = tagListResult({ tags: [{ id: 't1', name: 'long-form', context: 'planner', appUrl: 'https://app.contenthero.ai/tags/t1' } as never], nextCursor: null })
  assert.match((out.content[0] as { text: string }).text, /- long-form \[planner\] \(id t1, appUrl https:\/\/app\.contenthero\.ai\/tags\/t1\)/)
})

test('each generated output is listed by its media id, with its own file and link', () => {
  const res = completedResult({
    ...baseGen,
    contentType: 'image',
    outputs: [...outs(['https://m/a.png', 'https://m/b.png']), { mediaId: 'Gen12345-3', status: 'failed', url: null, appUrl: 'x' }],
  } as never)
  const t = (res.content[0] as { text: string }).text
  assert.match(t, /Gen12345-1: https:\/\/m\/a\.png \(appUrl https:\/\/app\.contenthero\.ai\/media\/Gen12345-1\)/)
  assert.match(t, /Gen12345-2: https:\/\/m\/b\.png \(appUrl https:\/\/app\.contenthero\.ai\/media\/Gen12345-2\)/)
  // One that produced nothing is listed by its status, so no reader infers the numbering.
  assert.match(t, /Gen12345-3: failed/)
})

test('a 503 tells the agent to retry the same call, never that the key is bad', () => {
  // During the 2026-10-04 database outage every key lookup answered 401, and agents reported a bad key.
  const result = errorResult(new ServiceUnavailableError('Authentication is temporarily unavailable. Try again in a few seconds.'))
  const said = (result.content[0] as { text: string }).text
  assert.equal(result.isError, true)
  assert.match(said, /temporarily unavailable/)
  assert.match(said, /Retry the same call/)
  assert.doesNotMatch(said, /invalid|revoked|expired/i)
})

/**
 * The compiler's findings on a clip's code reach the agent with their lines.
 *
 * The app refuses an op whose code does not compile, and its error names only the first finding; a warning on
 * code that applied appears nowhere else. Neither helps unless the formatter prints them, since the agent reads text.
 */
const textOf = (r: { content: Array<{ type: string; text?: string }> }) => r.content.map((c) => c.text ?? '').join('\n')

test('refused code prints every finding with its line, and the author\'s line under it', () => {
  const r = editorOpsResult({
    revision: 5,
    results: [{
      op: 'create_clip', opId: 'a', ok: false,
      error: 'invalid code in g1: Line 2, column 23: "Freeze" is not available from "remotion".',
      diagnostics: [
        { itemId: 'g1', severity: 'error', code: 'not-exported', message: '"Freeze" is not available from "remotion".', line: 2, column: 23, snippet: 'export default () => <Freeze frame={0}>x</Freeze>' },
        { itemId: 'g1', severity: 'warning', code: 'nondeterministic', message: 'Math.random() differs on every render.', line: 3, column: 5 },
      ],
    }],
  })
  assert.equal(r.isError, true)
  const out = textOf(r)
  assert.match(out, /- code in g1, line 2, column 23: error \(not-exported\): "Freeze" is not available from "remotion"\./)
  assert.match(out, /\n {6}2 \| export default \(\) => <Freeze frame=\{0\}>x<\/Freeze>\n {8}\| {23}\^\n/)
  assert.match(out, /- code in g1, line 3, column 5: warning \(nondeterministic\)/)
})

/**
 * The caret sits under the column (approved message 27). The line is printed without its indentation and the caret moves
 * with it; a tab before the column is kept so it lines up; a column past what was sent gets no caret. Break-verified:
 * not subtracting the indentation turns the first case red, padding tabs with spaces the second, and dropping the
 * bound the third.
 */
test('a finding\'s caret sits under its column, on an indented line too', () => {
  const lines = (snippet: string, column: number) =>
    textOf(editorOpsResult({
      revision: 1,
      results: [{ op: 'update_layer', opId: 'x', ok: false, error: 'invalid', diagnostics: [{ itemId: 'g', severity: 'error', code: 'c', message: 'm', line: 4, column, snippet }] }],
    })).split('\n')
  const indented = lines('    const x = Math.random()', 15)
  assert.equal(indented.at(-2), '      4 | const x = Math.random()')
  assert.equal(indented.at(-1), '        |           ^')
  const tabbed = lines('\tfoo(\tbar)', 7)
  assert.equal(tabbed.at(-1), '        |     \t^')
  const past = lines('x', 9)
  assert.equal(past.at(-1), '      4 | x')
})

test('a warning on code that applied is printed, and the result is not an error', () => {
  const r = editorOpsResult({
    revision: 6,
    results: [{ op: 'update_layer', opId: 'b', ok: true, diagnostics: [{ itemId: 'l1', severity: 'warning', code: 'nondeterministic', message: 'Date.now() differs on every render.' }] }],
  })
  assert.ok(!r.isError)
  assert.match(textOf(r), /Code:\n {2}- code in l1: warning \(nondeterministic\): Date\.now\(\) differs on every render\./)
})

test('a batch with no code findings prints no code block', () => {
  const r = editorOpsResult({ revision: 7, results: [{ op: 'create_clip', opId: 'c', ok: true, createdIds: ['x'] }] })
  assert.doesNotMatch(textOf(r), /^Code:/m)
})


/**
 * ⭐ CODE'S WARNINGS REACH THE AGENT ON EVERY EXPORT RESULT (1.17). A warning stops nothing, so a field the
 * printer skipped would be invisible: the export would read as clean while code drew not as its author meant.
 * Printed in the words an op result uses for a finding, with where in the code it is. Break-verified: dropping the
 * warnings from the poll's prose turns this red.
 */
test("an export result says what the code warned about, in the op result's words", () => {
  const warnings = [
    { itemId: 'g1', severity: 'warning' as const, code: 'nondeterministic', message: 'setTimeout runs on the clock', line: 3, column: 22, snippet: 'setTimeout(() => {}, 10)' },
    { itemId: 'g2', severity: 'warning' as const, code: 'interpolate-repaired', message: 'interpolate was given keyframes out of order (30, 0)' },
  ]
  for (const status of ['completed', 'rendering', 'failed']) {
    const res = exportJobResult({ exportId: 'exp-1', status, outputUrl: 'https://x/e.mp4', errorMessage: 'stopped', warnings })
    const text = (res.content[0] as { text: string }).text
    assert.match(text, /Code warnings:\n  - code in g1, line 3, column 22: warning \(nondeterministic\): setTimeout runs on the clock\n      3 \| setTimeout/)
    assert.match(text, /  - code in g2: warning \(interpolate-repaired\): interpolate was given keyframes out of order \(30, 0\)/)
  }
  const quiet = exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: 'https://x/e.mp4' })
  assert.doesNotMatch((quiet.content[0] as { text: string }).text, /Code warnings/)
})

/** A finished export's loudness is the app's one line, beside its warnings; an export without one says nothing about it. */
test("an export result says how its loudness came out, before what the code warned about", () => {
  const loudness = { target: -16, outcome: 'leveled' as const, gainDb: 2, peakReductionDb: 0.5, deliveredLufs: -16, deliveredTruePeakDbtp: -1, summary: 'Leveled to the project loudness.' }
  const warnings = [{ itemId: 'g2', severity: 'warning' as const, code: 'interpolate-repaired', message: 'out of order' }]
  const polled = (exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: 'https://x/e.mp4', loudness, warnings }).content[0] as { text: string }).text
  assert.match(polled, /Download: https:\/\/x\/e\.mp4\nLeveled to the project loudness\.\nCode warnings:/)
  const shown = (completedExportResult({ exportId: 'exp-1', shortId: 'e', appUrl: 'https://app/e', status: 'completed', outputUrl: 'https://x/e.mp4', loudness }, 'mp4').content[0] as { text: string }).text
  assert.match(shown, /\nLeveled to the project loudness\.$/)
  const still = (exportJobResult({ exportId: 'exp-1', status: 'completed', outputUrl: 'https://x/e.png', loudness: null }).content[0] as { text: string }).text
  assert.doesNotMatch(still, /loudness/i)
})

test('a finished generation says what it was made from, so "another like this" can pass the same inputs back', () => {
  const out = body(
    generationStatusResult(
      gen({
        status: 'settled',
        outputs: outs(['https://a/1.png']),
        references: [{ label: 'Reference 1', type: 'image', role: 'reference', url: 'https://media.contenthero.ai/ref/original.png?t=x' }],
      }),
    ),
  )
  assert.match(out, /Made from:\n  Reference 1 \(image\): https:\/\/media\.contenthero\.ai\/ref\/original\.png\?t=x/)
})

test('a generation with no references says nothing about them', () => {
  const out = body(generationStatusResult(gen({ status: 'settled', outputs: outs(['https://a/1.png']) })))
  assert.doesNotMatch(out, /Made from/)
})

test('get_media says what a creation was made from, under its own line', async () => {
  const { mediaBatchResult } = await import('./format.js')
  const item = {
    ok: true,
    input: { mediaId: 'Gen12345' },
    url: 'https://media.contenthero.ai/out/original.jpg?t=a',
    imageUrl: null,
    previewUrl: null,
    visionUrl: null,
    source: 'creations',
    modelName: 'Nano Banana 2.1',
    modelBrandColor: null,
    modelIconKey: null,
    type: 'image',
    model: 'nano-banana-2.1',
    prompt: 'the bottle on slate',
    mediaId: 'Gen12345',
    otherMediaIds: [],
    references: [{ label: 'Reference 1', type: 'image', role: 'reference', url: 'https://media.contenthero.ai/ref/original.png?t=x' }],
  }
  const out = body(mediaBatchResult({ items: [item] } as never, [null] as never))
  assert.match(out, /made from:\n      Reference 1 \(image\): https:\/\/media\.contenthero\.ai\/ref\/original\.png\?t=x/)
})

/**
 * list_content says each accountIds entry that named no account, in the server's words, whether or not the others
 * matched anything; it used to drop such an id silently. Break-verified: dropping the not-matched lines turns it red.
 */
test('list_content says each account id that named nothing, beside what the others matched', () => {
  const notFound = [{ id: 'Nope0001', reason: "'Nope0001' names no tracked account of yours, so it matched nothing." }]
  const none = (outlierListResult({ content: [], total: 0, nextCursor: null, accountIdsNotFound: notFound }).content[0] as { text: string }).text
  assert.match(none, /Not matched: 'Nope0001' names no tracked account of yours/)
  const some = (outlierListResult({ content: [{ id: 'c1', title: 'A post', platform: 'youtube' } as never], total: 1, nextCursor: null, accountIdsNotFound: notFound }).content[0] as { text: string }).text
  assert.match(some, /1 post\(s\)/)
  assert.match(some, /Not matched: 'Nope0001'/)
})

/**
 * list_content lines carry each post's link and length (the API already sends both), and an empty search says why.
 * Break-verified: dropping the link or the emptyReason line turns it red.
 */
test('list_content prints each post link and duration, and the reason a search came back empty', () => {
  const row = { id: 'c1', title: 'A post', platform: 'youtube', viewCount: 10, url: 'https://youtu.be/abc', durationSeconds: 42 } as never
  const some = (outlierListResult({ content: [row], total: 1, nextCursor: null }).content[0] as { text: string }).text
  assert.match(some, /42s/)
  assert.match(some, /https:\/\/youtu\.be\/abc/)
  const none = (outlierListResult({ content: [], total: 0, nextCursor: null, emptyReason: { code: 'rankerUnavailable', message: 'The relevance judge was unavailable, try again.' } }).content[0] as { text: string }).text
  assert.match(none, /Why empty: The relevance judge was unavailable/)
})

test("a finished split's outputs are named by their stem", () => {
  const out = body(
    completedResult({
      outputId: 'sp1',
      appUrl: 'https://app/media/sp1',
      status: 'settled',
      contentType: 'audio',
      modelId: 'contenthero-stem-split',
      outputs: (['vocals', 'drums', 'bass', 'other'] as const).map((stem, i) => ({
        mediaId: `sp1-${i + 1}`,
        status: 'succeeded',
        url: `https://cdn/sp1-${i + 1}.flac`,
        appUrl: `https://app/media/sp1-${i + 1}`,
        stem,
      })),
    }),
  )
  assert.match(out, /sp1-1 \(vocals\)/)
  assert.match(out, /sp1-4 \(other\)/)
})

test("a layer separation's outputs name where each sits in the base image", () => {
  const size = { width: 100, height: 80 }
  const layers = [
    { z: 0, name: null, size, box: null },
    { z: 1, name: 'lamp', size, box: { x: 10, y: 20, width: 30, height: 40 } },
  ]
  const out = body(
    completedResult({
      outputId: 'ls1',
      appUrl: 'https://app/media/ls1',
      status: 'settled',
      contentType: 'image',
      modelId: 'layers-model',
      outputs: layers.map((layer, i) => ({
        mediaId: `ls1-${i + 1}`,
        status: 'succeeded',
        url: `https://cdn/ls1-${i + 1}.png`,
        appUrl: `https://app/media/ls1-${i + 1}`,
        layer,
      })),
    }),
  )
  assert.match(out, /ls1-1 \(base\)/)
  assert.match(out, /ls1-2 \(lamp, box x 10 y 20 width 30 height 40\)/)
})

test('list_models names the tool of each audio model and the sheet types of the reference sheet pipeline', () => {
  const caps = (outputType: string) => ({ kind: 'generate', inputTypes: [], outputType })
  const base = { brandColor: null, iconKey: null, description: null, tags: [] }
  const out = body(
    modelListResult([
      { ...base, modelId: 'iso', displayName: 'Iso', contentType: 'audio', kind: 'voice', editOperation: 'isolate', capabilities: caps('audio') },
      { ...base, modelId: 'stt', displayName: 'Stt', contentType: 'audio', kind: 'generate', capabilities: caps('text') },
      { ...base, modelId: 'vc', displayName: 'Vc', contentType: 'audio', kind: 'voice', editOperation: 'change_voice', capabilities: caps('audio') },
      { ...base, modelId: 'sheets', displayName: 'Sheets', contentType: 'image', kind: 'generate', capabilities: caps('image'), sheetTypes: [{ sheetType: 'alpha', label: 'A', summary: 's' }, { sheetType: 'beta', label: 'B', summary: 's' }] },
    ] as never),
  )
  assert.match(out, /iso \(Iso\) \| voice \| edit_audio/)
  assert.match(out, /stt \(Stt\) \| generate \| transcribe/)
  assert.match(out, /vc \(Vc\) \| voice \| no tool/)
  assert.match(out, /sheets \(Sheets\) \| generate \| generate_image \| sheet types: alpha, beta/)
})

test('get_model on the sheet pipeline prints the panel range, each type default and the ratios it offers', () => {
  const out = body(
    modelResult({
      brandColor: null, iconKey: null, description: null, tags: [],
      modelId: 'sheets', displayName: 'Sheets', contentType: 'image', kind: 'generate',
      capabilities: { kind: 'generate', outputType: 'image', promptMode: 'optional', inputTypes: [], panelCount: { min: 2, max: 7 }, aspectRatio: { supported: ['3:4', '16:9'], default: '3:4' } },
      sheetTypes: [{ sheetType: 'alpha', label: 'A', summary: 'for alpha', defaultPanelCount: 4, defaultAspectRatio: '3:4' }],
    } as never),
  )
  assert.match(out, /panels on a sheet: 2 to 7/)
  assert.match(out, /alpha: for alpha \(default 4 panels, 3:4\)/)
  assert.match(out, /3:4, 16:9/)
})

/** Outside a tool call there is no answer to hand over, so errorResult reports a fault as it always did. */
test('errorResult outside a tool call reports a fault as an error', () => {
  const r = errorResult(new TypeError("Cannot read properties of undefined (reading 'length')"))
  assert.equal(r.isError, true)
  assert.equal(r.structuredContent, undefined)
})

/**
 * transcribe names a post by its handle in every state (gap closure, 2026-10-13): its short id and its page, never the
 * internal UUID, which every answer used to carry. A server older than the handle still names it by `contentId`.
 */
test('transcribe names a post by its short id and page in every state, never a UUID', () => {
  const uuid = '8281e078-d8c4-41a3-b46b-443095c3fd38'
  const post = { contentId: uuid, shortId: 'Con12345', appUrl: 'https://app.contenthero.ai/content/Con12345' }
  const states = [
    textOf(transcribeCostResult({ getCost: true, creditsEstimate: 8, ...post } as never)),
    textOf(transcriptResult({ status: 'running', ...post } as never)),
    textOf(transcriptResult({ status: 'completed', transcript: 'Hello', wordCount: 1, durationSeconds: 3, ...post } as never)),
    textOf(transcriptResult({ status: 'completed', transcript: 'Hello', wordCount: 1, durationSeconds: 3, slide: 2, ...post } as never)),
  ]
  for (const out of states) {
    assert.match(out, /Con12345/)
    assert.match(out, /appUrl https:\/\/app\.contenthero\.ai\/content\/Con12345/)
    assert.doesNotMatch(out, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)
  }
  assert.match(states[3], /slide 2/)
  assert.match(textOf(transcriptResult({ status: 'running', contentId: uuid } as never)), new RegExp(uuid))
})

/**
 * A description written with update_media comes back from every read that returns the item: get_media, list_media,
 * search_media and get_folder contents. Break-verified: dropping the description print from any one turns it red.
 */
test('a written description is printed by get_media, list_media, search_media and folder contents', async () => {
  const { mediaBatchResult, mediaListResult, mediaSearchResult, folderContentsResult } = await import('./format.js')
  const d = 'the hero bottle, final cut'
  const batch = body(
    mediaBatchResult(
      { items: [{ ok: true, input: { mediaId: 'Gen12345' }, url: 'https://a/1.png', kind: 'image', mediaId: 'Gen12345', otherMediaIds: [], description: d }] } as never,
      [null] as never,
    ),
  )
  assert.match(batch, /description: the hero bottle, final cut/)
  const list = body(mediaListResult({ media: [{ mediaId: 'Gen12345', kind: 'image', source: 'creations', description: d }], nextCursor: null } as never))
  assert.match(list, /the hero bottle, final cut/)
  const search = body(mediaSearchResult({ results: [{ mediaId: 'Gen12345', kind: 'image', relevance: 0.9, scenes: [], summary: null, description: d }], nextCursor: null } as never))
  assert.match(search, /the hero bottle, final cut/)
  const folder = body(folderContentsResult({ folder: null, items: [{ type: 'media', mediaId: 'Gen12345', kind: 'image', summary: null, description: d, isFavorited: false }], nextCursor: null } as never))
  assert.match(folder, /the hero bottle, final cut/)
})

test('an empty media search prints why it is empty when the server says', async () => {
  const { mediaSearchResult } = await import('./format.js')
  const out = body(mediaSearchResult({ results: [], nextCursor: null, emptyReason: { code: 'not_indexed', message: 'Nothing is indexed yet.' } } as never))
  assert.match(out, /No matching media found\./)
  assert.match(out, /Why empty: Nothing is indexed yet\./)
  assert.doesNotMatch(body(mediaSearchResult({ results: [], nextCursor: null } as never)), /Why empty/)
})

test('list_media says a file with no link is only on the computer, and never prints an object as a link', async () => {
  const { mediaListResult } = await import('./format.js')
  const item = { mediaId: 'Loc12345', kind: 'video', source: 'uploads' }
  const none = body(mediaListResult({ media: [{ ...item, url: null }], nextCursor: null } as never))
  assert.match(none, /only on your computer/)
  const object = body(mediaListResult({ media: [{ ...item, url: { kind: 'ref' } }], nextCursor: null } as never))
  assert.doesNotMatch(object, /\[object Object\]/)
  assert.match(object, /only on your computer/)
  const linked = body(mediaListResult({ media: [{ ...item, url: 'https://a/1.mp4' }], nextCursor: null } as never))
  assert.match(linked, /https:\/\/a\/1\.mp4/)
  assert.doesNotMatch(linked, /only on your computer/)
})

test('a canceled export is reported as ended, never as still working', () => {
  const res = exportJobResult({ exportId: 'exp-1', status: 'canceled', progress: 0, errorMessage: 'Canceled by the user.' })
  const out = body(res)
  assert.match(out, /was canceled: Canceled by the user\./)
  assert.doesNotMatch(out, /Still working/)
})

/** A call the user's computer refused reads in the words every surface shares, with the cost and the call that asks for the cloud. */
test('a refusal of the computer names the cloud cost and how to ask for it', () => {
  const result = errorResult(new ContentHeroError('This computer is offline, so the view cannot start on it.', { status: 409, body: { code: 'DEVICE_BLOCKED', reason: 'device_offline', retryWith: { maxCredits: 12 }, cloud: { credits: 12, estimatedSeconds: 40 } } }))
  assert.equal(result.isError, true)
  assert.equal(
    (result.content[0] as { text: string }).text,
    'This computer is offline, so the view cannot start on it. Nothing was rendered and nothing was spent. In the cloud it would cost 12 credits and take about 40 s. Ask the user, then call again with maxCredits, the most credits they agree to.',
  )
  assert.deepEqual(result.structuredContent, { error: 'This computer is offline, so the view cannot start on it.', code: 'DEVICE_BLOCKED', reason: 'device_offline', retryWith: { maxCredits: 12 }, cloud: { credits: 12, estimatedSeconds: 40 } })
})

/** A view whose file is only on that computer offers no cloud: the server sends no `retryWith`, and the line asks for nothing. */
test('a refusal the cloud cannot take instead offers no cloud', () => {
  const message = 'The view on this computer did not finish. The original of cam.mp4 (media UNamH3jv) is only on that computer, with no uploaded copy the cloud can draw from.'
  const result = errorResult(new ContentHeroError(message, { status: 409, body: { code: 'DEVICE_BLOCKED', reason: 'device_failed' } }))
  assert.equal((result.content[0] as { text: string }).text, `${message} Nothing was rendered and nothing was spent.`)
  assert.deepEqual(result.structuredContent, { error: message, code: 'DEVICE_BLOCKED', reason: 'device_failed' })
})

test('list_media and get_media say a file is missing from its computer, and never print an object as a link', async () => {
  const { mediaListResult, mediaBatchResult } = await import('./format.js')
  const onComputer = { state: 'missing', computer: 'Studio Mac', drive: null }
  const item = { mediaId: 'Loc12345', kind: 'video', source: 'uploads', url: null, onComputer }
  assert.match(body(mediaListResult({ media: [item], nextCursor: null } as never)), /MISSING on Studio Mac/)
  const read = body(mediaBatchResult({ items: [{ ...item, ok: true, input: { mediaId: 'Loc12345' }, otherMediaIds: [], tags: [] }] } as never, [{ image: null }] as never))
  assert.match(read, /MISSING on Studio Mac.*new path to reconnect/)
  assert.doesNotMatch(read, /object Object|null/)
})
