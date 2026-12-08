# Decisions

## Merkle proofs

Use SHA-256 through Web Crypto. Length-prefix fields with 32-bit big-endian byte lengths, sort keys by UTF-8 bytes, and duplicate the final node at odd levels. The verifier requires the supplied root to match the root read from the registry, then checks each path against that independently fetched root. Tests use the published SDK zero-salt snapshot and deployed demo. [Merkle specification](https://github.com/identra-labs/Identra/blob/main/docs/MERKLE_SPEC.md) · [Presentation format](https://github.com/identra-labs/Identra/blob/main/docs/PRESENTATION_FORMAT.md)

## Read-only simulation

Check the RPC network passphrase, then simulate the registry's `status` and `get_credential` methods. Encode an unsigned transaction envelope with an all-zero public source and no authorization or signatures. Simulation evaluates the invocation without submitting it. Require both reads to report the same ledger. Retry once within the original deadline when a ledger closes between reads. The credential registry supplies status, issuer, subject, expiry and root. The identity registry has no additional read for these fields. [Stellar simulation](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/simulateTransaction) · [Stellar transaction XDR](https://github.com/stellar/stellar-xdr/blob/curr/Stellar-transaction.x) · [Testnet deployments](https://github.com/identra-labs/Identra/blob/main/docs/DEPLOYMENTS.md)

## Browser data

The builder holds claims in memory and has no network operations. The verifier connects only to the published Stellar Testnet RPC and sends the credential ID to look it up. Keep the public registry address in build configuration.

## Local typography and evidence

The content policy adds only `font-src 'self'` for the self-hosted Manrope Latin subset. The original font and OFL license are from the pinned upstream revision. [Font source](https://github.com/google/fonts/tree/b31870aff700ab7a1d74fa0c6887d95beb9e0037/ofl/manrope)

The evidence display recomputes a root for explanation only. Acceptance still comes from the existing verifier. A mismatch can be located at the root comparison, where a registered reference exists. The intermediate proof steps have no independently registered reference.
