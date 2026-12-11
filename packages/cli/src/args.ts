/**
 * Small commander option coercers. They throw a usage-coded CliError on bad
 * input so the central error boundary reports exit 2 with a clear message.
 */

import { Option, type Command } from 'commander'
import {
  PLACEMENT_ENDS,
  SORT_ORDERS,
  contractField,
  optionFromContract,
  type ContractSchema,
  type ContractToolName,
  type CropValue,
  type Loudness,
  type Placement,
  type PlacementEnd,
} from '@contenthero/sdk'
import { CliError, EXIT } from './errors.js'

/** Parse an integer option value. */
export function toInt(value: string): number {
  const n = Number(value)
  if (!Number.isInteger(n)) {
    throw new CliError(`Expected an integer, got "${value}".`, EXIT.USAGE)
  }
  return n
}

/**
 * The paging flags every paged list takes (9.7b), in one wording: how many, and the cursor the page before printed
 * (`moreLine`). The server owns the default and the maximum.
 */
export function withPageFlags(command: Command): Command {
  return command
    .option('--limit <n>', 'how many to return', toInt)
    .option('--cursor <cursor>', "the previous page's cursor")
}

/**
 * The sort flags every sortable list takes (9.9), in one wording: a field of that list (its `LIST_SORTS` entry, so the
 * choices are the API's) and a direction. The server owns the default; a value outside the choices is a usage error.
 */
export function withSortFlags(command: Command, fields: readonly string[]): Command {
  return command
    .addOption(new Option('--sort <field>', 'the field to sort by').choices(fields))
    .addOption(new Option('--order <order>', 'the sort direction').choices(SORT_ORDERS))
}

/**
 * The placement flags every hand-arranged list takes (9.9, the ordering contract), in one wording: the item it lands
 * after or before, or an end. Neighbors and an end together are refused by the server. Read back with `placementFrom`.
 */
export function withPlacementFlags(command: Command): Command {
  return command
    .option('--after <id>', 'place it immediately after this item of the same list')
    .option('--before <id>', 'place it immediately before this item of the same list')
    .addOption(new Option('--position <end>', 'place it at an end of the list instead of beside an item').choices(PLACEMENT_ENDS))
}

/** The placement `withPlacementFlags` read, with only the flags given. */
export function placementFrom(opts: Record<string, unknown>): Placement {
  return {
    ...(opts.after !== undefined ? { afterId: opts.after as string } : {}),
    ...(opts.before !== undefined ? { beforeId: opts.before as string } : {}),
    ...(opts.position !== undefined ? { position: opts.position as PlacementEnd } : {}),
  }
}

/** Parse a numeric option value (integer or decimal). */
export function toFloat(value: string): number {
  const n = Number(value)
  if (Number.isNaN(n)) {
    throw new CliError(`Expected a number, got "${value}".`, EXIT.USAGE)
  }
  return n
}

/**
 * Parse a loudness option value: a target integrated loudness in LUFS, or `off`. The server owns the range it
 * accepts and states it when it refuses a number, so no range is checked here.
 */
export function toLoudness(value: string): Loudness {
  if (value.trim().toLowerCase() === 'off') return 'off'
  const n = Number(value)
  if (value.trim() === '' || !Number.isFinite(n)) {
    throw new CliError(`Expected a loudness in LUFS or "off", got "${value}".`, EXIT.USAGE)
  }
  return n
}

/** Where a render runs: the user's own computer or the cloud. */
export function toPlacement(value: string): 'device' | 'cloud' {
  const v = value.trim().toLowerCase()
  if (v === 'device' || v === 'cloud') return v
  throw new CliError(`Expected "device" or "cloud", got "${value}".`, EXIT.USAGE)
}

/** Collect a repeatable option (e.g. --ref a --ref b) into an array. */
export function collect(value: string, previous: string[] = []): string[] {
  return [...previous, value]
}

/**
 * Split a comma-separated option (--tags a,b) into its non-empty items. The ONE parser for list flags: it was
 * written out three times (card tags, content analysis sections, media kinds) before this.
 */
export function toList(value: string): string[] {
  return value.split(',').map((s) => s.trim()).filter(Boolean)
}

/** The words that clear a value rather than set it (`--schedule clear`, `--title-font none`). One list for every flag. */
export const CLEAR_WORDS = ['null', 'clear', 'none'] as const

/** Whether an option value asks to clear the field. */
export function isClear(value: unknown): boolean {
  return (CLEAR_WORDS as readonly string[]).includes(String(value).toLowerCase())
}

/** Parse a JSON option value into an unknown, with a usage error on bad JSON. */
export function toJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    throw new CliError(`Expected valid JSON, got "${value}".`, EXIT.USAGE)
  }
}

/**
 * Collect a repeatable `--voice name:audio`: the name is everything before the first colon, the audio a URL or output
 * id (a URL holds colons of its own, so only the first one splits).
 */
export function toVoice(value: string, previous: Array<{ name: string; audio: string }> = []): Array<{ name: string; audio: string }> {
  const at = value.indexOf(':')
  const name = at > 0 ? value.slice(0, at).trim() : ''
  const audio = at > 0 ? value.slice(at + 1).trim() : ''
  if (!name || !audio) throw new CliError(`Expected name:audio (the voice name, a colon, then a URL or output id), got "${value}".`, EXIT.USAGE)
  return [...previous, { name, audio }]
}

