// Reads a film with ffmpeg, for trying the core on real ones outside the browser.

import { execFileSync, spawn } from 'node:child_process'
import { grey, type Grey } from '../src/index.ts'

export async function* frames(path: string, { from = 0, seconds = 10, side = 640, every = 1 } = {}): AsyncGenerator<{ t: number; g: Grey }> {
  const [w, h, rate] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,avg_frame_rate', '-of', 'csv=p=0', path]).toString().trim().split(',')
  const s = Math.min(1, side / Math.max(+w!, +h!))
  const [width, height] = [2 * Math.round((+w! * s) / 2), 2 * Math.round((+h! * s) / 2)]
  const [a, b] = rate!.split('/').map(Number)
  const ff = spawn('ffmpeg', ['-v', 'error', '-ss', String(from), '-i', path, '-t', String(seconds), '-vf', `select=not(mod(n\\,${every})),scale=${width}:${height}:flags=area`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'])
  const size = width * height
  let rest: Buffer = Buffer.alloc(0)
  let n = 0
  for await (const part of ff.stdout as AsyncIterable<Buffer>) {
    rest = rest.length ? Buffer.concat([rest, part]) : part
    while (rest.length >= size) {
      yield { t: (n++ * every * b!) / a!, g: grey(width, height, Float32Array.from(rest.subarray(0, size))) }
      rest = rest.subarray(size)
    }
  }
}
