import { describe, expect, it } from 'vitest'
import { Tracker, grey } from '../src/index.ts'
import { scene } from './scene.ts'

/** The error that 95 of 100 channels stay under, leaving out those closer to the rim than asked. */
const worst = (t: Tracker, got: Float32Array, u: number, v: number, rim = 0) => {
  const { x, y } = t.cells
  const all = t.channels
    .map((c, i) => ({ c, e: Math.abs(got[i]! - (c.dx * u + c.dy * v)) }))
    .filter(({ c }) => x[c.cell]! > rim && x[c.cell]! < 320 - rim && y[c.cell]! > rim && y[c.cell]! < 200 - rim)
    .sort((a, b) => a.e - b.e)
  return all[Math.floor(all.length * 0.95)]!.e
}

describe('the tracker', () => {
  it('finds shifts far below a pixel', () => {
    const draw = scene(1)
    const t = new Tracker(draw(() => [0, 0]))
    expect(t.channels.length).toBeGreaterThan(150)
    for (const [u, v] of [[0.02, 0], [0, -0.05], [0.31, 0.17], [-1.4, 0.8]] as const) expect(worst(t, t.next(draw(() => [u, v])), u, v)).toBeLessThan(0.035)
  })
  it('finds a jump from one frame to the next', () => {
    const draw = scene(2)
    const t = new Tracker(draw(() => [0, 0]))
    expect(worst(t, t.next(draw(() => [6, -4])), 6, -4, 40)).toBeLessThan(0.02)
    // After a much larger one, and the same way back, a few cells are some tenths of a pixel off.
    const far = draw(() => [13, -9])
    expect(worst(t, t.next(far), 13, -9, 40)).toBeLessThan(1)
    expect(worst(t, t.next(draw(() => [1, 1])), 1, 1, 40)).toBeLessThan(0.5)
  })
  it('is not fooled by a lamp that flickers', () => {
    const draw = scene(3)
    const a = draw(() => [0, 0])
    const t = new Tracker(a)
    const dim = { ...a, data: a.data.map((v) => Math.round(v * 0.8 + 11)) }
    expect(worst(t, t.next(dim), 0, 0)).toBeLessThan(0.02)
  })
  it('gives the same answer when several share the work', () => {
    const draw = scene(4)
    const [a, b] = [draw(() => [0, 0]), draw(() => [0.4, -0.2])]
    const whole = new Tracker(a)
    const parts = [new Tracker(a, { rows: [0, 5] }), new Tracker(a, { rows: [5, 99] })]
    const one = whole.next(b)
    const two = parts.flatMap((p) => [...p.next(b)])
    expect(parts.flatMap((p) => p.channels)).toEqual(whole.channels)
    one.forEach((v, i) => expect(two[i]).toBeCloseTo(v, 2))
  })
  it('knows that an edge tells one direction only', () => {
    const g = grey(200, 120)
    for (let y = 0; y < 120; y++) for (let x = 0; x < 200; x++) g.data[y * 200 + x] = x < 100 ? 40 : 200
    const t = new Tracker(g)
    expect(t.channels.length).toBeGreaterThan(0)
    for (const c of t.channels) expect(Math.abs(c.dx)).toBeGreaterThan(0.999)
  })
})
