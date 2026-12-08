import { Address, scValToNative, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, it } from 'vitest'
import { contractKey, decodeCredential, decodeStatus, envelope } from '../src/xdr'
import recorded from './testnet-results.json'

const contract = 'CDUPEKKPSMHQEOHX4E3IICUN4ITF7RRRCLOCTZFYD7WMYXNONHPQ5EKB'
const credential = () => xdr.ScVal.fromXDR(recorded.credential, 'base64').map()!
const replace = (field: string, value: xdr.ScVal) => xdr.ScVal.scvMap(credential().map(entry =>
  entry.key().sym().toString() === field ? new xdr.ScMapEntry({ key: entry.key(), val: value }) : entry,
)).toXDR('base64')

it('agrees with the Stellar SDK on both recorded responses', () => {
  const [status] = scValToNative(xdr.ScVal.fromXDR(recorded.status, 'base64'))
  const record = scValToNative(xdr.ScVal.fromXDR(recorded.credential, 'base64'))
  expect(decodeStatus(recorded.status)).toBe(status)
  expect(decodeCredential(recorded.credential, Number(record.id))).toEqual({
    issuer: record.issuer, subject: record.subject, expiry: record.expiry, revoked: record.revoked,
    root: Buffer.from(record.claims_root).toString('hex'),
  })
})

it('agrees on a credential with a contract address and a revocation flag', () => {
  const value = xdr.ScVal.fromXDR(replace('issuer', Address.fromString(contract).toScVal()), 'base64')
  const revoked = value.map()!.map(entry => entry.key().sym().toString() === 'revoked'
    ? new xdr.ScMapEntry({ key: entry.key(), val: xdr.ScVal.scvBool(true) }) : entry)
  expect(decodeCredential(xdr.ScVal.scvMap(revoked).toXDR('base64'), 1)).toMatchObject({ issuer: contract, revoked: true })
})

it.each(['Valid', 'Expired', 'Revoked', 'Unknown'] as const)('decodes %s', status => {
  expect(decodeStatus(xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(status)]).toXDR('base64'))).toBe(status)
})

it.each(['not base64!', '', 'a'.repeat(4100), xdr.ScVal.scvVoid().toXDR('base64'),
  xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('Other')]).toXDR('base64'),
  Buffer.from('0000001000000001000000010000000f00000021', 'hex').toString('base64'),
  Buffer.concat([Buffer.from(recorded.status, 'base64'), Buffer.alloc(4)]).toString('base64'),
])('rejects an invalid status encoding %#', value => {
  expect(() => decodeStatus(value)).toThrow()
})

it.each(['expiry', 'id', 'issuer', 'revoked', 'schema_id', 'subject', 'claims_root'])('rejects the wrong type in %s', field => {
  expect(() => decodeCredential(replace(field, xdr.ScVal.scvVoid()), 1)).toThrow()
})

it('rejects truncated credentials, wrong IDs and short roots', () => {
  const truncated = Buffer.from(recorded.credential, 'base64').subarray(0, -1).toString('base64')
  expect(() => decodeCredential(truncated, 1)).toThrow('Incomplete')
  expect(() => decodeCredential(recorded.credential, 2)).toThrow('ID mismatch')
  expect(() => decodeCredential(replace('claims_root', xdr.ScVal.scvBytes(Buffer.alloc(31))), 1)).toThrow('Invalid credential root')
})

it('checks StrKey and encodes an unsigned Stellar invocation with a large ID', () => {
  expect(contractKey(contract)).toEqual(new Uint8Array(StrKey.decodeContract(contract)))
  expect(() => contractKey('invalid')).toThrow(/Configure/)
  expect(() => contractKey(contract.slice(0, -1) + 'A')).toThrow(/checksum/)
  const value = xdr.TransactionEnvelope.fromXDR(envelope(contractKey(contract), 'status', 4294967301), 'base64').v1()
  const operation = value.tx().operations()[0].body().invokeHostFunctionOp()
  expect(operation.hostFunction().invokeContract().args().map(scValToNative)).toEqual([4294967301n])
  expect(value.signatures()).toEqual([])
  expect(operation.auth()).toEqual([])
})

it.each(['claims_root', 'expiry', 'id', 'issuer', 'revoked', 'schema_id', 'subject'])('rejects a renamed %s field', field => {
  const entries = credential().map(entry => entry.key().sym().toString() === field
    ? new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('unexpected'), val: entry.val() }) : entry)
  expect(() => decodeCredential(xdr.ScVal.scvMap(entries).toXDR('base64'), 1)).toThrow(/Missing|mismatch/)
})

it('rejects a Boolean discriminant outside the XDR range', () => {
  const bytes = Buffer.from(recorded.credential, 'base64')
  const offset = bytes.indexOf('revoked') + 8
  bytes.writeUInt32BE(2, offset + 4)
  expect(() => decodeCredential(bytes.toString('base64'), 1)).toThrow('Invalid revocation flag')
})

it('rejects nonzero XDR padding like the Stellar SDK', () => {
  const malformed = Buffer.from(recorded.status, 'base64')
  malformed[malformed.length - 1] = 1
  expect(() => xdr.ScVal.fromXDR(malformed)).toThrow(/padding/)
  expect(() => decodeStatus(malformed.toString('base64'))).toThrow(/padding/)
})
