import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { assetsDir: 'bundle', target: 'es2022', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 120_000 },
});
