// Records one clip in one language and orientation from the real app.
//
// Frames come from Chrome's own screencast (CDP Page.startScreencast) as
// high-quality JPEGs with their timestamps, written to disk as they arrive.
// That keeps memory flat and text sharp; Playwright's recordVideo would hand
// back a 1 Mbit/s VP8 that blurs small UI text before we even encode.
// The marks (start, end card, end) let encode.ts trim the idle head and tail.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { Browser, Locator, Page } from 'playwright-core'
import type { Clip, Copy, Orientation, Step, Target } from './types.ts'
import { fixture } from './fixtures.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const OVERLAY = readFileSync(join(import.meta.dirname, 'overlay.js'), 'utf8')

export const FRAME: Record<Orientation, { css: [number, number]; dpr: number; px: [number, number] }> = {
  // 1152×648 CSS at 5/3 = a 1920×1080 frame: still the desktop layout (≥1024),
  // with UI text large enough to read on a phone. A clip can go denser (clip.density).
  h: { css: [1152, 648], dpr: 5 / 3, px: [1920, 1080] },
  // A phone: 432×768 CSS at 2.5× = 1080×1920. The app lays itself out for phones.
  v: { css: [432, 768], dpr: 2.5, px: [1080, 1920] },
}

export interface Take { dir: string; frames: Array<{ file: string; t: number }>; marks: { start: number; endcard: number; end: number }; beats: Array<{ key: string; t: number }> }

export function frameFor(clip: Clip | undefined, o: Orientation) {
  const f = FRAME[o]
  const d = o === 'h' ? clip?.density : clip?.densityV
  return d ? { ...f, dpr: d, css: [Math.round(f.px[0] / d), Math.round(f.px[1] / d)] as [number, number] } : f
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// The app's own translations, keyed by the English text: the workspace
// catalogue, the Team screens' catalogue, then any override in the copy file.
const { TEAM_LOCALES } = await import('../../src/components/workspace/sections/team/locales.ts') as { TEAM_LOCALES: Record<string, Record<string, string>> }
const { CLASH_TEXTS } = await import('../../src/lib/clash/i18n.ts') as { CLASH_TEXTS: Record<string, Record<string, unknown>> }
function uiDict(copy: Copy): Record<string, string> {
  if (copy.lang === 'en') return copy.ui ?? {}
  const out: Record<string, string> = {}
  // Nested catalogues (delivery.json, common.json…): pair values by key path.
  const flat = (o: unknown, pre = '', acc: Record<string, string> = {}) => {
    if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) flat(v, pre ? `${pre}.${k}` : k, acc)
    else if (typeof o === 'string') acc[pre] = o
    return acc
  }
  const dir = (l: string) => join(ROOT, 'src/locales', l)
  // The viewer's own menus win when two catalogues share an English word ("Check").
  const first = ['toolbar.json', 'validation.json', 'ids.json']
  const files = readdirSync(dir('en')).filter((f) => f.endsWith('.json'))
  for (const file of [...first.filter((f) => files.includes(f)), ...files.filter((f) => !first.includes(f))]) {
    try {
      const en = flat(JSON.parse(readFileSync(join(dir('en'), file), 'utf8')))
      const xx = flat(JSON.parse(readFileSync(join(dir(copy.lang), file), 'utf8')))
      for (const [k, v] of Object.entries(en)) if (xx[k] && !(v in out)) out[v] = xx[k]
    } catch { /* namespace missing in this language */ }
  }
  let ws: Record<string, string> = {}
  try { ws = JSON.parse(readFileSync(join(dir(copy.lang), 'workspace.json'), 'utf8')) } catch { /* no catalogue yet */ }
  // Clash tool texts live next to the feature, not in src/locales.
  const clash: Record<string, string> = {}
  const cx = CLASH_TEXTS[copy.lang] ?? {}
  for (const [k, v] of Object.entries(CLASH_TEXTS.en)) if (typeof v === 'string' && typeof cx[k] === 'string') clash[v] = cx[k] as string
  // "clashes in": the words between the count and the groups in the summary line.
  const mid = (x: unknown) => typeof x === 'string' ? x.match(/\{\{n\}\}(.*?)\{\{groups\}\}/)?.[1].trim() : undefined
  const m = mid(cx.summary); if (m) clash['clashes in'] = m
  return { ...out, ...ws, ...TEAM_LOCALES[copy.lang], ...clash, ...copy.ui }
}

