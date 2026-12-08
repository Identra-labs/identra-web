import { hex } from './merkle'
import { utf8 } from './schema'

// Stellar XDR encodes all discriminants and lengths as big-endian 32-bit words.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function checksum(bytes: Uint8Array) {
  let crc = 0
  for (const byte of bytes) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff
  }
  return [crc & 255, crc >> 8]
}

function address(version: number, key: Uint8Array) {
  const payload = Uint8Array.of(version, ...key)
  const bits = [...payload, ...checksum(payload)].map(byte => byte.toString(2).padStart(8, '0')).join('') + '0000'
  return bits.match(/.{5}/g)!.map(word => alphabet[parseInt(word, 2)]).join('')
}

export function contractKey(id: string) {
  if (!/^C[A-Z2-7]{55}$/.test(id)) throw new Error('Configure the testnet credential registry address.')
  const bits = [...id].map(character => alphabet.indexOf(character).toString(2).padStart(5, '0')).join('')
  const bytes = Uint8Array.from(bits.match(/.{8}/g)!, word => parseInt(word, 2))
  const key = bytes.slice(1, 33)
  if (address(16, key) !== id) throw new Error('The credential registry address has an invalid checksum.')
  return key
}

function word(value: number) {
  return [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]
}

export function envelope(contract: Uint8Array, method: 'status' | 'get_credential', id: number) {
  const symbol = utf8.encode(method)
  return btoa(String.fromCharCode(
    ...word(2), // ENVELOPE_TYPE_TX
    ...word(0), ...new Uint8Array(32), // Source: all-zero Ed25519 public key
    ...word(100), ...word(0), ...word(0), // Fee and sequence
    ...word(0), ...word(0), // Preconditions and memo
    ...word(1), ...word(0), ...word(24), // One operation, no source override, invoke host function
    ...word(0), ...word(1), ...contract, // Invoke contract, contract address
    ...word(symbol.length), ...symbol, ...new Uint8Array((4 - symbol.length % 4) % 4),
    ...word(1), ...word(5), ...word(Math.floor(id / 2 ** 32)), ...word(id % 2 ** 32),
    ...word(0), ...word(0), ...word(0), // No auth entries, extension or signatures
  ))
}

class Reader {
  private readonly bytes: Uint8Array
  private offset = 0
  constructor(encoded: string) {
    if (encoded.length > 4096) throw new Error('Unexpected contract result.')
    this.bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
  }
  take(size: number) {
    const result = this.bytes.slice(this.offset, this.offset + size)
    if (result.length !== size) throw new Error('Incomplete contract result.')
    this.offset += size
    return result
  }
  word() {
    return new DataView(this.take(4).buffer).getUint32(0)
  }
  expect(value: number) {
    if (this.word() !== value) throw new Error('Unexpected contract result.')
  }
  opaque(limit: number) {
    const size = this.word()
    if (size > limit) throw new Error('Unexpected contract result length.')
    const bytes = this.take(size)
    const padding = this.take((4 - size % 4) % 4)
    if (padding.some(byte => byte !== 0)) throw new Error('Invalid XDR padding.')
    return bytes
  }
  symbol() {
    this.expect(15)
    return new TextDecoder('utf-8', { fatal: true }).decode(this.opaque(32))
  }
  u64() {
    this.expect(5)
    return new DataView(this.take(8).buffer).getBigUint64(0)
  }
  address() {
    this.expect(18)
    const type = this.word()
    if (type === 0) {
      this.expect(0)
      return address(48, this.take(32))
    }
    if (type === 1) return address(16, this.take(32))
    throw new Error('Unexpected credential address.')
  }
  end() {
    if (this.offset !== this.bytes.length) throw new Error('Unexpected trailing contract data.')
  }
}

export function decodeStatus(xdr: string) {
  const reader = new Reader(xdr)
  reader.expect(16) // SCV_VEC
  reader.expect(1) // Present optional vector
  reader.expect(1) // One enum discriminant
  const status = reader.symbol()
  reader.end()
  if (status === 'Valid' || status === 'Revoked' || status === 'Expired' || status === 'Unknown') return status
  throw new Error('Unexpected credential status.')
}

export type Credential = { root: string; issuer: string; subject: string; expiry: bigint; revoked: boolean }

export function decodeCredential(xdr: string, id: number): Credential {
  const reader = new Reader(xdr)
  reader.expect(17) // SCV_MAP
  reader.expect(1)
  reader.expect(7)
  if (reader.symbol() !== 'claims_root') throw new Error('Missing credential root.')
  reader.expect(13)
  const root = hex(reader.opaque(32))
  if (root.length !== 64) throw new Error('Invalid credential root.')
  if (reader.symbol() !== 'expiry') throw new Error('Missing credential expiry.')
  const expiry = reader.u64()
  if (reader.symbol() !== 'id' || reader.u64() !== BigInt(id)) throw new Error('Credential ID mismatch.')
  if (reader.symbol() !== 'issuer') throw new Error('Missing credential issuer.')
  const issuer = reader.address()
  if (reader.symbol() !== 'revoked') throw new Error('Missing revocation flag.')
  reader.expect(0)
  const revoked = reader.word()
  if (revoked > 1) throw new Error('Invalid revocation flag.')
  if (reader.symbol() !== 'schema_id') throw new Error('Missing schema ID.')
  reader.u64()
  if (reader.symbol() !== 'subject') throw new Error('Missing credential subject.')
  const subject = reader.address()
  reader.end()
  return { root, issuer, subject, expiry, revoked: revoked === 1 }
}
