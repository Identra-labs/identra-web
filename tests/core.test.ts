import { describe, expect, it, vi } from 'vitest'
import { buildPresentation, hex, leaf } from '../src/merkle'
import { maxInput, parseClaims, parsePresentation } from '../src/schema'
import { verifyPresentation, readCredential, type ChainRead, type Status } from '../src/verify'
import { decodeCredential } from '../src/xdr'
import demo from '../src/demo.json'
import input from './demo-claims.json'
import observed from './testnet-results.json'

const presentation = () => parsePresentation(JSON.stringify(demo))
const credential = decodeCredential(observed.credential, 1)
const read = (status: Status, record: ChainRead['credential'] = credential) =>
  async () => ({ status, credential: record })

describe('Merkle specification', () => {
  it('matches the SDK snapshot for age=30 and a zero salt', async () => {
    expect(hex(await leaf({ key: 'age', value: '30', salt: '00'.repeat(32) })))
      .toBe('9881acb014f20fa14eb60afcfd653fe1a0a0db930c5f708ddc86ef59c3730348')
  })
  it('recreates the published five-leaf root and disclosed paths from reversed input', async () => {
    expect(await buildPresentation(1, [...input.claims].reverse(), new Set(Object.keys(demo.proofs))))
      .toEqual(demo)
  })
  it.each(['salt', 'value', 'order', 'root'] as const)('rejects changed %s', async field => {
    const p = presentation()
    if (field === 'salt') p.salts.country = '00'.repeat(32)
    if (field === 'value') p.revealed_claims.country = 'changed'
    if (field === 'order') p.proofs.country.reverse()
    if (field === 'root') p.claims_root = '00'.repeat(32)
    expect((await verifyPresentation(p, read('Valid'))).accepted).toBe(false)
  })
  it.each(['Valid', 'Expired', 'Revoked', 'Unknown'] as const)('evaluates %s independently', async status => {
    const result = await verifyPresentation(presentation(), read(status, status === 'Unknown' ? null : credential))
    expect(result.status).toBe(status)
    expect(result.claims.map(claim => claim.valid)).toEqual(status === 'Unknown' ? [null, null] : [true, true])
    expect(result.accepted).toBe(status === 'Valid')
  })
  it('rejects empty disclosures even for a valid credential', async () => {
    const empty = await buildPresentation(1, input.claims, new Set())
    expect((await verifyPresentation(empty, read('Valid'))).accepted).toBe(false)
  })
})

describe('input schema', () => {
  it.each(['{', '[]', ' '.repeat(maxInput + 1)])('rejects malformed, unexpected or oversized JSON', value => {
    expect(() => parsePresentation(value)).toThrow()
  })
  it('rejects unknown fields, non-boolean proof directions and unsafe IDs', () => {
    expect(() => parsePresentation(JSON.stringify({ ...demo, network: 'mainnet' }))).toThrow()
    expect(() => parsePresentation(JSON.stringify({ ...demo, credential_id: 9007199254740992 }))).toThrow()
    const p = presentation()
    expect(() => parsePresentation(JSON.stringify({
      ...p, proofs: { ...p.proofs, country: [{ sibling: '00'.repeat(32), is_left: 'true' }] },
    }))).toThrow()
  })
  it('rejects duplicate JSON members, including escaped keys', () => {
    const json = JSON.stringify(demo).replace('"country":', '"c\\u006funtry":"first","country":')
    expect(() => parsePresentation(json)).toThrow()
  })
  it('rejects mismatched disclosure keys and duplicate claims', () => {
    expect(() => parsePresentation(JSON.stringify({ ...demo, salts: {} }))).toThrow()
    expect(() => parseClaims(JSON.stringify([input.claims[0], input.claims[0]]))).toThrow()
  })
})

describe('testnet lookup', () => {
  it('refuses another configured network before any RPC request', async () => {
    vi.stubEnv('VITE_NETWORK', 'mainnet')
    const request = vi.spyOn(globalThis, 'fetch')
    try {
      await expect(readCredential(1)).rejects.toThrow('Only Stellar Testnet')
      expect(request).not.toHaveBeenCalled()
    } finally {
      request.mockRestore()
      vi.unstubAllEnvs()
    }
  })
  it('exposes lookup failure as Unknown and never accepts', async () => {
    const result = await verifyPresentation(presentation(), async () => { throw new Error('Unavailable') })
    expect(result).toMatchObject({ accepted: false, detail: 'Unavailable', status: 'Unknown' })
  })
})

describe('simulation consistency', () => {
  it.each([
    { ledgers: [100, 101, 101, 101], accepted: true },
    { ledgers: [100, 101, 101, 102], accepted: false },
  ])('retries a ledger mismatch and accepts only consistent results ($accepted)', async ({ ledgers, accepted }) => {
    vi.stubEnv('VITE_NETWORK', 'testnet')
    vi.stubEnv('VITE_CREDENTIAL_REGISTRY', 'CDUPEKKPSMHQEOHX4E3IICUN4ITF7RRRCLOCTZFYD7WMYXNONHPQ5EKB')
    let index = 0
    vi.stubGlobal('fetch', vi.fn(async (_url: string, request: RequestInit) => {
      const { method } = JSON.parse(String(request.body))
      const result = method === 'getNetwork' ? observed.network : {
        latestLedger: ledgers[index],
        results: [{ xdr: index++ % 2 === 0 ? observed.status : observed.credential, auth: [] }],
      }
      return Response.json({ jsonrpc: '2.0', id: 1, result })
    }))
    try {
      const result = await verifyPresentation(presentation())
      expect(result.accepted).toBe(accepted)
      expect(result.status).toBe(accepted ? 'Valid' : 'Unknown')
      expect(index).toBe(4)
    } finally {
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }
  })
})
