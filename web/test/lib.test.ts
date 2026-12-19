import { describe, expect, it } from 'vitest'
import type { Analysis, Rhythm } from '@thrum/core'
import { table } from '../src/lib/save.ts'
import type { Reading, View } from '../src/lib/types.ts'
import { direction, enlargement, families, hertz, perMinute, rateOf, size } from '../src/lib/words.ts'

const rhythm = (frequency: number, more: Partial<Rhythm> = {}): Rhythm => ({ frequency, error: 0.01, re: new Float32Array(1), im: new Float32Array(1), noise: new Float32Array(1), size: 0.5, cells: 9, strength: 50, steady: 1, doubts: [], ...more })

describe('what the page says', () => {
  it('shows no more digits than the doubt allows', () => {
    expect(hertz(22.7519, 0.008)).toBe('22.75')
    expect(hertz(22.7519, 0.09)).toBe('22.8')
    expect(hertz(2.3471, 0.6)).toBe('2')
    expect(perMinute(22.7519, 0.008)).toBe('1,365.1')
  })
  it('follows the sound if that names a faster rate, and the person before both', () => {
    const sound = { frequency: 22.75, fine: 22.66, score: 14, heard: [2, 3, 4] }
    expect(rateOf(rhythm(7.25), sound, undefined)).toMatchObject({ frequency: 22.75, by: 'sound' })
    expect(rateOf(rhythm(7.25), sound, undefined).error).toBeCloseTo(0.09, 5)
    expect(rateOf(rhythm(7.25), sound, 37.25).by).toBe('person')
    expect(rateOf(rhythm(7.25), { ...sound, frequency: 7.25, fine: 7.25 }, undefined).by).toBe('picture')
  })
  it('names sizes and directions', () => {
    expect(size(0.0234, undefined)).toBe('0.023 pixels')
    expect(size(1, 4)).toBe('0.25 mm')
    expect(size(0.01, 4)).toBe('2.5 micrometres')
    const f = (xr: number, xi: number, yr: number, yi: number) => ({ xr: Float32Array.of(xr), xi: Float32Array.of(xi), yr: Float32Array.of(yr), yi: Float32Array.of(yi), top: 1 })
    expect(direction(f(1, 0, 0, 0), 0)).toBe('from side to side')
    expect(direction(f(0, 0, 0, 1), 0)).toBe('up and down')
    expect(direction(f(1, 0, 1, 0), 0)).toBe('at a slant')
    expect(direction(f(1, 0, 0, 1), 0)).toBe('round in a circle')
  })
  it('enlarges by a round number, and leaves alone what is large', () => {
    expect(enlargement(0.02, 640)).toBe(500)
    expect(enlargement(3, 640)).toBe(2)
    expect(enlargement(30, 640)).toBe(1)
  })
  it('keeps overtones with their own', () => {
    const rhythms = [rhythm(7.25), rhythm(2), rhythm(14.5, { multiple: { of: 0, times: 2, folded: false } })]
    expect(families({ rhythms } as Analysis)).toEqual([{ at: 0, overtones: [2] }, { at: 1, overtones: [] }])
  })
})

describe('the table', () => {
  it('does not let a file name become a formula', () => {
    const view = { analysis: { rhythms: [rhythm(5)], rate: 30 }, sound: [undefined] } as unknown as View
    const text = table({ name: '=HYPERLINK("x"),a.mp4', from: 0, to: 10 } as Reading, view, new Map(), 2)
    expect(text.split('\r\n')[0]).toBe(`film,"'=HYPERLINK(""x""),a.mp4"`)
    expect(text).toContain('5.0000,0.0100,picture,5.0000,0.5000,0.25000,9')
  })
})
