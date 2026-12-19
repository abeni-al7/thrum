// Finds what moves to and fro in a steady rhythm: how often, how far and where.
//
// A frequency is reported when a small group of neighbouring cells moves at it far more than at the frequencies around it,
// and when the first and the second half of the film, looked at separately, agree: the same places, the same directions, and
// the wave still in step. Noise fails the first test, a bump or a passing shadow the second.

import { rms, type Motion } from './motion.ts'
import { level, makeGrid, spectrum, wave, type Grid, type Spectrum } from './waves.ts'

export interface Rhythm {
  /** In Hz, with the part of it that is uncertain (two standard errors). */
  frequency: number
  error: number
  /** For each channel the size in pixels and the moment of its wave, as a complex number. The wave is
   *  re * cos(2 pi f t) - im * sin(2 pi f t), with t from the first frame. */
  re: Float32Array
  im: Float32Array
  /** The size that noise alone would show at this frequency, for each channel. */
  noise: Float32Array
  /** Largest swing to one side in pixels: the one that the strongest fiftieth of the moving channels stay above. */
  size: number
  /** Cells that move clearly. */
  cells: number
  /** How far it stands out from the frequencies around it, where it is strongest. */
  strength: number
  /** How well both halves of the film agree, 0 to 1. */
  steady: number
  /** Reasons to doubt that this is a part that shakes. "light": the brightness there changes in step, as with a lamp, a
   *  display, or something that turns behind a window. "camera": the camera was moving to and fro at this rate as well. */
  doubts: ('light' | 'camera')[]
  /** Set if this belongs to a stronger one: two, three or more times as fast. `folded` if the true rate is too fast for the
   *  film and shows up at this one instead. */
  multiple?: { of: number; times: number; folded: boolean }
}

export interface Analysis {
  rhythms: Rhythm[]
  /** Candidates that stood out but did not last through the film. */
  fleeting: { frequency: number; steady: number }[]
  /** For drawing: how far every frequency stands out, where it is strongest. */
  strength: Float32Array
  width: number
  /** Frames for each second, seconds of film, and the fastest movement that can be seen without a doubt. */
  rate: number
  duration: number
  limit: number
}

/** A rhythm has to be seen this many times. */
const TIMES = 3
const STRENGTH = 6
const AGREE = 0.8
const MOST = 12
/** In pixels. Films are stored with loss, and what is left out and put back again around a moving part can look like a faint
 *  rhythm of its own. So nothing smaller than this is reported, and nothing a tenth as large as a movement in the same place. */
const FAINT = 0.02

