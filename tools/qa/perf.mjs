// Per-scene frame-time profiler: opens the film in Chromium, enters, then for every scene
// seeks to 25%, 50% and 75% of its length, lets it settle, and records rAF frame times.
//   yarn perf                         -> all scenes, auto tier (dev server on :5173)
//   Q=3 UNCAP=1 W=2560 H=1440 yarn perf   -> force tier 3, vsync off, 1440p
//   URL=http://localhost:4173 yarn perf   (built site via `yarn preview`)
// Writes tools/qa/out/perf-q<Q|auto>-<W>x<H>.json and prints a table (avg, p95, max ms per scene).
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const Q = process.env.Q
const URL_ = (process.env.URL || 'http://localhost:5173') + '/?debug' + (Q ? `&q=${Q}` : '')
const W = Number(process.env.W || 1920), H = Number(process.env.H || 1080)
// Frames sampled per seek point, and settle time after each seek (lets shaders/textures warm up).
const FRAMES = Number(process.env.FRAMES || 120)
const SETTLE = Number(process.env.SETTLE || 700)

// Same GPU flags as shots.mjs: ANGLE D3D11 + high-performance adapter on Windows, PRIME on Linux.
const isLinux = process.platform === 'linux'
const gpuArgs = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', isLinux ? '--use-angle=gl' : '--use-angle=d3d11']
if (!isLinux) gpuArgs.push('--force_high_performance_gpu')
// UNCAP=1 lifts vsync so frame times show real headroom instead of sitting at the monitor rate.
if (process.env.UNCAP) gpuArgs.push('--disable-gpu-vsync', '--disable-frame-rate-limit')
const gpuEnv = isLinux
  ? { __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia', __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' }
  : {}
// HEADED=1 opens a visible window (closer to a real tab; headless can skip compositor work).
const browser = await chromium.launch({
  headless: !process.env.HEADED,
  args: [...gpuArgs, '--autoplay-policy=no-user-gesture-required'],
  env: { ...process.env, ...gpuEnv },
})
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))

await page.goto(URL_, { waitUntil: 'domcontentloaded' })
const renderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2')
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
console.log('renderer:', renderer)
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 180000 })
await page.waitForTimeout(2000)
await page.mouse.click(W / 2, H / 2)
await page.waitForFunction(() => window.__yoki?.film.intro >= 1, null, { timeout: 15000 })
await page.waitForTimeout(1500)

const ranges = await page.evaluate(() => window.__yoki.ranges)
const ONLY = process.env.SCENES ? new Set(process.env.SCENES.split(',')) : null
const rows = []
for (const r of ranges) {
  if (ONLY && !ONLY.has(r.id)) continue
  const deltas = []
  let tier = null, dpr = null
  for (const f of [0.25, 0.5, 0.75]) {
    const t = r.start + (r.end - r.start) * f
    await page.evaluate((t) => window.__yoki.seek(t), t)
    await page.waitForTimeout(SETTLE)
    // Record FRAMES rAF-to-rAF intervals; also read the tier and DPR actually in use.
    const res = await page.evaluate(
      (n) =>
        new Promise((done) => {
          const d = []
          let last = performance.now()
          const step = (now) => {
            d.push(now - last)
            last = now
            if (d.length < n) requestAnimationFrame(step)
            else done({ d: d.slice(2), q: window.__yoki.ui.getState().quality })
          }
          requestAnimationFrame(step)
        }),
      FRAMES,
    )
    deltas.push(...res.d)
    tier = res.q
    dpr = await page.evaluate(() => document.querySelector('canvas')?.width / window.innerWidth)
  }
  deltas.sort((a, b) => a - b)
  const avg = deltas.reduce((a, b) => a + b, 0) / deltas.length
  const p95 = deltas[Math.floor(deltas.length * 0.95)]
  const max = deltas[deltas.length - 1]
  rows.push({ id: r.id, avg: +avg.toFixed(2), p95: +p95.toFixed(2), max: +max.toFixed(2), tier, dpr: +(dpr || 0).toFixed(2) })
  console.log(`${r.id.padEnd(16)} avg ${avg.toFixed(2).padStart(6)} ms  p95 ${p95.toFixed(2).padStart(6)}  max ${max.toFixed(1).padStart(6)}  q${tier} dpr ${(dpr || 0).toFixed(2)}`)
}
const name = `perf-q${Q ?? 'auto'}-${W}x${H}${process.env.UNCAP ? '-uncap' : ''}.json`
writeFileSync(OUT + name, JSON.stringify({ renderer, W, H, Q: Q ?? 'auto', uncap: !!process.env.UNCAP, rows, errors }, null, 2))
console.log('wrote', name)
if (errors.length) console.log('errors:\n' + [...new Set(errors)].slice(0, 20).join('\n'))
await browser.close()
