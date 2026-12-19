import { swing, type Analysis, type Field, type Rhythm, type Verdict } from '@thrum/core'

/** As many digits as the doubt allows. */
export function digits(error: number): number {
  return Math.max(0, Math.min(3, Math.ceil(-Math.log10(Math.max(error, 1e-4)) - 0.3)))
}

export const hertz = (f: number, error: number): string => f.toFixed(digits(error))
export const perMinute = (f: number, error: number): string => Number((f * 60).toFixed(Math.max(0, digits(error * 60)))).toLocaleString('en')

/** The rate that is shown: what the film shows, unless the sound or the person says that it is a faster one. */
export interface Rate {
  frequency: number
  error: number
  by: 'picture' | 'sound' | 'person'
}

export function rateOf(r: Rhythm, sound: Verdict | undefined, picked: number | undefined): Rate {
  if (picked !== undefined) return { frequency: picked, error: r.error, by: 'person' }
  if (sound && sound.frequency > r.frequency + 2 * r.error) {
    // The clocks of sound and picture can differ in one file. What they disagree by is part of the doubt.
    return { frequency: sound.frequency, error: Math.max(r.error, Math.abs(sound.fine - sound.frequency)), by: 'sound' }
  }
  return { frequency: r.frequency, error: r.error, by: 'picture' }
}

const COUNT = ['', '', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times', 'ten times', 'eleven times', 'twelve times']
export const times = (n: number): string => COUNT[n] ?? `${n} times`

export function size(pixels: number, perMm: number | undefined): string {
  if (perMm) {
    const mm = pixels / perMm
    return mm < 0.01 ? `${(mm * 1000).toPrecision(2)} micrometres` : mm < 1 ? `${mm.toPrecision(2)} mm` : `${mm.toFixed(1)} mm`
  }
  return `${pixels < 1 ? pixels.toPrecision(2) : pixels.toFixed(1)} pixels`
}

/** Which way a cell swings, as a person would say it. */
export function direction(f: Field, c: number): string {
  const [a, b, p, q] = [f.xr[c]!, f.xi[c]!, f.yr[c]!, f.yi[c]!]
  const long = swing(f, c)
  const short = Math.abs(a * q - b * p) / (long || 1)
  if (short > 0.5 * long) return 'round in a circle'
  // The long axis of the ellipse, from the double angle.
  const angle = (0.5 * Math.atan2(2 * (a * p + b * q), a * a + b * b - p * p - q * q) * 180) / Math.PI
  const steep = Math.abs(angle)
  return steep < 20 ? 'from side to side' : steep > 70 ? 'up and down' : 'at a slant'
}

/** A round number for the enlargement: the largest swing becomes about one part in fifty of the picture. */
export function enlargement(top: number, width: number): number {
  const wanted = width / 50 / (top || 1)
  if (wanted <= 1) return 1
  const ten = 10 ** Math.floor(Math.log10(wanted))
  return Math.min(1000, [5, 2, 1].map((k) => k * ten).find((k) => k <= wanted)!)
}

/** Rhythms that stand for themselves, each with the overtones that belong to it. */
export function families(a: Analysis): { at: number; overtones: number[] }[] {
  return a.rhythms.flatMap((r, at) => (r.multiple ? [] : [{ at, overtones: a.rhythms.flatMap((o, i) => (o.multiple?.of === at ? [i] : [])) }]))
}
