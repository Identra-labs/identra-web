# Roles

- The issuer knows the complete claims and salts at issuance. It registers their Merkle root, the subject address and the expiry on Stellar Testnet.
- The holder has the complete claims and salts. They can choose which claims, salts and proofs to share. The presenter may be anyone who obtains the resulting presentation.
- The verifier sees the disclosed claims and salts, their proofs, and the public credential record, including the issuer and subject addresses. The verifier looks up the root and status independently.

A successful presentation proves the revealed claims belong to a credential with an on-chain root. It does not prove the presenter is the subject. There is no holder binding, challenge or audience restriction, so the presentation can be replayed.
