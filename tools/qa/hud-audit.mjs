// HUD AUDIT (2026-12-15): sweeps the WHOLE film at several screen sizes and reports every moment
// where two on-screen layers collide (text over text, text over the sigil, plate over chrome…) and
// every moment with too many things on screen at once. It measures the real DOM, so it catches
// what screenshots of a few hand-picked frames miss.
//   node tools/qa/hud-audit.mjs                 (needs `yarn dev`; URL=… to point elsewhere)
//   SIZES=1920x1080,390x844 STEP=0.05 node tools/qa/hud-audit.mjs
// Output: a summary per size on stdout, full JSON in tools/qa/out/hud-audit.json, and a PNG of the
// first frame of every collision interval (SHOTS=0 to skip) in tools/qa/out/hud-audit/.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = process.env.OUT || fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT + 'hud-audit', { recursive: true })
// `hud` = overlays on the film clock without the 3D canvas (fast; gl/HudClock.tsx). GL=1 for the real frame.
const URL_ = (process.env.URL || 'http://127.0.0.1:5173') + '/?debug&q=0' + (process.env.GL === '1' ? '' : '&hud')
// the sizes people actually open it at: big desktop, laptop, small laptop / split window, tablet, phone
const SIZES = (process.env.SIZES || '1920x1080,1440x900,1280x720,1024x768,800x600,627x531,390x844')
  .split(',')
  .map((s) => s.split('x').map(Number))
const STEP = Number(process.env.STEP || 0.1)
const SHOTS = process.env.SHOTS !== '0'
// gap (px) under which two layers count as touching: closer than this reads as one cramped clump
const PAD = Number(process.env.PAD || 8)
// more than this many independent text groups on screen at once (chrome excluded) = clutter
const MAX_GROUPS = Number(process.env.MAX_GROUPS || 2)

const hits = (a, b, pad) => a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
})
const [W0, H0] = SIZES[0]
const page = await browser.newPage({ viewport: { width: W0, height: H0 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 900000 })
await page.waitForTimeout(4000) // the sigil traces and the wordmark signs before the prompt shows

// ── the start screen first (the first thing anyone sees), at every size ──
const loaderReport = {}
for (const [W, H] of SIZES) {
  await page.setViewportSize({ width: W, height: H })
  await page.waitForTimeout(900)
  const items = await page.evaluate(() => {
    const GROUPS = { figure: ['.loader-sigil', '.loader-word'], prompt: ['.loader-prompt > *'], doors: ['.loader-doors button'], progress: ['.loader-progress'] }
    const out = []
    for (const [g, sels] of Object.entries(GROUPS))
      for (const sel of sels)
        document.querySelectorAll(sel).forEach((el, i) => {
          let a = 1
          for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
            const cs = getComputedStyle(e)
            if (cs.display === 'none' || cs.visibility === 'hidden') a = 0
            a *= Number(cs.opacity)
          }
          if (a < 0.06) return
          const b = el.getBoundingClientRect()
          if (!b.width || !b.height) return
          out.push({ g, sel, i, txt: (el.textContent || '').trim().slice(0, 40), x0: b.left, y0: b.top, x1: b.right, y1: b.bottom, spill: b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 })
        })
    return out
  })
  const probs = []
  for (let i = 0; i < items.length; i++) {
    if (items[i].spill) probs.push(`spill ${items[i].g}:${items[i].txt}`)
    for (let j = i + 1; j < items.length; j++)
      if (items[i].g !== items[j].g && hits(items[i], items[j], 12)) probs.push(`overlap ${items[i].g}:${items[i].txt} × ${items[j].g}:${items[j].txt}`)
  }
  loaderReport[`${W}x${H}`] = probs
  console.log(`start screen ${W}x${H}: ${probs.length ? probs.join(' | ') : 'clean'}`)
  if (SHOTS) await page.screenshot({ path: `${OUT}hud-audit/start-${W}x${H}.png` })
}
await page.setViewportSize({ width: W0, height: H0 })
await page.waitForTimeout(900)
// START_ONLY=1: just the start screen (a quick check after loader changes)
if (process.env.START_ONLY === '1') {
  await browser.close()
  process.exit(0)
}
for (let i = 0; i < 40; i++) {
  await page.mouse.click(W0 / 2, H0 / 2)
  await page.waitForTimeout(700)
  if (await page.evaluate(() => window.__yoki.ui.getState().entered)) break
}
await page.waitForTimeout(6000)

