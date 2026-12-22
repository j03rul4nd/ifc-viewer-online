// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { BlogVideo } from './BlogVideo'
import { PENDING, sceneBlock, SCENE_PLAN } from '../../lib/blog-scenes'
import { EVERY_BLOG_POST } from '../../lib/blog-i18n'

let root: Root | null = null
function show(block: unknown, lang: string): HTMLElement {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const host = document.createElement('div')
  if (root) act(() => root!.unmount())
  root = createRoot(host)
  act(() => root!.render(<BlogVideo block={block as never} lang={lang} />))
  return host
}
const press = (host: HTMLElement, name: string) => act(() => host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!.click())

const copy = { clips: { storeys: ['T', 'D'] }, stills: {}, ads: { 'ad-health': ['A', 'B'] } } as never
const scene = sceneBlock('storeys', copy, 'en') as never
const phone = (is: boolean) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: is && q.includes('640px'), addEventListener() {}, removeEventListener() {} }))

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('BlogVideo', () => {
  it('plays the tall cut on a phone and the wide one elsewhere, in the page language', () => {
    phone(true)
    expect(show(scene, 'es').querySelector('video')!.getAttribute('src')).toMatch(/media\/launch\/es\/ifc-storeys-tree-tall\.mp4$/)
    phone(false)
    expect(show(scene, 'es').querySelector('video')!.getAttribute('src')).toMatch(/media\/launch\/es\/ifc-storeys-tree\.mp4$/)
  })

  it('names its buttons in the page language and keeps native controls for recordings', () => {
    phone(false)
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    const host = show(scene, 'de')
    expect(host.querySelector('video')!.hasAttribute('controls')).toBe(false)
    press(host, 'Abspielen')
    expect(play).toHaveBeenCalled()
    press(host, 'Ton einschalten')
    expect(host.querySelector('button[aria-label="Ton ausschalten"]')).toBeTruthy()
    expect(show(sceneBlock('ad-health', copy, 'en'), 'de').querySelector('video')!.hasAttribute('controls')).toBe(true)
  })

  it('every planned scene reaches its article, once, in every language that has it', () => {
    for (const post of EVERY_BLOG_POST.filter((p) => p.slug in SCENE_PLAN)) {
      const media = post.content.flatMap((b) => (b.type === 'video' || b.type === 'image' ? [b.src] : []))
      expect(new Set(media).size, `${post.lang ?? 'en'}/${post.slug}`).toBe(media.length)
      expect(media.length, `${post.lang ?? 'en'}/${post.slug}`).toBeGreaterThanOrEqual(SCENE_PLAN[post.slug].filter(([id]) => !PENDING.has(id)).length)
    }
  })

  it('every planned position names a heading of its article', () => {
    // "Key takeaways" is drawn from its own field and is not one of the h2 blocks.
    for (const post of EVERY_BLOG_POST.filter((p) => p.slug in SCENE_PLAN)) {
      const heads = post.content.filter((b) => b.type === 'h2').length
      for (const [id, [h]] of SCENE_PLAN[post.slug]) expect(h, `${post.lang ?? 'en'}/${post.slug} ${id}`).toBeLessThan(heads)
    }
  })
})

describe('BlogVideo ambient clips', () => {
  const block = { type: 'video', src: 'blog/videos/reality/drone-reveal.mp4', poster: 'blog/images/reality/drone-reveal-poster.jpg', title: 'T', description: 'D', caption: 'C', credit: 'Footage: Pexels', width: 1280, height: 720, preload: 'none', ambient: true }
  it('is a muted, looping, inline, lazy clip with poster, no controls, no sound button, credit shown', () => {
    phone(false)
    const host = show(block, 'en')
    const v = host.querySelector('video')!
    expect(v.muted).toBe(true)
    expect(v.loop).toBe(true)
    expect(v.hasAttribute('playsinline')).toBe(true)
    expect(v.getAttribute('preload')).toBe('none')
    expect(v.getAttribute('poster')).toMatch(/drone-reveal-poster\.jpg$/)
    expect(v.hasAttribute('controls')).toBe(false)
    expect(v.style.aspectRatio).toBe('1280 / 720')
    expect(host.querySelector('button[aria-label="Turn sound on"]')).toBeNull()
    expect(host.querySelector('button[aria-label="Play"]')).toBeTruthy()
    expect(host.querySelector('[data-testid=blog-video-credit]')!.textContent).toBe('Footage: Pexels')
  })
  it('with reduced motion it never starts by itself (poster + play button)', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    const host = show(block, 'en')
    expect(play).not.toHaveBeenCalled()
    expect(host.querySelector('button[aria-label="Play"]')).toBeTruthy()
  })
  it('a clip with a music bed still starts muted but offers a named sound button', () => {
    phone(false)
    const host = show({ ...block, music: true }, 'es')
    expect(host.querySelector('video')!.muted).toBe(true)
    expect(host.querySelector('button[aria-label="Activar el sonido"]')).toBeTruthy()
  })
})
