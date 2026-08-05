import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['**/*.test.{mjs,js}'],
    environment: 'node',
    globals: true,
    testTimeout: 30000,
  },
});
