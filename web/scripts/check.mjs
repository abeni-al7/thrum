// Goes through the whole thing in a real browser: node scripts/check.mjs [url]
// The films are drawn here, so the right answers are known.

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5332'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, acceptDownloads: true })
const errors = []
const outside = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
page.on('request', (r) => !r.url().startsWith(url) && !/^(blob|data):/.test(r.url()) && outside.push(r.url()))
let failed = 0
const is = (ok, what) => {
  console.log(ok ? 'ok   ' : 'WRONG', what)
  if (!ok) failed++
}
const number = async () => +(await page.locator('.number').innerText()).replace(/\s/g, '')
const done = () => page.locator('.result').waitFor({ timeout: 240_000 })
const again = () => page.getByRole('button', { name: 'Open another film', exact: true }).click()

// Draws a film of a board with marks on it, and a wall behind. `move` gives the shift of the board in pixels.
const film = (o) =>
  page.evaluate(async ({ f, size, shake, seconds, rate, still }) => {
    const c = new OffscreenCanvas(640, 360)
    const g = c.getContext('2d')
    let s = 7
    const roll = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
    const marks = (n, x, y, w, h) => Array.from({ length: n }, () => [x + roll() * w, y + roll() * h, 4 + roll() * 14, roll() * 360])
    const [wall, board] = [marks(400, -20, -20, 680, 400), marks(60, 250, 110, 130, 130)]
    const encoded = []
    let config
    const enc = new VideoEncoder({ output: (chunk, meta) => { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); encoded.push({ b, t: chunk.timestamp, key: chunk.type === 'key' }); config ??= meta?.decoderConfig }, error: (e) => { throw e } })
    enc.configure({ codec: 'vp8', width: 640, height: 360, bitrate: 6e6, framerate: rate })
    for (let i = 0; i < seconds * rate; i++) {
      const t = i / rate
      const [cx, cy] = [shake * Math.sin(5.1 * t) + shake * Math.sin(1.7 * t), shake * Math.cos(3.3 * t)]
      g.setTransform(1, 0, 0, 1, cx, cy)
      g.fillStyle = '#8a8f88'
      g.fillRect(-30, -30, 700, 420)
      for (const [x, y, r, h] of wall) { g.fillStyle = `hsl(${h} 30% ${35 + (h % 40)}%)`; g.fillRect(x, y, r, r) }
      const d = still ? 0 : size * Math.sin(2 * Math.PI * f * t)
      g.setTransform(1, 0, 0, 1, cx + d, cy)
      g.fillStyle = '#ddd'
      g.fillRect(240, 100, 160, 160)
      for (const [x, y, r, h] of board) { g.fillStyle = `hsl(${h} 60% 30%)`; g.beginPath(); g.arc(x, y, r / 2, 0, 7); g.fill() }
      const frame = new VideoFrame(c, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / rate) })
      enc.encode(frame, { keyFrame: i % 60 === 0 })
      frame.close()
      if (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 20))
    }
    await enc.flush()
    // The smallest WebM that holds them: a header, one track, one cluster for each key frame.
    const num = (v, n) => Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** (n - 1 - i)) & 255)
    const id = (h) => h.match(/../g).map((x) => parseInt(x, 16))
    const el = (h, body) => { const len = body.reduce((a, p) => a + p.length, 0); return [Uint8Array.from([...id(h), 0x01, ...num(len, 7)]), ...body] }
    const u = (h, v, n = 4) => el(h, [Uint8Array.from(num(v, n))])
    const str = (h, v) => el(h, [new TextEncoder().encode(v)])
    const flat = (...a) => a.flat()
    const head = el('1a45dfa3', flat(u('4286', 1, 1), u('42f7', 1, 1), u('42f2', 4, 1), u('42f3', 8, 1), str('4282', 'webm'), u('4287', 2, 1), u('4285', 2, 1)))
    const float = new Uint8Array(8); new DataView(float.buffer).setFloat64(0, seconds * 1000)
    const info = el('1549a966', flat(u('2ad7b1', 1000000), el('4489', [float]), str('4d80', 'check'), str('5741', 'check')))
    const tracks = el('1654ae6b', el('ae', flat(u('d7', 1, 1), u('73c5', 1, 1), u('83', 1, 1), str('86', 'V_VP8'), el('e0', flat(u('b0', 640, 2), u('ba', 360, 2))))))
    const clusters = []
    for (const e of encoded) {
      if (e.key) clusters.push({ t: Math.round(e.t / 1000), parts: [] })
      const k = clusters.at(-1)
      k.parts.push(...el('a3', [Uint8Array.from([0x81, ...num(Math.round(e.t / 1000) - k.t, 2), e.key ? 0x80 : 0]), e.b]))
    }
    const segment = el('18538067', flat(info, tracks, ...clusters.map((k) => el('1f43b675', flat(u('e7', k.t), k.parts)))))
    const data = new Uint8Array(await new Blob([...head, ...segment]).arrayBuffer())
    let text = ''
    for (let i = 0; i < data.length; i += 8192) text += String.fromCharCode(...data.subarray(i, i + 8192))
    return btoa(text)
  }, o)
