import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: {
    include: ['apps/**/*.test.ts', 'packages/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['./tests/unit-setup.ts'],
  },
})
