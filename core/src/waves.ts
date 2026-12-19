// From a line of shifts to its frequencies, at the true times of the frames.
//
// Phones do not take pictures at even steps. Treating them as even moves and blurs the result. So every frame is put on the
// nearest place of an even grid, and the little that is left over is made good inside the sum: a frame that was late by d
// turns the wave of frequency f by 2 pi f d, and that turn is written as a short power series. Each term is one fast
// transform, and as many terms are used as the worst frame needs.

export interface Grid {
  size: number
  /** Seconds from one place to the next. */
  step: number
  start: number
  /** Where each frame goes, and how late it is against that place, in seconds. */
  place: Int32Array
  late: Float64Array
  terms: number
  /** Window of each frame: less weight at both ends, so that a strong wave does not spill over its neighbours. */
  window: Float64Array
  /** Sum of the window, which turns sums into sizes. */
  total: number
  /** From one frequency to the next, in Hz. */
  width: number
  count: number
}

/** Seconds from one frame to the next. Files round each time, WebM to a whole millisecond, and 33 ms is not a thirtieth of a
 *  second. So the frames are counted, dropped ones too, and the length of the film is divided by the count. */
export function frameStep(times: Float64Array): number {
  const gaps = Float64Array.from({ length: times.length - 1 }, (_, i) => times[i + 1]! - times[i]!).sort()
  let step = gaps[gaps.length >> 1]!
  for (let round = 0; round < 3; round++) {
    let [n, sn, st, snn, snt] = [0, 0, 0, 0, 0]
    for (let i = 0; i < times.length; i++) {
      if (i) n += Math.max(1, Math.round((times[i]! - times[i - 1]!) / step))
      const t = times[i]! - times[0]!
      sn += n
      st += t
      snn += n * n
      snt += n * t
    }
    step = (times.length * snt - sn * st) / (times.length * snn - sn * sn)
  }
  return step
}

/** Frames from `from` up to `to`, of which the window covers all. */
export function makeGrid(times: Float64Array, from = 0, to = times.length, size?: number): Grid {
  const step = frameStep(times)
  const start = times[from]!
  const span = times[to - 1]! - start
  const place = new Int32Array(to - from)
  const late = new Float64Array(to - from)
  const window = new Float64Array(to - from)
  let worst = 0
  let total = 0
  for (let i = from; i < to; i++) {
    const t = times[i]! - start
    const p = Math.round(t / step)
    place[i - from] = p
    late[i - from] = t - p * step
    worst = Math.max(worst, Math.abs(late[i - from]!))
    window[i - from] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (t + step / 2)) / (span + step))
    total += window[i - from]!
  }
  size ??= 2 ** Math.ceil(Math.log2((span / step + 1) * 4))
  let terms = 1
  for (let error = (Math.PI * worst) / step, left = error; left > 1e-3 && terms < 12; terms++) left *= error / (terms + 1)
  return { size, step, start, place, late, terms, window, total, width: 1 / (size * step), count: (size >> 1) + 1 }
}

const tables = new Map<number, { cos: Float64Array; sin: Float64Array; flip: Uint32Array }>()
function table(n: number) {
  let t = tables.get(n)
  if (!t) {
    const bits = Math.log2(n)
    t = {
      cos: Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n)),
      sin: Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / n)),
      flip: Uint32Array.from({ length: n }, (_, i) => {
        let r = 0
        for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
        return r
      }),
    }
    tables.set(n, t)
  }
  return t
}

/** Fast Fourier transform in place. The length is a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  const { cos, sin, flip } = table(n)
  for (let i = 0; i < n; i++) {
    const j = flip[i]!
    if (j <= i) continue
    const a = re[i]!
    const b = im[i]!
    re[i] = re[j]!
    im[i] = im[j]!
    re[j] = a
    im[j] = b
  }
  for (let half = 1; half < n; half *= 2) {
    const jump = n / (2 * half)
    for (let i = 0; i < n; i += 2 * half)
      for (let k = 0; k < half; k++) {
        const c = cos[k * jump]!
        const s = sin[k * jump]!
        const p = i + k
        const q = p + half
        const x = re[q]! * c - im[q]! * s
        const y = re[q]! * s + im[q]! * c
        re[q] = re[p]! - x
        im[q] = im[p]! - y
        re[p]! += x
        im[p]! += y
      }
  }
}

/** A straight line through the values is taken away, with the weights of the window. */
export function level(line: ArrayLike<number>, times: Float64Array, from: number, grid: Grid): Float64Array {
  let [w, wt, wtt, wx, wxt] = [0, 0, 0, 0, 0]
  const n = grid.place.length
  for (let i = 0; i < n; i++) {
    const t = times[from + i]! - grid.start
    const q = grid.window[i]!
    w += q
    wt += q * t
    wtt += q * t * t
    wx += q * line[from + i]!
    wxt += q * t * line[from + i]!
  }
  const det = w * wtt - wt * wt
  const slope = det > 0 ? (w * wxt - wt * wx) / det : 0
  const base = (wx - slope * wt) / w
  return Float64Array.from({ length: n }, (_, i) => line[from + i]! - base - slope * (times[from + i]! - grid.start))
}

export interface Spectrum {
  re: Float32Array
  im: Float32Array
}

/** The size and place of every wave in the line: at each frequency, size * e^(i phase), with the first frame as zero. */
export function spectrum(values: Float64Array, grid: Grid, scratch = { re: new Float64Array(grid.size), im: new Float64Array(grid.size) }): Spectrum {
  const out = { re: new Float32Array(grid.count), im: new Float32Array(grid.count) }
  const { re, im } = scratch
  const scale = 2 / grid.total
  let power = 1
  for (let term = 0; term < grid.terms; term++) {
    if (term) power /= term
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < values.length; i++) re[grid.place[i]! % grid.size]! += values[i]! * grid.window[i]! * grid.late[i]! ** term
    fft(re, im)
    // Times (-2 pi i f)^term / term!
    for (let j = 0; j < grid.count; j++) {
      const s = scale * power * (2 * Math.PI * j * grid.width) ** term
      const [a, b] = [re[j]!, im[j]!]
      const turn = term % 4
      out.re[j]! += s * (turn === 0 ? a : turn === 1 ? b : turn === 2 ? -a : -b)
      out.im[j]! += s * (turn === 0 ? b : turn === 1 ? -a : turn === 2 ? -b : a)
    }
  }
  return out
}

/** One frequency only, exactly. */
export function wave(values: Float64Array, times: Float64Array, from: number, grid: Grid, f: number): [number, number] {
  let [a, b] = [0, 0]
  for (let i = 0; i < values.length; i++) {
    const p = 2 * Math.PI * f * (times[from + i]! - grid.start)
    const v = values[i]! * grid.window[i]!
    a += v * Math.cos(p)
    b -= v * Math.sin(p)
  }
  return [(2 * a) / grid.total, (2 * b) / grid.total]
}
