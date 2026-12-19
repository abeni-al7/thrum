import type { ReactNode } from 'react'
import type { Analysis } from '@thrum/core'

export function Nothing({ top, analysis }: { top: ReactNode; analysis: Analysis }) {
  return (
    <main className="result nothing">
      {top}
      <section>
        <h2>Nothing in this film shakes steadily.</h2>
        <p>
          A movement counts if it comes back at least three times, at the same rate, in the first and in the second half of the film. Here that means {(3 / analysis.duration).toFixed(1)} times a second or more, up to {(analysis.rate / 2).toFixed(0)}.
        </p>
        {analysis.fleeting.length > 0 && <p>Something moved at about {analysis.fleeting.slice(0, 3).map((f) => f.frequency.toFixed(1)).join(', ')} a second, but it did not last.</p>}
        <p>It may help to film from closer, so that the same shake covers more of the picture, or to film for longer.</p>
      </section>
    </main>
  )
}
