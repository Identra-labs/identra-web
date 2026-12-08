export const maxInput = 256 * 1024
export const utf8 = new TextEncoder()
export const hashPattern = /^[0-9a-f]{64}$/

export type Step = { sibling: string; is_left: boolean }
export type Claim = { key: string; value: string; salt: string }
export type Presentation = {
  format: 'identra-presentation-v1'
  credential_id: number
  claims_root: string
  revealed_claims: Record<string, string>
  salts: Record<string, string>
  proofs: Record<string, Step[]>
}

function invalid(): never {
  throw new Error('JSON does not match the expected schema or exceeds its field limits.')
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid()
  return value as Record<string, unknown>
}

function fields(value: unknown, keys: string[]) {
  const object = record(value)
  if (Object.keys(object).length !== keys.length || !keys.every(key => Object.hasOwn(object, key))) invalid()
  return object
}

function parse(input: string): unknown {
  if (utf8.encode(input).length > maxInput) throw new Error('JSON must be at most 256 KiB.')
  let value: unknown
  try {
    value = JSON.parse(input)
  } catch {
    throw new Error('Enter valid JSON.')
  }
  // JSON.parse keeps only the last occurrence of a member name. Check the
  // original tokens so escaped and literal spellings cannot hide duplicates.
  const containers: (Set<string> | null)[] = []
  for (const match of input.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/g)) {
    const token = match[0]
    if (token === '{') containers.push(new Set())
    else if (token === '[') containers.push(null)
    else if (token === '}' || token === ']') containers.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0, -1)) as string
      const members = containers.at(-1)!
      if (members.has(key)) invalid()
      members.add(key)
    }
  }
  return value
}

function bounded(value: unknown, size: number): value is string {
  return typeof value === 'string' && value.isWellFormed() && utf8.encode(value).length <= size
}

function hash(value: unknown): value is string {
  return typeof value === 'string' && hashPattern.test(value)
}

export function validId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function parsePresentation(input: string): Presentation {
  const object = fields(parse(input), ['format', 'credential_id', 'claims_root', 'revealed_claims', 'salts', 'proofs'])
  if (object.format !== 'identra-presentation-v1' || !validId(object.credential_id) || !hash(object.claims_root)) invalid()
  const claims = record(object.revealed_claims)
  const keys = Object.keys(claims)
  const salts = fields(object.salts, keys)
  const proofs = fields(object.proofs, keys)
  if (keys.length > 128) invalid()
  for (const key of keys) {
    if (!key || !bounded(key, 256) || !bounded(claims[key], 4096) || !hash(salts[key])) invalid()
    const path = proofs[key]
    if (!Array.isArray(path) || path.length > 32) invalid()
    for (const entry of path) {
      const step = fields(entry, ['sibling', 'is_left'])
      if (!hash(step.sibling) || typeof step.is_left !== 'boolean') invalid()
    }
  }
  return object as Presentation
}

export function parseClaims(input: string): Claim[] {
  const values = parse(input)
  if (!Array.isArray(values) || values.length < 1 || values.length > 128) invalid()
  const keys = new Set<string>()
  return values.map(value => {
    const { key, value: claimValue, salt } = fields(value, ['key', 'value', 'salt'])
    if (!key || !bounded(key, 256) || !bounded(claimValue, 4096) || !hash(salt) || keys.has(key)) invalid()
    keys.add(key)
    return { key, value: claimValue, salt }
  })
}
