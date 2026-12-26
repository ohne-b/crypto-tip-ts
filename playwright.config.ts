import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'test/browser',
  testMatch: '**/*.pw.ts',
  // Several suites exercise real SVG rendering, QR decoding and multiple tabs.
  workers: 2,
  timeout: 20000,
  use: { viewport: { width: 1280, height: 840 }, permissions: ['clipboard-read', 'clipboard-write'] },
});
