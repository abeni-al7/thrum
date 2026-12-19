import type { Cells, Field } from '@thrum/core'

// Draws a picture whose parts are moved by a field: a sheet of small triangles is pulled about, with the picture on it.

const VERTEX = `attribute vec2 at; attribute vec4 wave; uniform vec2 turn; uniform vec2 size; uniform float most; varying vec2 spot;
void main() {
  vec2 d = vec2(wave.x * turn.x - wave.y * turn.y, wave.z * turn.x - wave.w * turn.y);
  float l = length(d);
  if (l > 0.0) d *= most * tanh2(l / most) / l;
  spot = at / size;
  vec2 p = (at + d) / size;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`.replace('void main', 'float tanh2(float x) { float e = exp(-2.0 * min(x, 20.0)); return (1.0 - e) / (1.0 + e); }\nvoid main')
const FRAGMENT = `precision mediump float; uniform sampler2D film; varying vec2 spot; void main() { gl_FragColor = texture2D(film, spot); }`

export class Warp {
  readonly #gl: WebGLRenderingContext
  readonly #at: Record<'turn' | 'size' | 'most', WebGLUniformLocation>
  readonly #waves: WebGLBuffer
  #count = 0
  #cells: Cells
  #size: [number, number]

  /** `size` is that of the picture that was measured; the canvas may have more pixels. */
  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, cells: Cells, size: [number, number]) {
    const gl = canvas.getContext('webgl', { alpha: false, preserveDrawingBuffer: true, antialias: true }) as WebGLRenderingContext | null
    if (!gl) throw new Error('no WebGL')
    this.#gl = gl
    this.#cells = cells
    this.#size = size
    const program = gl.createProgram()!
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, text)
      gl.compileShader(s)
      gl.attachShader(program, s)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'shader')
    gl.useProgram(program)
    this.#at = { turn: gl.getUniformLocation(program, 'turn')!, size: gl.getUniformLocation(program, 'size')!, most: gl.getUniformLocation(program, 'most')! }

    // The corners of the sheet sit on the middles of the cells, and one more row on each side reaches the rim.
    const { columns, rows, x, y } = cells
    const xs = [0, ...Array.from({ length: columns }, (_, i) => x[i]! + 0.5), size[0]]
    const ys = [0, ...Array.from({ length: rows }, (_, i) => y[i * columns]! + 0.5), size[1]]
    const corners = new Float32Array(ys.flatMap((v) => xs.flatMap((u) => [u, v])))
    const w = xs.length
    const index: number[] = []
    for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < w - 1; c++) index.push(r * w + c, r * w + c + 1, r * w + w + c, r * w + c + 1, r * w + w + c + 1, r * w + w + c)
    this.#count = index.length
    const place = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, place)
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, 'at')
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()!)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW)
    this.#waves = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#waves)
    const wave = gl.getAttribLocation(program, 'wave')
    gl.enableVertexAttribArray(wave)
    gl.vertexAttribPointer(wave, 4, gl.FLOAT, false, 0, 0)
    gl.uniform2f(this.#at.size, ...size)

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }

  picture(source: TexImageSource): void {
    const gl = this.#gl
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source)
  }

  field(f: Field, enlarge: number): void {
    const { columns, rows } = this.#cells
    const gl = this.#gl
    const data = new Float32Array((columns + 2) * (rows + 2) * 4)
    const held = (v: number, top: number) => Math.max(0, Math.min(top - 1, v))
    for (let r = 0, i = 0; r < rows + 2; r++)
      for (let c = 0; c < columns + 2; c++, i += 4) {
        // The rim itself stays where it is, so that no gap opens at the edge of the picture.
        const rim = r === 0 || c === 0 || r === rows + 1 || c === columns + 1 ? 0 : enlarge
        const k = held(r - 1, rows) * columns + held(c - 1, columns)
        data.set([f.xr[k]! * rim, f.xi[k]! * rim, f.yr[k]! * rim, f.yi[k]! * rim], i)
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#waves)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
  }

  /** `turn` is how far through the wave it is, in radians. */
  draw(turn: number): void {
    const gl = this.#gl
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.uniform2f(this.#at.turn, Math.cos(turn), Math.sin(turn))
    // However far it is enlarged, no part goes further than this, or the sheet would fold over itself.
    gl.uniform1f(this.#at.most, this.#size[0] / 16)
    gl.drawElements(gl.TRIANGLES, this.#count, gl.UNSIGNED_SHORT, 0)
  }
}
