# Identra Web

Verify Identra credentials and selectively disclosed claims in your browser. Read-only, testnet only, no wallet needed. Pre-alpha.

[Open the live demo](https://identra-labs.github.io/identra-web/)

![Verify page showing two matching claims, Valid credential status and an Accepted verdict](docs/images/verify-1280.png)

The screenshot shows the published Testnet demo using its recorded response. See the [current screenshots](docs/images) for the other pages and verdicts.

## What this proves and does not prove

Given an accurate RPC response, **Accepted** means at least one claim was shown, every shown claim matches the credential's registered root, and the reported status is Valid. It does not prove that the claim is factually true or that the presenter is the subject. A copied presentation can be replayed. The reported ledger and read time indicate when the check was made, and the result can become stale.

See [Identra](https://github.com/identra-labs/Identra) for the contracts and the [demo presentation](https://github.com/identra-labs/Identra/blob/main/examples/demo/presentation.json). The demo claims are fictional.

## Quickstart

Use Node.js 24.22.3 and npm 11.19.1. From the repository root:

```sh
cp .env.example .env.local
npm ci
npm run build
npm exec -- vite preview --host localhost --port 4173 --strictPort
```

Open http://localhost:4173/identra-web/ and select **Try the demo** to verify the published Identra demo against Stellar Testnet. In **Build presentation**, enter a credential ID and paste an array of the original claims with string `key`, `value` and lowercase 32-byte hex `salt` fields. Select the claims to reveal, then copy the generated JSON.

## Checks

```sh
npm run coverage
npm audit --omit=dev --audit-level=high
npm exec -- playwright install chromium
npm run smoke
```

Build before running the smoke test. Set `CHROMIUM_PATH` to use an installed Chromium.

For GitHub Pages, select **GitHub Actions** under **Settings → Pages**. The workflow runs on pushes to `main` and supports manual deploys. Its configuration uses the public credential registry address from `.env.example`.

[Roles](docs/ROLES.md), [limitations](docs/LIMITATIONS.md), [decisions](docs/DECISIONS.md), and [architecture](docs/ARCHITECTURE.md).
