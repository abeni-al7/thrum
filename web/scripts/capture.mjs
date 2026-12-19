// Takes pictures of every state for the design review: node scripts/capture.mjs [url]

import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5332'
const out = new URL('../.impeccable/review/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const errors = []
const wide = {}
const open = async (w, h, o = {}) => {
  const p = await browser.newPage({ viewport: { width: w, height: h }, ...o })
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', (e) => errors.push(String(e)))
  await p.goto(url)
  await p.getByRole('heading', { level: 1 }).waitFor()
  return p
}
const shot = async (p, name, full = false) => {
  await p.waitForTimeout(700)
  await p.screenshot({ path: `${out}${name}.png`, fullPage: full })
  wide[name] = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}
const use = async (p, title) => {
  await p.getByRole('button', { name: new RegExp(title) }).click()
  await p.locator('.result').waitFor({ timeout: 180_000 })
}

const d = await open(1440, 900)
await shot(d, 'desktop-start', true)
await d.getByRole('button', { name: /washing machine/ }).click()
await d.locator('.film canvas').waitFor()
await d.waitForTimeout(1500)
await shot(d, 'desktop-measuring')
await d.locator('.result').waitFor({ timeout: 180_000 })
await shot(d, 'desktop-machine')
await shot(d, 'desktop-machine-full', true)
console.log((await d.locator('.result').innerText()).replace(/\n+/g, ' | '))
await d.locator('.others button').nth(1).click()
await shot(d, 'desktop-second')
await d.getByRole('button', { name: /Open another film/ }).click()
await use(d, 'Springs on')
await shot(d, 'desktop-springs')
await d.getByLabel('Mark what moves').check()
await d.getByText('Choose another rate').click()
await shot(d, 'desktop-springs-marked', true)
console.log((await d.locator('.result').innerText()).replace(/\n+/g, ' | '))
await d.getByRole('button', { name: /Set a length/ }).click()
const box = await d.locator('.stage').boundingBox()
await d.mouse.click(box.x + 100, box.y + 100)
await d.mouse.click(box.x + 300, box.y + 120)
await shot(d, 'desktop-ruler')
await d.getByRole('button', { name: /^Open another film/ }).click()
await use(d, 'pendulum clock')
await shot(d, 'desktop-clock', true)
console.log((await d.locator('.result').innerText()).replace(/\n+/g, ' | '))
await d.getByRole('button', { name: /^Open another film/ }).click()
await d.locator('input[type=file]').setInputFiles({ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(4000, 'abc') })
await d.getByRole('alert').waitFor()
await shot(d, 'desktop-trouble')

const m = await open(390, 844, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
await shot(m, 'phone-start', true)
await use(m, 'washing machine')
await shot(m, 'phone-machine', true)
await m.locator('.others button').nth(2).tap()
await shot(m, 'phone-third')
console.log('wider than the screen:', JSON.stringify(wide))
console.log('errors:', errors)
await browser.close()
