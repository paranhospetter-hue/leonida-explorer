import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/leonida-explorer/' : '/',
  build: { target: 'es2022' },
});
