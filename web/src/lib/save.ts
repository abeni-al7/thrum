import type { Field, Motion } from '@thrum/core'
import { ink } from './ground.ts'
import type { Reading, View } from './types.ts'
import { rateOf, type Rate } from './words.ts'
import { Warp } from './warp.ts'

function download(data: Blob, name: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

const stem = (name: string) => name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'film'

/** A cell of a table. One that a spreadsheet would take for a formula gets a mark in front, as file names come from outside. */
const cell = (v: string | number) => {
  const s = String(v)
  const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function table(reading: Reading, view: View, picked: ReadonlyMap<number, number>, perMm: number | undefined): string {
  const head = ['times a second', 'plus or minus', 'told by', 'shown in the film', 'size in pixels', ...(perMm ? ['size in mm'] : []), 'cells', 'belongs to', 'doubts']
  const rows = view.analysis.rhythms.map((r, i) => {
    const rate: Rate = rateOf(r, view.sound[i], picked.get(i))
    const of = r.multiple && view.analysis.rhythms[r.multiple.of]!
    return [rate.frequency.toFixed(4), r.error.toFixed(4), rate.by, r.frequency.toFixed(4), r.size.toFixed(4), ...(perMm ? [(r.size / perMm).toFixed(5)] : []), r.cells, of ? `${r.multiple!.times} times ${of.frequency.toFixed(4)}${r.multiple!.folded ? ', folded' : ''}` : '', r.doubts.join(' ')]
  })
  return [['film', reading.name], ['seconds', `${reading.from.toFixed(2)} to ${reading.to.toFixed(2)}`], ['pictures a second', view.analysis.rate.toFixed(3)], [], head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

export const saveTable = (reading: Reading, text: string): void => download(new Blob(['\uFEFF', text], { type: 'text/csv' }), `${stem(reading.name)}-rhythms.csv`)

/** The enlarged loop as a film of its own: four swings, with the enlargement written on it. */
export async function saveLoop(reading: Reading, motion: Motion, field: Field, enlarge: number, caption: string): Promise<void> {
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, WebMOutputFormat, getFirstEncodableVideoCodec } = await import('mediabunny')
  const s = Math.min(1, 960 / Math.max(reading.picture.width, reading.picture.height))
  const [w, h] = [2 * Math.round((reading.picture.width * s) / 2), 2 * Math.round((reading.picture.height * s) / 2)]
  const codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8', 'av1'], { width: w, height: h })
  if (!codec) throw new Error('This browser cannot make films. The table can still be saved.')
  const mp4 = codec === 'avc' || codec === 'av1'
  const sheet = new OffscreenCanvas(w, h)
  const warp = new Warp(sheet, motion.cells, [motion.width, motion.height])
  warp.picture(reading.picture)
  warp.field(field, enlarge)
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  const output = new Output({ format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(), target: new BufferTarget() })
  const source = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH })
  output.addVideoTrack(source, { frameRate: 30 })
  await output.start()
  const ONE = 42
  for (let i = 0; i < ONE * 4; i++) {
    warp.draw((2 * Math.PI * i) / ONE)
    ctx.drawImage(sheet, 0, 0)
    ctx.font = `600 ${Math.round(h / 24)}px "Host Grotesk Variable", sans-serif`
    const box = ctx.measureText(caption).width + h / 20
    ctx.fillStyle = ink()
    ctx.fillRect(0, h - h / 12, box, h / 12)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.fillText(caption, h / 40, h - h / 24)
    await source.add(i / 30, 1 / 30)
  }
  await output.finalize()
  download(new Blob([output.target.buffer!], { type: mp4 ? 'video/mp4' : 'video/webm' }), `${stem(reading.name)}-enlarged.${mp4 ? 'mp4' : 'webm'}`)
}
