import { useMemo } from 'react'
import type { Motion } from '@thrum/core'

/** What one place did through the whole film, as it was measured: nothing smoothed. */
export function Trace({ motion, cell, label }: { motion: Motion; cell: number; label: string }) {
  const { path, most } = useMemo(() => {
    const mine = motion.channels.flatMap((c, i) => (c.cell === cell ? [i] : []))
    if (!mine.length) return { path: '', most: 0 }
    // The direction in which it moved more.
    const spread = (i: number) => {
      const v = motion.values[i]!
      const mean = v.reduce((a, b) => a + b, 0) / v.length
      return { mean, sum: v.reduce((a, b) => a + (b - mean) ** 2, 0), v }
    }
    const { v, mean } = mine.map(spread).sort((a, b) => b.sum - a.sum)[0]!
    const top = v.reduce((a, b) => Math.max(a, Math.abs(b - mean)), 1e-3)
    const [t0, t1] = [motion.times[0]!, motion.times.at(-1)!]
    return { most: top, path: Array.from(v, (p, i) => `${i ? 'L' : 'M'}${(((motion.times[i]! - t0) / (t1 - t0)) * 1000).toFixed(1)} ${(50 - ((p - mean) / top) * 46).toFixed(1)}`).join('') }
  }, [motion, cell])
  if (!path) return <p className="aside">There is nothing at this place to hold on to. Choose one with an edge or a mark.</p>
  return (
    <figure className="trace">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label={label}>
        <path d={path} vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption>
        {label}, {(motion.times.at(-1)! - motion.times[0]!).toFixed(0)} seconds. It went {most < 1 ? most.toPrecision(2) : most.toFixed(1)} pixels from its middle at most. That is all its movement together, not only this rhythm.
      </figcaption>
    </figure>
  )
}
