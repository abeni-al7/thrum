import { ALL_FORMATS, AudioSampleSink, BlobSource, Input, VideoSampleSink, type InputAudioTrack } from 'mediabunny'
import { analyse, couldBe, fromRgba, gather, listen, steady, tones, type Cells, type Channel, type Motion, type Tones } from '@thrum/core'
import type { Answer, Ask, Done, Task, View } from './types.ts'

// Reads the film, hands every picture to the trackers, and makes sense of what they saw.

/** Longer side of the picture that is measured. More pixels cost time and add little: film noise grows as well. */
const SIDE = 640
const SHOWN = 1280
/** Less than this, in pixels, and the camera stood still. */
const STILL = 0.3
/** Pictures that may wait for the trackers, so that a long film does not fill the memory. */
const WAITING = 6

const say = (a: Answer, transfer: Transferable[] = []) => postMessage(a, { transfer })

class Refusal extends Error {}

onmessage = ({ data }: MessageEvent<Ask>) => {
  read(data).catch((e: unknown) => say({ type: 'failed', why: e instanceof Refusal ? e.message : 'This file could not be read. It may be damaged, or cut off.' }))
}

async function read({ film, name, from, seconds }: Ask): Promise<void> {
  using input = new Input({ source: new BlobSource(film), formats: ALL_FORMATS })
  if (!(await input.canRead())) throw new Refusal('This is not a film that can be read here. MP4, MOV, WebM and MKV work.')
  const track = await input.getPrimaryVideoTrack()
  if (!track) throw new Refusal('There is no picture in this file, only sound.')
  if (!(await track.canDecode())) throw new Refusal(`This browser cannot unpack films of this kind${track.codec ? ` (${track.codec})` : ''}. Try another browser, or save the film as MP4 with H.264.`)
  const start = await track.getFirstTimestamp()
  const length = (await track.computeDuration()) - start
  from = Math.max(0, Math.min(from, length - 1))
  const to = Math.min(length, from + seconds)
  const { averagePacketRate } = await track.computePacketStats(200)
  const all = Math.max(1, Math.round(averagePacketRate * (to - from)))
  if (all < 24) throw new Refusal('This film is too short. A rhythm has to be seen at least three times, so film for five seconds or more.')

  const [w, h] = [track.displayWidth, track.displayHeight]
  const scale = Math.min(1, SIDE / Math.max(w, h))
  const canvas = new OffscreenCanvas(Math.round(w * scale), Math.round(h * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })!
  ctx.imageSmoothingQuality = 'high'
  const { width, height } = canvas

  const times: number[] = []
  const answers: Done[][] = []
  let crew: Crew | undefined
  let picture: ImageBitmap | undefined
  try {
    for await (const sample of new VideoSampleSink(track).samples(start + from, start + to)) {
      sample.draw(ctx, 0, 0, width, height)
      const grey = fromRgba(ctx.getImageData(0, 0, width, height).data, width, height)
      if (!crew) {
        const s = Math.min(1, SHOWN / Math.max(w, h))
        const large = new OffscreenCanvas(Math.round(w * s), Math.round(h * s))
        const c = large.getContext('2d')!
        c.imageSmoothingQuality = 'high'
        sample.draw(c, 0, 0, large.width, large.height)
        picture = large.transferToImageBitmap()
        say({ type: 'picture', picture: await createImageBitmap(picture) })
        crew = new Crew(grey.data, width, height, answers)
      }
      times.push(sample.timestamp)
      sample.close()
      await crew.follow(times.length - 1, grey.data)
      if (times.length % 5 === 0) say({ type: 'progress', done: Math.min(times.length, all), all })
    }
    if (!crew || !picture || times.length < 24) throw new Refusal('There are too few pictures in this part of the film.')
    await crew.finish()
  } catch (e) {
    crew?.dismiss()
    throw e
  }
  say({ type: 'counting' })
  const { cells, channels } = crew.plan()
  crew.dismiss()
  if (!channels.length) throw new Refusal('There is nothing in this picture to hold on to: no edges, no marks, no texture. Film something with more detail, or put a sticker on it.')
  const shifts = answers.map((parts) => join(parts.map((p) => p.shifts)))
  const lights = answers.map((parts) => parts.reduce((sum, p) => sum.map((v, i) => v + p.light[i]!), new Float32Array(parts[0]!.light.length)))
  const motion = gather({ width, height }, cells, channels, times, shifts, lights)
  if (motion.channels.length < 6) throw new Refusal('The picture changes so much that nothing could be followed through it. Put the camera down, or film from further away.')

  const track2 = await input.getPrimaryAudioTrack()
  const sound = track2 ? await hear(track2, times[0]!, times.at(-1)!).catch(() => undefined) : undefined
  const view = (m: Motion, camera?: Float64Array[]): View => {
    const analysis = analyse(m, camera)
    const heard = analysis.rhythms.map((r) => (sound && !r.multiple ? listen(sound, couldBe(r.frequency, analysis.rate, 120), r.error).best : undefined))
    return { motion: m, analysis, sound: heard }
  }
  const still = steady(motion)
  const held = !!still && still.moved > STILL
  const first = held ? view(still.motion, still.camera) : view(motion)
  say({ type: 'reading', reading: { name, from, to, length, hasSound: !!sound, held, canHold: !!still, view: first, picture } }, [picture])
  // The other way of measuring is seldom asked for, so nobody has to wait for it.
  if (still) say({ type: 'other', view: held ? view(motion) : view(still.motion, still.camera) })
}

