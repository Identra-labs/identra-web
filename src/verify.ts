import { verifyProof } from './merkle'
import type { Presentation } from './schema'
import { contractKey, decodeCredential, decodeStatus, envelope, type Credential } from './xdr'

export const rpcUrl = 'https://soroban-testnet.stellar.org'
const passphrase = 'Test SDF Network ; September 2015'
export type Status = 'Valid' | 'Expired' | 'Revoked' | 'Unknown'
export type ChainRead = {
  status: Status
  credential: Credential | null
  detail?: string
  observation?: { ledger: number; observedAt: string }
}

async function rpc(method: string, params: object, signal: AbortSignal) {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  if (!response.ok || !response.body) throw new Error('The testnet RPC did not respond successfully.')
  let length = 0
  let body = ''
  const decoder = new TextDecoder()
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.length
    if (length > 128 * 1024) {
      void reader.cancel()
      throw new Error('The testnet RPC response exceeded its size limit.')
    }
    body += decoder.decode(value, { stream: true })
  }
  const message = JSON.parse(body + decoder.decode())
  if (message?.jsonrpc !== '2.0' || message.id !== 1 ||
      !message.result || typeof message.result !== 'object' || Array.isArray(message.result) || message.error) {
    throw new Error('The testnet RPC returned an invalid response.')
  }
  return message.result
}

export async function readCredential(id: number): Promise<ChainRead> {
  if (import.meta.env.VITE_NETWORK !== 'testnet') throw new Error('Only Stellar Testnet is supported.')
  const contract = contractKey(import.meta.env.VITE_CREDENTIAL_REGISTRY ?? '')
  const signal = AbortSignal.timeout(12_000)
  const network = await rpc('getNetwork', {}, signal)
  if (network.passphrase !== passphrase) throw new Error('The endpoint did not identify itself as Stellar Testnet.')
  async function simulate(method: 'status' | 'get_credential') {
    const result = await rpc('simulateTransaction', { transaction: envelope(contract, method, id) }, signal)
    if (result.restorePreamble) throw new Error('The credential data is archived on testnet.')
    const invocation = Array.isArray(result.results) && result.results.length === 1 ? result.results[0] : null
    if (result.error || !Number.isSafeInteger(result.latestLedger) || result.latestLedger < 1 ||
        typeof invocation?.xdr !== 'string' ||
        (invocation.auth != null && (!Array.isArray(invocation.auth) || invocation.auth.length !== 0))) {
      throw new Error('The credential could not be read through testnet simulation.')
    }
    return { xdr: invocation.xdr as string, ledger: result.latestLedger as number, observedAt: new Date().toISOString() }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const statusRead = await simulate('status')
    const status = decodeStatus(statusRead.xdr)
    if (status === 'Unknown') return {
      status, credential: null, detail: 'No credential was found for this ID.',
      observation: { ledger: statusRead.ledger, observedAt: statusRead.observedAt },
    }
    const recordRead = await simulate('get_credential')
    if (statusRead.ledger !== recordRead.ledger) continue
    const credential = decodeCredential(recordRead.xdr, id)
    return {
      status: credential.revoked ? 'Revoked' : status, credential,
      observation: { ledger: recordRead.ledger, observedAt: recordRead.observedAt },
    }
  }
  throw new Error('Testnet advanced during both lookup attempts. Verify the presentation again.')
}

export async function verifyPresentation(presentation: Presentation, read = readCredential) {
  let chain: ChainRead
  try {
    chain = await read(presentation.credential_id)
  } catch (error) {
    chain = {
      status: 'Unknown',
      credential: null,
      detail: error instanceof Error && error.name === 'TimeoutError'
        ? 'The testnet request timed out.'
        : error instanceof TypeError ? 'Could not connect to Stellar Testnet. Verify again when the connection is available.'
          : error instanceof Error ? error.message : 'The credential lookup failed.',
    }
  }
  const root = chain.credential?.root
  const claims = await Promise.all(Object.entries(presentation.revealed_claims).map(async ([key, value]) => ({
    key, value,
    valid: root === undefined ? null : root === presentation.claims_root && await verifyProof(
      { key, value, salt: presentation.salts[key] }, presentation.proofs[key], root,
    ),
  })))
  return {
    ...chain,
    claims,
    accepted: claims.length > 0 && claims.every(claim => claim.valid === true) && chain.status === 'Valid',
  }
}
