// Asks the sound of the film which of several frequencies is the true one.
//
// A camera that takes 30 pictures a second shows a shake of 22.7 Hz as one of 7.3 Hz, and nothing in the picture can tell the
// two apart. But the microphone listens thousands of times a second. A machine that shakes 22.7 times a second hums at two,
// three, four times that, and these overtones form a ladder whose steps give the rate away, even when the lowest tone itself
// is too deep for the microphone.

import { fft } from './waves.ts'

export interface Verdict {
  frequency: number
  /** How much louder the steps of its ladder are than what lies between them, on average, in units of the usual spread. */
  score: number
  /** Which overtones were heard. */
  heard: number[]
  /** The rate of the shake as the sound tells it, much finer than from the picture. */
  fine: number
}

const TOP = 16

/** How far each tone of a recording stands out from the tones around it. */
export interface Tones {
  clear: Float64Array
  /** From one tone to the next, in Hz. */
  width: number
  rate: number
}

export function tones(samples: Float32Array, rate: number): Tones {
  const size = 2 ** Math.ceil(Math.log2(samples.length * 2))
  const [re, im] = [new Float64Array(size), new Float64Array(size)]
  samples.forEach((v, i) => (re[i] = v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / samples.length))))
  fft(re, im)
  const width = rate / size
  const power = Float64Array.from({ length: size / 2 }, (_, i) => Math.log(re[i]! ** 2 + im[i]! ** 2 + 1e-12))
  // Each place against the middle of its surroundings, so that a loud region does not count as a tone.
  const reach = Math.max(8, Math.round(4 / width))
  const clear = new Float64Array(power.length)
  for (let at = 0; at < power.length; at += reach) {
    const near = power.slice(Math.max(0, at - reach), at + 2 * reach).sort()
    const middle = near[near.length >> 1]!
    const spread = near[Math.floor(near.length * 0.84)]! - middle || 1
    for (let i = at; i < Math.min(power.length, at + reach); i++) clear[i] = (power[i]! - middle) / spread
  }
  return { clear, width, rate }
}

/** Orders the candidates by how well they explain the sound. `best` is missing if none of them stands out. */
export function listen({ clear, width, rate }: Tones, candidates: number[], error: number): { best?: Verdict; all: Verdict[] } {
  const ladder = (f: number) => {
    const steps: number[] = []
    for (let k = 1; k <= TOP && k * f < rate / 2.2; k++) {
      const at = Math.round((k * f) / width)
      let best = -9
      for (let i = at - 1; i <= at + 1; i++) best = Math.max(best, clear[i] ?? -9)
      steps.push(best)
    }
    return steps
  }
  const all = candidates.map((frequency): Verdict => {
    let best = { f: frequency, score: -9, steps: [] as number[] }
    const step = width / 4 / TOP
    // Files that were converted often lost the true times of their pictures, so the two clocks can differ by half a percent.
    const range = error + 0.006 * frequency + step
    for (let f = frequency - range; f <= frequency + range; f += step) {
      const steps = ladder(f)
      // A step cannot count for more than a certain amount, or a single loud tone would decide.
      const score = steps.reduce((a, v) => a + Math.max(-1, Math.min(4, v)), 0) / Math.sqrt(Math.max(6, steps.length))
      if (score > best.score) best = { f, score, steps }
    }
    return { frequency, fine: best.f, score: best.score, heard: best.steps.flatMap((v, i) => (v > 3 ? [i + 1] : [])) }
  })
  all.sort((a, b) => b.score - a.score)
  // Overtones of something slower score well too, so they are put aside before the best is compared with the rest.
  const own = all.filter((v) => !slower(v.fine) && !hum(v.fine))
  const [top, next] = own
  const best = top && whole(top.heard) && !(next && top.score < 1.4 * next.score) ? top : undefined
  return { ...(best ? { best } : {}), all }

  /** Are there steps between the steps? Then the sound belongs to something slower, and this is one of its overtones. */
  function slower(f: number): boolean {
    for (let m = 2; m <= 8; m++) {
      const between = ladder(f / m).filter((_, i) => (i + 1) % m !== 0 && i > 0)
      if (between.length > 2 && between.filter((v) => v > 3).length >= 0.6 * between.length) return true
    }
    return false
  }
}

/** The mains hum in almost every recording, at 50 or 60 and twice that. It says nothing about the thing in the picture. */
const hum = (f: number): boolean => [50, 60, 100, 120].some((m) => Math.abs(f - m) < 0.15 * (m / 50))

/** A ladder has its steps one after the other, with hardly one missing below. Steps 4, 8 and 12 alone belong to another one.
 *  The first may be missing: small microphones are deaf to the lowest tones. */
function whole(heard: number[]): boolean {
  const run = heard.findLast((k) => heard.includes(k - 1) && heard.includes(k - 2))
  return run !== undefined && heard.filter((k) => k > 1 && k <= run).length >= 0.75 * (run - 1)
}
