import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildPresentation, verifyProof } from '../src/merkle'
import { maxInput, parseClaims, parsePresentation } from '../src/schema'
import { verifyPresentation } from '../src/verify'
import { decodeCredential } from '../src/xdr'
import demo from '../src/demo.json'
import recorded from './testnet-results.json'

const salt = '00'.repeat(32)
const claim = (key: string, value: string) => ({ key, value, salt })
const age = claim('age', '30')
const name = claim('name', 'Alice')
const presentation = () => parsePresentation(JSON.stringify(demo))

it('matches both published Merkle vectors including a single leaf without siblings', async () => {
  const single = await buildPresentation(1, [age], new Set(['age']))
  expect(single.claims_root).toBe('9881acb014f20fa14eb60afcfd653fe1a0a0db930c5f708ddc86ef59c3730348')
  expect(single.proofs.age).toEqual([])
  expect(await verifyProof(age, [], single.claims_root)).toBe(true)
  const pair = await buildPresentation(1, [name, age], new Set(['age', 'name']))
  expect(pair.claims_root).toBe('9256890938c8c220c3cb075b3bc7e0a41a81f2bd663558fcf633b624de9d6209')
  expect(pair.proofs.name[0].is_left).toBe(true)
  expect(await verifyProof(name, pair.proofs.name, pair.claims_root)).toBe(true)
})

it('sorts by UTF-8 bytes, handles colons and duplicates the final odd leaf', async () => {
  const inputs = [claim('😀', 'ok'), claim('\ue000', '雪'), claim('a:b', 'c')]
  const result = await buildPresentation(1, inputs, new Set(inputs.map(entry => entry.key)))
  expect(result.claims_root).toBe('f1139c6bc1a46f20f922d59c2ccf43d7b11fe2fbfaf7f96f4836824d1874db3e')
  expect(result.proofs['😀'][0]).toEqual({
    sibling: 'b3ee32176316b3a697ff2e6efe381c856570349ceb523dbb82dffda912aba41e', is_left: false,
  })
  for (const entry of inputs) expect(await verifyProof(entry, result.proofs[entry.key], result.claims_root)).toBe(true)
  expect(await verifyProof(claim('a', 'b:c'), result.proofs['a:b'], result.claims_root)).toBe(false)
})

it.each(['sibling', 'direction', 'unissued claim'])('rejects a changed %s while retaining the valid proof', async kind => {
  const p = presentation()
  if (kind === 'sibling') p.proofs.country[0].sibling = salt
  if (kind === 'direction') p.proofs.country[0].is_left = !p.proofs.country[0].is_left
  if (kind === 'unissued claim') {
    p.revealed_claims.unissued = p.revealed_claims.country
    p.salts.unissued = p.salts.country
    p.proofs.unissued = p.proofs.country
    delete p.revealed_claims.country
    delete p.salts.country
    delete p.proofs.country
  }
  const result = await verifyPresentation(p, async () => ({ status: 'Valid', credential: decodeCredential(recorded.credential, 1) }))
  expect(result.accepted).toBe(false)
  expect(result.claims.map(({ valid }) => valid)).toEqual([true, false])
})

it('treats prototype-like names as ordinary own claim keys', async () => {
  const claims = parseClaims(JSON.stringify([claim('__proto__', 'first'), claim('constructor', 'second')]))
  const result = parsePresentation(JSON.stringify(await buildPresentation(1, claims, new Set(claims.map(value => value.key)))))
  for (const entry of claims) {
    expect(Object.hasOwn(result.revealed_claims, entry.key)).toBe(true)
    expect(await verifyProof(entry, result.proofs[entry.key], result.claims_root)).toBe(true)
  }
  expect(Object.getPrototypeOf(result.revealed_claims)).toBe(Object.prototype)
})

