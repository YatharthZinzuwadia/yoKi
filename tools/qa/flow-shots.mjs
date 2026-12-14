// Cloud QA for the chapter ritual and the pages (2026-12-14): start screen, arrival plates,
// teaser, seam matte, a then/now ring, and every page (About, Contact, Finish, Settings, map).
//   node tools/qa/flow-shots.mjs            (needs `yarn dev`; URL=… to point elsewhere)
// Software GL (SwiftShader) is slow: frames take a few seconds to settle. Saves PNGs to OUT.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = process.env.OUT || fileURLToPath(new URL('./out/flow/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const URL_ = (process.env.URL || 'http://localhost:5173') + '/?debug&q=' + (process.env.Q ?? '0')
const W = Number(process.env.W || 1280), H = Number(process.env.H || 720)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(`[console] ${m.text().slice(0, 300)}`))
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 300)}`))
const want = (n) => !ONLY || ONLY.some((o) => n.includes(o))
const shot = async (name, wait = 0) => {
  if (wait) await page.waitForTimeout(wait)
  await page.screenshot({ path: `${OUT}${name}.png` })
  console.log('saved', name)
}

await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 600000 })
await page.waitForTimeout(3500)
if (want('00')) await shot('00-start-screen')
// a page over the start screen (before entering)
if (want('01')) {
  await page.click('.loader-doors button:nth-child(2)')
  await shot('01-settings-from-start', 2600)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1200)
}
for (let i = 0; i < 40; i++) {
  await page.mouse.click(W / 2, H / 2)
  await page.waitForTimeout(700)
  if (await page.evaluate(() => window.__yoki.ui.getState().entered)) break
}
await page.waitForTimeout(4200)
const seek = async (t, settle = 3000) => {
  await page.evaluate((t) => window.__yoki.seek(t), t)
  await page.waitForTimeout(settle)
}
const R = await page.evaluate(() => window.__yoki.ranges)
const start = (id) => R.find((r) => r.id === id).start

if (want('02')) await shot('02-ch1-arrival-plate', 800)
if (want('03')) {
  await seek(start('p2.paper') + 0.3, 4500)
  await shot('03-ch2-arrival-plate-ink')
}
if (want('04')) {
  await seek(start('p1.name') + 5.2, 3500)
  await shot('04-ch1-teaser')
}
if (want('05')) {
  // halfway into the seam's matte (scrubbed), then just across it (the reveal from the centre)
  await seek(start('p3.street') - 0.25, 3500)
  await shot('05-seam-matte-closing')
  await page.evaluate((t) => window.__yoki.seek(t), start('p3.street') + 0.05)
  // a nav seek counts as a jump (no reveal); scroll a hair forward to cross like a visitor
  await shot('05b-ch3-arrival', 3500)
}
if (want('06')) {
  const g = R.find((r) => r.id === 'p1.gallery')
  for (const u of [4.6, 5.4, 6.2, 7.0]) {
    await seek(g.start + u, 3000)
    const on = await page.evaluate(() => [...document.querySelectorAll('.memory-ring.is-on')].length)
    if (on) {
      await shot(`06-memory-ring-${u}`)
      await page.click('.memory-ring.is-on')
      await shot('07-memory-open', 2400)
      await page.click('.memory-switch button:nth-child(3)')
      await shot('07b-memory-now', 1600)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(1200)
      break
    }
  }
}
await seek(start('p2.court') + 1, 2500)
if (want('08')) {
  await page.mouse.move(W / 2, 30)
  await shot('08-chrome', 1200)
}
// the layered serif drawer (2026-12-14) and the bottom morphing nav's chapter preview
if (want('15')) {
  await page.mouse.move(W / 2, 30)
  await page.waitForTimeout(900)
  await page.click('#menu-button')
  await shot('15-menu-drawer', 1600)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(900)
}
if (want('16')) {
  await page.waitForTimeout(2200)
  const dot = page.locator('.navpill-phases li:nth-child(4) button')
  await dot.hover({ force: true })
  await shot('16-nav-preview', 900)
  await page.mouse.move(W / 2, H / 2)
}
const openPage = async (id, name, scrolls = []) => {
  await page.evaluate((id) => {
    location.hash = id
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, id)
  await shot(`${name}-a`, 2600)
  let k = 0
  for (const y of scrolls) {
    await page.evaluate((y) => {
      const s = document.querySelector('.sheet-scroll')
      s.scrollTo({ top: y * s.clientHeight, behavior: 'instant' })
    }, y)
    await shot(`${name}-${String.fromCharCode(98 + k++)}`, 1500)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1300)
}
if (want('09')) await openPage('about', '09-about', [0.9, 1.9, 2.8])
if (want('10')) await openPage('contact', '10-contact', [0.8])
if (want('11')) await openPage('settings', '11-settings', [1])
if (want('12')) await openPage('map', '12-map')
if (want('13')) await openPage('finish', '13-finish', [1, 2.2, 3.5])
if (want('14')) {
  // the real ending: reach the end of the take and let the finish open by itself
  await seek(R.at(-1).end - 0.6, 2500)
  await page.evaluate((t) => window.__yoki.seek(t), R.at(-1).end)
  await shot('14-ending-iris', 1400)
  await shot('14b-ending-photo', 4500)
}
console.log(errors.length ? errors.join('\n') : 'no errors')
await browser.close()
