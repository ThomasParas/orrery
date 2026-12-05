import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/orrery/',
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
