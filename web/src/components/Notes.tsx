import type { Analysis, Rhythm, Verdict } from '@thrum/core'
import { hertz, times, type Rate } from '../lib/words.ts'

interface Props {
  rhythm: Rhythm
  analysis: Analysis
  rate: Rate
  /** Of the movement itself, if this is an overtone. */
  base: Rate
  verdict: Verdict | undefined
  hasSound: boolean
  others: number[]
  onPick: (frequency: number) => void
}

/** What speaks against the number, and what it could be instead. */
export function Notes({ rhythm, analysis, rate, base, verdict, hasSound, others, onPick }: Props) {
  const seen = hertz(rhythm.frequency, rhythm.error)
  const pictures = analysis.rate.toFixed(0)
  if (rhythm.multiple) {
    const shown = Math.abs(rate.frequency - rhythm.frequency) < 0.1
    return (
      <p className="overtone">
        This is an overtone: {times(rhythm.multiple.times)} {hertz(base.frequency, base.error)}
        {shown ? '.' : `. That is too fast for a film of ${pictures} pictures a second and shows up at ${seen} instead.`}
      </p>
    )
  }
  return (
    <div className="notes">
      {rate.by === 'sound' && (
        <p className="strong">
          The film seems to show {seen}. That is an illusion: with {pictures} pictures a second, anything faster than {(analysis.rate / 2).toFixed(0)} looks slower than it is. In the sound there are tones at {heard(verdict!)} times {verdict!.fine.toFixed(2)}, and those fit only this rate.
        </p>
      )}
      {rate.by !== 'sound' && verdict && <p>The sound of the film has the same rhythm.</p>}
      {rate.by === 'person' && (
        <p className="strong">
          You chose this rate. The film shows {seen}, and looks the same for both.
        </p>
      )}
      {rate.by !== 'sound' && !verdict && (
        <div className="other">
          {rate.by === 'picture' && (
            <p>
              A film of {pictures} pictures a second cannot tell {seen} from {hertz(others[1]!, Math.max(rhythm.error, 0.05))} or faster. {hasSound ? 'The sound does not settle it.' : 'There is no sound to ask.'}
            </p>
          )}
          <details>
            <summary>Choose another rate</summary>
            <p>If you know which one is true, choose it. If not, film it again with another number of pictures a second: only the true rate stays.</p>
            <div role="group" aria-label="Possible rates">
              {others.slice(0, 7).map((f) => (
                <button key={f} aria-pressed={Math.abs(f - rate.frequency) < 1e-6} onClick={() => onPick(f)}>
                  {hertz(f, Math.max(rhythm.error, 0.05))}
                </button>
              ))}
            </div>
          </details>
        </div>
      )}
      {rhythm.doubts.includes('light') && <p>The brightness changes in step as well. So this may be a lamp, a display, or something that turns, and not a part that shakes.</p>}
      {rhythm.doubts.includes('camera') && <p>The camera swung at this rate too. Put it down and film again to be sure.</p>}
    </div>
  )
}

function heard({ heard }: Verdict): string {
  const some = heard.filter((k) => k > 1).slice(0, 4)
  return `${some.slice(0, -1).join(', ')} and ${some.at(-1)}`
}