/** `camera` is what `steady` found, if the film was steadied. */
export function analyse(m: Motion, camera?: Float64Array[]): Analysis {
  const frames = m.times.length
  const grid = makeGrid(m.times)
  const duration = m.times[frames - 1]! - m.times[0]! + grid.step
  const rate = 1 / grid.step
  const lines = m.values.map((v) => level(v, m.times, 0, grid))
  const spectra = lines.map((v) => spectrum(v, grid))
  // Two frequencies closer than this cannot be told apart.
  const apart = 2 / duration
  const floors = spectra.map((s) => background(s, grid, apart))
  const strength = new Float32Array(grid.count)
  const groups = neighbours(m)
  const first = Math.max(1, Math.ceil(TIMES / duration / grid.width))
  const last = Math.min(grid.count - 1, Math.floor((rate / 2) / grid.width))
  const own = new Float64Array(spectra.length)
  for (let j = first; j <= last; j++) {
    for (let c = 0; c < own.length; c++) own[c] = (spectra[c]!.re[j]! ** 2 + spectra[c]!.im[j]! ** 2) / floors[c]![j]!
    let best = 0
    for (const g of groups) {
      let sum = 0
      for (const c of g) sum += own[c]!
      best = Math.max(best, sum / g.length)
    }
    strength[j] = best
  }

  const peaks: number[] = []
  for (let j = first; j <= last; j++) if (strength[j]! > STRENGTH && strength[j]! >= (strength[j - 1] ?? 0) && strength[j]! > (j < last ? strength[j + 1]! : 0)) peaks.push(j)
  peaks.sort((a, b) => strength[b]! - strength[a]!)

  // Strongest first. Each one found is taken out of the lines before the next is judged, because the edges of a strong wave
  // look like weaker ones beside it.
  const left = lines.map((v) => v.slice())
  const rhythms: Rhythm[] = []
  const fleeting: Analysis['fleeting'] = []
  let half = halves(m, left)
  for (const j of peaks) {
    if (rhythms.length >= MOST) break
    const f = j * grid.width
    if ([...rhythms, ...fleeting].some((r) => Math.abs(r.frequency - f) < apart)) continue
    const powers = left.map((v, c) => {
      const [re, im] = wave(v, m.times, 0, grid, f)
      return (re * re + im * im) / floors[c]![j]!
    })
    if (!groups.some((g) => g.reduce((sum, c) => sum + powers[c]!, 0) / g.length > STRENGTH)) continue
    const moving = powers.flatMap((p, c) => (p > 4 ? [c] : []))
    const agree = compare(m, half, floors, moving, j, f)
    if (agree < AGREE) {
      fleeting.push({ frequency: f, steady: agree })
      continue
    }
    const r = measure(m, left, grid, floors, moving, j, f, strength[j]!, agree, duration)
    if (r.cells < 3) continue
    if (blinks(m, grid, r)) r.doubts.push('light')
    if (camera && swings(m, grid, camera, r.frequency)) r.doubts.push('camera')
    rhythms.push(r)
    const turn = Array.from(m.times, (t) => 2 * Math.PI * r.frequency * (t - grid.start))
    const [cos, sin] = [turn.map(Math.cos), turn.map(Math.sin)]
    left.forEach((line, c) => {
      for (let t = 0; t < line.length; t++) line[t]! -= r.re[c]! * cos[t]! - r.im[c]! * sin[t]!
    })
    half = halves(m, left)
  }
  // What fills more of the picture comes first.
  rhythms.sort((a, b) => b.strength * b.cells - a.strength * a.cells)
  name(rhythms, rate)
  const real = rhythms.filter((r, i) => r.multiple || !(r.size < FAINT || rhythms.some((s, k) => k < i && r.size < s.size / 10 && together(s, r))))
  for (const r of real) if (r.multiple) r.multiple.of = real.indexOf(rhythms[r.multiple.of]!)
  return { rhythms: real.filter((r) => r.multiple?.of !== -1), fleeting, strength, width: grid.width, rate, duration, limit: rate / 2 }
}

/** What a channel shows at each frequency when nothing special happens there: the middle of the powers around it. */
function background(s: Spectrum, grid: Grid, apart: number): Float32Array {
  const step = Math.max(1, Math.round(0.5 / (grid.size * grid.step) / grid.width) * 4)
  const reach = Math.max(8, Math.round((6 * apart) / grid.width / step))
  const coarse: number[] = []
  for (let j = 0; j < grid.count; j += step) coarse.push(s.re[j]! ** 2 + s.im[j]! ** 2)
  const middle = coarse.map((_, i) => {
    const near = coarse.slice(Math.max(1, i - reach), i + reach + 1).sort((a, b) => a - b)
    return (near[near.length >> 1] ?? 0) / Math.LN2 + 1e-9
  })
  return Float32Array.from({ length: grid.count }, (_, j) => {
    const at = j / step
    const i = Math.min(middle.length - 1, Math.floor(at))
    return middle[i]! + (middle[Math.min(middle.length - 1, i + 1)]! - middle[i]!) * (at - i)
  })
}

/** Groups of three by three cells, as lists of channels. */
function neighbours(m: Motion): number[][] {
  const { columns, rows } = m.cells
  const of = new Map<number, number[]>()
  m.channels.forEach((c, i) => of.set(c.cell, [...(of.get(c.cell) ?? []), i]))
  const groups: number[][] = []
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      const g: number[] = []
      for (let v = Math.max(0, y - 1); v <= Math.min(rows - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(columns - 1, x + 1); u++) g.push(...(of.get(v * columns + u) ?? []))
      if (g.length >= 6) groups.push(g)
    }
  return groups
}

interface Part {
  from: number
  grid: Grid
  lines: Float64Array[]
}

function halves(m: Motion, lines: Float64Array[]): Part[] {
  const middle = m.times.length >> 1
  return [
    [0, middle],
    [middle, m.times.length],
  ].map(([from, to]) => {
    const grid = makeGrid(m.times, from, to)
    return { from: from!, grid, lines: lines.map((v) => level(v.subarray(from, to), m.times.subarray(from, to), 0, grid)) }
  })
}