it.each([
  ['missing field', { credential_id: undefined }],
  ['wrong type', { credential_id: '1' }],
  ['extra field', { extra: true }],
  ['invalid format', { format: 'wrong' }],
  ['invalid root', { claims_root: false }],
  ['invalid claim', { revealed_claims: { ...demo.revealed_claims, country: 3 } }],
  ['invalid salt', { salts: { ...demo.salts, country: 'g'.repeat(64) } }],
  ['oversized proof', { proofs: { ...demo.proofs, country: Array(33).fill(demo.proofs.country[0]) } }],
  ['non-array proof', { proofs: { ...demo.proofs, country: true } }],
  ['invalid sibling', { proofs: { ...demo.proofs, country: [{ sibling: 'z', is_left: false }] } }],
])('rejects %s during presentation parsing', (_label, override) => {
  expect(() => parsePresentation(JSON.stringify({ ...demo, ...override }))).toThrow(/expected schema/)
})

it.each([[], {}, [claim('', 'x')], [claim('a'.repeat(257), 'x')], [claim('x', '\ud800')], Array(129).fill(age)])
  ('rejects invalid original claims %#', claims => {
    expect(() => parseClaims(JSON.stringify(claims))).toThrow(/expected schema/)
  })

it('applies the byte limit to UTF-8 input', () => {
  expect(() => parseClaims(JSON.stringify([claim('x', '雪'.repeat(maxInput / 2))]))).toThrow(/256 KiB/)
})

const response = (result: object) => Response.json({ jsonrpc: '2.0', id: 1, result })
beforeEach(() => {
  vi.stubEnv('VITE_NETWORK', 'testnet')
  vi.stubEnv('VITE_CREDENTIAL_REGISTRY', 'CDUPEKKPSMHQEOHX4E3IICUN4ITF7RRRCLOCTZFYD7WMYXNONHPQ5EKB')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each([
  ['HTTP failure', () => new Response(null, { status: 503 }), /did not respond successfully/],
  ['invalid JSON-RPC', () => Response.json({ id: 2, result: {} }), /invalid response/],
  ['oversized response', () => new Response('x'.repeat(128 * 1024 + 1)), /size limit/],
  ['wrong network', () => response({ passphrase: 'Other network' }), /did not identify itself/],
])('fails closed on %s without issuing a simulation', async (_label, reply, detail) => {
  const fetch = vi.fn(() => reply())
  vi.stubGlobal('fetch', fetch)
  expect(await verifyPresentation(presentation())).toMatchObject({ status: 'Unknown', accepted: false, detail })
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('reports an aborted request as a timeout', async () => {
  vi.stubGlobal('fetch', vi.fn((_url: string, { signal }: RequestInit) => {
    expect(signal).toBeInstanceOf(AbortSignal)
    throw new DOMException('Deadline elapsed', 'TimeoutError')
  }))
  expect(await verifyPresentation(presentation())).toMatchObject({ status: 'Unknown', accepted: false, detail: 'The testnet request timed out.' })
})

it.each([
  [{ restorePreamble: {} }, /archived/],
  [{ error: 'failed' }, /could not be read/],
  [{ results: [], latestLedger: 0 }, /could not be read/],
  [{ results: [], latestLedger: 1 }, /could not be read/],
  [{ results: [{ xdr: recorded.status, auth: ['unexpected'] }], latestLedger: 1 }, /could not be read/],
  [{ results: [{ xdr: recorded.status, auth: {} }], latestLedger: 1 }, /could not be read/],
])('rejects an unusable simulation result %#', async (result, detail) => {
  const fetch = vi.fn().mockResolvedValueOnce(response(recorded.network)).mockResolvedValueOnce(response(result))
  vi.stubGlobal('fetch', fetch)
  expect(await verifyPresentation(presentation())).toMatchObject({ accepted: false, status: 'Unknown', detail })
  expect(fetch).toHaveBeenCalledTimes(2)
})

it.each([new TypeError('offline'), 'unexpected'])('reports connection failures without accepting %#', async error => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error))
  const result = await verifyPresentation(presentation())
  expect(result.accepted).toBe(false)
  expect(result.detail).toMatch(error instanceof TypeError ? /Could not connect/ : /lookup failed/)
})

it('sorts a key before a longer key with the same prefix', async () => {
  const short = claim('a', 'one')
  const long = claim('a:b', 'two')
  const p = await buildPresentation(1, [long, short], new Set(['a', 'a:b']))
  expect(p.proofs.a[0].is_left).toBe(false)
  expect(p.proofs['a:b'][0].is_left).toBe(true)
  expect(await verifyProof(short, p.proofs.a, p.claims_root)).toBe(true)
})
