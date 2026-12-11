import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      // Unit tests see the deep reference modules (app/reference.ts), so their
      // rules, pages and presenter notes stay covered.
      env: { VITE_REFERENCE_SCREENS: 'true' },
    },
  }),
)