// Measurement mode: no CSS transitions or animations, so every class change shows its END state
// at once (we audit where things land, not the tween). A style tag, removed before screenshots.
const FREEZE = '*,*::before,*::after{transition:none!important;animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important}'

// Runs the film's clock to `t` and fires the DOM overlays' after-frame hooks enough times for
// their damped values (ruler fade, etc.) to settle, without waiting on the slow software GL.
const settle = (t) =>
  page.evaluate((t) => {
    const y = window.__yoki
    y.seek(t)
    const f = y.film
    // pretend the visitor has been resting (the chrome shows when idle) and the intro is done
    f.lastInput = performance.now() - 10000
    for (let i = 0; i < 60; i++) {
      f.target = t
      f.update(1 / 20)
      f.emitAfter()
    }
  }, t)

// Everything that can carry words or marks over the film, by group. Items in the same group
// are one composition (they may touch); items in different groups must not.
const measure = () =>
  page.evaluate(() => {
    const GROUPS = {
      chrome: ['.chrome-mark', '.menu-btn'],
      plate: ['.plate-ring', '.plate-eyebrow', '.plate-title', '.plate-sub', '.plate-hint'],
      teaser: ['.teaser'],
      statement: ['.statement'],
      annotation: ['.annotation .label', '.annotation .leader'],
      margin: ['.margin-note'],
      chart: ['.chart'],
      ruler: ['.age-ruler'],
      nav: ['.navpill-bar', '.navpill-body'],
      memory: ['.memory-ring'],
      sigil: ['.threshold-sigil', '.threshold-word'],
    }
    const W = innerWidth, H = innerHeight
    // a page (the Finish sheet opens itself at the film's end) covers the film: nothing to audit
    if (document.querySelector('.sheet')) return []
    // effective opacity: product up the tree; hidden / display:none = 0
    const alpha = (el) => {
      let a = 1
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e)
        if (cs.display === 'none' || cs.visibility === 'hidden') return 0
        a *= Number(cs.opacity)
        if (a < 0.01) return 0
      }
      return a
    }
    // the INK box: union of the element's text line boxes and its svg/img marks (an element's
    // own box is often much wider than what you see, e.g. a grid cell)
    const inkBox = (el) => {
      const rs = []
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.nodeValue.trim()) continue
        // text nobody sees: screen-reader-only labels, and swapped-out words (opacity 0, e.g. the
        // menu button's hidden "close")
        const host = n.parentElement
        if (host.closest('.sr-only') || alpha(host) < 0.06) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        for (const b of r.getClientRects()) if (b.width > 0 && b.height > 0) rs.push(b)
      }
      el.querySelectorAll('svg, img').forEach((s) => {
        const b = s.getBoundingClientRect()
        if (b.width > 0 && b.height > 0) rs.push(b)
      })
      if (el instanceof SVGElement || el.tagName === 'IMG' || !rs.length) {
        const b = el.getBoundingClientRect()
        if (b.width > 0 && b.height > 0 && !rs.length) rs.push(b)
      }
      if (!rs.length) return null
      const x0 = Math.min(...rs.map((r) => r.left)), y0 = Math.min(...rs.map((r) => r.top))
      const x1 = Math.max(...rs.map((r) => r.right)), y1 = Math.max(...rs.map((r) => r.bottom))
      return { x0, y0, x1, y1 }
    }
    const items = []
    for (const [g, sels] of Object.entries(GROUPS))
      for (const sel of sels)
        document.querySelectorAll(sel).forEach((el, i) => {
          const a = alpha(el)
          if (a < 0.06) return
          const b = inkBox(el)
          if (!b || b.x1 < 0 || b.y1 < 0 || b.x0 > W || b.y0 > H) return
          const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
          // off-screen spill: any part of the ink outside the viewport is clipped text
          const spill = b.x0 < -1 || b.y0 < -1 || b.x1 > W + 1 || b.y1 > H + 1
          items.push({ g, sel, i, a: +a.toFixed(2), txt, spill, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.round(v)])) })
        })
    return items
  })