/** Do both halves of the film show the same movement? The answer does not depend on a small error of the frequency. */
function compare(m: Motion, [a, b]: Part[], floors: Float32Array[], moving: number[], j: number, f: number): number {
  let [re, im, one, two] = [0, 0, 0, 0]
  for (const c of moving) {
    const w = 1 / floors[c]![j]!
    const [p, q] = wave(a!.lines[c]!, m.times, a!.from, a!.grid, f)
    const [r, s] = wave(b!.lines[c]!, m.times, b!.from, b!.grid, f)
    re += w * (p * r + q * s)
    im += w * (q * r - p * s)
    one += w * (p * p + q * q)
    two += w * (r * r + s * s)
  }
  const alike = Math.hypot(re, im) / (Math.sqrt(one * two) || 1)
  // A movement that has died away to almost nothing in one half was not a rhythm of the film.
  const even = Math.sqrt(Math.min(one, two) / (Math.max(one, two) || 1))
  return alike * Math.min(1, even * 4)
}

function measure(m: Motion, lines: Float64Array[], grid: Grid, floors: Float32Array[], moving: number[], j: number, guess: number, strength: number, steady: number, duration: number): Rhythm {
  const { frequency, error } = sharpen(m, lines, grid, floors, moving, j, guess, duration)
  const n = lines.length
  const [re, im] = [new Float32Array(n), new Float32Array(n)]
  const noise = Float32Array.from(floors, (f) => Math.sqrt(f[j]!))
  lines.forEach((line, c) => ([re[c], im[c]] = wave(line, m.times, 0, grid, frequency)))
  const clear = moving.filter((c) => re[c]! ** 2 + im[c]! ** 2 > 9 * noise[c]! ** 2)
  const sizes = (clear.length ? clear : moving).map((c) => Math.hypot(re[c]!, im[c]!)).sort((a, b) => b - a)
  return { frequency, error, re, im, noise, size: sizes[Math.floor(sizes.length / 50)]!, cells: new Set(clear.map((c) => m.channels[c]!.cell)).size, strength, steady, doubts: [] }
}

/** The frequency at which all moving channels together are strongest, and how sure that is. */
function sharpen(m: Motion, lines: Float64Array[], grid: Grid, floors: Float32Array[], moving: number[], j: number, guess: number, duration: number) {
  const strongest = [...moving].sort((a, b) => score(b) - score(a)).slice(0, 200)
  function score(c: number) {
    const [a, b] = wave(lines[c]!, m.times, 0, grid, guess)
    return (a * a + b * b) / floors[c]![j]!
  }
  const total = (f: number) =>
    strongest.reduce((sum, c) => {
      const [a, b] = wave(lines[c]!, m.times, 0, grid, f)
      return sum + (a * a + b * b) / floors[c]![j]!
    }, 0)
  let [low, high] = [guess - grid.width, guess + grid.width]
  const golden = (Math.sqrt(5) - 1) / 2
  for (let i = 0; i < 18; i++) {
    const [a, b] = [high - golden * (high - low), low + golden * (high - low)]
    if (total(a) > total(b)) high = b
    else low = a
  }
  const frequency = (low + high) / 2
  // Two reasons to doubt it. Noise: neighbouring channels share their pixels, so they count as one in four. And wandering:
  // how far the wave is out of step in each quarter of the film, against a wave of exactly this frequency.
  const noise = Math.sqrt(6) / (Math.PI * duration * Math.sqrt(Math.max(1, total(frequency) / 4)))
  return { frequency, error: 2 * Math.hypot(noise, 0.005 / duration, wander(m, lines, grid, strongest, floors, j, frequency, duration)) }
}

function wander(m: Motion, lines: Float64Array[], grid: Grid, channels: number[], floors: Float32Array[], j: number, f: number, duration: number): number {
  const PARTS = 4
  if ((f * duration) / PARTS < 2) return 0
  const n = m.times.length
  const whole = channels.map((c) => wave(lines[c]!, m.times, 0, grid, f))
  const phases: number[] = []
  for (let k = 0; k < PARTS; k++) {
    const [from, to] = [Math.floor((k * n) / PARTS), Math.floor(((k + 1) * n) / PARTS)]
    let [re, im] = [0, 0]
    channels.forEach((c, i) => {
      let [a, b] = [0, 0]
      for (let t = from; t < to; t++) {
        const p = 2 * Math.PI * f * (m.times[t]! - grid.start)
        a += lines[c]![t]! * Math.cos(p)
        b -= lines[c]![t]! * Math.sin(p)
      }
      const [u, v] = whole[i]!
      re += (a * u + b * v) / floors[c]![j]!
      im += (b * u - a * v) / floors[c]![j]!
    })
    const p = Math.atan2(im, re)
    const before = phases.at(-1) ?? 0
    phases.push(p + 2 * Math.PI * Math.round((before - p) / (2 * Math.PI)))
  }
  // A straight line through the four phases would be a small error of the frequency itself.
  const x = phases.map((_, k) => k - (PARTS - 1) / 2)
  const slope = x.reduce((a, v, k) => a + v * phases[k]!, 0) / x.reduce((a, v) => a + v * v, 0)
  return Math.abs(slope) / ((2 * Math.PI * duration) / PARTS)
}

