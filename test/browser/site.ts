import { resolve, sep } from 'node:path';
import type { Page } from '@playwright/test';
export const site = 'https://studio.test/tip-ts/';
export async function serve(page: Page) {
  const root = resolve('dist');
  // WebKit also intercepts local blob URLs with a catch-all route.
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url();
    if (!url.startsWith(site)) return route.abort();
    const file = resolve(root, new URL(url).pathname.slice('/tip-ts/'.length) || 'index.html');
    if (!file.startsWith(root + sep)) return route.abort();
    return route.fulfill({ path: file });
  });
}