/**
 * Why `value` does not satisfy a contract schema, or null when it does. Reads the draft-7 subset the contract emits
 * (type, const, bounds, required, closed objects, alternatives), so a field the app declares is checked by the app's
 * own declaration and nothing here restates it.
 */
function schemaProblem(schema: ContractSchema, value: unknown, at: string): string | null {
  const branches = schema.anyOf ?? schema.oneOf
  if (branches) {
    const problems = branches.map((b) => schemaProblem(b, value, at))
    return problems.some((p) => p === null) ? null : (problems.find((p) => p !== null && !p.endsWith('is not the right kind of value')) ?? problems[0] ?? null)
  }
  if (schema.const !== undefined) return value === schema.const ? null : `${at} must be ${JSON.stringify(schema.const)}`
  const types = schema.type === undefined ? [] : Array.isArray(schema.type) ? schema.type : [schema.type as string]
  const kind = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
  if (types.length && !types.includes(kind)) return `${at} is not the right kind of value`
  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) return `${at} must be at least ${schema.minimum}`
    if (typeof schema.maximum === 'number' && value > schema.maximum) return `${at} must be at most ${schema.maximum}`
    if (typeof schema.exclusiveMinimum === 'number' && value <= schema.exclusiveMinimum) return `${at} must be more than ${schema.exclusiveMinimum}`
  }
  if (kind === 'object' && schema.properties) {
    const obj = value as Record<string, unknown>
    for (const key of schema.required ?? []) if (!(key in obj)) return `${at}.${key} is missing`
    for (const [key, v] of Object.entries(obj)) {
      const sub = schema.properties[key]
      if (!sub) return schema.additionalProperties === false ? `${at}.${key} is not a crop field` : null
      const problem = schemaProblem(sub, v, `${at}.${key}`)
      if (problem) return problem
    }
  }
  return null
}

/**
 * What a crop flag holds when it asks to center the picture. Commander turns a parsed `null` into an empty string, so
 * the request's `null` is read back with `cropFrom`.
 */
export const CROP_CENTER = 'center' as const

/** The crop a `cropFlag` option read, as the request carries it: the value, `null` to center, or undefined when omitted. */
export function cropFrom(value: unknown): CropValue | null | undefined {
  return value === undefined ? undefined : value === CROP_CENTER ? null : (value as CropValue)
}

/**
 * The one flag shape for a crop input: `--cover-crop <json>` and `--image-crop <json>` take the crop value as a JSON
 * object, or `null` (or a clear word) to center the picture. The value is checked against the field's own declaration
 * in the agent contract, the same crop value the API reads, so a malformed crop is refused before a request is made.
 * The frame's shape (a cover is wide, an avatar square) depends on the picture, so the server checks that and says so.
 * Returns the option's description and its coercer, to spread into `.option(flags, ...cropFlag(tool, input))`.
 */
export function cropFlag(tool: ContractToolName, input: string): [description: string, parse: (value: string) => CropValue | typeof CROP_CENTER] {
  const flag = `--${input.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
  const schema = contractField(tool, input)
  const parse = (value: string): CropValue | typeof CROP_CENTER => {
    if (isClear(value)) return CROP_CENTER
    const parsed = toJson(value)
    if (parsed === null) return CROP_CENTER
    const problem = schemaProblem(schema, parsed, 'the crop')
    if (problem) throw new CliError(`${flag} is not a valid crop: ${problem}.`, EXIT.USAGE)
    return parsed as CropValue
  }
  return [`${optionFromContract(tool, input).description} Given as JSON.`, parse]
}

/** Collect a repeatable option whose every value is a JSON object. */
export function collectJson(value: string, previous: object[] = []): object[] {
  const parsed = toJson(value)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new CliError(`Expected a JSON object, got "${value}".`, EXIT.USAGE)
  }
  return [...previous, parsed]
}

/**
 * A social profile named on the command line: a full profile url (which states its platform), or `platform:handle`
 * (a bare handle cannot say whether it is instagram or youtube). The form `brand-kit` accounts and `tracked-account add`
 * share.
 */
export function profileRef(raw: string): { platform?: string; handleOrUrl: string } {
  if (/^https?:\/\//i.test(raw)) return { handleOrUrl: raw }
  const [platform, ...rest] = raw.split(':')
  if (!rest.length) {
    throw new CliError(`"${raw}" needs a platform: pass a profile url, or platform:handle.`, EXIT.USAGE)
  }
  return { platform, handleOrUrl: rest.join(':') }
}

/** `--cover-position`: x,y percentages, or a clear word for the default framing. Returns null to clear. */
export function toCoverPosition(value: string): { x: number; y: number } | null {
  if (isClear(value)) return null
  const parts = value.split(',').map((p) => toFloat(p.trim()))
  if (parts.length !== 2) throw new CliError(`Invalid --cover-position "${value}". Expected x,y.`, EXIT.USAGE)
  return { x: parts[0]!, y: parts[1]! }
}
