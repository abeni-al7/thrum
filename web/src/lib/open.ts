import type { Answer, Ask, Reading, View } from './types.ts'

/** Seconds that are measured if nobody says otherwise: enough for a sharp answer, short enough to wait for. */
export const SECONDS = 12

export interface Progress {
  picture?: ImageBitmap
  share: number
  counting: boolean
}

export function readFilm(ask: Ask, onProgress: (p: Partial<Progress>) => void, onOther: (v: View) => void): { result: Promise<Reading>; stop: () => void } {
  const worker = new Worker(new URL('./read.worker.ts', import.meta.url), { type: 'module' })
  const result = new Promise<Reading>((done, fail) => {
    worker.onerror = () => fail(new Error('The film could not be measured. Load the page again and try once more.'))
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data.type === 'picture') onProgress({ picture: data.picture })
      else if (data.type === 'progress') onProgress({ share: data.done / data.all })
      else if (data.type === 'counting') onProgress({ share: 1, counting: true })
      else if (data.type === 'reading') {
        done(data.reading)
        if (!data.reading.canHold) worker.terminate()
      } else {
        worker.terminate()
        if (data.type === 'other') onOther(data.view)
        else fail(new Error(data.why))
      }
    }
  })
  worker.postMessage(ask)
  return { result, stop: () => worker.terminate() }
}

export const EXAMPLES = [
  { file: 'washing-machine', title: 'A washing machine spinning', note: 'Held in hand, 30 pictures a second. The picture alone gets it wrong.' },
  { file: 'spring-table', title: 'Springs on a laboratory table', note: 'One slow swing, and how far each part goes.' },
  { file: 'clock', title: 'The works of a pendulum clock', note: 'One swing and its many overtones.' },
] as const

export async function example(file: string): Promise<Blob> {
  const answer = await fetch(`/examples/${file}.webm`)
  if (!answer.ok) throw new Error('The example could not be loaded. Check the connection and try again.')
  return answer.blob()
}
