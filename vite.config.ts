import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * GitHub Pages отдаёт проект по адресу https://<аккаунт>.github.io/two-minds/,
 * поэтому base обязан совпадать с именем репозитория.
 * Если репозиторий переименуют — правится только эта строка.
 */
export const REPO_BASE = '/two-minds/';

export default defineConfig({
  base: REPO_BASE,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/main.tsx'],
    },
  },
});
