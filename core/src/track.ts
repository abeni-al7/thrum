// Follows every part of a picture from frame to frame, to a small fraction of a pixel.
//
// The first frame is divided into cells. For each cell the question is always the same: by how much do I have to move the
// first frame so that it looks like this one here? Near the answer the difference between the two is the slope of the picture
// times the shift, so the shift comes out of one weighted sum (Lucas and Kanade). As the question is always about the first
// frame, the weights are the same for all frames and errors do not add up over time.
//
// Where a cell shows only a straight edge, a shift along the edge cannot be seen. Such a cell tells one direction only.

import { half, soften, type Grey } from './grey.ts'

export interface TrackerOptions {
  /** From one cell to the next, in pixels. */
  step?: number
  /** Only these rows of cells, from the first up to the second, so that several workers can share one film. */
  rows?: [number, number]
}

/** What one cell can tell: the shift along one direction. A cell with corners gives two of these, at right angles. */
export interface Channel {
  cell: number
  dx: number
  dy: number
  /** How steep the picture is in this direction. The error of a shift is the noise of the picture divided by this. */
  grip: number
}

export interface Cells {
  columns: number
  rows: number
  step: number
  /** Middle of each cell in pixels. */
  x: Float32Array
  y: Float32Array
}

const RADIUS = 11
const SIDE = 2 * RADIUS + 1
const AREA = SIDE * SIDE
const WEIGHT = Float32Array.from({ length: AREA }, (_, i) => Math.exp(-(((i % SIDE) - RADIUS) ** 2 + (Math.floor(i / SIDE) - RADIUS) ** 2) / (2 * 5.5 ** 2)))
const TOTAL = WEIGHT.reduce((a, v) => a + v)
/** Less grip than this is nothing but noise. */
const GRIP = 60
/** Smaller than this, against the better direction, is an edge. */
const EDGE = 0.04

interface Fit {
  x: number
  y: number
  /** How much the window looks like the first frame there: 1 is the same. */
  like: number
  /** Mean brightness of the window. */
  light: number
}

const GOOD = 0.9
const FAIR = 0.6
const better = (a: Fit, b: Fit): Fit => (b.like > a.like ? b : a)
export const median = (v: ArrayLike<number>): number => Float64Array.from(v).sort()[v.length >> 1]!

interface Level {
  ref: Grey
  /** For each cell the sums that give the shift: two weights for each pixel of the window. */
  fx: Float32Array
  fy: Float32Array
  /** The window of the first frame without its mean, and how much it varies. */
  base: Float32Array
  power: Float32Array
  use: Uint8Array
}

export class Tracker {
  readonly cells: Cells
  readonly channels: Channel[] = []
  readonly #levels: Level[] = []
  readonly #shift: Float32Array
  /** The cells this one looks after, from the first up to the second. */
  readonly #share: [number, number]
  /** Cells that show an edge only, with the direction they can tell. */
  readonly #edges = new Map<number, Channel>()
  /** Where most of the picture was in the last frame. */
  #common = { x: 0, y: 0 }
  readonly #window = new Float32Array(AREA)

  constructor(first: Grey, { step = 16, rows: share }: TrackerOptions = {}) {
    const [columns, rows] = [Math.floor((first.width - 2 * RADIUS - 2) / step) + 1, Math.floor((first.height - 2 * RADIUS - 2) / step) + 1]
    const [left, top] = [(first.width - 1 - (columns - 1) * step) / 2, (first.height - 1 - (rows - 1) * step) / 2]
    const n = columns * rows
    this.#share = share ? [share[0] * columns, Math.min(rows, share[1]) * columns] : [0, n]
    this.cells = { columns, rows, step, x: Float32Array.from({ length: n }, (_, i) => Math.round(left + (i % columns) * step)), y: Float32Array.from({ length: n }, (_, i) => Math.round(top + Math.floor(i / columns) * step)) }
    this.#shift = new Float32Array(n * 2)
    this.light = new Float32Array(n)
    let ref = soften(first)
    for (let k = 0; k < 4 && Math.min(ref.width, ref.height) > SIDE + 8; k++) {
      this.#levels.push(this.#prepare(ref, 2 ** k, k === 0))
      ref = half(soften(ref))
    }
  }

