// ─── Looking around in a panorama ────────────────────────────────────────────
// The whole turn is a picture twice as wide as it is high. A small shader of our
// own shows the part that is looked at: the viewer of models is not loaded.

import type { Proof } from './types'

/** Where it looks: degrees clockwise from the y of the project, degrees over the horizon, and how much it sees from top to bottom. */
export interface Gaze { deg: number; up: number; field: number }
export const LEAST_FIELD = 25, MOST_FIELD = 100
export const turned = (d: number): number => ((d % 360) + 360) % 360
export const gaze = (g: Gaze): Gaze => ({ deg: turned(g.deg), up: Math.max(-89, Math.min(89, g.up)), field: Math.max(LEAST_FIELD, Math.min(MOST_FIELD, g.field)) })

/** The whole turn, and not a wide photo of a phone. */
export const isWhole = (p: Pick<Proof, 'kind' | 'read'>): boolean => p.kind === 'panorama' && (p.read.pano?.projection ?? 'equirectangular') === 'equirectangular' && (p.read.pano?.acrossDeg ?? 360) >= 359

/** Where a direction falls on the window, from 0 to 1 from its top left corner. Null: behind, or outside. */
export function onWindow(g: Gaze, deg: number, up: number, shape: number): { x: number; y: number } | null {
  const r = Math.PI / 180, a = (deg - g.deg) * r, b = up * r, c = g.up * r, x = Math.sin(a) * Math.cos(b), y0 = Math.sin(b), z0 = Math.cos(a) * Math.cos(b), y = y0 * Math.cos(c) - z0 * Math.sin(c), z = z0 * Math.cos(c) + y0 * Math.sin(c), k = Math.tan((g.field * r) / 2)
  if (z <= 0.01) return null
  const u = 0.5 + x / z / k / shape / 2, v = 0.5 - y / z / k / 2
  return u < 0 || u > 1 || v < 0 || v > 1 ? null : { x: u, y: v }
}
/** The direction under a point of the window: the other way round. */
export function underWindow(g: Gaze, x: number, y: number, shape: number): { deg: number; up: number } {
  const r = Math.PI / 180, k = Math.tan((g.field * r) / 2), a = (x - 0.5) * 2 * k * shape, b = (0.5 - y) * 2 * k, c = g.up * r, up = b * Math.cos(c) + Math.sin(c), z = Math.cos(c) - b * Math.sin(c)
  return { deg: turned(g.deg + Math.atan2(a, z) / r), up: Math.atan2(up, Math.hypot(a, z)) / r }
}

const VERTEX = `#version 300 es
in vec2 p; out vec2 q; void main(){ q = p; gl_Position = vec4(p, 0., 1.); }`
const FRAGMENT = `#version 300 es
precision highp float; in vec2 q; out vec4 ink; uniform sampler2D pic; uniform vec4 g; uniform float shape;
void main(){ float k = tan(g.z * .5), c = cos(g.y), s = sin(g.y); vec3 d = vec3(q.x * k * shape, q.y * k, 1.);
  d = vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s); float lon = atan(d.x, d.z) + g.x, lat = atan(d.y, length(d.xz));
  ink = texture(pic, vec2(.5 + lon / 6.283185307, .5 - lat / 3.141592654)); }`

export interface Around { show: (picture: ImageBitmap) => void; look: (g: Gaze, /** Degrees of the middle of the picture. */ centre: number) => void; close: () => void; /** The longest side that it can draw. */ most: number }
/** Null: this browser has no WebGL, and the picture is shown flat. */
export function around(canvas: HTMLCanvasElement): Around | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null
  let program: WebGLProgram | null = null, last: ImageBitmap | null = null, now: { g: Gaze; centre: number } | null = null
  const make = (): boolean => {
    program = gl.createProgram()!
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s) }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return true
  }
  const send = (): void => { if (last && !gl.isContextLost()) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, last) }
  const draw = (): void => {
    if (!now || !last || !program || gl.isContextLost()) return
    const r = Math.PI / 180, w = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio))), h = Math.max(1, Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio)))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h); gl.uniform4f(gl.getUniformLocation(program, 'g'), (now.g.deg - now.centre) * r, now.g.up * r, now.g.field * r, 0); gl.uniform1f(gl.getUniformLocation(program, 'shape'), w / h); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const lost = (e: Event): void => e.preventDefault(), again = (): void => { if (make()) { send(); draw() } }
  canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', again)
  if (!make()) return null
  return {
    most: Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number),
    show: (p) => { last?.close(); last = p; send(); draw() }, look: (g, centre) => { now = { g, centre }; draw() },
    // A page keeps few of them: it is given back, and not left for later. The canvas may be used again at once.
    close: () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', again); last?.close(); last = null; program = null },
  }
}
