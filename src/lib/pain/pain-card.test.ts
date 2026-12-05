import { describe, it, expect } from 'vitest'
import { claimPainSlot, dismissPainSlot, idsFails, scoreFails, PAIN_SCORE_THRESHOLD } from './pain-card'
import { deliveryPrefillUrl, readDeliveryPrefill } from '../delivery/prefill'
import en from '../../locales/en/validation.json'

function mem() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v) },
    removeItem: (k: string) => { m.delete(k) },
    size: () => m.size,
  }
}

const IDS = '<?xml version="1.0"?>\n<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS"><ids:info><ids:title>T</ids:title></ids:info></ids:ids>'

describe('pain card triggers', () => {
  it('fails under the score threshold and on any failed IDS spec', () => {
    expect(scoreFails(PAIN_SCORE_THRESHOLD - 1)).toBe(true)
    expect(scoreFails(PAIN_SCORE_THRESHOLD)).toBe(false)
    expect(scoreFails(undefined)).toBe(false)
    expect(idsFails(1)).toBe(true)
    expect(idsFails(0)).toBe(false)
  })

  it('shows once per session: first panel owns the slot, dismiss closes it', () => {
    const s = mem()
    expect(claimPainSlot('validation', s)).toBe(true)
    expect(claimPainSlot('validation', s)).toBe(true)
    expect(claimPainSlot('ids', s)).toBe(false)
    dismissPainSlot(s)
    expect(claimPainSlot('validation', s)).toBe(false)
  })

  it('without storage it never shows', () => {
    expect(claimPainSlot('ids', null)).toBe(false)
  })
})

describe('delivery prefill handoff', () => {
  it('carries the score in the URL and the IDS by one-time token', () => {
    const s = mem()
    const url = deliveryPrefillUrl({ minScore: 70, ids: { xml: IDS, name: 'arch.ids' } }, s, 1000)
    expect(url).toMatch(/^\/delivery\/\?score=70&prefill=[a-z0-9]+$/)
    expect(url).not.toContain('ids:ids')
    const p = readDeliveryPrefill(url.split('?')[1], s, 2000)
    expect(p).toEqual({ minScore: 70, ids: { xml: IDS, name: 'arch.ids' } })
    expect(s.size()).toBe(0)
    expect(readDeliveryPrefill(url.split('?')[1], s, 2000)).toEqual({ minScore: 70 })
  })

  it('drops expired or non-IDS handoffs and clamps the score', () => {
    const s = mem()
    const url = deliveryPrefillUrl({ ids: { xml: IDS, name: 'a.ids' } }, s, 0)
    expect(readDeliveryPrefill(url.split('?')[1], s, 11 * 60 * 1000)).toBeNull()
    const bad = deliveryPrefillUrl({ ids: { xml: '<html/>', name: 'x' } }, s, 0)
    expect(readDeliveryPrefill(bad.split('?')[1], s, 0)).toBeNull()
    expect(readDeliveryPrefill('score=250', s)).toEqual({ minScore: 100 })
    expect(readDeliveryPrefill('', s)).toBeNull()
  })
})

describe('pain card copy', () => {
  it('has every key in all 10 languages', async () => {
    const keys = Object.keys(en.painCard).filter((k) => !k.endsWith('_one'))
    for (const l of ['es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']) {
      const d = (await import(`../../locales/${l}/validation.json`)).default as { painCard: Record<string, string> }
      for (const k of keys) expect(d.painCard[k], `${l}.${k}`).toBeTruthy()
    }
  })
})