export async function record(browser: Browser, base: string, clip: Clip, copy: Copy, orient: Orientation, outDir: string): Promise<Take> {
  const f = frameFor(clip, orient)
  const ui = uiDict(copy)
  // Whole string first; "Files: Can edit" style names part by part.
  const L = (s: string): string => ui[s] ?? (s.includes(': ') ? s.split(': ').map((p) => ui[p] ?? p).join(': ') : s)
  // English inside a CSS selector: aria-label="…", alt="…", :has-text("…").
  const Lcss = (css: string) => css.replace(/(aria-label=|alt=|title=|has-text\()"([^"]+)"/g, (_, a, t) => `${a}"${L(t)}"`)
  const say = (k: string) => copy.clips[clip.id]?.beats[k] ?? k
  const input = (s: string) => (s.startsWith('@') ? copy.inputs[s.slice(1)] ?? s.slice(1) : s)

  const ctx = await browser.newContext({ viewport: { width: f.css[0], height: f.css[1] }, deviceScaleFactor: f.dpr, locale: copy.lang, colorScheme: 'light', reducedMotion: 'no-preference' })
  const local: Record<string, unknown> = {
    i18nextLng: copy.lang, 'ifc.analytics.optout': '1',
    'ws-tours-seen': ['api-keys', 'billing', 'certificates', 'credentials', 'data', 'delivery', 'files', 'jobs', 'overview', 'privacy', 'project', 'projects', 'scene', 'scenes', 'settings', 'support', 'team', 'workflows'],
    ...(typeof clip.local === 'function' ? clip.local(copy) : clip.local),
  }
  await ctx.addInitScript((seed) => {
    try {
      sessionStorage.setItem('ifc:preview-pricing', '1')
      // Seed once per context: the clip's own changes must survive reloads.
      if (!sessionStorage.getItem('lv-seeded')) {
        for (const [k, v] of Object.entries(seed)) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)) }
        sessionStorage.setItem('lv-seeded', '1')
      }
    } catch { /* storage blocked */ }
  }, local)
  // Hot updates of the dev server (someone saves a file) must not reload the app in the middle of a take.
  await ctx.routeWebSocket((u) => u.searchParams.has('token'), () => {})
  await ctx.addInitScript(OVERLAY)
  const page = await ctx.newPage()
  const sep = clip.url.includes('?') ? '&' : '?'
  await page.goto(`${base}${clip.url.replaceAll('{models}', process.env.VIDEO_MODELS ?? 'http://localhost:5222')}${sep}lang=${copy.lang}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), L(clip.ready), { timeout: 120000 })
  await sleep(1500)

  const loc = (t: Target): Locator => {
    let l: Locator
    if (t.css) l = page.locator(Lcss(t.css))
    else if (t.label) l = page.getByLabel(L(t.label), { exact: t.exact ?? false })
    else if (t.role) l = page.getByRole(t.role[0] as never, { name: L(t.role[1]), exact: t.exact ?? false })
    else l = page.getByText(L(t.text!), { exact: t.exact ?? false })
    if (t.has) l = l.filter({ hasText: L(t.has) })
    l = l.filter({ visible: true })
    return t.nth === 'last' ? l.last() : l.nth(t.nth ?? 0)
  }

  // The mouse: eased paths, so the cursor glides instead of jumping.
  let mx = f.css[0] * 0.55, my = f.css[1] * 0.6
  await page.mouse.move(mx, my)
  const glide = async (x: number, y: number) => {
    const d = Math.hypot(x - mx, y - my)
    const ms = Math.min(850, Math.max(380, 250 + d * 0.7))
    // Time-based, so the glide lasts `ms` however slow each mouse event is.
    const sx = mx, sy = my, t0 = Date.now()
    for (;;) { const k = Math.min(1, (Date.now() - t0) / ms); const e = ease(k); await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e); if (k >= 1) break; await sleep(8) }
    mx = x; my = y
  }
  const centre = async (t: Target) => {
    const l = loc(t)
    await l.waitFor({ state: 'visible', timeout: 30000 }).catch((e) => { throw new Error(`Not visible: ${JSON.stringify(t)} → ${L(t.text ?? t.role?.[1] ?? t.label ?? t.css ?? '')}: ${String(e).split('\n')[0]}`) })
    let b = await l.boundingBox()
    // Scroll only if it is off screen or under the caption band, never sideways.
    const band = f.css[1] * (orient === 'v' ? 0.7 : 0.8)
    if (!b || b.y < 50 || b.y + Math.min(b.height, 80) > band) {
      await l.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' }))
      await sleep(650)
      b = await l.boundingBox()
    }
    if (!b) throw new Error(`No box for ${JSON.stringify(t)}`)
    return { l, b, x: b.x + Math.min(b.width / 2, 120), y: b.y + b.height / 2 }
  }
  const point3d = (at: readonly number[]) => page.evaluate(([x, y, z]) => {
    const v = (globalThis as unknown as { __ifcViewer: { getCanvas(): HTMLCanvasElement; projectToScreen(p: object[]): Array<{ x: number; y: number }> } }).__ifcViewer
    const el = v.getCanvas(), c = el.getBoundingClientRect(), [p] = v.projectToScreen([{ x, y, z }])
    const k = c.width / (el.clientWidth || c.width) // the page may be enlarged (zoom)
    return [c.x + p.x * k, c.y + p.y * k]
  }, at)
  const lv = (fn: string, ...args: unknown[]) => page.evaluate(([fn, args]) => (window as unknown as { __lv: Record<string, (...a: unknown[]) => void> }).__lv[fn as string](...(args as unknown[])), [fn, args] as const)

  async function run(s: Step) {
    const t0 = Date.now()
    try { await runStep(s) } finally { if (process.env.VIDEO_DEBUG) console.log(`    ${s.do} ${((Date.now() - t0) / 1000).toFixed(1)}s`) }
  }
  const beats: Take['beats'] = []
  let recording = false
  // A cut drops the frames of a dull wait (a check running) and closes the gap,
  // so every later timestamp moves back by the time cut.
  let shift = 0, cutting = false
  const clock = () => Date.now() / 1000 - shift
  async function runStep(s: Step) {
    if (s.say && recording && !beats.some((b) => b.key === s.say)) beats.push({ key: s.say, t: clock() })
    if (s.say) { if (s.sayLeft) await lv('captionLeft'); await lv('caption', say(s.say)) }
    switch (s.do) {
      case 'click': case 'hover': {
        const { x, y } = await centre(s.target)
        await glide(x, y); await sleep(160)
        if (s.do === 'click') { await page.mouse.down(); await sleep(90); await page.mouse.up(); if (s.dbl) { await sleep(80); await page.mouse.down(); await sleep(60); await page.mouse.up() } }
        break
      }
      case 'type': {
        if (s.target) { const { x, y } = await centre(s.target); await glide(x, y); await page.mouse.down(); await page.mouse.up(); await sleep(250) }
        await page.keyboard.type(input(s.input), { delay: 42 })
        if (s.enter) { await sleep(300); await page.keyboard.press('Enter') }
        break
      }
      case 'press':
        if (s.badge) { await lv('keys', s.badge); await sleep(500) }
        {
          // Chords as separate down/up: one press('Control+k') can stall headless Chrome for seconds.
          const parts = s.keys.split('+'), key = parts.pop()!
          for (const m of parts) await page.keyboard.down(m)
          await page.keyboard.press(key)
          for (const m of parts.reverse()) await page.keyboard.up(m)
        }
        if (s.badge) setTimeout(() => void lv('keys', null).catch(() => {}), 1100)
        break
      case 'select': {
        const { l, x, y } = await centre(s.target)
        await glide(x, y); await sleep(150); await page.mouse.down(); await page.mouse.up()
        await sleep(350); await l.selectOption(s.value)
        break
      }
      case 'drop': {
        // A file glides in from the corner and is dropped: the app receives a
        // real drop event with a real File, as from the desktop.
        const fx = fixture(s.file)
        mx = f.css[0] - 30; my = f.css[1] - 40
        await page.mouse.move(mx, my)
        await lv('ghost', s.label ?? fx.name)
        await sleep(350)
        const { l, x, y } = await centre(s.target)
        await glide(x, y); await sleep(250)
        const handle = await l.elementHandle()
        await page.evaluate(async ([el, b64, name, mime]) => {
          const bin = atob(b64 as string), u8 = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
          const dt = new DataTransfer(); dt.items.add(new File([u8], name as string, { type: mime as string }))
          const fire = (type: string) => (el as Element).dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }))
          fire('dragenter'); fire('dragover'); await new Promise((r) => setTimeout(r, 450)); fire('drop')
        }, [handle, fx.bytes.toString('base64'), fx.name, fx.mime] as const)
        await lv('ghost', null)
        break
      }
      case 'fill': {
        const { l, x, y } = await centre(s.target)
        await glide(x, y); await sleep(150); await page.mouse.down(); await page.mouse.up(); await sleep(300)
        await page.keyboard.press('Escape').catch(() => {})
        await l.fill(s.value)
        break
      }
      case 'upload': {
        const files = s.files.map((n) => { const fx = fixture(n); return { name: fx.name, mimeType: fx.mime, buffer: fx.bytes } })
        await page.locator(s.css).first().setInputFiles(files)
        break
      }
      case 'waitText': {
        const c0 = Date.now(); if (s.cut && recording) cutting = true
        try { await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), L(s.text), { timeout: s.timeout ?? 30000 }) } finally {
          if (cutting) { await sleep(250); shift += Math.max(0, (Date.now() - c0) / 1000 - 0.35); cutting = false }
        }
        break
      }
      case 'wait': await sleep(s.ms); break
      case 'scroll': {
        if (s.target) { const l = loc(s.target); await l.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' })) }
        else await page.evaluate((dy) => {
          // The workspace scrolls inside its main column, not the window.
          const el = [...document.querySelectorAll('main, [data-scroll], div')].find((e) => e.scrollHeight > e.clientHeight + 40 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)) as HTMLElement | undefined
          ;(el ?? document.scrollingElement!).scrollBy({ top: dy, behavior: 'smooth' })
        }, s.dy ?? 300)
        await sleep(700)
        break
      }
      case 'spot': {
        const { b } = await centre(s.target)
        await lv('spot', { x: b.x, y: b.y, w: b.width, h: b.height })
        await sleep(s.ms ?? 1600); await lv('spot', null)
        break
      }
      case 'zoom': {
        const { b } = await centre(s.target)
        await lv('cursor', false)
        await page.evaluate(([cx, cy, k]) => { const st = document.body.style; st.transformOrigin = `${cx}px ${cy + scrollY}px`; st.transition = 'transform .9s cubic-bezier(.4,0,.2,1)'; st.transform = `scale(${k})` }, [b.x + b.width / 2, b.y + b.height / 2, s.scale ?? 1.6] as const)
        await sleep(s.ms ?? 2200)
        await page.evaluate(() => { document.body.style.transform = '' })
        await sleep(900); await lv('cursor', true)
        break
      }
      case 'caption': if (s.off) await lv('caption', ''); break
      case 'wheel': {
        await glide(f.css[0] * s.at[0], f.css[1] * s.at[1])
        for (let i = 0; i < (s.n ?? 6); i++) { await page.mouse.wheel(0, s.dy); await sleep(90) }
        break
      }
      case 'tap': {
        await glide(f.css[0] * s.at[0], f.css[1] * s.at[1]); await sleep(160)
        await page.mouse.down(); await sleep(90); await page.mouse.up()
        break
      }
      case 'tap3d': {
        const [x, y] = await point3d(s.at)
        await glide(x, y); await sleep(260)
        await page.mouse.down(); await sleep(90); await page.mouse.up()
        break
      }
      case 'fly':
        await page.evaluate(([to, look, ms]) => new Promise<void>((done) => {
          type P = { x: number; y: number; z: number }
          const v = (globalThis as unknown as { __ifcViewer: { getCameraViewpoint(): { position: P; direction: P }; setCameraLookAt(p: P, t: P, animate: boolean): void } }).__ifcViewer
          const a = v.getCameraViewpoint(), d = Math.hypot(to[0] - look[0], to[1] - look[1], to[2] - look[2])
          const p0 = [a.position.x, a.position.y, a.position.z], t0 = [a.position.x + a.direction.x * d, a.position.y + a.direction.y * d, a.position.z + a.direction.z * d]
          const began = performance.now(), mix = (u: number[], w: number[], k: number): P => ({ x: u[0] + (w[0] - u[0]) * k, y: u[1] + (w[1] - u[1]) * k, z: u[2] + (w[2] - u[2]) * k })
          const tick = () => {
            const k = Math.min(1, (performance.now() - began) / ms), e = k * k * k * (k * (k * 6 - 15) + 10)
            v.setCameraLookAt(mix(p0, to, e), mix(t0, look, e), false)
            if (k < 1) requestAnimationFrame(tick); else done()
          }
          tick()
        }), [s.to, s.look, s.ms ?? 1800] as const)
        break
      case 'push': {
        const to = s.at3d ? await point3d(s.at3d) : s.target ? await loc(s.target).boundingBox().then((b) => [b!.x + b!.width / 2, b!.y + b!.height / 2]) : null
        await page.evaluate(([to, scale, ms]) => {
          // A zoomed page must not scroll: the app scrolls new rows into view.
          document.documentElement.style.overflow = 'clip'; scrollTo(0, 0)
          const el = document.body, now = new DOMMatrix(getComputedStyle(el).transform), W = innerWidth, H = innerHeight
          el.style.transformOrigin = '0 0'; el.style.transition = `transform ${ms}ms cubic-bezier(.45,0,.2,1)`
          if (!to) { el.style.transform = 'translate(0px,0px) scale(1)'; return }
          // The point in page coordinates, moved to the middle but never past the page's edge.
          const px = (to[0] - now.e) / now.a, py = (to[1] - now.f) / now.a, clamp = (v: number, size: number) => Math.min(0, Math.max(size - size * scale, v))
          el.style.transform = `translate(${clamp(W / 2 - px * scale, W)}px,${clamp(H * 0.42 - py * scale, H)}px) scale(${scale})`
        }, [to, s.scale ?? 1.6, s.ms ?? 900] as const)
        await sleep((s.ms ?? 900) + 60)
        break
      }
      case 'call': await s.run(page, copy); break
      case 'drag': {
        await glide(f.css[0] * s.from[0], f.css[1] * s.from[1])
        await page.mouse.down({ button: s.button ?? 'left' })
        const [x0, y0, x1, y1] = [mx, my, f.css[0] * s.to[0], f.css[1] * s.to[1]], ms = s.ms ?? 1600, t0 = Date.now()
        for (;;) { const k = Math.min(1, (Date.now() - t0) / ms); const e = ease(k); await page.mouse.move(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); if (k >= 1) break; await sleep(16) }
        await page.mouse.up({ button: s.button ?? 'left' }); mx = x1; my = y1
        break
      }
    }
    await sleep(s.hold ?? 750)
  }

  for (const s of (clip.before ?? []).filter((s) => !s.only || s.only === orient)) await run(s)
  if (clip.plan) await setPlan(page, clip.plan)
  await lv('caption', ''); await lv('cursor', true)
  if (clip.captionLeft) await lv('captionLeft')
  if (clip.captionTop) await lv('captionTop', clip.captionTop === 'left')
  if (clip.hookFirst) await lv('caption', copy.clips[clip.id].hook, 'hook')
  if (clip.credit) await lv('credit', clip.credit)
  await sleep(600)

  // Recording starts here: everything above was setup.
  rmSync(outDir, { recursive: true, force: true }); mkdirSync(outDir, { recursive: true })
  const cdp = await ctx.newCDPSession(page)
  const frames: Take['frames'] = []
  let seq = 0
  cdp.on('Page.screencastFrame', (e: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
    if (!cutting) {
      const file = join(outDir, `f${String(seq++).padStart(5, '0')}.jpg`)
      writeFileSync(file, Buffer.from(e.data, 'base64'))
      frames.push({ file, t: (e.metadata.timestamp ?? Date.now() / 1000) - shift })
    }
    void cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: f.px[0], maxHeight: f.px[1], everyNthFrame: 1 })
  // Nudge a repaint so the first frame exists at once.
  await page.mouse.move(mx + 1, my); await sleep(120)
  const now = clock
  const marks = { start: now(), endcard: 0, end: 0 }
  const c = copy.clips[clip.id]
  if (!clip.hookFirst) await lv('caption', c.hook, 'hook')
  await sleep(clip.hookMs ?? 2300)
  recording = true
  try {
    for (const s of clip.steps.filter((s) => !s.only || s.only === orient)) await run(s)
  } catch (e) {
    await page.screenshot({ path: `${outDir}-FAILED.png` }).catch(() => {})
    await ctx.close()
    throw e
  }
  await sleep(500)
  marks.endcard = now()
  await lv('end', { ...copy.endcard, tagline: c.tagline ?? copy.endcard.tagline, cta: c.cta ?? copy.endcard.cta })
  await sleep(clip.endMs ?? 3000)
  marks.end = now()
  await cdp.send('Page.stopScreencast')
  await sleep(200)
  await ctx.close()
  return { dir: outDir, frames, marks, beats }
}

/** Switch the preview's plan (the "Preview" menu in the header). */
async function setPlan(page: Page, plan: 'pro' | 'team') {
  const summary = page.locator('details').filter({ has: page.locator('option[value="team"]') }).locator('summary').first()
  if (!(await summary.isVisible().catch(() => false))) return
  await summary.click(); await sleep(400)
  await page.locator('select').filter({ has: page.locator('option[value="team"]') }).first().selectOption(plan)
  await sleep(300); await summary.click(); await sleep(600)
}

/** A full-frame title or end card on the app's own theme, for the film. */
export async function recordCard(browser: Browser, base: string, copy: Copy, orient: Orientation, card: { product: string; url: string; cta: string; tagline?: string }, secs: number): Promise<Take> {
  const f = FRAME[orient]
  const ctx = await browser.newContext({ viewport: { width: f.css[0], height: f.css[1] }, deviceScaleFactor: f.dpr, colorScheme: 'light' })
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ifc:preview-pricing', '1'); localStorage.setItem('ifc.analytics.optout', '1') } catch { /* blocked */ } })
  await ctx.addInitScript(OVERLAY)
  const page = await ctx.newPage()
  await page.goto(`${base}/workspace?lang=${copy.lang}`, { waitUntil: 'domcontentloaded', timeout: 240000 })
  await page.waitForFunction(() => !!(window as unknown as { __lv?: unknown }).__lv && document.body.innerText.length > 200, null, { timeout: 120000 })
  await page.evaluate((c) => { const lv = (window as unknown as { __lv: { end: (c: unknown) => void } }).__lv; lv.end(c); document.getElementById('lv-end')!.style.transition = 'none' }, card)
  await sleep(800)
  const outDir = join(tmpdir(), 'ifc-launch-video', `card-${Date.now()}`)
  mkdirSync(outDir, { recursive: true })
  const cdp = await ctx.newCDPSession(page)
  const frames: Take['frames'] = []
  let seq = 0
  cdp.on('Page.screencastFrame', (e: { data: string; sessionId: number; metadata: { timestamp?: number } }) => {
    const file = join(outDir, `f${String(seq++).padStart(5, '0')}.jpg`)
    writeFileSync(file, Buffer.from(e.data, 'base64'))
    frames.push({ file, t: e.metadata.timestamp ?? Date.now() / 1000 })
    void cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: f.px[0], maxHeight: f.px[1], everyNthFrame: 1 })
  await page.mouse.move(5, 5); await sleep(300)
  const start = Date.now() / 1000
  await sleep(secs * 1000)
  const end = Date.now() / 1000
  await cdp.send('Page.stopScreencast'); await ctx.close()
  return { dir: outDir, frames, marks: { start, endcard: end, end }, beats: [] }
}
