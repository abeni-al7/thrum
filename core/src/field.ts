// From what single channels saw to how the whole picture moves, so that it can be drawn larger than life.

import type { Motion } from './motion.ts'
import type { Rhythm } from './rhythm.ts'

/** For each cell the wave in both directions, as complex numbers: x = xr * cos(wt) - xi * sin(wt), and y the same way. */
export interface Field {
  xr: Float32Array
  xi: Float32Array
  yr: Float32Array
  yi: Float32Array
  /** The largest swing of any cell, in pixels. */
  top: number
}

/** Cells that only show an edge, or nothing at all, go along with their neighbours. What is no more than noise stands still. */
export function field(m: Motion, r: Pick<Rhythm, 're' | 'im' | 'noise'>): Field {
  const { columns, rows } = m.cells
  const n = columns * rows
  const at = new Map<number, number[]>()
  m.channels.forEach((c, i) => at.set(c.cell, [...(at.get(c.cell) ?? []), i]))
  const out: Field = { xr: new Float32Array(n), xi: new Float32Array(n), yr: new Float32Array(n), yi: new Float32Array(n), top: 0 }
  const known = new Uint8Array(n)
  for (let c = 0; c < n; c++) {
    // Weighted sums over the cells around this one: near ones count more, a corner more than an edge.
    let [xx, xy, yy, ar, ai, br, bi] = [0, 0, 0, 0, 0, 0, 0]
    const [cx, cy] = [c % columns, Math.floor(c / columns)]
    for (let v = Math.max(0, cy - 1); v <= Math.min(rows - 1, cy + 1); v++)
      for (let u = Math.max(0, cx - 1); u <= Math.min(columns - 1, cx + 1); u++)
        for (const i of at.get(v * columns + u) ?? []) {
          const { dx, dy } = m.channels[i]!
          const size = Math.hypot(r.re[i]!, r.im[i]!)
          const trust = Math.max(0, 1 - (3 * r.noise[i]!) ** 2 / (size * size || 1))
          const w = u === cx && v === cy ? 1 : 0.03
          xx += w * dx * dx
          xy += w * dx * dy
          yy += w * dy * dy
          ar += w * trust * dx * r.re[i]!
          ai += w * trust * dx * r.im[i]!
          br += w * trust * dy * r.re[i]!
          bi += w * trust * dy * r.im[i]!
        }
    if (xx + yy === 0) continue
    known[c] = at.has(c) ? 1 : 0
    const ridge = 0.02 * (xx + yy)
    const det = (xx + ridge) * (yy + ridge) - xy * xy
    out.xr[c] = ((yy + ridge) * ar - xy * br) / det
    out.xi[c] = ((yy + ridge) * ai - xy * bi) / det
    out.yr[c] = ((xx + ridge) * br - xy * ar) / det
    out.yi[c] = ((xx + ridge) * bi - xy * ai) / det
  }
  // Bare surfaces take the mean of what surrounds them.
  for (const part of [out.xr, out.xi, out.yr, out.yi])
    for (let round = 0; round < 40; round++)
      for (let c = 0; c < n; c++) {
        if (known[c]) continue
        const [x, y] = [c % columns, Math.floor(c / columns)]
        part[c] = (part[x ? c - 1 : c]! + part[x < columns - 1 ? c + 1 : c]! + part[y ? c - columns : c]! + part[y < rows - 1 ? c + columns : c]!) / 4
      }
  for (let c = 0; c < n; c++) out.top = Math.max(out.top, swing(out, c))
  return out
}

/** Longest half axis of the ellipse that a cell goes round. */
export function swing(f: Field, c: number): number {
  const [a, b, p, q] = [f.xr[c]!, f.xi[c]!, f.yr[c]!, f.yi[c]!]
  const sum = a * a + b * b + p * p + q * q
  const area = a * q - b * p
  return Math.sqrt((sum + Math.sqrt(Math.max(0, sum * sum - 4 * area * area))) / 2)
}
