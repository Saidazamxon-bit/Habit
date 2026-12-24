// Draws the app icons from one SVG. Needs Playwright: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = fileURLToPath(new URL('../frontend/public/app-icons/', import.meta.url));
const mark = (ring, check) => `
  <path d="M41.2 17.1A18.5 18.5 0 1 1 33.2 7.98" stroke="${ring}" stroke-width="5" stroke-linecap="round"/>
  <path d="m15.5 24.5 6.3 6.3L38.5 13" stroke="${check}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
/** scale = share of the canvas taken by the mark */
const svg = (scale, bg, ring, check) => {
  const box = 48 / scale;
  const o = (box - 48) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${-o} ${-o} ${box} ${box}" fill="none">
    ${bg ? `<rect x="${-o}" y="${-o}" width="${box}" height="${box}" fill="${bg}"/>` : ''}${mark(ring, check)}</svg>`;
};
const icons = [
  ['icon-192.png', 192, svg(0.62, '#080808', '#8955F6', '#fff')],
  ['icon-512.png', 512, svg(0.62, '#080808', '#8955F6', '#fff')],
  ['maskable-512.png', 512, svg(0.5, '#080808', '#8955F6', '#fff')],
  ['apple-touch-icon.png', 180, svg(0.62, '#080808', '#8955F6', '#fff')],
  ['badge-96.png', 96, svg(0.9, null, '#fff', '#fff')],
];
const browser = await chromium.launch();
for (const [name, size, markup] of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;height:100vh;background:transparent">${markup}</body>`);
  await page.screenshot({ path: out + name, omitBackground: true });
  await page.close();
}
await browser.close();
