import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    browserName: 'chromium',
    baseURL: 'http://localhost:4173/identra-web/',
    viewport: { width: 320, height: 780 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npm exec -- vite preview --host localhost --port 4173 --strictPort',
    url: 'http://localhost:4173/identra-web/',
  },
})
