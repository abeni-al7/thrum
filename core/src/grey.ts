// Grey pictures: numbers from 0 to 255 in rows.

export interface Grey {
  width: number
  height: number
  data: Float32Array
}

export const grey = (width: number, height: number, data: Float32Array = new Float32Array(width * height)): Grey => ({ width, height, data })

/** From RGBA, as a canvas gives it. */
export function fromRgba(rgba: ArrayLike<number>, width: number, height: number, out = grey(width, height)): Grey {
  for (let i = 0, p = 0; i < out.data.length; i++, p += 4) out.data[i] = 0.299 * rgba[p]! + 0.587 * rgba[p + 1]! + 0.114 * rgba[p + 2]!
  return out
}

/** Blurs a little (1 4 6 4 1 in both directions). Finding small shifts needs soft edges. */
export function soften({ width: w, height: h, data }: Grey): Grey {
  const row = new Float32Array(w * h)
  const out = grey(w, h)
  for (let y = 0; y < h; y++) {
    const i = y * w
    for (let x = 0; x < w; x++) {
      const rim = x < 2 || x > w - 3
      const a = rim ? data[i + Math.max(0, x - 2)]! : data[i + x - 2]!
      const b = rim ? data[i + Math.max(0, x - 1)]! : data[i + x - 1]!
      const c = rim ? data[i + Math.min(w - 1, x + 1)]! : data[i + x + 1]!
      const d = rim ? data[i + Math.min(w - 1, x + 2)]! : data[i + x + 2]!
      row[i + x] = (a + d + 4 * (b + c) + 6 * data[i + x]!) / 16
    }
  }
  for (let y = 0; y < h; y++) {
    const i = y * w
    const a = Math.max(0, y - 2) * w
    const b = Math.max(0, y - 1) * w
    const c = Math.min(h - 1, y + 1) * w
    const d = Math.min(h - 1, y + 2) * w
    for (let x = 0; x < w; x++) out.data[i + x] = (row[a + x]! + row[d + x]! + 4 * (row[b + x]! + row[c + x]!) + 6 * row[i + x]!) / 16
  }
  return out
}

/** Half the size, from a picture that was softened. */
export function half(g: Grey): Grey {
  const out = grey(g.width >> 1, g.height >> 1)
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.data[y * out.width + x] = g.data[2 * y * g.width + 2 * x]!
  return out
}
