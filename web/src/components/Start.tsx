import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { setGround } from '../lib/ground.ts'
import { EXAMPLES } from '../lib/open.ts'

export function Start({ error, onFilm, onExample }: { error?: string | undefined; onFilm: (f: File) => void; onExample: (file: string, title: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  useEffect(() => {
    setGround('green')
  }, [])
  return (
    <main className="start" onDragEnter={() => setOver(true)} onDragLeave={(e) => e.currentTarget === e.target && setOver(false)} onDrop={() => setOver(false)}>
      <Progression />
      <header className="title">
        <h1>thrum</h1>
        <p className="lead">Film a thing that shakes. Thrum tells you how many times a second, how far and where, and shows it large enough to see.</p>
      </header>
      <section className={over ? 'open over' : 'open'} aria-labelledby="open-title">
        <h2 id="open-title" className="unseen">
          Open a film
        </h2>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <input
          ref={input}
          id="film"
          className="unseen"
          type="file"
          accept="video/*,.mkv,.mov"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const film = e.target.files?.[0]
            e.target.value = ''
            if (film) onFilm(film)
          }}
        />
        <button className="main" onClick={() => input.current?.click()}>
          Open a film
        </button>
        <p className="aside">Five to twelve seconds are enough. It stays on your device.<span className="drop"> You can also drop the file anywhere on the page.</span></p>
      </section>
      <section className="examples" aria-labelledby="examples-title">
        <h2 id="examples-title">Or look at one of these</h2>
        <ul>
          {EXAMPLES.map((e) => (
            <li key={e.file}>
              <button onClick={() => onExample(e.file, e.title)}>
                <img src={`/examples/${e.file}.webp`} alt="" width="640" height="360" />
                <strong>{e.title}</strong>
                <span>{e.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="how" aria-labelledby="how-title">
        <h2 id="how-title">For a good film</h2>
        <ol>
          <li>Lean the phone against something, or hold it as still as you can. A little trembling is taken out.</li>
          <li>Have something in the picture that does not shake, such as the floor or the wall.</li>
          <li>Leave the sound on. A film cannot show a fast shake as it is, and the sound tells which rate is the true one.</li>
        </ol>
        <p className="credit">
          The examples are by Golha and Dunaden (CC BY-SA 4.0) and Darklanlan (CC0), from Wikimedia Commons. <a href="/examples/CREDITS.md">Sources</a>
        </p>
      </section>
    </main>
  )
}

/** The poster on the first page: bars in strict progression, each step a fifth closer than the last. They sway a few times, each by half its gap, and rest. */
function Progression() {
  const bars: [number, number][] = []
  for (let x = 0, w = 150; x < 1000 && w > 2; w *= 0.82) {
    bars.push([x, w * 0.5])
    x += w
  }
  return (
    <svg className="progression" viewBox="0 0 830 100" preserveAspectRatio="none" aria-hidden="true">
      {bars.map(([x, w], i) => (
        <rect key={i} x={x} y="0" width={w} height="100" style={{ '--far': `${w * 0.45}px`, animationDuration: `${w > 8 ? 1.6 : 0.8}s` } as CSSProperties} />
      ))}
    </svg>
  )
}
