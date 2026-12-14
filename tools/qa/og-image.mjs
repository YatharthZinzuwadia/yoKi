// Renders the share-preview images (2026-12-14): public/og.png (1200×630, Open Graph / Twitter
// card) and public/apple-touch-icon.png (180×180), from the sigil in public/favicon.svg and the
// site's own fonts. Re-run after changing the sigil, wordmark or line:
//   node tools/qa/og-image.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
// the sigil without its rounded background tile, so it floats on the card
const sigil = readFileSync(root + 'public/favicon.svg', 'utf8').replace(/<rect[^>]*\/>/, '')
const font = (f) => 'file://' + root + 'node_modules/' + f

const card = `<!doctype html><html><head><style>
@font-face { font-family: F; src: url(${font('@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2')}); font-weight: 100 900; }
@font-face { font-family: F; font-style: italic; src: url(${font('@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2')}); font-weight: 100 900; }
@font-face { font-family: M; src: url(${font('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2')}); }
html, body { margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; color: #ede6d6;
  /* ink with one warm glow behind the sigil (eased radial falloff) */
  background: radial-gradient(520px 420px at 78% 52%, rgba(255, 207, 138, 0.10), rgba(255, 207, 138, 0.04) 45%, rgba(255, 207, 138, 0) 75%), #0a0a0c; }
body::after { content: ''; position: absolute; inset: 0; opacity: 0.07; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E"); }
.sig { position: absolute; right: 96px; top: 50%; width: 330px; transform: translateY(-50%); }
.sig svg { width: 100%; height: auto; display: block; }
.txt { position: absolute; left: 88px; top: 0; bottom: 0; display: grid; align-content: center; gap: 26px; }
h1 { margin: 0; font: 300 168px/0.86 F; letter-spacing: -0.025em; font-variation-settings: 'opsz' 144, 'SOFT' 100, 'WONK' 1; }
h1 em { font-style: italic; color: #ffcf8a; }
p { margin: 0; max-width: 14ch; text-wrap: balance; font: italic 340 40px/1.12 F; color: rgba(237, 230, 214, 0.86); }
small { font: 15px M; letter-spacing: 0.2em; color: #8e8b85; text-transform: lowercase; }
</style></head><body>
<div class="txt"><h1>yo<em>K</em>i</h1><p>A self made into a world.</p><small>a film you scroll through · 18+</small></div>
<div class="sig">${sigil}</div>
</body></html>`

const icon = `<!doctype html><html><body style="margin:0;width:180px;height:180px;background:#0a0a0c;display:grid;place-items:center">
<div style="width:132px">${sigil.replace('<svg ', '<svg style="width:100%;height:auto;display:block" ')}</div></body></html>`

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(card, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: root + 'public/og.png' })
await page.setViewportSize({ width: 180, height: 180 })
await page.setContent(icon, { waitUntil: 'load' })
await page.screenshot({ path: root + 'public/apple-touch-icon.png' })
await browser.close()
console.log('wrote public/og.png and public/apple-touch-icon.png')
