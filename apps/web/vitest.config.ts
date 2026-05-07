import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    setupFiles: ['./__tests__/multi-tenant/setup.ts'],
    server: {
      deps: {
        inline: ['next-auth'],
      },
    },
  },
});
