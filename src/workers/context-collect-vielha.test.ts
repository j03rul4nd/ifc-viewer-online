import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { IfcAPI } from 'web-ifc'
import { collectContextSummary } from '../lib/context/collect'
import { detectContext } from '../lib/context/detect'
import signatures from '../knowledge/signatures.json'
import type { SignaturesPack } from '../knowledge/types'

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

describe('context collection on real IFC', () => {
  it('keeps the Vielha site position', () => {
    const bytes = new Uint8Array(readFileSync(resolve(__dirname, '../../public/models/fzk-haus/AC20-FZK-Haus-vielha.ifc')))
    const id = api.OpenModel(bytes)
    const s = collectContextSummary({ api, modelId: id, buffer: bytes.buffer as ArrayBuffer, schema: api.GetModelSchema(id) })
    api.CloseModel(id)
    expect(s.geo.siteLatLon?.[0]).toBeCloseTo(42.699, 2)
    expect(s.geo.siteLatLon?.[1]).toBeCloseTo(0.797, 2)
    expect(detectContext(s, signatures as unknown as SignaturesPack).jurisdiction?.country).toBe('ES')
  })
})
