// ─── 2D overlays painted on every cinematic frame ─────────────────────────────
// Soft circular vignette crop on black, and the big title card. Plain
// Canvas 2D, source-over only, so it works on opaque (alpha:false) encoders.

export interface Ctx2D {
  canvas: { width: number; height: number }
  save(): void
  restore(): void
  fillStyle: string | CanvasGradient | CanvasPattern
  globalAlpha: number
  font: string
  textAlign: CanvasTextAlign
  textBaseline: CanvasTextBaseline
  fillRect(x: number, y: number, w: number, h: number): void
  fillText(text: string, x: number, y: number, maxWidth?: number): void
  measureText(text: string): { width: number }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient
}

/** Inner/outer radius (px) of the vignette for `radius` (1 = touches the frame's half-diagonal). */
export function vignetteRadii(w: number, h: number, radius: number, softness = 0.35): { inner: number; outer: number } {
  const half = Math.hypot(w, h) / 2
  const outer = Math.max(1, radius * half)
  return { inner: Math.max(0, outer * (1 - softness)), outer }
}

/**
 * Darken everything outside a soft circle and lift the inside a hair, so the
 * disc reads even on an empty black frame (the reference reels' look).
 * radius ≥ 1.4 draws nothing.
 */
export function drawVignette(ctx: Ctx2D, radius: number, softness = 0.35, glow = 0.045): void {
  if (radius >= 1.4) return
  const { width: w, height: h } = ctx.canvas
  const { inner, outer } = vignetteRadii(w, h, radius, softness)
  ctx.save()
  if (glow > 0) {
    const l = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, outer)
    l.addColorStop(0, `rgba(255,255,255,${glow})`) // theme-allow-color: drawn into the video frame
    l.addColorStop(0.75, `rgba(255,255,255,${glow * 0.6})`) // theme-allow-color: drawn into the video frame
    l.addColorStop(1, 'rgba(255,255,255,0)') // theme-allow-color: drawn into the video frame
    ctx.fillStyle = l
    ctx.globalAlpha = 1
    ctx.fillRect(0, 0, w, h)
  }
  const g = ctx.createRadialGradient(w / 2, h / 2, inner, w / 2, h / 2, outer)
  g.addColorStop(0, 'rgba(0,0,0,0)') // theme-allow-color: drawn into the video frame
  g.addColorStop(1, 'rgba(0,0,0,1)') // theme-allow-color: drawn into the video frame
  ctx.fillStyle = g
  ctx.globalAlpha = 1
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** Big, centred, letter-spaced title ("RESULT"-style). */
export function drawTitle(ctx: Ctx2D, text: string, alpha: number, y01 = 0.5): void {
  if (alpha <= 0 || !text.trim()) return
  const { width: w, height: h } = ctx.canvas
  const label = text.trim().toUpperCase()
  let size = Math.round(Math.min(w, h) * 0.16)
  ctx.save()
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const font = (s: number) => `800 ${s}px Inter, "Helvetica Neue", Arial, sans-serif`
  ctx.font = font(size)
  const maxW = w * 0.86
  const mw = ctx.measureText(label).width
  if (mw > maxW) { size = Math.max(12, Math.floor((size * maxW) / mw)); ctx.font = font(size) }
  ctx.fillStyle = 'rgba(0,0,0,0.35)' // theme-allow-color: drawn into the video frame
  const y = h * Math.min(0.95, Math.max(0.05, y01))
  ctx.fillText(label, w / 2 + size * 0.03, y + size * 0.04, maxW)
  ctx.fillStyle = '#ffffff' // theme-allow-color: drawn into the video frame
  ctx.fillText(label, w / 2, y, maxW)
  ctx.restore()
}
