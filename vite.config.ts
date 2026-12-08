import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/identra-web/',
  build: { sourcemap: false, assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
})
