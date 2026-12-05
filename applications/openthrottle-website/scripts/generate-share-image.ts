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
import { HERO_DIAL_LAYERS } from '../app/routing/home/data/hero-dial.ts';
import { getDialLabelPosition } from '../app/routing/home/utils/dial.ts';

const PROJECT_ROOT = new URL('../', import.meta.url);
const OUTPUT_URL = new URL('public/og-image.png', PROJECT_ROOT);
const STYLES_URL = new URL('app/styles.css', PROJECT_ROOT);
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

/**
 * @description The site's `--apex-*` colour tokens, read from `app/styles.css`
 * so the card's dial uses the page's palette.
 */
const loadApexTokens = async (): Promise<string> => {
  const css = await readFile(STYLES_URL, 'utf8');
  const tokens = css.match(/--apex-[a-z-]+:\s*[^;]+;/g) ?? [];

  return tokens.join(' ');
};

/** @description Writes one of the hero dial's layers as an inline style. */
const toInlineStyle = (layer: object): string => {
  return Object.entries(layer)
    .map(([key, value]) => {
      const property = key.replace(/[A-Z]/g, (letter) => {
        return `-${letter.toLowerCase()}`;
      });

      return `${property.startsWith('webkit') ? `-${property}` : property}:${String(value)}`;
    })
    .join(';');
};

const renderDialLayers = (): string => {
  return HERO_DIAL_LAYERS.map((layer) => {
    return `<div class="layer" style="${toInlineStyle(layer)}"></div>`;
  }).join('');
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

const renderCard = (fontFaces: string, apexTokens: string): string => {
  const { kicker, requirements, shareHeadline } = APEX_HERO;
  const { startDegrees } = HERO_DIAL;
  const { lap, speed, sweepDegrees } = HERO_RESTING_FRAME;

  return `<!doctype html><html><head><style>${fontFaces}
:root { ${apexTokens} --apex-sweep: ${sweepDegrees}deg; }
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
.dial { position: absolute; right: 95px; top: 140px; width: 350px; height: 350px; border-radius: 50%; transform: scale(1.2); }
.layer { position: absolute; border-radius: 50%; }
.needle { position: absolute; inset: 9%; transform: rotate(${startDegrees + sweepDegrees}deg); }
.knob { position: absolute; top: 0; left: 50%; margin: -3px 0 0 -7px; width: 14px; height: 14px; border-radius: 50%; background: #fff;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--apex-blue) 35%, transparent), 0 0 26px 7px color-mix(in srgb, var(--apex-blue) 90%, transparent); }
.label { position: absolute; transform: translate(-50%, -50%); font-family: 'Geist Mono'; font-size: 12.6px; color: color-mix(in srgb, var(--apex-paper) 60%, transparent); }
.unit { position: absolute; left: 50%; top: 86%; transform: translate(-50%, -50%); font-family: 'Geist Mono'; font-size: 14px; letter-spacing: 0.2em; color: var(--apex-blue-light); }
.readout { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-top: 25px; }
.speed { font-family: 'Archivo'; font-weight: 800; font-stretch: 118%; font-size: 70px; line-height: 0.9; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.loop { margin-top: 12px; font-family: 'Geist Mono'; font-size: 11.9px; letter-spacing: 0.16em; color: color-mix(in srgb, var(--apex-paper) 60%, transparent); }
.loop > span { color: var(--apex-paper); }
</style></head><body><div class="card">
<div class="brand">${renderMark()}<span>${BRAND_LOGO.first}<span class="accent">${BRAND_LOGO.second}</span></span><span class="badge">${kicker.badge}</span></div>
<h1><span>${shareHeadline.first}<span class="dot">.</span></span><span>${shareHeadline.second}<span class="dot">.</span></span></h1>
<div class="dial">${renderDialLayers()}<div class="needle"><span class="knob"></span></div>${renderDialLabels()}<span class="unit">${APEX_DIAL.unit}</span><div class="readout"><span class="speed">${speed}</span><div class="loop">${APEX_DIAL.loop} <span>${lap}</span></div></div></div>
<div class="meta">${requirements}</div>
</div></body></html>`;
};

const main = async (): Promise<void> => {
  const html = renderCard(await loadFontFaces(), await loadApexTokens());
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
