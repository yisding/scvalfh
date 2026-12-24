import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // The end-to-end test shells out to tsx scripts/refresh/fetch-data.ts against the offline fixtures.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
