import { chromium } from '@playwright/test';
import { serve, site } from './site.ts';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  });
  await serve(page);
  await page.goto(site);
  await page.locator('tip-ts .face').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const shelf = document.querySelector('.library .samples').getBoundingClientRect();
    return [...document.querySelectorAll('.library .thumb img')].every((img) => {
      const box = img.getBoundingClientRect();
      return box.bottom <= shelf.top || box.top >= shelf.bottom || (img.complete && img.naturalWidth > 0);
    });
  });
  await page.screenshot({
    path: '.github/assets/editor.png',
    animations: 'disabled',
    omitBackground: true,
    style: 'body { background: transparent } .app { border-radius: 16px }',
  });
} finally {
  await browser.close();
}
