/**
 * @description Rasterises the Apex share card to `public/og-image.png`, the
 * 1200×630 image every page's og:image and twitter:image point at.
 *
 * The card is drawn from the landing page's own sources — the gauge mark, the
 * hero copy and the dial's scale — so it never drifts from the page by hand.
 * Headless Chromium draws it, as the marketing card pipeline does
 * (docs/marketing/assets/README.md § Rasterising), with Archivo, Geist and
 * Geist Mono embedded from @fontsource-variable so the result does not depend
 * on the fonts installed on the machine.
 *
 * Run `pnpm nx run openthrottle-website:generate-share-image` after changing
 * the hero, then commit the PNG.
 */
import { readFile, writeFile } from 'node:fs/promises';

import { chromium } from 'playwright';

import {
  BRAND_MARK_PATHS,
  BRAND_MARK_VIEW_BOX,
} from '../app/global/data/brand-mark.ts';
import { BRAND_LOGO } from '../app/global/data/copy.ts';
import {
  HERO_DIAL,
  HERO_RESTING_FRAME,
} from '../app/routing/home/config/hero-motion.ts';
import { APEX_DIAL, APEX_HERO } from '../app/routing/home/data/copy.ts';
import { getDialLabelPosition } from '../app/routing/home/utils/dial.ts';

const PROJECT_ROOT = new URL('../', import.meta.url);
const OUTPUT_URL = new URL('public/og-image.png', PROJECT_ROOT);
const WIDTH = 1200;
const HEIGHT = 630;

const FONTS = [
  {
    family: 'Archivo',
    file: '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2',
    stretch: '62% 125%',
  },
  {
    family: 'Geist',
    file: '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2',
    stretch: 'normal',
  },
  {
    family: 'Geist Mono',
    file: '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2',
    stretch: 'normal',
  },
] as const;

const loadFontFaces = async (): Promise<string> => {
  const faces = FONTS.map(async (font) => {
    const url = new URL(`node_modules/${font.file}`, PROJECT_ROOT);
    const data = await readFile(url);

    return `@font-face { font-family: '${font.family}'; font-weight: 100 900; font-stretch: ${font.stretch}; src: url(data:font/woff2;base64,${data.toString('base64')}) format('woff2'); }`;
  });

  return (await Promise.all(faces)).join('\n');
};

const renderMark = (): string => {
  const paths = BRAND_MARK_PATHS.map((d) => {
    return `<path d="${d}"/>`;
  }).join('');

  return `<svg class="mark" viewBox="${BRAND_MARK_VIEW_BOX}" fill="currentColor">${paths}</svg>`;
};

const renderDialLabels = (): string => {
  const { labels } = HERO_DIAL;

  return labels
    .map((label, index) => {
      const { left, top } = getDialLabelPosition(index, labels.length);

      return `<span class="label" style="left:${left};top:${top}">${label}</span>`;
    })
    .join('');
};

