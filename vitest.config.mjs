import { defineConfig } from 'vitest/config'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // Windows can reject termination of forked workers; threads avoid child-process shutdown.
    pool: 'threads',
    // Existing integration tests describe the free-first order; the fast-mode order has its own test.
    env: { SNAPCHEF_FAST_MODE: '0' },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
})
