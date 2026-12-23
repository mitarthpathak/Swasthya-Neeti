import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{js,ts,tsx}'],
    testTimeout: 15_000,
    hookTimeout: 120_000, // The first run downloads MongoDB.
  },
});
