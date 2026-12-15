// Screenshots of the moments the HUD audit cares about (chapter openings, sigils, the busiest
// beats), at several sizes, on the REAL canvas by default (GL=0 for the fast no-3D stand-in).
//   node tools/qa/hud-shots.mjs                 (needs `yarn dev`; URL=… to point elsewhere)
//   SIZES=1440x900,390x844 AT=0.6,1.5 node tools/qa/hud-shots.mjs
// Saves PNGs to OUT (default tools/qa/out/hud-shots/).
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = process.env.OUT || fileURLToPath(new URL('./out/hud-shots/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const URL_ = (process.env.URL || 'http://127.0.0.1:5173') + '/?debug&q=0' + (process.env.GL === '0' ? '&hud' : '')
const SIZES = (process.env.SIZES || '1440x900,627x531,390x844').split(',').map((s) => s.split('x').map(Number))
// film times (units): ch01 title, ch01 first line, ch01 sigil + teaser, ch04 sigil → title, ch05 sigil → title
const AT = (process.env.AT || '0.6,1.5,37.3,126.8,129.0,193.0,194.6').split(',').map(Number)

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
})
const [W0, H0] = SIZES[0]
const page = await browser.newPage({ viewport: { width: W0, height: H0 }, deviceScaleFactor: 1 })
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 1800000 })
await page.waitForTimeout(4000)
for (let i = 0; i < 40; i++) {
  await page.mouse.click(W0 / 2, H0 / 2)
  await page.waitForTimeout(700)
  if (await page.evaluate(() => window.__yoki.ui.getState().entered)) break
}
await page.waitForTimeout(6000)
// hide the QA readout so the pictures show what a visitor sees
await page.addStyleTag({ content: '.debug{display:none!important}' })
for (const [W, H] of SIZES) {
  await page.setViewportSize({ width: W, height: H })
  for (const t of AT) {
    await page.evaluate((t) => {
      window.__yoki.seek(t)
      // the visitor has been resting: the top bar is showing
      window.__yoki.film.lastInput = performance.now() - 10000
    }, t)
    // software GL needs a few seconds for the frame; plates also finish their letter-by-letter reveal
    await page.waitForTimeout(process.env.GL === '0' ? 2600 : 5000)
    await page.screenshot({ path: `${OUT}${W}x${H}-${t.toFixed(2)}.png` })
    console.log('saved', W, H, t)
  }
}
await browser.close()
