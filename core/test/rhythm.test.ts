import { describe, expect, it } from 'vitest'
import { analyse, couldBe, listen, steady, tones, Tracker, gather, makeGrid, spectrum, level, field, frameStep, swing, type Motion } from '../src/index.ts'
import { scene } from './scene.ts'

function dice(seed: number) {
  let s = seed >>> 0
  const roll = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  return { roll, normal: () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll()) }
}

interface Wanted {
  seed: number
  seconds?: number
  rate?: number
  noise?: number
  jitter?: number
  wander?: number
  move?: (t: number, x: number, y: number) => [number, number]
  camera?: (t: number) => [number, number, number]
}

/** Shifts as the tracker would give them, without drawing any pictures. */
function shifts({ seed, seconds = 8, rate = 30, noise = 0.02, jitter = 0, wander = 0, move = () => [0, 0], camera = () => [0, 0, 0] }: Wanted): Motion {
  const { roll, normal } = dice(seed)
  const [columns, rows] = [20, 12]
  const cells = { columns, rows, step: 16, x: Float32Array.from({ length: 240 }, (_, i) => 16 + (i % 20) * 16), y: Float32Array.from({ length: 240 }, (_, i) => 12 + Math.floor(i / 20) * 16) }
  const channels = Array.from({ length: 240 }, (_, cell) => [
    { cell, dx: 1, dy: 0, grip: 50 },
    { cell, dx: 0, dy: 1, grip: 50 },
  ]).flat()
  const times = Array.from({ length: Math.round(seconds * rate) }, (_, i) => i / rate + (roll() - 0.5) * 2 * jitter)
  const drift = channels.map(() => 0)
  const frames = times.map((t) => {
    const [cx, cy, turn] = camera(t)
    return Float32Array.from(channels, (c, i) => {
      const [x, y] = [cells.x[c.cell]!, cells.y[c.cell]!]
      const [u, v] = move(t, x, y)
      drift[i]! += wander * normal()
      return (u + cx - turn * (y - 100)) * c.dx + (v + cy + turn * (x - 160)) * c.dy + noise * normal() + drift[i]!
    })
  })
  return gather({ width: 336, height: 200 }, cells, channels, times, frames, frames.map(() => new Float32Array(240).fill(120)))
}

const inside = (x: number, y: number) => x > 100 && x < 200 && y > 40 && y < 120

