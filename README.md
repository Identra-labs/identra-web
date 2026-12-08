# Identra Web

Verify Identra credentials and selectively disclosed claims in your browser. Read-only, testnet only, no wallet needed. Pre-alpha.

![Verify page showing two matching claims, Valid credential status and an Accepted verdict](docs/images/verify-1280.png)

The screenshot shows the published testnet demo.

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
npm test
npm exec -- playwright install chromium
npm run smoke
```

Build before running the smoke test. Set `CHROMIUM_PATH` to use an installed Chromium.

For GitHub Pages, select **GitHub Actions** under **Settings → Pages**. The workflow runs on pushes to `main` and supports manual deploys. Its configuration uses the public credential registry address from `.env.example`.

[Roles](docs/ROLES.md) · [Limitations](docs/LIMITATIONS.md) · [Decisions](docs/DECISIONS.md)
