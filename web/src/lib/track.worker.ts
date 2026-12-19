import { Tracker, grey } from '@thrum/core'
import type { Done, Task } from './types.ts'

// One of several: follows its own rows of cells through the film.

let tracker: Tracker
let size = { width: 0, height: 0 }

onmessage = ({ data }: MessageEvent<Task>) => {
  if (data.type === 'first') {
    size = data
    tracker = new Tracker(grey(size.width, size.height, data.data), { rows: data.rows })
    postMessage({ cells: tracker.cells, channels: tracker.channels })
    return
  }
  const shifts = tracker.next(grey(size.width, size.height, data.data))
  const light = tracker.light.slice()
  postMessage({ n: data.n, shifts, light } satisfies Done, { transfer: [shifts.buffer, light.buffer] })
}
