import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Tests share one in-memory Mongo and one Express app; running files in
    // parallel would have them clearing each other's collections.
    fileParallelism: false,
    // The first run boots a real mongod binary, which is not instant.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    setupFiles: ['tests/setup.ts'],
    // Starts a single mongod for the whole run; per-file instances are slow
    // enough to exceed the hook timeout.
    globalSetup: ['tests/global-setup.ts'],
  },
});
