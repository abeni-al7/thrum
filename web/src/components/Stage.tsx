import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { swing, type Field, type Motion } from '@thrum/core'
import type { Reading } from '../lib/types.ts'
import { Warp } from '../lib/warp.ts'

export type Mode = 'loop' | 'film'
export type Point = { x: number; y: number }

interface Props {
  reading: Reading
  film: Blob
  motion: Motion
  field: Field
  /** What the film shows, in Hz: the rate at which its pictures go through the wave. */
  seen: number
  enlarge: number
  mode: Mode
  running: boolean
  /** Shared with the bars, so that both are always at the same place in the wave. */
  clock: { turn: number }
  where: boolean
  place: number | undefined
  onPlace: (cell: number) => void
  ruler: Point[] | undefined
  onRuler: (p: Point) => void
  onRulerEnd: () => void
}

/** One swing takes this long in the loop, however fast the thing is. */
const LOOP = 1.4

export function Stage({ reading, film, motion, field, seen, enlarge, mode, running, clock, where, place, onPlace, ruler, onRuler, onRulerEnd }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const over = useRef<SVGSVGElement>(null)
  /** Where the next end of the ruler would go, for those who use the keyboard. */
  const [cursor, setCursor] = useState<Point>()
  const [warp, setWarp] = useState<Warp | 'none'>()
  const { width, height } = motion
  const start = motion.times[0]!

  useEffect(() => {
    const c = canvas.current!
    c.width = reading.picture.width
    c.height = reading.picture.height
    try {
      const w = new Warp(c, motion.cells, [width, height])
      w.picture(reading.picture)
      setWarp(w)
    } catch {
      setWarp('none')
    }
    // The sheet of cells is the same for both ways of measuring.
  }, [reading]) // eslint-disable-line react-hooks/exhaustive-deps

  const url = useMemo(() => (mode === 'film' ? URL.createObjectURL(film) : undefined), [film, mode])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])

  useEffect(() => {
    if (!warp || warp === 'none') return
    warp.field(field, enlarge)
    if (mode === 'loop') warp.picture(reading.picture)
    let frame = 0
    let last = performance.now()
    const v = video.current
    const paint = (now: number) => {
      if (mode === 'loop') {
        if (running) clock.turn = (clock.turn + (2 * Math.PI * Math.min(0.1, (now - last) / 1000)) / LOOP) % (2 * Math.PI)
        warp.draw(clock.turn)
      } else if (v && v.readyState >= 2) {
        if (v.currentTime >= reading.to || v.currentTime < reading.from - 0.1) v.currentTime = reading.from
        const t = v.currentTime - start
        clock.turn = (2 * Math.PI * seen * t) % (2 * Math.PI)
        warp.picture(v)
        warp.draw(clock.turn)
      }
      last = now
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [warp, field, enlarge, mode, running, clock, reading, seen, start])

  useEffect(() => {
    const v = video.current
    if (!v || mode !== 'film') return
    if (running) void v.play().catch(() => undefined)
    else v.pause()
  }, [mode, running, url])

  const setting = !!ruler && ruler.length < 2
  useEffect(() => {
    if (!setting) return setCursor(undefined)
    over.current?.focus({ preventScroll: true })
  }, [setting])

  const spot = (e: MouseEvent): Point => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * width, y: ((e.clientY - r.top) / r.height) * height }
  }
  const nearest = (p: Point) => {
    const { columns, rows, step, x, y } = motion.cells
    const c = Math.max(0, Math.min(columns - 1, Math.round((p.x - x[0]!) / step)))
    const r = Math.max(0, Math.min(rows - 1, Math.round((p.y - y[0]!) / step)))
    return r * columns + c
  }
  const move = (by: number) => {
    const n = motion.cells.x.length
    onPlace(((((place ?? n >> 1) + by) % n) + n) % n)
  }

  const { x, y, step, columns } = motion.cells
  const press = (e: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!setting) {
      if (!way) return
      e.preventDefault()
      return move(way[0]! + way[1]! * columns)
    }
    if (e.key === 'Escape') return onRulerEnd()
    const now = cursor ?? { x: width / 2, y: height / 2 }
    const far = e.shiftKey ? 1 : 8
    if (way) setCursor({ x: Math.max(0, Math.min(width, now.x + way[0]! * far)), y: Math.max(0, Math.min(height, now.y + way[1]! * far)) })
    else if (e.key === 'Enter' || e.key === ' ') {
      setCursor(now)
      onRuler(now)
    } else return
    e.preventDefault()
  }
  return (
    <div className="stage" style={{ aspectRatio: `${width} / ${height}` }}>
      <canvas ref={canvas} role="img" aria-label={enlarge === 1 ? 'The picture with this movement, not enlarged' : `The picture with this movement enlarged ${enlarge} times`} />
      {url && <video ref={video} src={url} muted playsInline loop aria-hidden="true" />}
      {warp === 'none' && <p className="nogl">This browser cannot draw the enlarged picture. The numbers are right all the same.</p>}
      <svg
        ref={over}
        viewBox={`0 0 ${width} ${height}`}
        className="over"
        tabIndex={0}
        role="application"
        aria-label={setting ? 'Set the ends of a known length. Arrow keys move, Enter sets an end, Escape stops.' : 'Choose a place in the picture. Use the arrow keys.'}
        onClick={(e) => (setting ? onRuler(spot(e)) : onPlace(nearest(spot(e))))}
        onKeyDown={press}
      >
        {where &&
          Array.from(x, (_, c) => {
            const s = swing(field, c) / (field.top || 1)
            return s > 0.04 ? <circle key={c} cx={x[c]} cy={y[c]} r={(0.12 + 0.36 * Math.sqrt(s)) * step} className="dot" /> : null
          })}
        {place !== undefined && <rect x={x[place]! - 11.5} y={y[place]! - 11.5} width="23" height="23" className="place" />}
        {cursor && setting && <path className="cursor" d={`M${cursor.x - 12} ${cursor.y}h24M${cursor.x} ${cursor.y - 12}v24`} />}
        {ruler?.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4" className="end" />)}
        {ruler?.length === 2 && <line x1={ruler[0]!.x} y1={ruler[0]!.y} x2={ruler[1]!.x} y2={ruler[1]!.y} className="length" />}
      </svg>
    </div>
  )
}