const renderCard = (fontFaces: string): string => {
  const { kicker, requirements, shareHeadline: headline } = APEX_HERO;
  const { arcDegrees: arcEnd, startDegrees } = HERO_DIAL;
  const { speed, sweepDegrees } = HERO_RESTING_FRAME;

  return `<!doctype html><html><head><style>${fontFaces}
html, body { margin: 0; padding: 0; background: #0b0d11; }
.card { position: relative; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; box-sizing: border-box; padding: 64px 72px; color: #f3f0ea; font-family: 'Geist', sans-serif;
  background: radial-gradient(60% 75% at 80% 45%, rgba(0,136,255,0.30), transparent 65%), linear-gradient(170deg, #161922 0%, #0b0d11 60%); }
.brand { display: flex; align-items: center; gap: 12px; font-size: 30px; font-weight: 700; letter-spacing: -0.03em; }
.mark { height: 1.05em; color: #0088ff; }
.accent { color: #0088ff; }
.badge { margin-left: 6px; font-family: 'Archivo'; font-weight: 800; font-stretch: 118%; font-size: 17px; letter-spacing: 0.16em; padding: 6px 10px 5px 13px; border: 1px solid rgba(0,136,255,0.7); border-radius: 8px; background: rgba(0,136,255,0.14); color: #cfe7ff; }
h1 { position: absolute; left: 72px; top: 50%; transform: translateY(-50%); width: 600px; margin: 0; font-family: 'Archivo'; font-weight: 800; font-stretch: 118%; letter-spacing: -0.035em; font-size: 62px; line-height: 1.02; }
h1 > span { display: block; text-wrap: balance; }
.dot { color: #0088ff; }
.meta { position: absolute; left: 72px; bottom: 60px; font-family: 'Geist Mono'; font-size: 18px; color: rgba(243,240,234,0.58); }
.dial { position: absolute; right: 70px; top: 135px; width: 360px; height: 360px; border-radius: 50%; }
.face { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(closest-side, rgba(11,13,17,0.92) 70%, rgba(11,13,17,0.7) 100%); box-shadow: 0 0 90px rgba(0,136,255,0.25); }
.arc { position: absolute; inset: 5%; border-radius: 50%; -webkit-mask: radial-gradient(closest-side, transparent 92%, #000 93%);
  background: conic-gradient(from ${startDegrees}deg, #0057b8 0deg, #0088ff ${sweepDegrees * 0.6}deg, #7cc2ff ${sweepDegrees}deg, rgba(243,240,234,0.12) ${sweepDegrees}deg ${arcEnd}deg, transparent ${arcEnd}deg); }
.ticks { position: absolute; inset: 0; border-radius: 50%; background: repeating-conic-gradient(from ${startDegrees}deg, rgba(243,240,234,0.5) 0deg 0.7deg, transparent 0.7deg 6deg);
  mask: radial-gradient(closest-side, transparent 90.5%, #000 91%, #000 97%, transparent 97.5%), conic-gradient(from ${startDegrees}deg, #000 0deg ${arcEnd + 1}deg, transparent ${arcEnd + 1}deg); mask-composite: intersect; }
.label { position: absolute; transform: translate(-50%, -50%); font-family: 'Geist Mono'; font-size: 14px; color: rgba(243,240,234,0.6); }
.speed { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -55%); font-family: 'Archivo'; font-weight: 800; font-stretch: 118%; font-size: 84px; letter-spacing: -0.04em; }
.unit { position: absolute; left: 50%; top: 68%; transform: translate(-50%, -50%); font-family: 'Geist Mono'; font-size: 15px; letter-spacing: 0.22em; color: #5cb3ff; }
</style></head><body><div class="card">
<div class="brand">${renderMark()}<span>${BRAND_LOGO.first}<span class="accent">${BRAND_LOGO.second}</span></span><span class="badge">${kicker.badge}</span></div>
<h1><span>${headline.first}<span class="dot">.</span></span><span>${headline.second}<span class="dot">.</span></span></h1>
<div class="dial"><div class="face"></div><div class="ticks"></div><div class="arc"></div>${renderDialLabels()}<span class="speed">${speed}</span><span class="unit">${APEX_DIAL.unit}</span></div>
<div class="meta">${requirements}</div>
</div></body></html>`;
};

const main = async (): Promise<void> => {
  const html = renderCard(await loadFontFaces());
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage({
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      viewport: { height: HEIGHT, width: WIDTH },
    });

    await page.setContent(html);
    // Fonts load lazily on first use: ask for every face before drawing.
    await page.evaluate(async () => {
      await Promise.all([
        document.fonts.load(`800 70px Archivo`),
        document.fonts.load(`700 30px Geist`),
        document.fonts.load(`400 18px 'Geist Mono'`),
      ]);
      await document.fonts.ready;
    });

    const png = await page.screenshot({
      clip: { height: HEIGHT, width: WIDTH, x: 0, y: 0 },
      type: 'png',
    });

    await writeFile(OUTPUT_URL, png);
    console.log(`Share image (${WIDTH}×${HEIGHT}): ${OUTPUT_URL.pathname}`);
  } finally {
    await browser.close();
  }
};

await main();