/** A swing this wide can be seen with the naked eye, and need not be doubted for a change of the light. It covers and
 *  uncovers what is behind it, which changes the light as well. */
const PLAIN = 8

/** Does the light change in step with the movement? Where a part only moves, its window moves along and stays as bright. */
function blinks(m: Motion, grid: Grid, r: Rhythm): boolean {
  if (r.size > PLAIN) return false
  const strong = [...r.re.keys()].filter((c) => Math.hypot(r.re[c]!, r.im[c]!) > Math.max(r.size / 4, 4 * r.noise[c]!))
  let count = 0
  for (const c of strong) {
    const line = level(m.light[c]!, m.times, 0, grid)
    const size = Math.hypot(...wave(line, m.times, 0, grid, r.frequency))
    // Standing clear of its own unrest, and more than the rounding of the film.
    const rest = Math.sqrt(Math.max(0, rms(line) ** 2 - size ** 2 / 2)) * Math.sqrt(8 / line.length)
    if (size > 0.4 && size > 4 * rest) count++
  }
  return count > strong.length / 2
}

function swings(m: Motion, grid: Grid, camera: Float64Array[], f: number): boolean {
  return [0, 3].some((k) => {
    const line = camera.map((p) => p[k]!)
    const at = (g: number) => Math.hypot(...wave(level(line, m.times, 0, grid), m.times, 0, grid, g))
    const d = 4 / (m.times.at(-1)! - m.times[0]!)
    const around = [-4, -3, -2, 2, 3, 4].map((i) => f + (i * d) / 2).filter((g) => g > d / 4).map(at).sort((a, b) => a - b)
    const own = at(f)
    return own > 0.05 && own > 2.5 * around[around.length >> 1]!
  })
}

/** Where a movement of f Hz shows up in a film of this many frames a second. */
export const fold = (f: number, rate: number): number => Math.abs(f - rate * Math.round(f / rate))

/** An overtone is made by the thing itself, so it has to be where the thing is. */
function together(base: Rhythm, r: Rhythm): boolean {
  let [both, all] = [0, 0]
  for (let c = 0; c < r.re.length; c++) {
    const size = Math.hypot(r.re[c]!, r.im[c]!)
    if (size < 3 * r.noise[c]! || size < r.size / 4) continue
    all++
    if (Math.hypot(base.re[c]!, base.im[c]!) > 3 * base.noise[c]!) both++
  }
  return both > all / 2
}

/** Marks those that are two, three or more times as fast as a stronger one: the same movement, which is not a plain swing. */
function name(rhythms: Rhythm[], rate: number): void {
  rhythms.forEach((r, i) => {
    for (let k = 0; k < i; k++) {
      const base = rhythms[k]!
      if (base.multiple) continue
      for (let times = 2; times <= 12; times++) {
        const f = times * base.frequency
        const doubt = Math.min(0.1, r.error + times * base.error)
        if (Math.abs(r.frequency - fold(f, rate)) > doubt) continue
        // A coincidence is likely if the doubt is wide. It is accepted there only for the plain multiples.
        const folded = f > rate / 2
        if (doubt > (folded ? 0.03 : 0.06) || !together(base, r)) continue
        r.multiple = { of: k, times, folded }
        return
      }
    }
  })
}

/** The same film would look the same at these true frequencies, up to `top` Hz. The first is the plain answer. */
export function couldBe(frequency: number, rate: number, top = 250): number[] {
  const all = [frequency]
  for (let k = 1; k * rate - frequency <= top; k++) all.push(k * rate - frequency, k * rate + frequency)
  return all.filter((f) => f <= top)
}

