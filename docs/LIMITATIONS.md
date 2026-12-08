# Limitations

- The app checks membership in the on-chain commitment and reads the contract status. The issuer determines the meaning and accuracy of the claims.
- Any presenter with a copy can replay it. The app has no holder binding or proof of control over the subject address.
- The public RPC receives the credential ID in an unsigned simulation. Verification relies on the RPC's view of Stellar Testnet. Disclosed claims, salts and proofs are evaluated locally.
- Testnet resets, expired storage and RPC outages can make the demo unavailable. If the app cannot establish status and root, it does not accept the presentation.
- The JSON interface supports safe positive integer credential IDs. It limits input to 256 KiB, 128 claims, 256 UTF-8 bytes per key, 4,096 per value, and 32 proof steps per claim.
- The browser keeps form data in memory while the page is open. Sharing or copying generated JSON exposes its selected claims and salts to the recipient.
- GitHub Pages serves a strict meta Content Security Policy. Embedding controls such as `frame-ancestors` require a response header.