/** The sound of the same seconds, both sides of a stereo film mixed. */
async function hear(track: InputAudioTrack, from: number, to: number): Promise<Tones | undefined> {
  if (!(await track.canDecode())) return undefined
  const rate = track.sampleRate
  const samples = new Float32Array(Math.round((to - from) * rate))
  let loud = 0
  for await (const part of new AudioSampleSink(track).samples(from, to)) {
    const first = Math.round((part.timestamp - from) * rate)
    for (let c = 0; c < part.numberOfChannels; c++) {
      const one = new Float32Array(part.numberOfFrames)
      part.copyTo(one, { planeIndex: c, format: 'f32-planar' })
      one.forEach((v, i) => {
        if (first + i >= 0 && first + i < samples.length) samples[first + i]! += v
        loud = Math.max(loud, Math.abs(v))
      })
    }
    part.close()
  }
  return loud > 1e-4 ? tones(samples, rate) : undefined
}

function join(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** The trackers, each with its own rows of the picture. */
class Crew {
  #workers: Worker[]
  #plans: { cells: Cells; channels: Channel[] }[] = []
  #answers: Done[][]
  #open = 0
  #wake: (() => void) | undefined
  #failed = false

  constructor(first: Float32Array, width: number, height: number, answers: Done[][]) {
    this.#answers = answers
    const rows = Math.ceil(height / 16)
    const count = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1, Math.floor(rows / 4)))
    this.#workers = Array.from({ length: count }, (_, k) => {
      const worker = new Worker(new URL('./track.worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = () => {
        this.#failed = true
        this.#wake?.()
      }
      worker.onmessage = ({ data }: MessageEvent<Done | { cells: Cells; channels: Channel[] }>) => {
        if ('cells' in data) this.#plans[k] = data
        else {
          ;(this.#answers[data.n] ??= [])[k] = data
          this.#open--
          this.#wake?.()
        }
      }
      const to = k === count - 1 ? rows : Math.round(((k + 1) * rows) / count)
      worker.postMessage({ type: 'first', width, height, data: first, rows: [Math.round((k * rows) / count), to] } satisfies Task)
      return worker
    })
  }

  async #until(open: number): Promise<void> {
    while (this.#open > open && !this.#failed) await new Promise<void>((done) => (this.#wake = done))
    if (this.#failed) throw new Error('a tracker stopped')
  }

  async follow(n: number, data: Float32Array): Promise<void> {
    await this.#until(WAITING * this.#workers.length)
    this.#open += this.#workers.length
    for (const w of this.#workers) w.postMessage({ type: 'frame', n, data } satisfies Task)
  }

  finish = () => this.#until(0)
  plan = () => ({ cells: this.#plans[0]!.cells, channels: this.#plans.flatMap((p) => p.channels) })
  dismiss = () => this.#workers.forEach((w) => w.terminate())
}
