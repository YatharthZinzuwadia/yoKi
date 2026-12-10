// Cloud load check: opens the film on software GL, waits until it is ready, and prints console
// errors, failed requests and HTTP errors. Use it when a change might break loading.
//   node tools/qa/cloud-check.mjs [timeoutMs]   (needs `yarn dev` on :5173)
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 640, height: 360 } })
const errs = []
p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 400)))
p.on('requestfailed', (r) => errs.push('REQFAIL ' + r.url().slice(0, 200) + ' ' + (r.failure()?.errorText ?? '')))
p.on('response', (r) => r.status() >= 400 && errs.push('HTTP ' + r.status() + ' ' + r.url().slice(0, 200)))
p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message.slice(0, 400)))
await p.goto('http://127.0.0.1:5173/?debug&q=1')
const t0 = Date.now()
while (Date.now() - t0 < Number(process.argv[2] || 120000)) {
  const st = await p.evaluate(() => ({ ready: window.__yoki?.ui.getState().ready, prog: window.__yoki?.ui.getState().progress })).catch(() => ({}))
  if (st.ready) { console.log('READY in', (Date.now() - t0) / 1000); break }
  await p.waitForTimeout(3000)
}
console.log(errs.slice(0, 10).join('\n'))
await b.close()
