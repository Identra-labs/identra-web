import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/identra-web/',
  build: { sourcemap: false, assetsInlineLimit: 0 },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      include: ['src/{merkle,verify,schema,xdr}.ts'],
      thresholds: { perFile: true, lines: 90, statements: 90, functions: 90, branches: 90 },
    },
  },
})
