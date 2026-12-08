import { utf8, type Claim, type Presentation, type Step } from './schema'

export function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function unhex(value: string) {
  return Uint8Array.from(value.match(/../g) ?? [], byte => Number.parseInt(byte, 16))
}

async function digest(prefix: number, ...parts: Uint8Array[]) {
  const data = new Uint8Array(1 + parts.reduce((length, part) => length + part.length, 0))
  data[0] = prefix
  let offset = 1
  for (const part of parts) {
    data.set(part, offset)
    offset += part.length
  }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data))
}

function length(bytes: Uint8Array) {
  const field = new Uint8Array(4)
  new DataView(field.buffer).setUint32(0, bytes.length)
  return field
}

export function leaf({ key, value, salt }: Claim) {
  const keyBytes = utf8.encode(key)
  const valueBytes = utf8.encode(value)
  return digest(0, unhex(salt), length(keyBytes), keyBytes, length(valueBytes), valueBytes)
}

function compare(a: Uint8Array, b: Uint8Array) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return a.length - b.length
}

export async function buildPresentation(id: number, claims: Claim[], selected: Set<string>): Promise<Presentation> {
  const sorted = claims.map(claim => ({ claim, bytes: utf8.encode(claim.key) }))
    .sort((a, b) => compare(a.bytes, b.bytes))
  const levels = [await Promise.all(sorted.map(({ claim }) => leaf(claim)))]
  while (levels.at(-1)!.length > 1) {
    const level = levels.at(-1)!
    const pairs = []
    for (let i = 0; i < level.length; i += 2) pairs.push(digest(1, level[i], level[i + 1] ?? level[i]))
    levels.push(await Promise.all(pairs))
  }
  const revealed = sorted.flatMap(({ claim }, index) => {
    if (!selected.has(claim.key)) return []
    const proof: Step[] = []
    for (const level of levels.slice(0, -1)) {
      const isLeft = index % 2 === 1
      proof.push({ sibling: hex(level[index ^ 1] ?? level[index]), is_left: isLeft })
      index = Math.floor(index / 2)
    }
    return [{ claim, proof }]
  })
  return {
    format: 'identra-presentation-v1',
    credential_id: id,
    claims_root: hex(levels.at(-1)![0]),
    revealed_claims: Object.fromEntries(revealed.map(({ claim }) => [claim.key, claim.value])),
    salts: Object.fromEntries(revealed.map(({ claim }) => [claim.key, claim.salt])),
    proofs: Object.fromEntries(revealed.map(({ claim, proof }) => [claim.key, proof])),
  }
}

export async function verifyProof(claim: Claim, steps: Step[], root: string) {
  let current = await leaf(claim)
  for (const { sibling, is_left } of steps) {
    const other = unhex(sibling)
    current = is_left ? await digest(1, other, current) : await digest(1, current, other)
  }
  return hex(current) === root
}
