// Renders the original FoundyCanvas mark to PNG app icons using Playwright's Chromium.
// Usage: npm run icons   (requires `npx playwright install chromium` once)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const mark = (radius) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="100%" height="100%">
  <rect width="32" height="32" rx="${radius}" fill="#EA580C"/>
  <path d="M9.5 21.5 L15.5 15.5 M15.5 15.5 L22 9.5 M15.5 15.5 L21.5 21.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <circle cx="9.5" cy="21.5" r="2.6" fill="#fff"/>
  <circle cx="21.5" cy="21.5" r="2.1" fill="#fff" opacity="0.7"/>
  <path d="M18.2 9.2 H22.4 V13.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;

// Maskable icons need the glyph inside the central 80% "safe zone" on a full-bleed background.
const maskable = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="100%" height="100%">
  <rect width="40" height="40" fill="#EA580C"/>
  <g transform="translate(4 4)">
    <path d="M9.5 21.5 L15.5 15.5 M15.5 15.5 L22 9.5 M15.5 15.5 L21.5 21.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <circle cx="9.5" cy="21.5" r="2.6" fill="#fff"/>
    <circle cx="21.5" cy="21.5" r="2.1" fill="#fff" opacity="0.7"/>
    <path d="M18.2 9.2 H22.4 V13.4" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  </g>
</svg>`;

const jobs = [
  { file: 'icon-192.png', size: 192, svg: mark(7) },
  { file: 'icon-512.png', size: 512, svg: mark(7) },
  { file: 'icon-maskable-512.png', size: 512, svg: maskable },
  { file: 'apple-touch-icon.png', size: 180, svg: maskable },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const job of jobs) {
  await page.setViewportSize({ width: job.size, height: job.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${job.svg}</body></html>`,
  );
  await page.screenshot({
    path: resolve(outDir, job.file),
    omitBackground: true,
    clip: { x: 0, y: 0, width: job.size, height: job.size },
  });
  console.log('wrote', job.file);
}
await browser.close();