describe('rhythms', () => {
  it('finds none in noise, nor in slow drift', () => {
    let [found, films] = [0, 0]
    for (let seed = 1; seed <= 60; seed++) {
      found += analyse(shifts({ seed, wander: seed % 2 ? 0 : 0.02, rate: seed % 3 ? 30 : 60 })).rhythms.length
      films++
    }
    expect(found / films).toBeLessThan(0.04)
  }, 60_000)

  it('finds a shake of a thirtieth of a pixel, and the truth lies within its error', () => {
    let [found, within, off] = [0, 0, 0]
    const films = 60
    for (let seed = 1; seed <= films; seed++) {
      const { roll } = dice(seed + 900)
      const f = 1 + roll() * 12
      const a = analyse(shifts({ seed, jitter: 0.002, noise: 0.03, move: (t, x, y) => (inside(x, y) ? [0.033 * Math.sin(2 * Math.PI * f * t), 0] : [0, 0]) }))
      const hit = a.rhythms.find((r) => Math.abs(r.frequency - f) < 0.1)
      if (hit) {
        found++
        if (Math.abs(hit.frequency - f) <= hit.error) within++
      }
      off += a.rhythms.length - (hit ? 1 : 0)
    }
    expect(found).toBe(films)
    expect(within / films).toBeGreaterThan(0.93)
    expect(off).toBeLessThanOrEqual(2)
  }, 60_000)

  it('tells size, place and direction', () => {
    const m = shifts({ seed: 4, move: (t, x, y) => (inside(x, y) ? [0.4 * Math.cos(2 * Math.PI * 5 * t), 0.3 * Math.sin(2 * Math.PI * 5 * t)] : [0, 0]) })
    const a = analyse(m)
    expect(a.rhythms).toHaveLength(1)
    const [r] = a.rhythms
    expect(r!.size).toBeCloseTo(0.4, 1)
    expect(r!.cells).toBe(30)
    const i = 2 * (6 * 20 + 8) // a cell in the middle
    expect(r!.re[i]).toBeCloseTo(0.4, 1)
    const f = field(m, r!)
    expect(swing(f, 4 * 20 + 8)).toBeCloseTo(0.4, 1)
    expect(swing(f, 0)).toBeLessThan(0.01)
    // 0.3 sin(wt) is a wave with im = -0.3
    expect(r!.im[i + 1]).toBeCloseTo(-0.3, 1)
  })

  it('keeps two that are close to each other apart, and knows a multiple', () => {
    const w = 2 * Math.PI
    const a = analyse(shifts({ seed: 5, seconds: 10, move: (t, x, y) => (inside(x, y) ? [0.5 * Math.sin(w * 4 * t) + 0.1 * Math.sin(w * 8 * t), 0] : x < 60 ? [0, 0.3 * Math.sin(w * 4.4 * t)] : [0, 0]) }))
    expect(a.rhythms.map((r) => +r.frequency.toFixed(1)).sort()).toEqual([4, 4.4, 8])
    expect(a.rhythms.find((r) => r.frequency > 7)!.multiple?.times).toBe(2)
  })

  it('knows an overtone that is too fast for the film', () => {
    const w = 2 * Math.PI
    const a = analyse(shifts({ seed: 6, seconds: 10, move: (t, x, y) => (inside(x, y) ? [Math.sin(w * 9 * t) + 0.3 * Math.sin(w * 18 * t), 0] : [0, 0]) }))
    expect(a.rhythms.map((r) => +r.frequency.toFixed(1))).toEqual([9, 12])
    expect(a.rhythms[1]!.multiple).toEqual({ of: 0, times: 2, folded: true })
  })

  it('does not call a single bump a rhythm', () => {
    for (let seed = 1; seed <= 10; seed++) expect(analyse(shifts({ seed, move: (t, x, y) => (inside(x, y) && t > 2 ? [3 * Math.exp(-6 * (t - 2)) * Math.sin(40 * (t - 2)), 0] : [0, 0]) })).rhythms).toHaveLength(0)
  })

  it('takes out the movement of a camera held in hand', () => {
    const shake = (t: number): [number, number, number] => [4 * Math.sin(t * 1.3) + 2 * Math.sin(t * 5.1), 3 * Math.cos(t * 0.9), 0.01 * Math.sin(t * 2)]
    const m = shifts({ seed: 7, camera: shake, move: (t, x, y) => (inside(x, y) ? [0.1 * Math.sin(2 * Math.PI * 6 * t), 0] : [0, 0]) })
    const s = steady(m)!
    expect(s.moved).toBeGreaterThan(2)
    const a = analyse(s.motion, s.camera)
    expect(a.rhythms.map((r) => +r.frequency.toFixed(1))).toEqual([6])
    expect(a.rhythms[0]!.size).toBeCloseTo(0.1, 1)
  })

  it('warns where the light changes in step', () => {
    const move = (t: number, x: number, y: number): [number, number] => (inside(x, y) ? [0.3 * Math.sin(2 * Math.PI * 5 * t), 0] : [0, 0])
    const m = shifts({ seed: 8, move })
    expect(analyse(m).rhythms[0]!.doubts).toEqual([])
    m.light = m.channels.map((c) => Float32Array.from(m.times, (t) => 120 + 20 * move(t, m.cells.x[c.cell]!, m.cells.y[c.cell]!)[0]))
    expect(analyse(m).rhythms[0]!.doubts).toEqual(['light'])
  })

  it('knows the frame rate although the file rounds the times', () => {
    expect(1 / frameStep(Float64Array.from({ length: 300 }, (_, i) => Math.round((i * 1000) / 30) / 1000))).toBeCloseTo(30, 2)
    expect(1 / frameStep(Float64Array.from({ length: 300 }, (_, i) => Math.round(((i + (i > 90 ? 4 : 0)) * 1001) / 30) / 1000))).toBeCloseTo(29.97, 2)
  })

  it('reads uneven frame times and gaps exactly', () => {
    const { roll } = dice(3)
    const times = Float64Array.from({ length: 300 }, (_, i) => i / 30 + roll() * 0.012 + (i > 120 ? 0.2 : 0))
    const grid = makeGrid(times)
    const line = Float32Array.from(times, (t) => Math.cos(2 * Math.PI * 12.3 * t))
    const s = spectrum(level(line, times, 0, grid), grid)
    const size = Float32Array.from(s.re, (v, i) => Math.hypot(v, s.im[i]!))
    const top = size.indexOf(Math.max(...size))
    expect(top * grid.width).toBeCloseTo(12.3, 1)
    expect(size[top]).toBeCloseTo(1, 1)
  })

  it('follows a drawn film from pixels to the answer', () => {
    const draw = scene(6, 240, 160)
    const at = (t: number) => draw((x, y) => (x > 80 && x < 170 && y > 40 && y < 120 ? [0.06 * Math.sin(2 * Math.PI * 4.2 * t), 0.02 * Math.sin(2 * Math.PI * 4.2 * t)] : [0, 0]), 1.5)
    const times = Array.from({ length: 90 }, (_, i) => i / 20)
    const t = new Tracker(at(0))
    const lights: Float32Array[] = []
    const frames = times.map((s) => {
      const f = t.next(at(s))
      lights.push(t.light.slice())
      return f
    })
    const a = analyse(gather({ width: 240, height: 160 }, t.cells, t.channels, times, frames, lights))
    expect(a.rhythms).toHaveLength(1)
    expect(a.rhythms[0]!.frequency).toBeCloseTo(4.2, 1)
    expect(a.rhythms[0]!.size).toBeGreaterThan(0.05)
    expect(a.rhythms[0]!.size).toBeLessThan(0.08)
  }, 60_000)
})

