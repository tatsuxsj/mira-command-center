#!/usr/bin/env node
/**
 * Drives the running dev server (http://localhost:5180) through the shell and Home flows,
 * saves screenshots to docs/screens/, reports console errors and frame timings.
 *
 *   node tools/verify.mjs            headless, screenshots + flow checks (software GL)
 *   node tools/verify.mjs --headed   opens a window; frame timings reflect the real GPU
 *   node tools/verify.mjs --perf     adds the transition frame-time sampling
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const headed = process.argv.includes('--headed')
const perf = process.argv.includes('--perf')
const url = process.env.HELM_URL ?? 'http://localhost:5180/'
const out = 'docs/screens'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  headless: !headed,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().split('\n')[0])
})
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))

const sleep = (ms) => page.waitForTimeout(ms)
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` })
const podClick = (name) => page.locator(`.pod[aria-label^="${name}"]`).click({ force: true })
const fps = (label, act) =>
  page.evaluate(
    ([label, act]) =>
      new Promise((resolve) => {
        const pod = (n) => [...document.querySelectorAll('.pod')].find((b) => b.getAttribute('aria-label').startsWith(n))
        const actions = {
          openHome: () => pod('Home').click(),
          openEnergy: () => pod('Energy').click(),
          switchNews: () => pod('News').click(),
          home: () => document.querySelector('.mark').click(),
          focusKitchen: () => document.querySelector('.room-label[data-room="main-kitchen"]')?.click(),
          photoreal: () => [...document.querySelectorAll('.seg button')].find((b) => b.textContent.includes('Photoreal'))?.click(),
          schematic: () => [...document.querySelectorAll('.seg button')].find((b) => b.textContent.includes('Schematic'))?.click(),
          none: () => {},
        }
        let n = 0
        let long = 0
        let worst = 0
        let last = performance.now()
        const t0 = last
        actions[act]()
        const f = () => {
          const now = performance.now()
          const d = now - last
          last = now
          n++
          if (d > 20) long++
          if (d > worst) worst = d
          if (now - t0 < 1600) requestAnimationFrame(f)
          else resolve({ label, fps: Math.round(n / 1.6), over20ms: long, worstMs: +worst.toFixed(1) })
        }
        requestAnimationFrame(f)
      }),
    [label, act],
  )

process.on('uncaughtException', async (e) => {
  console.log('FAILED:', e.message.split('\n')[0])
  console.log(errors.length ? `console errors:\n  ${errors.join('\n  ')}` : 'console errors: none')
  await page.screenshot({ path: `${out}/failure.png` }).catch(() => {})
  await browser.close()
  process.exit(1)
})
await page.goto(url, { waitUntil: 'networkidle' })
await sleep(1500)
const renderer = await page.evaluate(() => {
  const c = document.createElement('canvas')
  const gl = c.getContext('webgl2')
  const d = gl?.getExtension('WEBGL_debug_renderer_info')
  return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'none'
})
console.log('renderer:', renderer)

await shot('m4-landing')

// open Home
await podClick('Home')
await sleep(1700)
await shot('m4-home')
const labels = await page.locator('.room-label').evaluateAll((els) => els.filter((e) => parseFloat(e.style.opacity) > 0.5).length)
console.log('visible room labels:', labels)

// focus the kitchen from the model label
await page.locator('.room-label[data-room="main-kitchen"]').click({ force: true })
await sleep(1200)
await shot('m4-kitchen')
const side = await page.locator('.home-side .label').first().innerText()
console.log('side panel shows:', side)

// toggle the kitchen lights
const before = await page.locator('.home-side .switch').getAttribute('aria-pressed')
await page.locator('.home-side .switch').click()
await sleep(700)
const after = await page.locator('.home-side .switch').getAttribute('aria-pressed')
console.log('lights toggle:', before, '→', after, '| answer strip:', await page.locator('.answer').innerText().catch(() => ''))
await shot('m4-kitchen-toggled')

// replay to 07:30
await page.locator('.home-side .replay').evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  setter.call(el, '7.5')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await sleep(600)
console.log('replay chip:', await page.locator('.chip.live').innerText().catch(() => 'none'))
await shot('m4-replay-0730')
await page.locator('.chip.live').click()
await sleep(400)

// back to the whole house, then photoreal placeholder
await page.locator('.home-side .back').click()
await sleep(1200)
await page.locator('.seg button', { hasText: 'Photoreal' }).click()
await page.waitForFunction(() => !document.querySelector('.splat-placeholder') || /trained|loading/.test(document.body.innerText), null, { timeout: 20000 }).catch(() => {})
await sleep(2500)
const badge = await page.locator('.splat-badge').innerText().catch(() => 'no badge')
const placeholder = await page.locator('.splat-placeholder').innerText().catch(() => '')
const hotspots = await page.locator('.hotspot').evaluateAll((els) => els.filter((e) => parseFloat(e.style.opacity) > 0.5).length)
console.log('photoreal:', badge || placeholder, '| visible hotspots:', hotspots)
await shot('m5-photoreal')
if (hotspots > 0) {
  const first = page.locator('.hotspot.light').filter({ has: page.locator('i') }).first()
  const label0 = await first.getAttribute('aria-label')
  await first.click({ force: true })
  await sleep(600)
  console.log('hotspot click:', label0, '→', await first.getAttribute('aria-label'))
  await shot('m5-photoreal-hotspot')
}
await page.locator('.seg button', { hasText: 'Schematic' }).click()
await sleep(400)

// news from the server, vehicle from its adapter, Mira's status line
await page.locator('.mark').click()
await sleep(1500)
await podClick('News')
await sleep(1500)
console.log('news:', await page.locator('.ph-sub').first().innerText())
await shot('m6-news')
await podClick('Vehicle')
await sleep(1200)
console.log('vehicle:', await page.locator('.ph-sub').first().innerText())
await podClick('Mira')
await sleep(1200)
console.log('mira:', await page.locator('.ph-sub').first().innerText())
await page.locator('.askbar input').fill('How charged is the car?')
await page.keyboard.press('Enter')
await sleep(2500)
const lastMsg = await page.locator('.msg.mira').last().innerText().catch(() => '')
console.log('ask → vehicle:', await page.locator('.crumb').innerText(), '|', lastMsg.replace(/\n/g, ' ').slice(0, 120))
await podClick('Mira')
await sleep(800)
await shot('m6-mira-thread')

// alert pill → garage
await page.locator('.mark').click()
await sleep(1500)
await page.locator('.pill.amber').click()
await sleep(1700)
console.log('garage focused:', await page.locator('.room-label.sel').innerText().catch(() => 'none'))
await shot('m4-garage-alert')

if (perf) {
  await page.locator('.mark').click()
  await sleep(1600)
  const r = []
  r.push(await fps('idle', 'none'))
  r.push(await fps('open home', 'openHome'))
  await sleep(600)
  r.push(await fps('focus kitchen', 'focusKitchen'))
  await sleep(300)
  await page.locator('.home-side .back').click({ force: true }).catch(() => {})
  await sleep(300)
  r.push(await fps('home → photoreal', 'photoreal'))
  await sleep(2500)
  r.push(await fps('photoreal orbit (steady)', 'none'))
  r.push(await fps('photoreal → schematic', 'schematic'))
  await sleep(300)
  r.push(await fps('switch news', 'switchNews'))
  await sleep(300)
  r.push(await fps('home via mark', 'home'))
  console.table(r)
}

console.log(errors.length ? `console errors:\n  ${errors.join('\n  ')}` : 'console errors: none')
await browser.close()
