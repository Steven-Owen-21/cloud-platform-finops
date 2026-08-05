import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'tests/unit/**/*.test.{mjs,js}',
      'tests/properties/**/*.test.{mjs,js}'
    ],
    environment: 'node',
    globals: true
  }
});
