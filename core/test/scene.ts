// Draws films whose movement is known.

import { grey, type Grey } from '../src/index.ts'

/** A smooth picture that can be drawn at any shift: many waves over one another. */
export function scene(seed: number, width = 320, height = 200) {
  let s = seed
  // A good generator: with a poor one the noise of one frame repeats in the next, and that is a rhythm too.
  const roll = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  const waves = Array.from({ length: 40 }, () => {
    const [long, angle] = [10 + roll() * 70, roll() * Math.PI * 2]
    return [(Math.cos(angle) * 2 * Math.PI) / long, (Math.sin(angle) * 2 * Math.PI) / long, roll() * 7, long * (0.1 + roll() * 0.3)] as const
  })
  return (shift: (x: number, y: number) => readonly [number, number], noise = 0): Grey => {
    const g = grey(width, height)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const [u, v] = shift(x, y)
        let p = 128
        for (const [a, b, c, d] of waves) p += d * Math.sin(a * (x - u) + b * (y - v) + c)
        g.data[y * width + x] = Math.max(0, Math.min(255, Math.round(p + noise * (roll() + roll() + roll() + roll() - 2) * 1.73)))
      }
    return g
  }
}
