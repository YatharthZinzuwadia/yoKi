// Screenshot a lab bench in the cloud (system Chrome + SwiftShader, no GPU).
//   node tools/qa/lab-shot.mjs "lab=mo&clips=walk,idle&t=1.2" out-name
// Needs `yarn dev`. The PNG lands in tools/qa/out/<out-name>.png.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const OUT = process.env.OUT || fileURLToPath(new URL('./out/', import.meta.url))
mkdirSync(OUT, { recursive: true })
const [query = 'lab=mo', name = 'lab'] = process.argv.slice(2)
const W = Number(process.env.W || 1400), H = Number(process.env.H || 520)
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)))
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)))
await page.goto((process.env.URL || 'http://127.0.0.1:5173') + '/?' + query, { waitUntil: 'networkidle' })
// let the GLB + motion library load and a few frames run
await page.waitForTimeout(Number(process.env.SETTLE || 9000))
await page.screenshot({ path: `${OUT}${name}.png` })
console.log('shot', name, errors.length ? '\n' + errors.join('\n') : '')
await browser.close()