describe('the sound', () => {
  it('lists what a film could hide', () => {
    expect(couldBe(7.3, 30, 60).map((f) => +f.toFixed(1))).toEqual([7.3, 22.7, 37.3, 52.7])
  })
  it('is not taken in by a tone of something slower', () => {
    const { normal } = dice(21)
    // A machine of 22.7 a second. 90.8 is four times that, and 62.4 shares every fourth of its own tones with it.
    const x = Float32Array.from({ length: 40000 }, (_, i) => {
      let v = normal()
      for (let k = 2; k < 34; k++) v += 0.3 * Math.sin((2 * Math.PI * k * 22.7 * i) / 4000 + k * k)
      return v
    })
    expect(listen(tones(x, 4000), couldBe(7.3, 30, 120), 0.02).best?.frequency).toBeCloseTo(22.7, 5)
    expect(listen(tones(x, 4000), couldBe(0.8, 30, 120), 0.02).best).toBeUndefined()
    expect(listen(tones(x, 4000), couldBe(2.43, 30, 120), 0.02).best).toBeUndefined()
  })
  it('picks the rate whose overtones it hears, and says so if there are none', () => {
    const { normal, roll } = dice(11)
    let [right, wrong, silent] = [0, 0, 0]
    for (let film = 0; film < 30; film++) {
      const f = 16 + roll() * 60
      const x = Float32Array.from({ length: 32000 }, (_, i) => {
        let v = normal()
        for (let k = 2; k < 9; k++) v += 0.12 * Math.sin((2 * Math.PI * k * f * i) / 4000 + k)
        return v
      })
      const seen = Math.abs(f - 30 * Math.round(f / 30))
      const { best } = listen(tones(x, 4000), couldBe(seen, 30, 120), 0.02)
      if (!best) silent++
      else if (Math.abs(best.frequency - f) < 0.01) right++
      else wrong++
    }
    expect(wrong).toBe(0)
    expect(right).toBeGreaterThan(20)
    for (let film = 0; film < 30; film++) expect(listen(tones(Float32Array.from({ length: 32000 }, normal), 4000), couldBe(1 + roll() * 13, 30, 120), 0.02).best).toBeUndefined()
  }, 60_000)
})
