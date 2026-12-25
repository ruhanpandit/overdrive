import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { assetsDir: 'bundle', target: 'es2022', chunkSizeWarningLimit: 1200 },
  // No live reload: saving a file, or the server restarting, must not throw away a race in progress.
  server: { hmr: false, ws: false },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 120_000 },
});