const R = await page.evaluate(() => window.__yoki.ranges)
const TOTAL = R[R.length - 1].end
const sceneAt = (t) => R.find((r) => t >= r.start && t < r.end)?.id ?? 'end'
const report = {}

for (const [W, H] of SIZES) {
  // the previous size's sweep ended on the film's last frame, which opens the Finish page: shut
  // it (Esc) and go back to the start, or every later sample would be measured under that page
  await settle(0)
  for (let i = 0; i < 3 && (await page.evaluate(() => !!document.querySelector('.sheet'))); i++) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(1500)
  }
  await page.setViewportSize({ width: W, height: H })
  await page.waitForTimeout(1500) // the film re-sizes its scroll track on a 120 ms debounce
  await page.addStyleTag({ content: FREEZE }).then((h) => h.evaluate((n) => n.setAttribute('data-audit', '')))
  const issues = [] // { t, scene, kind, a, b }
  for (let t = 0; t <= TOTAL + 1e-6; t += STEP) {
    await settle(t)
    await page.waitForTimeout(40) // React commits the plate's chapter swap
    await settle(t)
    const items = await measure()
    const scene = sceneAt(t)
    for (let i = 0; i < items.length; i++) {
      if (items[i].spill) issues.push({ t, scene, kind: 'spill', a: items[i] })
      for (let j = i + 1; j < items.length; j++) {
        const A = items[i], B = items[j]
        if (A.g === B.g && A.g !== 'statement' && A.g !== 'margin' && A.g !== 'annotation') continue
        if (A.g === B.g && A.sel === B.sel && A.i === B.i) continue
        // the leader line belongs to its own label
        if (A.g === 'annotation' && B.g === 'annotation' && A.i === B.i) continue
        if (hits(A, B, PAD)) issues.push({ t, scene, kind: 'overlap', a: A, b: B })
      }
    }
    const groups = new Set(items.filter((x) => x.g !== 'chrome' && x.g !== 'nav').map((x) => x.g))
    if (groups.size > MAX_GROUPS) issues.push({ t, scene, kind: 'clutter', groups: [...groups] })
  }
  // fold consecutive samples of the same problem into one interval
  const key = (x) => x.kind + '|' + (x.kind === 'clutter' ? x.groups.join('+') : `${x.a.g}:${x.a.txt}|${x.b ? x.b.g + ':' + x.b.txt : ''}`)
  const runs = []
  for (const x of issues) {
    const k = key(x)
    const last = runs.findLast((r) => r.k === k)
    if (last && x.t - last.to <= STEP * 1.5) last.to = x.t
    else runs.push({ k, from: x.t, to: x.t, scene: x.scene, ex: x })
  }
  report[`${W}x${H}`] = runs.map(({ k, from, to, scene, ex }) => ({ k, from: +from.toFixed(2), to: +to.toFixed(2), scene, ex }))
  console.log(`\n=== ${W}x${H}: ${runs.length} problem intervals`)
  for (const r of runs) console.log(`  ${r.from.toFixed(2)}–${r.to.toFixed(2)} ${r.scene.padEnd(14)} ${r.k}`)
  // a picture of the first frame of each interval (transitions back on, given time to land)
  await page.evaluate(() => document.querySelectorAll('style[data-audit]').forEach((n) => n.remove()))
  if (SHOTS) {
    const seen = new Set()
    for (const r of runs) {
      const t = r.from
      const name = `${W}x${H}-${t.toFixed(2)}`
      if (seen.has(name)) continue
      seen.add(name)
      await settle(t)
      await page.waitForTimeout(2600)
      await settle(t)
      await page.screenshot({ path: `${OUT}hud-audit/${name}.png` })
    }
  }
}
writeFileSync(OUT + 'hud-audit.json', JSON.stringify({ step: STEP, pad: PAD, maxGroups: MAX_GROUPS, start: loaderReport, report, errors }, null, 1))
console.log('\nerrors:', errors.length ? errors : 'none')
await browser.close()
