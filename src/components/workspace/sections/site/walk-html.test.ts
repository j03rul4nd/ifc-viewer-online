import { describe, expect, it } from 'vitest'
import { pathOf, walkHtml, type WalkFile } from './walk-html'

const pic = 'data:image/jpeg;base64,/9j/AA==', stop = { round: pic, flat: pic, when: '01:31', place: 'Andén', text: '', deg: 0, up: 0, field: 75, centre: 0, plan: 0, x: 1, y: 2 }
const file = (o: Partial<WalkFile> = {}): WalkFile => ({ title: 'Obra', sub: '3 fotos', stops: [stop], plans: [{ level: 'Andén', w: 10, h: 5, path: 'M0 0L1 1' }], foot: 'pie', words: { before: 'a', next: 'b', drag: 'c' }, ...o })

describe('the file for the client', () => {
  it('asks nothing of the network and shows the plain pictures without its script', () => {
    const h = walkHtml(file(), { studio: 'Estudio', logo: null }, 'es'), d = new DOMParser().parseFromString(h, 'text/html')
    expect(h.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, '')).not.toMatch(/https?:/); expect(d.querySelectorAll('section.s img')).toHaveLength(1); expect(d.querySelector('section.s h2')!.textContent).toBe('Andén'); expect(d.documentElement.lang).toBe('es')
  })
  it('what somebody writes is never code', () => {
    const bad = '</script><script>alert(1)</script><img src=x onerror=alert(1)>', h = walkHtml(file({ title: bad, stops: [{ ...stop, text: bad, place: bad, flat: 'javascript:1' }], plans: [{ level: bad, w: 1, h: 1, path: '' }] }), { studio: bad, logo: 'https://x/y.png' }, 'es')
    const d = new DOMParser().parseFromString(h, 'text/html'); expect(d.querySelectorAll('script')).toHaveLength(1); expect(d.querySelectorAll('img')).toHaveLength(0); expect(h).not.toContain('https://x')
  })
  it('its script can be read', () => { const d = new DOMParser().parseFromString(walkHtml(file(), { studio: '', logo: null }, 'es'), 'text/html'); expect(() => new Function(d.querySelector('script')!.textContent!)).not.toThrow() })
  it('the plan goes with the north up, and what is out of it is in too', () => {
    const p = pathOf([0, 0, 10, 0, 10, 0, 10, 5], [100, 200], [{ x: 112, y: 202 }])!; expect([p.w, p.h]).toEqual([12, 5]); expect(p.path).toBe('M0 5L10 5M10 5L10 0'); expect(p.at({ x: 112, y: 202 })).toEqual({ x: 12, y: 3 }); expect(pathOf([], [0, 0], [])).toBeNull()
  })
})
