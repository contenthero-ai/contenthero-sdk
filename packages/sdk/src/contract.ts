/**
 * Reads of the agent contract (`contract.generated.ts`) that the CLI and the MCP share, so a field's allowed values and
 * its words are read one way. The contract is declared by the app and emitted into this package as the contract artifact; nothing in this file restates it.
 */
import { AGENT_CONTRACT, toolInputSchema, type ContractSchema, type ContractTool, type ContractToolName } from './contract.generated.js'

/** One input field of a tool, by name, or by a dotted path into nested objects and arrays (`files.sizeBytes`). */
export function contractField(tool: ContractToolName, path: string): ContractSchema {
  const t = AGENT_CONTRACT.tools.find((x) => x.name === tool)
  if (!t) throw new Error(`No tool named ${tool} in the agent contract`)
  let node: ContractSchema | undefined = t.inputSchema as ContractSchema
  for (const part of path.split('.')) {
    node = unwrap(node)
    if (node?.type === 'array' && node.items) node = unwrap(node.items)
    node = node?.properties?.[part]
    if (!node) throw new Error(`${tool} has no input ${path} in the agent contract`)
  }
  return node
}

/** A schema with its `null` alternatives set aside: the one non-null branch of a nullable field. */
function unwrap(node: ContractSchema | undefined): ContractSchema | undefined {
  const branches = node?.anyOf ?? node?.oneOf
  if (!node || !branches) return node
  const rest = branches.filter((b) => b.type !== 'null')
  return rest.length === 1 ? { ...rest[0], description: rest[0]!.description ?? node.description } : node
}

/** The allowed values of an enum field, or an array field's items. Throws when the field declares none. */
export function contractChoices(tool: ContractToolName, path: string): readonly string[] {
  const field = unwrap(contractField(tool, path))
  const values = field?.enum ?? (field?.items ? unwrap(field.items)?.enum : undefined)
  if (!values) throw new Error(`${tool}.${path} declares no allowed values in the agent contract`)
  return values as readonly string[]
}

/** What a CLI option takes from the contract: the field's words, and its allowed values when it has a closed set. */
export function optionFromContract(tool: ContractToolName, path: string): { description: string; choices?: readonly string[] } {
  const field = unwrap(contractField(tool, path))
  const description = field?.description
  if (!description) throw new Error(`${tool}.${path} has no description in the agent contract`)
  const values = field?.enum ?? (field?.items ? unwrap(field.items)?.enum : undefined)
  return values ? { description, choices: values as readonly string[] } : { description }
}

/* ---- The short form of the long inputs ---- */

/** The field's JSON types, through any union, so the short form accepts what the full schema accepts. */
function jsonTypes(node: ContractSchema, out = new Set<string>()): Set<string> {
  for (const branch of [...(node.anyOf ?? []), ...(node.oneOf ?? [])]) jsonTypes(branch, out)
  for (const t of [node.type ?? []].flat()) out.add(t as string)
  return out
}

/** The items of a field's array form, wherever in a union it sits. */
function itemsOf(node: ContractSchema): ContractSchema | undefined {
  if (node.items) return node.items
  for (const branch of [...(node.anyOf ?? []), ...(node.oneOf ?? [])]) {
    const items = itemsOf(branch)
    if (items) return items
  }
  return undefined
}

/** One type, with an array's items named by their types only. */
function bare(type: string, node: ContractSchema): ContractSchema {
  if (type !== 'array') return { type }
  const items = itemsOf(node)
  const itemTypes = items ? [...jsonTypes(items)] : []
  return { type, ...(itemTypes.length === 1 ? { items: { type: itemTypes[0] } } : {}) }
}

/** Where the full shape of a short field is read. */
function referencePointer(name: string): string {
  return `Full shape: get_schema kind 'input', name '${name}'.`
}

/** The short form of a field marked `x-reference`: its types, the hint, and where the full shape is read. */
function shortForm(node: ContractSchema, name: string): ContractSchema {
  const types = [...jsonTypes(node)]
  const shape = types.length === 1 ? bare(types[0]!, node) : { anyOf: types.map((t) => bare(t, node)) }
  const markers = Object.fromEntries(Object.entries(node).filter(([k]) => k.startsWith('x-') && k !== 'x-reference'))
  return { ...markers, ...shape, description: `${node['x-reference'] as string} ${referencePointer(name)}` }
}

/** Walks a schema, replacing each referenced field and reporting it by its dotted property path. */
function shorten(node: ContractSchema, path: string, found: (path: string, full: ContractSchema) => void): ContractSchema {
  if (node['x-reference']) {
    found(path, node)
    return shortForm(node, path)
  }
  const out: Record<string, unknown> = { ...node }
  if (node.properties) {
    out.properties = Object.fromEntries(Object.entries(node.properties).map(([k, v]) => [k, shorten(v, `${path}.${k}`, found)]))
  }
  if (node.items) out.items = shorten(node.items, path, found)
  for (const union of ['anyOf', 'oneOf'] as const) {
    if (node[union]) out[union] = node[union]!.map((b) => shorten(b, path, found))
  }
  return out as ContractSchema
}

/**
 * A tool's input as a host lists it. The long fields come in short (`x-reference` in the contract) so the whole tool list
 * stays within what a connector directory reads. The server validates the full schema (`toolInputSchema`).
 */
export function listedInputSchema(tool: ContractToolName): ContractTool['inputSchema'] {
  return shorten(toolInputSchema(tool) as ContractSchema, tool, () => {}) as ContractTool['inputSchema']
}

/** The full shape of every field a tool lists in short, by the name its short form points at (`<tool>.<field>`). */
export function inputReferences(tool: ContractToolName): Map<string, ContractSchema> {
  const out = new Map<string, ContractSchema>()
  shorten(toolInputSchema(tool) as ContractSchema, tool, (path, full) => {
    const { 'x-reference': _hint, ...schema } = full
    out.set(path, schema as ContractSchema)
  })
  return out
}

/**
 * The ids a call acts on, for a tool that takes one id or a list (`folderId` or `folderIds`): exactly one of the two, so
 * neither is silently ignored. Answers the refusal text otherwise. An empty list counts as not passed.
 */
export function targetsOf(one: unknown, many: unknown, oneName: string, manyName: string): string[] | string {
  const list = Array.isArray(many) ? many.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : []
  const single = typeof one === 'string' ? one.trim() : ''
  if (single && list.length) return `Pass ${oneName} or ${manyName}, not both.`
  if (single) return [single]
  return list.length ? list : `Pass ${oneName}, or ${manyName} for several.`
}
