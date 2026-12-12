import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'test/browser',
  testMatch: '**/*.pw.ts',
  timeout: 20000,
  use: { viewport: { width: 1280, height: 840 }, permissions: ['clipboard-read', 'clipboard-write'] },
});
