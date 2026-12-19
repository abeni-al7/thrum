// Records the demo video from a running site:
//   node scripts/record-demo.mjs [url] [out-dir]
// Writes a .webm; docs/media holds the mp4 and gif made from it with ffmpeg.

import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const url = (process.argv[2] ?? 'https://thrum-video.vercel.app').replace(/\/$/, '')
const out = process.argv[3] ?? 'demo-out'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: out, size: { width: 1280, height: 800 } } })
const p = await context.newPage()
const press = async (target) => {
  await target.hover()
  await pause(350)
  await target.click()
}
const button = (name) => p.getByRole('button', { name })
const begin = Date.now()
const waits = []
/** Notes when the measuring began and ended, so that this part can be shown faster. */
const done = async () => {
  const from = (Date.now() - begin) / 1000
  await p.locator('.result').waitFor({ timeout: 120_000 })
  waits.push([from, (Date.now() - begin) / 1000])
}

await p.goto(url)
await p.getByRole('heading', { level: 1 }).waitFor()
await pause(2400)

// The washing machine: the picture says 7.25, the sound says 22.8.
await press(button(/washing machine/))
await done()
await pause(5000)
await press(p.getByLabel('Mark what moves'))
await pause(2000)
await p.getByLabel('Mark what moves').uncheck()
await p.mouse.move(640, 620)
for (let i = 0; i < 5; i++) {
  await p.mouse.wheel(0, 90)
  await pause(120)
}
await pause(1600)
await press(p.locator('.others button').nth(1))
await pause(2600)

// The springs: where, how far, and in millimetres.
await press(button(/^Open another film/))
await pause(600)
await press(button(/Springs on/))
await done()
await pause(2500)
await press(p.getByLabel('Mark what moves'))
await pause(1800)
await press(p.getByText('The film itself'))
await pause(3000)
const box = await p.locator('.stage').boundingBox()
await p.mouse.click(box.x + box.width * 0.82, box.y + box.height * 0.47)
await pause(2600)

await context.close()
await browser.close()
writeFileSync(`${out}/waits.json`, JSON.stringify(waits))
