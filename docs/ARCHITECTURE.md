# Architecture

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as Stellar Testnet RPC
    participant C as Credential registry
    Note over B: Parse presentation and keep claims, salts and proofs locally
    B->>R: getNetwork
    R-->>B: Testnet passphrase
    B->>R: Simulate status with credential ID
    R->>C: Read status
    C-->>R: Status
    R-->>B: Status and reported ledger
    opt Credential exists
        B->>R: Simulate get_credential with credential ID
        R->>C: Read credential record
        C-->>R: Root, issuer, subject, expiry, revocation flag
        R-->>B: Credential record and reported ledger
    end
    Note over B: Compare ledgers and retry once if they differ
    Note over B: Check disclosed proofs locally and display verdict
```

The browser serves both workflows. Build uses the original claims and salts to create a presentation locally. Verify uses two unsigned simulations for a known credential. Simulation does not submit a transaction. The RPC provides the chain facts. The browser checks the presentation independently against the root returned by that RPC.

Acceptance requires at least one disclosed claim, a Valid credential status, and a valid proof for each disclosed claim against the registered root. The UI also displays the observed ledger and browser read time. An RPC error leaves the credential status Unknown. [Trust boundaries](LIMITATIONS.md)
