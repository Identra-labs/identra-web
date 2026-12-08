# Roles

| Role | What they know | What they can do |
| --- | --- | --- |
| Issuer | The complete claims and salts at issuance, the subject address, and the expiry | Issue the credential, register its Merkle root, and revoke it through the credential registry |
| Holder | The original claims, salts, and credential ID | Select claims and create a presentation that includes the selected values, salts and proofs |
| Verifier | The presentation and the public credential record returned by the RPC provider | Check the disclosed claims locally against the reported root and status, then apply their own issuer and identity policies |
| RPC provider | The credential ID, request metadata, and the chain data it serves | Simulate the registry reads and report status, record, and ledger. It can serve stale or incorrect data |

Given an accurate RPC response, an accepted presentation shows that at least one claim was disclosed, all disclosed claims match the credential's registered commitment, and the reported status is Valid. It does not prove that the claims are factually true, that the issuer is trustworthy, or that the presenter controls the subject address. Anyone with a copy can present it again.