  #prepare(ref: Grey, scale: number, finest: boolean): Level {
    const { width: w, height: h, data } = ref
    const n = this.cells.x.length
    const [fx, fy, base] = [new Float32Array(n * AREA), new Float32Array(n * AREA), new Float32Array(n * AREA)]
    const [power, use] = [new Float32Array(n), new Uint8Array(n)]
    const [t, gx, gy] = [new Float64Array(AREA), new Float64Array(AREA), new Float64Array(AREA)]
    for (let c = this.#share[0]; c < this.#share[1]; c++) {
      const [cx, cy] = [Math.round(this.cells.x[c]! / scale), Math.round(this.cells.y[c]! / scale)]
      for (let i = 0; i < AREA; i++) {
        const x = Math.min(w - 2, Math.max(1, cx + (i % SIDE) - RADIUS))
        const y = Math.min(h - 2, Math.max(1, cy + Math.floor(i / SIDE) - RADIUS))
        const p = y * w + x
        t[i] = data[p]!
        gx[i] = (data[p + 1]! - data[p - 1]!) / 2
        gy[i] = (data[p + w]! - data[p - w]!) / 2
      }
      // A lamp that flickers or a camera that adapts must not look like a shift. So whatever a change of brightness or of
      // contrast could explain is taken out of the slopes first.
      let [sw, st, stt] = [0, 0, 0]
      for (let i = 0; i < AREA; i++) {
        const v = WEIGHT[i]!
        sw += v
        st += v * t[i]!
        stt += v * t[i]! ** 2
      }
      const mean = st / sw
      const spread = stt - st * mean
      for (const g of [gx, gy]) {
        let [sg, sgt] = [0, 0]
        for (let i = 0; i < AREA; i++) {
          sg += WEIGHT[i]! * g[i]!
          sgt += WEIGHT[i]! * g[i]! * (t[i]! - mean)
        }
        for (let i = 0; i < AREA; i++) g[i]! -= sg / sw + (spread > 1e-6 ? (sgt / spread) * (t[i]! - mean) : 0)
      }
      let [xx, xy, yy] = [0, 0, 0]
      for (let i = 0; i < AREA; i++) {
        xx += WEIGHT[i]! * gx[i]! ** 2
        xy += WEIGHT[i]! * gx[i]! * gy[i]!
        yy += WEIGHT[i]! * gy[i]! ** 2
      }
      const middle = (xx + yy) / 2
      const apart = Math.hypot((xx - yy) / 2, xy)
      const [l1, l2] = [middle + apart, Math.max(0, middle - apart)]
      const angle = 0.5 * Math.atan2(2 * xy, xx - yy)
      const [ex, ey] = [Math.cos(angle), Math.sin(angle)]
      power[c] = spread / sw
      if (l1 < GRIP) continue
      const both = l2 >= GRIP && l2 > EDGE * l1
      use[c] = 1
      for (let i = 0; i < AREA; i++) {
        const along = (gx[i]! * ex + gy[i]! * ey) / l1
        const across = both ? (-gx[i]! * ey + gy[i]! * ex) / l2 : 0
        const v = WEIGHT[i]!
        fx[c * AREA + i] = v * (along * ex - across * ey)
        fy[c * AREA + i] = v * (along * ey + across * ex)
        base[c * AREA + i] = t[i]! - mean
      }
      if (finest) {
        this.channels.push({ cell: c, dx: ex, dy: ey, grip: Math.sqrt(l1) })
        if (!both) this.#edges.set(c, this.channels.at(-1)!)
        if (both) this.channels.push({ cell: c, dx: -ey, dy: ex, grip: Math.sqrt(l2) })
      }
    }
    return { ref, fx, fy, base, power, use }
  }

  /** Brightness of each cell in the last frame, where the cell had gone to. A light that blinks shows up here. */
  readonly light: Float32Array

  /** The shift of each channel in this frame, in pixels. NaN where the cell does not look like itself any more. */
  next(frame: Grey): Float32Array {
    const pyramid: Grey[] = [soften(frame)]
    for (let k = 1; k < this.#levels.length; k++) pyramid.push(half(soften(pyramid[k - 1]!)))
    const n = this.cells.x.length
    const { use } = this.#levels[0]!
    const fits = Array.from({ length: n }, (_, c) => {
      if (!use[c]) return undefined
      // The last frame is a good first guess. Only if it does not fit is it worth looking further away.
      const [x, y] = [this.#shift[c * 2]!, this.#shift[c * 2 + 1]!]
      const near = this.#settle(0, pyramid[0]!, c, x, y, 6)
      return near.like > GOOD ? near : better(better(near, this.#search(pyramid, c, x, y)), this.#search(pyramid, c, 0, 0))
    })
    // After a jolt many cells find their place and some do not. What most of them did is a good guess for the rest, and for
    // those which show an edge and cannot see how far they went along it.
    // Along an edge a cell cannot tell where it is, so there it goes with the others.
    const sure = fits.filter((f) => f && f.like > GOOD) as Fit[]
    const some = (this.#share[1] - this.#share[0]) / 10
    const common = sure.length > some ? { x: median(sure.map((f) => f.x)), y: median(sure.map((f) => f.y)) } : { x: 0, y: 0 }
    if (sure.length > some) {
      const { x, y } = common
      const far = Math.hypot(x - this.#common.x, y - this.#common.y) > 1.5
      fits.forEach((f, c) => f && (f.like <= GOOD || (far && f.like < 0.995)) && (fits[c] = better(f, this.#settle(0, pyramid[0]!, c, x, y, 12))))
    }
    this.#common = common
    fits.forEach((f, c) => {
      if (!f || f.like <= FAIR) return
      this.light[c] = f.light
      const edge = this.#edges.get(c)
      const along = edge ? edge.dx * (common.y - f.y) - edge.dy * (common.x - f.x) : 0
      this.#shift[c * 2] = f.x - (edge ? edge.dy * along : 0)
      this.#shift[c * 2 + 1] = f.y + (edge ? edge.dx * along : 0)
    })
    return Float32Array.from(this.channels, ({ cell, dx, dy }) => {
      const f = fits[cell]!
      return f.like > FAIR ? f.x * dx + f.y * dy : NaN
    })
  }

  /** From the smallest picture to the full one. */
  #search(pyramid: Grey[], c: number, x: number, y: number): Fit {
    for (let k = this.#levels.length - 1; k > 0; k--) {
      if (!this.#levels[k]!.use[c]) continue
      const s = 2 ** k
      const at = this.#settle(k, pyramid[k]!, c, x / s, y / s, 12)
      ;[x, y] = [at.x * s, at.y * s]
    }
    return this.#settle(0, pyramid[0]!, c, x, y, 12)
  }

  /** Cuts the window out of a picture at a place between the pixels. False if it is not in the picture at all. */
  #cut(g: Grey, px: number, py: number): boolean {
    const { width: w, height: h, data } = g
    const win = this.#window
    const ix = Math.floor(px)
    const iy = Math.floor(py)
    if (!(ix >= -RADIUS && iy >= -RADIUS && ix + SIDE < w + RADIUS && iy + SIDE < h + RADIUS)) return false
    const ax = px - ix
    const ay = py - iy
    const w00 = (1 - ax) * (1 - ay)
    const w10 = ax * (1 - ay)
    const w01 = (1 - ax) * ay
    const w11 = ax * ay
    if (ix >= 0 && iy >= 0 && ix + SIDE < w && iy + SIDE < h) {
      for (let j = 0, i = 0, p = iy * w + ix; j < SIDE; j++, p += w - SIDE)
        for (let m = 0; m < SIDE; m++, i++, p++) win[i] = w00 * data[p]! + w10 * data[p + 1]! + w01 * data[p + w]! + w11 * data[p + w + 1]!
      return true
    }
    // Over the rim the last pixels are repeated. The window fits worse there, which the likeness shows.
    const held = (v: number, top: number) => (v < 0 ? 0 : v > top ? top : v)
    for (let j = 0, i = 0; j < SIDE; j++) {
      const y0 = held(iy + j, h - 1) * w
      const y1 = held(iy + j + 1, h - 1) * w
      for (let m = 0; m < SIDE; m++, i++) {
        const x0 = held(ix + m, w - 1)
        const x1 = held(ix + m + 1, w - 1)
        win[i] = w00 * data[y0 + x0]! + w10 * data[y0 + x1]! + w01 * data[y1 + x0]! + w11 * data[y1 + x1]!
      }
    }
    return true
  }

  #settle(k: number, g: Grey, c: number, x: number, y: number, rounds: number): Fit {
    const { fx, fy, base, power } = this.#levels[k]!
    const win = this.#window
    const left = Math.round(this.cells.x[c]! / 2 ** k) - RADIUS
    const top = Math.round(this.cells.y[c]! / 2 ** k) - RADIUS
    const at = c * AREA
    let like = 0
    let light = 0
    for (let round = 0; round <= rounds; round++) {
      if (!this.#cut(g, left + x, top + y)) return { x, y, like: 0, light }
      let sum = 0
      let own = 0
      let cross = 0
      let dx = 0
      let dy = 0
      for (let i = 0; i < AREA; i++) {
        const v = win[i]!
        const q = WEIGHT[i]! * v
        sum += q
        own += q * v
        cross += q * base[at + i]!
        dx += fx[at + i]! * v
        dy += fy[at + i]! * v
      }
      light = sum / TOTAL
      const spread = own / TOTAL - light ** 2
      like = spread > 0 && power[c]! > 0 ? cross / TOTAL / Math.sqrt(spread * power[c]!) : 0
      // The contrast of this frame against the first, so that a darker frame does not give a smaller step.
      // Far from the answer the two do not go together yet, and only the strength of the contrast can be used.
      const gain = like > 0.5 ? cross / TOTAL / power[c]! : Math.sqrt(spread / power[c]!)
      if (!(gain > 0.1)) return { x, y, like: 0, light }
      if (round === rounds) break
      dx /= gain
      dy /= gain
      const far = Math.hypot(dx, dy)
      const held = far > 3 ? 3 / far : 1
      x -= dx * held
      y -= dy * held
      if (far < 0.003) break
    }
    return { x, y, like, light }
  }
}
