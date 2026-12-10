// Contact sheets on the real GPU: seek to scene-local times, save each frame, and tile them into
// one picture so a whole scene can be judged at a glance.
//   node tools/qa/sheet.mjs p1.cave:0,1,2.5 p1.frame:0,1      → out/sheet.png (and each frame)
//   node tools/qa/sheet.mjs p5.summit:0-9/0.75                → a range with a step
//   NAME=climb COLS=3 W=1600 H=900 node tools/qa/sheet.mjs …  → name, columns, frame size
//   PLAY=1 …   → arrive at each time by playing forward from 0.6 u earlier (triggers/physics fire)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const OUT = fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const W = Number(process.env.W || 1280), H = Number(process.env.H || 720)
const NAME = process.env.NAME || 'sheet', COLS = Number(process.env.COLS || 3), CELL = Number(process.env.CELL || 640)
const URL_ = (process.env.URL || 'http://localhost:5173') + '/?debug' + (process.env.Q ? `&q=${process.env.Q}` : '')

// same GPU flags as shots.mjs (Windows: D3D11 on the fast adapter)
const gpu = process.platform === 'linux' ? ['--use-angle=gl'] : ['--use-angle=d3d11', '--force_high_performance_gpu']
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', ...gpu, '--autoplay-policy=no-user-gesture-required', '--mute-audio'] })
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => (m.type() === 'error' || /THREE|shader/i.test(m.text())) && errors.push(`[${m.type()}] ${m.text().slice(0, 600)}`))
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message.slice(0, 600)}`))
const bail = async (why) => {
  console.log(why, '\n' + [...new Set(errors)].slice(0, 12).join('\n'))
  await page.screenshot({ path: `${OUT}${NAME}-fail.png` })
  await browser.close()
  process.exit(1)
}
const t0 = Date.now()
await page.goto(URL_, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__yoki?.ui.getState().ready, null, { timeout: 120000 }).catch(() => bail('never became ready'))
console.log('ready in', ((Date.now() - t0) / 1000).toFixed(1), 's')
// the loader takes the click only after the name has signed itself: retry until entered
for (let i = 0; i < 30; i++) {
  await page.mouse.click(W / 2, H / 2)
  await page.waitForTimeout(300)
  if (await page.evaluate(() => window.__yoki.ui.getState().entered)) break
}
await page.waitForFunction(() => window.__yoki?.film.intro >= 1, null, { timeout: 20000 })
await page.waitForTimeout(1200)
const ranges = await page.evaluate(() => window.__yoki.ranges)

const files = []
for (const arg of process.argv.slice(2)) {
  const [id, list] = arg.split(':')
  const r = ranges.find((x) => x.id === id)
  if (!r) { console.log('unknown scene', id); continue }
  // "a-b/step" expands to a run of times; otherwise a comma list
  const m = list.match(/^([\d.]+)-([\d.]+)\/([\d.]+)$/)
  const us = m ? Array.from({ length: Math.floor((+m[2] - +m[1]) / +m[3] + 1.001) }, (_, i) => +m[1] + i * +m[3]) : list.split(',').map(Number)
  for (const u of us) {
    if (process.env.PLAY) {
      await page.evaluate(async ([a, b]) => {
        window.__yoki.seek(a)
        await new Promise((f) => setTimeout(f, 250))
        for (let i = 1; i <= 24; i++) {
          window.__yoki.seek(a + ((b - a) * i) / 24)
          await new Promise((f) => setTimeout(f, 30))
        }
      }, [r.start + u - 0.45, r.start + u])
      await page.waitForTimeout(200)
    } else {
      await page.evaluate((t) => window.__yoki.seek(t), r.start + u)
      await page.waitForTimeout(Number(process.env.WAIT || 800))
    }
    const f = `${OUT}${NAME}-${String(files.length).padStart(2, '0')}.png`
    await page.screenshot({ path: f })
    files.push(f)
    console.log(String(files.length - 1).padStart(2, '0'), id, 'u', u.toFixed(2))
  }
}
await browser.close()
if (files.length) {
  const rows = Math.ceil(files.length / COLS)
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${OUT}${NAME}-%02d.png`, '-frames:v', '1', '-vf', `trim=end_frame=${files.length},scale=${CELL}:-1,tile=${COLS}x${rows}:padding=6`, `${OUT}${NAME}.png`])
}
if (errors.length) console.log('console:\n' + [...new Set(errors)].slice(0, 15).join('\n'))
