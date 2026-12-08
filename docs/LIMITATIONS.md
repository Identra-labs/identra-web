# Limitations

- Presentations have no holder binding. Anyone with a copy can replay one. Acceptance does not establish the presenter's identity, the truth of a claim, or the issuer's trustworthiness.
- The app trusts a single public RPC endpoint. That endpoint can lie about the network, credential root, status, or ledger. The RPC receives the credential ID and request metadata. Claims, salts, and proofs are processed locally.
- A result shows the RPC-reported ledger and the time the browser received the read. For a credential record this is the completed read from the matching pair. For Unknown returned by the contract it is the status read. The time comes from the browser clock, so it is not the ledger close time. Revocation can occur after the reported ledger, or the endpoint can already be stale. Check again before relying on a result.
- Archived credentials cannot be restored from the app. A failed lookup or an unavailable record cannot produce acceptance.
- Only Stellar Testnet is supported. The published demo uses fictional claim values and may stop working after Testnet resets or storage expiry.
- Keep undisclosed salts and the original claims private. A presentation deliberately shares the salts for its disclosed claims. Browser form data is kept in memory. A copied or downloaded presentation goes wherever the recipient sends it.
- The hand-written decoder supports only the XDR values required for the registry reads. This keeps wallet and signing dependencies out of the app. The recorded response cross-check covers a sample of valid values.
- The interface limits input to 256 KiB, 128 claims, 256 UTF-8 bytes per key, 4,096 per value, and 32 proof steps per claim. Credential IDs must be safe positive integers.
- The project has not undergone an independent security audit.
