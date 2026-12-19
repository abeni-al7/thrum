import { useEffect, useMemo, useRef, useState } from 'react'
import { couldBe, field as fieldOf, swing } from '@thrum/core'
import { GROUNDS, setGround } from '../lib/ground.ts'
import { SECONDS } from '../lib/open.ts'
import { saveLoop, saveTable, table } from '../lib/save.ts'
import type { Reading, View } from '../lib/types.ts'
import { direction, enlargement, families, hertz, perMinute, rateOf, size, times } from '../lib/words.ts'
import { Bars } from './Bars.tsx'
import { Notes } from './Notes.tsx'
import { Nothing } from './Nothing.tsx'
import { Stage, type Mode, type Point } from './Stage.tsx'
import { Trace } from './Trace.tsx'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Result({ reading, other, film, onBack, onPart }: { reading: Reading; other: View | undefined; film: Blob; onBack: () => void; onPart: (from: number) => void }) {
  const [held, setHeld] = useState(reading.held)
  const view = held !== reading.held && other ? other : reading.view
  const { analysis, motion } = view
  const groups = useMemo(() => families(analysis), [analysis])
  const [chosen, setChosen] = useState(0)
  const [picked, setPicked] = useState<ReadonlyMap<number, number>>(new Map())
  const [mode, setMode] = useState<Mode>('loop')
  const [running, setRunning] = useState(() => !still())
  const [where, setWhere] = useState(false)
  const [place, setPlace] = useState<number>()
  const [perMm, setPerMm] = useState<number>()
  const [ruler, setRuler] = useState<Point[]>()
  const [problem, setProblem] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [clock] = useState({ turn: 0 })
  const title = useRef<HTMLHeadingElement>(null)
  /** Another poster is put up: the page goes to its top, and so does the keyboard. */
  const show = (at: number) => {
    setChosen(at)
    title.current?.focus({ preventScroll: true })
    title.current?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' })
  }

  const rhythm = analysis.rhythms[chosen]
  const root = rhythm?.multiple?.of ?? chosen
  const group = groups.findIndex((g) => g.at === root)
  const ground = rhythm ? GROUNDS[group % GROUNDS.length]! : 'plain'
  useEffect(() => {
    setGround(ground)
  }, [ground])

  const field = useMemo(() => rhythm && fieldOf(motion, rhythm), [motion, rhythm])
  const usual = field ? enlargement(field.top, motion.width) : 1
  const [enlarge, setEnlarge] = useState<number>()
  useEffect(() => setEnlarge(undefined), [chosen, held])
  const by = enlarge ?? usual

  const top = (
    <header className="top">
      <button className="name" onClick={onBack} aria-label="thrum, open another film">
        thrum
      </button>
      <h1>{reading.name}</h1>
      {reading.length > reading.to - reading.from + 0.5 && <Part reading={reading} onPart={onPart} />}
      {reading.canHold && (
        <label className="check">
          <input
            type="checkbox"
            checked={held}
            disabled={!other}
            onChange={(e) => {
              setHeld(e.target.checked)
              setChosen(0)
              setPicked(new Map())
            }}
          />
          Take out the movement of the camera
        </label>
      )}
      <button className="plain" onClick={onBack}>
        Open another film
      </button>
    </header>
  )
  if (!rhythm || !field) return <Nothing top={top} analysis={analysis} />

  // An overtone is as many times faster as its base really is.
  const base = rateOf(analysis.rhythms[root]!, view.sound[root], picked.get(root))
  const rate = rhythm.multiple ? { ...base, frequency: rhythm.multiple.times * base.frequency, error: Math.min(rhythm.error, rhythm.multiple.times * base.error) } : base
  const others = couldBe(rhythm.frequency, analysis.rate, 120)
  const strongest = place ?? field.xr.reduce((best, _, c) => (swing(field, c) > swing(field, best) && motion.channels.some((ch) => ch.cell === c) ? c : best), motion.channels[0]!.cell)
  const overtones = groups[group]!.overtones
  const number = hertz(rate.frequency, rate.error)

  return (
    <main className="result">
      {top}
      <div className="poster">
        <section className="told" aria-label="What was found">
          <h2 ref={title} tabIndex={-1}>
            <span className="number" data-long={number.length > 5 || undefined}>
              <Figure text={number} />
            </span>{' '}
            times a second
          </h2>
          <p className="minute">
            {perMinute(rate.frequency, rate.error)} a minute, give or take {(rate.error * 60).toPrecision(1)}
          </p>
          <p className="far">
            The part that moves most goes <strong>{size(rhythm.size, perMm)}</strong> to each side.{' '}
            <button className="text" onClick={() => setRuler([])}>
              {perMm ? 'Set the length again' : 'Set a length to see it in millimetres'}
            </button>
          </p>
        </section>

        <section className="seen" aria-label="The enlarged picture">
          <Stage
            reading={reading}
            film={film}
            motion={motion}
            field={field}
            seen={rhythm.frequency}
            enlarge={by}
            mode={mode}
            running={running}
            clock={clock}
            where={where}
            place={place}
            onPlace={setPlace}
            ruler={ruler}
            onRulerEnd={() => setRuler(undefined)}
            onRuler={(p) => setRuler((r) => (r && r.length < 2 ? [...r, p] : [p]))}
          />
          {ruler && (
            <Ruler
              points={ruler}
              onCancel={() => setRuler(undefined)}
              onLength={(mm) => {
                setPerMm(Math.hypot(ruler[0]!.x - ruler[1]!.x, ruler[0]!.y - ruler[1]!.y) / mm)
                setRuler(undefined)
              }}
            />
          )}
          <div className="controls">
            <button className="main" onClick={() => setRunning(!running)}>
              {running ? 'Stop' : 'Play'}
            </button>
            <label className="slide">
              <span>
                <output>{by === 1 ? 'Not enlarged' : `Enlarged ${by} times`}</output>
              </span>
              <input type="range" min="0" max={SCALE.length - 1} step="1" value={nearestStep(by)} aria-label="Enlargement" aria-valuetext={by === 1 ? 'not enlarged' : `${by} times`} onChange={(e) => setEnlarge(SCALE[+e.target.value]!)} />
            </label>
            <fieldset className="pair">
              <legend className="unseen">What is shown</legend>
              {(['loop', 'film'] as const).map((m) => (
                <label key={m} className={mode === m ? 'on' : ''}>
                  <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
                  {m === 'loop' ? 'One swing, slowly' : 'The film itself'}
                </label>
              ))}
            </fieldset>
            <label className="check">
              <input type="checkbox" checked={where} onChange={(e) => setWhere(e.target.checked)} />
              Mark what moves
            </label>
          </div>
          <p className="spot" aria-live="polite">
            {place === undefined ? 'Choose a place in the picture to see what it did.' : `Here ${swing(field, place) < 1e-3 ? 'nothing moves at this rate.' : `it goes ${size(swing(field, place), perMm)} to each side, ${direction(field, place)}.`}`}
          </p>
        </section>

        <section className="doubted" aria-label="What speaks against it">
          <Notes rhythm={rhythm} analysis={analysis} rate={rate} verdict={view.sound[chosen]} hasSound={reading.hasSound} others={others} base={base} onPick={(f) => setPicked(new Map(picked).set(chosen, f))} />
          {overtones.length > 0 && (
            <div className="overtones">
              <h3 id="overtones">Overtones</h3>
              <p>The movement is not a plain swing, so it also shows at multiples of its rate. They belong to the same thing.</p>
              <div role="group" aria-labelledby="overtones">
                {[root, ...overtones]
                  .sort((a, b) => (analysis.rhythms[a]!.multiple?.times ?? 1) - (analysis.rhythms[b]!.multiple?.times ?? 1))
                  .map((i) => (
                    <button key={i} aria-pressed={i === chosen} onClick={() => setChosen(i)} aria-label={i === root ? 'The rate itself' : `${times(analysis.rhythms[i]!.multiple!.times)} the rate`}>
                      {analysis.rhythms[i]!.multiple?.times ?? 1}×
                    </button>
                  ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <figure className="second">
        <Bars frequency={rate.frequency} clock={clock} label={`${number} bars, one for each swing in a second`} />
        <figcaption>One second. There is a bar for every swing in it.</figcaption>
      </figure>

      {groups.length > 1 && (
        <nav className="others" aria-labelledby="others">
          <h2 id="others">{groups.length} rhythms in this film</h2>
          <ul>
            {groups.map((g, i) => {
              const r = analysis.rhythms[g.at]!
              const s = rateOf(r, view.sound[g.at], picked.get(g.at))
              return (
                <li key={g.at}>
                  <button data-ground={GROUNDS[i % GROUNDS.length]} aria-current={g.at === root} onClick={() => show(g.at)}>
                    <strong>
                      <Figure text={hertz(s.frequency, s.error)} />
                    </strong>
                    <span>{size(r.size, perMm)}</span>
                    <Bars frequency={s.frequency} />
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      )}

      <section className="proof" aria-label="As it was measured">
        <Trace motion={motion} cell={strongest} label={place === undefined ? 'The place that moves most, as it was measured' : 'The place you chose, as it was measured'} />
      </section>

      <footer className="keep">
        <button
          className="main"
          disabled={saving}
          onClick={async () => {
            setSaving(true)
            setProblem(undefined)
            try {
              await saveLoop(reading, motion, field, by, `${number} a second, ${by === 1 ? 'not enlarged' : `enlarged ${by} times`}`)
            } catch (e) {
              setProblem((e as Error).message)
            }
            setSaving(false)
          }}
        >
          {saving ? 'Making the film' : by === 1 ? 'Save the loop' : 'Save the enlarged loop'}
        </button>
        <button className="plain" onClick={() => saveTable(reading, table(reading, view, picked, perMm))}>
          Save the numbers (CSV)
        </button>
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
        <p className="aside">
          Measured from {motion.times.length} pictures, {analysis.rate.toFixed(1)} a second, at {motion.channels.length.toLocaleString('en')} points.
          {analysis.fleeting.length > 0 && ` Something also moved at about ${analysis.fleeting.slice(0, 3).map((f) => f.frequency.toFixed(1)).join(', ')} a second, but not steadily through the film, so it is not counted.`}
        </p>
      </footer>
    </main>
  )
}

/** A number with room around its point, which is the part that must not be overlooked. */
function Figure({ text }: { text: string }) {
  const [whole, rest] = text.split('.')
  return rest === undefined ? (
    text
  ) : (
    <>
      {whole}
      <i>.</i>
      {rest}
    </>
  )
}

const SCALE = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]
const nearestStep = (v: number) => SCALE.reduce((best, s, i) => (Math.abs(Math.log(s / v)) < Math.abs(Math.log(SCALE[best]! / v)) ? i : best), 0)

/** Which seconds of a longer film are measured. */
function Part({ reading, onPart }: { reading: Reading; onPart: (from: number) => void }) {
  const [from, setFrom] = useState(reading.from)
  const last = Math.max(0, Math.floor(reading.length - SECONDS))
  return (
    <form
      className="part"
      onSubmit={(e) => {
        e.preventDefault()
        onPart(from)
      }}
    >
      <label>
        From second
        <input type="number" min="0" max={last} step="1" value={Math.round(from)} onChange={(e) => setFrom(Math.max(0, Math.min(last, +e.target.value || 0)))} />
      </label>
      {Math.round(from) !== Math.round(reading.from) && <button className="plain">Measure this part</button>}
    </form>
  )
}

function Ruler({ points, onLength, onCancel }: { points: Point[]; onLength: (mm: number) => void; onCancel: () => void }) {
  const [mm, setMm] = useState('')
  const value = Number(mm.replace(',', '.'))
  return (
    <form
      className="ruler-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (points.length === 2 && value > 0) onLength(value)
      }}
    >
      <p>{points.length === 0 ? 'Choose one end of something whose length you know. With the keyboard: arrows, then Enter.' : points.length === 1 ? 'Now the other end.' : 'How long is it?'}</p>
      {points.length === 2 && (
        <>
          <label>
            Length in millimetres
            <input inputMode="decimal" autoFocus value={mm} onChange={(e) => setMm(e.target.value)} />
          </label>
          <button className="main" disabled={!(value > 0)}>
            Use it
          </button>
        </>
      )}
      <button type="button" className="plain" onClick={onCancel}>
        Cancel
      </button>
    </form>
  )
}
