import { useCallback, useEffect, useRef, useState } from 'react'
import { Measuring } from './components/Measuring.tsx'
import { Result } from './components/Result.tsx'
import { Start } from './components/Start.tsx'
import { example, readFilm, SECONDS, type Progress } from './lib/open.ts'
import type { Ask, Reading } from './lib/types.ts'

type State = { at: 'start'; error?: string } | { at: 'measuring'; name: string; progress: Progress } | { at: 'result'; reading: Reading; film: Blob }

export function App() {
  const [state, setState] = useState<State>({ at: 'start' })
  const stop = useRef<() => void>(undefined)

  const measure = useCallback(async (ask: Ask) => {
    stop.current?.()
    setState({ at: 'measuring', name: ask.name, progress: { share: 0, counting: false } })
    const { result, stop: halt } = readFilm(ask, (p) => setState((s) => (s.at === 'measuring' ? { ...s, progress: { ...s.progress, ...p } } : s)))
    stop.current = halt
    try {
      setState({ at: 'result', reading: await result, film: ask.film })
    } catch (e) {
      setState({ at: 'start', error: (e as Error).message })
    }
  }, [])

  const open = useCallback((film: File) => void measure({ film, name: film.name, from: 0, seconds: SECONDS }), [measure])
  const openExample = useCallback(
    async (file: string, title: string) => {
      setState({ at: 'measuring', name: title, progress: { share: 0, counting: false } })
      try {
        await measure({ film: await example(file), name: title, from: 0, seconds: SECONDS })
      } catch (e) {
        setState({ at: 'start', error: (e as Error).message })
      }
    },
    [measure],
  )
  const back = useCallback(() => {
    stop.current?.()
    setState({ at: 'start' })
  }, [])

  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault()
    const drop = (e: DragEvent) => {
      e.preventDefault()
      const film = e.dataTransfer?.files[0]
      if (film) open(film)
    }
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    return () => {
      removeEventListener('dragover', over)
      removeEventListener('drop', drop)
    }
  }, [open])

  useEffect(() => void scrollTo(0, 0), [state.at])

  if (state.at === 'measuring') return <Measuring name={state.name} progress={state.progress} onStop={back} />
  if (state.at === 'result')
    return (
      <Result
        key={`${state.reading.name} ${state.reading.from} ${state.reading.to}`}
        reading={state.reading}
        film={state.film}
        onBack={back}
        onPart={(from) => void measure({ film: state.film, name: state.reading.name, from, seconds: SECONDS })}
      />
    )
  return <Start error={state.error} onFilm={open} onExample={openExample} />
}
