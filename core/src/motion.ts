// What the tracker saw over the whole film, and how the camera itself moved.

import { median, type Cells, type Channel } from './track.ts'

/** The shift of every channel in every frame: values[channel][frame] in pixels of the picture that was measured. */
export interface Motion {
  width: number
  height: number
  cells: Cells
  channels: Channel[]
  /** When each frame was taken, in seconds. */
  times: Float64Array
  values: Float32Array[]
  /** The brightness of the cell of each channel in every frame, 0 to 255. Cells with two channels share one line. */
  light: Float32Array[]
}

/** A cell that did not look like itself in more frames than this is left out. */
const LOST = 0.1

/** Puts the frames together. Channels that were lost too often are dropped, short gaps are bridged. */
export function gather(size: { width: number; height: number }, cells: Cells, channels: Channel[], times: ArrayLike<number>, frames: Float32Array[], lights: Float32Array[]): Motion {
  const kept: Channel[] = []
  const values: Float32Array[] = []
  const light = new Map<number, Float32Array>()
  channels.forEach((channel, c) => {
    const line = Float32Array.from(frames, (f) => f[c]!)
    if (line.reduce((n, v) => n + (Number.isNaN(v) ? 1 : 0), 0) > LOST * line.length) return
    bridge(line)
    kept.push(channel)
    values.push(line)
    if (!light.has(channel.cell)) light.set(channel.cell, Float32Array.from(lights, (f) => f[channel.cell]!))
  })
  return { ...size, cells, channels: kept, times: Float64Array.from(times), values, light: kept.map((c) => light.get(c.cell)!) }
}

function bridge(line: Float32Array): void {
  let last = -1
  for (let i = 0; i <= line.length; i++) {
    if (i < line.length && Number.isNaN(line[i]!)) continue
    const [a, b] = [line[last] ?? line[i] ?? 0, line[i] ?? line[last] ?? 0]
    for (let j = last + 1; j < i; j++) line[j] = a + ((b - a) * (j - last)) / (i - last)
    last = i
  }
}

const PARTS = 8
/** How a camera that moves and turns a little shifts a flat scene, seen along one channel. */
function parts(m: Motion, { cell, dx, dy }: Channel): number[] {
  const x = (2 * m.cells.x[cell]! - m.width) / m.width
  const y = (2 * m.cells.y[cell]! - m.height) / m.width
  return [dx, dx * x, dx * y, dy, dy * x, dy * y, dx * x * x + dy * x * y, dx * x * y + dy * y * y]
}

export interface Steadied {
  motion: Motion
  /** How far the camera's own movement shifts the middle of the picture, in pixels (root of the mean square). */
  moved: number
  /** The eight numbers of each frame that describe the movement of the camera. */
  camera: Float64Array[]
  /** How much each channel counted as part of the still scene, 0 to 1. */
  still: Float32Array
}

/** Finds the part of the picture that moves as one piece, takes it for the still scene, and measures against it. */
export function steady(m: Motion): Steadied | undefined {
  const n = m.channels.length
  if (n < 3 * PARTS) return undefined
  const rows = m.channels.map((c) => parts(m, c))
  const frames = m.times.length
  // Work with the changes against the mean, or a slow drift of one corner would decide which parts are still.
  const still = new Float32Array(n).fill(1)
  let camera: Float64Array[] = []
  let left: Float32Array[] = m.values
  for (let round = 0; round < 8; round++) {
    const inverse = invert(normal(rows, still))
    if (!inverse) return undefined
    camera = Array.from({ length: frames }, () => new Float64Array(PARTS))
    for (let c = 0; c < n; c++) {
      const row = rows[c]!
      const line = m.values[c]!
      const pull = inverse.map((r) => still[c]! * r.reduce((a, v, k) => a + v * row[k]!, 0))
      for (let t = 0; t < frames; t++) for (let k = 0; k < PARTS; k++) camera[t]![k]! += pull[k]! * line[t]!
    }
    left = m.values.map((line, c) => {
      const row = rows[c]!
      return line.map((v, t) => {
        const p = camera[t]!
        for (let k = 0; k < PARTS; k++) v -= row[k]! * p[k]!
        return v
      })
    })
    const spread = left.map(rms)
    const usual = median(spread) || 1e-6
    spread.forEach((s, c) => (still[c] = 1 / (1 + (s / (1.5 * usual)) ** 2) ** 2))
  }
  const moved = Math.hypot(rms(camera.map((p) => p[0]!)), rms(camera.map((p) => p[3]!)))
  return { motion: { ...m, values: left }, moved, camera, still }
}

export function rms(line: ArrayLike<number>): number {
  let [sum, own] = [0, 0]
  for (let i = 0; i < line.length; i++) {
    sum += line[i]!
    own += line[i]! ** 2
  }
  return Math.sqrt(Math.max(0, own / line.length - (sum / line.length) ** 2))
}

function normal(rows: number[][], weight: Float32Array): number[][] {
  const a = Array.from({ length: PARTS }, () => new Array<number>(PARTS).fill(0))
  rows.forEach((row, c) => {
    for (let i = 0; i < PARTS; i++) for (let k = 0; k < PARTS; k++) a[i]![k]! += weight[c]! * row[i]! * row[k]!
  })
  return a
}

function invert(a: number[][]): number[][] | undefined {
  const n = a.length
  const m = a.map((row, i) => [...row, ...row.map((_, k) => (i === k ? 1 : 0))])
  for (let i = 0; i < n; i++) {
    let best = i
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[best]![i]!)) best = r
    if (Math.abs(m[best]![i]!) < 1e-6) return undefined
    ;[m[i], m[best]] = [m[best]!, m[i]!]
    const p = m[i]![i]!
    m[i] = m[i]!.map((v) => v / p)
    for (let r = 0; r < n; r++) {
      const f = m[r]![i]!
      if (r !== i && f) m[r] = m[r]!.map((v, k) => v - f * m[i]![k]!)
    }
  }
  return m.map((row) => row.slice(n))
}
