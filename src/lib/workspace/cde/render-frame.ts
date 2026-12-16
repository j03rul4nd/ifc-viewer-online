// Renders one model in a hidden embedded viewer (`?embed=1`): hands it the
// bytes, waits for `model-loaded`, asks `ifcviewer:capture` for a cover and an
// orbit clip, and removes the frame (and with it the WASM memory) afterwards.
// Nothing leaves the browser.

import { CLIP, RENDER_TIMEOUT_MS, keepClip, type RenderPlan, type RenderResult } from './render-queue'

export async function renderInFrame(blob: Blob, name: string, plan: Exclude<RenderPlan, 'none'>, timeoutMs = RENDER_TIMEOUT_MS): Promise<RenderResult | null> {
  if (typeof document === 'undefined') return null
  const base = import.meta.env.BASE_URL ?? '/'
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.title = ''
  // In the layout (an offscreen or hidden frame may not get animation frames),
  // but invisible and out of the way.
  frame.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:400px;border:0;opacity:0;pointer-events:none;z-index:-1'
  frame.src = `${base}?embed=1&ui=minimal&validate=0`
  const requestId = `cover-${Math.random().toString(36).slice(2)}`
  let done: (r: RenderResult | null) => void = () => {}
  const result = new Promise<RenderResult | null>((res) => { done = res })
  const onMsg = async (e: MessageEvent) => {
    if (e.source !== frame.contentWindow || e.origin !== location.origin) return
    const d = e.data as { source?: string; type?: string; requestId?: string; cover?: unknown; clip?: unknown } | null
    if (d?.source !== 'ifc-validator') return
    if (d.type === 'ready') {
      const bytes = await blob.arrayBuffer()
      frame.contentWindow?.postMessage({ type: 'ifcviewer:load-bytes', name, bytes, requestId }, location.origin, [bytes])
    } else if (d.type === 'model-error' && d.requestId === requestId) {
      done(null)
    } else if (d.type === 'model-loaded' && d.requestId === requestId) {
      frame.contentWindow?.postMessage({ type: 'ifcviewer:capture', requestId, cover: true, clip: plan === 'clip' ? CLIP : false }, location.origin)
    } else if (d.type === 'capture-result' && d.requestId === requestId) {
      done(d.cover instanceof Blob ? { image: d.cover, clip: keepClip(d.clip instanceof Blob ? d.clip : undefined) } : null)
    }
  }
  addEventListener('message', onMsg)
  const timer = setTimeout(() => done(null), timeoutMs)
  document.body.appendChild(frame)
  try {
    return await result
  } finally {
    clearTimeout(timer)
    removeEventListener('message', onMsg)
    frame.src = 'about:blank'
    frame.remove()
  }
}
