// Cloud QA (no GPU): system Chrome + SwiftShader software GL. Seeks the film and saves frames.
//   node tools/qa/cloud-shots.mjs 12.5 40 61.2      → film times
//   node tools/qa/cloud-shots.mjs p2.court:0.5,3     → scene-local times (units) in one scene
// Needs `yarn dev` (or URL=…). Software GL is slow: each frame waits a few seconds to settle.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = process.env.OUT || fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const URL_ = (process.env.URL || 'http://localhost:5173') + '/?debug&q=' + (process.env.Q ?? '1')
const W = Number(process.env.W || 960), H = Number(process.env.H || 540)
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => (m.type() === 'error') && errors.push(`[console] ${m.text().slice(0, 300)}`))
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 300)}`))
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 600000 })
// the loader only listens after its intro: retry the click until the film is entered
for (let i = 0; i < 40; i++) {
  await page.mouse.click(W / 2, H / 2)
  await page.waitForTimeout(700)
  if (await page.evaluate(() => window.__yoki.ui.getState().entered)) break
}
await page.waitForTimeout(3000)
const ranges = await page.evaluate(() => window.__yoki.ranges ?? null)
const settle = Number(process.env.SETTLE || 2500)
for (const arg of process.argv.slice(2)) {
  let times = []
  if (arg.includes(':')) {
    const [id, list] = arg.split(':')
    const r = ranges?.find((x) => x.id === id)
    if (!r) { console.log('unknown scene', id); continue }
    times = list.split(',').map((u) => [r.start + Number(u), `${id}@${u}`])
  } else times = [[Number(arg), `t${Number(arg).toFixed(2)}`]]
  for (const [t, name] of times) {
    await page.evaluate((t) => window.__yoki.seek(t), t)
    await page.waitForTimeout(settle)
    await page.screenshot({ path: `${OUT}${name}.png` })
    console.log('shot', name)
  }
}
if (errors.length) console.log(errors.slice(0, 20).join('\n'))
await browser.close()
