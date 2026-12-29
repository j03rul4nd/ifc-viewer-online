// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { pageFor, pdfOf } from './page'

describe('a page of the plan', () => {
  it('takes the usual scale where all of it fits, lying or standing', () => {
    for (const [w, h] of [[8.8, 17.8], [30, 12], [420, 300], [12000, 300], [0.5, 0.5]]) for (const n of ['A4', 'A3'] as const) { const p = pageFor(w, h, n); expect((w * 1000) / p.scale).toBeLessThanOrEqual(p.box.w + 1e-6); expect((h * 1000) / p.scale).toBeLessThanOrEqual(p.box.h + 1e-6) }
    expect([pageFor(8.8, 17.8), pageFor(8.8, 17.8, 'A3'), pageFor(30, 12)].map((p) => [p.wide > p.high, p.scale])).toEqual([[false, 100], [false, 75], [true, 125]])
  })
  it('writes a PDF whose table says where each thing is', async () => {
    const b = pdfOf(Uint8Array.from([255, 216, 255, 217]), { w: 2, h: 2 }, { wide: 210, high: 297 }, 'Planta 1 · 工地'), raw = Buffer.from(await b.arrayBuffer()).toString('latin1')
    expect(raw).toContain('MediaBox[0 0 595.276 841.890]'); expect(raw).toContain('5DE55730')
    const at = Number(/startxref\n(\d+)/.exec(raw)![1]); expect(raw.slice(at, at + 4)).toBe('xref')
    const rows = [...raw.slice(at).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1])); expect(rows.map((o, i) => raw.startsWith(`${i + 1} 0 obj`, o))).toEqual(Array(6).fill(true))
  })
})
