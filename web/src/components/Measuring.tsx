import { useEffect, useRef } from 'react'
import { setGround } from '../lib/ground.ts'
import type { Progress } from '../lib/open.ts'

export function Measuring({ name, progress, onStop }: { name: string; progress: Progress; onStop: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const percent = Math.round(progress.share * 100)
  useEffect(() => {
    setGround('green')
  }, [])
  useEffect(() => {
    if (!progress.picture || !canvas.current) return
    canvas.current.width = progress.picture.width
    canvas.current.height = progress.picture.height
    canvas.current.getContext('2d')!.drawImage(progress.picture, 0, 0)
  }, [progress.picture])
  return (
    <main className="measuring">
      <header>
        <h1>{name}</h1>
        <button className="plain" onClick={onStop}>
          Stop
        </button>
      </header>
      <div className="film">{progress.picture && <canvas ref={canvas} aria-hidden="true" />}</div>
      <div className="measured" role="progressbar" aria-label="Measuring the film" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        {Array.from({ length: 50 }, (_, i) => (
          <i key={i} className={i < progress.share * 50 ? 'done' : ''} />
        ))}
      </div>
      <p aria-live="polite">{progress.counting ? 'Looking for rhythms in every part of the picture.' : 'Following every part of the picture from one picture to the next.'}</p>
    </main>
  )
}
