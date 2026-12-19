import type { Analysis, Motion, Verdict } from '@thrum/core'

/** The film measured in one of two ways: as it is, or against the still part of the scene. */
export interface View {
  motion: Motion
  analysis: Analysis
  /** What the sound says about each rhythm, in the same order. */
  sound: (Verdict | undefined)[]
}

export interface Reading {
  name: string
  /** Seconds of the film that were measured, on its own clock. */
  from: number
  to: number
  /** Length of the whole film. */
  length: number
  hasSound: boolean
  /** Did the camera move? Then `view` is measured against the still part of the scene. */
  held: boolean
  /** Is there enough in the picture to take the camera's movement out? */
  canHold: boolean
  view: View
  /** The first picture, at up to 1280 pixels. */
  picture: ImageBitmap
}

export interface Ask {
  film: Blob
  name: string
  from: number
  seconds: number
}

export type Answer =
  | { type: 'picture'; picture: ImageBitmap }
  | { type: 'progress'; done: number; all: number }
  | { type: 'counting' }
  | { type: 'reading'; reading: Reading }
  /** Measured the other way: with the camera's movement if `held`, without it if not. */
  | { type: 'other'; view: View }
  | { type: 'failed'; why: string }

export type Task = { type: 'first'; width: number; height: number; data: Float32Array; rows: [number, number] } | { type: 'frame'; n: number; data: Float32Array }
export type Done = { n: number; shifts: Float32Array; light: Float32Array }
