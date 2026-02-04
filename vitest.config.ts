import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.test.ts'],
    coverage: {
      enabled: false,
      provider: 'v8',
      include: ['src/**/*', 'runtime/**/*']
    }
  }
})