const give = async (o, name) => page.locator('input[type=file]').setInputFiles({ name, mimeType: 'video/webm', buffer: Buffer.from(await film(o), 'base64') })

await page.goto(url)
await page.getByRole('heading', { level: 1 }).waitFor()

await give({ f: 6.37, size: 0.15, shake: 0, seconds: 8, rate: 30 }, 'small shake.webm')
await done()
is(Math.abs((await number()) - 6.37) < 0.02, `a shake of 0.15 pixels at 6.37 a second: ${await number()}`)
const said = +(await page.locator('.told .far strong').innerText()).split(' ')[0]
is(Math.abs(said - 0.15) < 0.03, `its size is ${said} pixels`)
is((await page.locator('.others').count()) === 0, `and nothing else is found ${(await page.locator('.others').allInnerTexts()).join(' ').replace(/\n/g, ' ')}`)
is(!(await page.getByLabel(/movement of the camera/).isChecked()), 'the camera is known to stand still')

await again()
await give({ f: 4.1, size: 0.4, shake: 2, seconds: 8, rate: 30 }, 'held in hand.webm')
await done()
is(await page.getByLabel(/movement of the camera/).isChecked(), 'a trembling camera is noticed')
is(Math.abs((await number()) - 4.1) < 0.03, `and taken out: ${await number()}`)

await again()
await give({ f: 5, size: 0, shake: 0, seconds: 6, rate: 30, still: true }, 'nothing.webm')
await done()
is(await page.getByRole('heading', { name: /Nothing in this film shakes/ }).isVisible(), 'a film of nothing is called a film of nothing')

await again()
await page.getByRole('button', { name: /washing machine/ }).click()
await done()
is(Math.abs((await number()) - 22.7) < 0.2, `the washing machine by its sound: ${await number()}`)
is(/seems to show 7\.2/.test(await page.locator('.notes').innerText()), 'and what the picture shows is told as well')
const pixel = () => page.evaluate(() => { const c = document.querySelector('.stage canvas'); const o = document.createElement('canvas'); o.width = 64; o.height = 36; const g = o.getContext('2d'); g.drawImage(c, 0, 0, 64, 36); return [...g.getImageData(0, 0, 64, 36).data] })
const apart = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0)
const one = await pixel()
await page.waitForTimeout(500)
is(apart(one, await pixel()) > 50, 'the enlarged picture moves')
await page.getByRole('button', { name: 'Stop' }).click()
await page.waitForTimeout(100)
const two = await pixel()
await page.waitForTimeout(400)
is(apart(two, await pixel()) === 0, 'and stands still when stopped')
await page.getByRole('button', { name: 'Play' }).click()
await page.getByText('The film itself').click()
await page.waitForTimeout(1200)
is(apart(two, await pixel()) > 200, 'the film itself plays')
await page.getByText('One swing, slowly').click()
await page.getByRole('application').focus()
await page.keyboard.press('ArrowRight')
is(/each side|nothing moves/.test(await page.locator('.spot').innerText()), 'a place can be chosen with the keyboard')
await page.getByRole('button', { name: /Set a length/ }).click()
const box = await page.locator('.stage').boundingBox()
await page.mouse.click(box.x + 100, box.y + 100)
await page.mouse.click(box.x + 300, box.y + 100)
await page.getByLabel('Length in millimetres').fill('600')
await page.getByRole('button', { name: 'Use it' }).click()
is(/mm/.test(await page.locator('.told .far strong').innerText()), `in millimetres: ${await page.locator('.told .far strong').innerText()}`)
await page.getByRole('button', { name: /Set the length again/ }).click()
await page.keyboard.press('ArrowRight')
await page.keyboard.press('Enter')
for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight')
await page.keyboard.press('Enter')
is(await page.getByLabel('Length in millimetres').isVisible(), 'a length can be set with the keyboard')
await page.getByRole('button', { name: 'Cancel' }).click()
for (const [button, ending] of [[/Save the numbers/, 'csv'], [/Save the enlarged loop/, 'webm|mp4']]) {
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), page.getByRole('button', { name: button }).click()])
  const { statSync } = await import('node:fs')
  is(new RegExp(`\\.(${ending})$`).test(d.suggestedFilename()) && statSync(await d.path()).size > 200, `saved ${d.suggestedFilename()}, ${statSync(await d.path()).size} bytes`)
}

await again()
await page.locator('input[type=file]').setInputFiles({ name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a film at all') })
is(/not a film/.test(await page.getByRole('alert').innerText()), 'another file is refused with a reason')

await page.setViewportSize({ width: 320, height: 640 })
is((await page.evaluate(() => document.documentElement.scrollWidth)) <= 320, 'nothing is wider than a small phone')
is(errors.length === 0, `no errors in the console ${errors.slice(0, 3).join(' / ')}`)
is(outside.length === 0, `nothing was asked of any other server ${outside.slice(0, 3)}`)
await browser.close()
console.log(failed ? `${failed} checks failed` : 'All checks passed.')
process.exit(failed ? 1 : 0)
