import { useEffect, useRef } from 'react'
import { ink } from '../lib/ground.ts'

/** One second, as wide as the page: a bar for every time the thing swings in it. With a clock they sway in step with it. */
export function Bars({ frequency, clock, label }: { frequency: number; clock?: { turn: number }; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const black = ink()
    let frame = 0
    let last = NaN
    const paint = () => {
      const turn = clock?.turn ?? 0
      const [w, h] = [Math.round(canvas.clientWidth * devicePixelRatio), Math.round(canvas.clientHeight * devicePixelRatio)]
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        last = NaN
      }
      if (turn !== last) {
        last = turn
        const period = w / frequency
        const sway = Math.sin(turn) * period * 0.22
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = black
        for (let i = 0; i < frequency + 1; i++) {
          const x = i * period + sway
          ctx.fillRect(x, 0, period / 2, h)
        }
      }
      if (clock) frame = requestAnimationFrame(paint)
    }
    paint()
    const watch = new ResizeObserver(() => !clock && paint())
    watch.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
    }
  }, [frequency, clock])
  return <canvas ref={ref} className="bars" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />
}
