import { describe, it, expect, beforeEach } from 'vitest'
import {
  COUNTRY_IDS, TOOL_IDS, TYPE_IDS, clearKnowledgeCache, loadCatalogue, loadNationalPack,
  loadSignatures, loadSources, loadToolPack, loadTypePack, quirksForVersion,
} from './loader'

beforeEach(() => clearKnowledgeCache())

describe('knowledge loader', () => {
  it('discovers packs lazily per kind', () => {
    expect(TYPE_IDS).toContain('steel_structure')
    expect(TYPE_IDS).toContain('road')
    expect([...COUNTRY_IDS]).toEqual(['DE', 'ES', 'NL', 'NORDIC', 'SG', 'UK', 'US'])
    expect([...TOOL_IDS]).toEqual(['allplan', 'archicad', 'civil3d', 'revit', 'tekla'])
  })

  it('loads a type pack and caches the promise', async () => {
    const a = loadTypePack('steel_structure')
    expect(loadTypePack('steel_structure')).toBe(a)
    const p = await a
    expect(p?.group).toBe('S')
    expect(p?.multipliers.every((m) => m.factor <= 1 || m.verified)).toBe(true)
  })

  it('returns null for unknown packs', async () => {
    expect(await loadTypePack('nope')).toBeNull()
    expect(await loadNationalPack('XX')).toBeNull()
  })

  it('every signature has a type pack and every catalogue K-id is K01..K30', async () => {
    const sig = await loadSignatures()
    expect(sig.types.map((t) => t.id).sort()).toEqual([...TYPE_IDS])
    const cat = await loadCatalogue()
    expect(cat.entries.map((e) => e.id)).toEqual(Array.from({ length: 30 }, (_, i) => `K${String(i + 1).padStart(2, '0')}`))
  })

  it('unverified catalogue entries are info-only', async () => {
    const cat = await loadCatalogue()
    for (const e of cat.entries.filter((x) => !x.verified)) {
      expect(Object.values(e.severityByGroup).every((v) => v === null || v === 'I')).toBe(true)
    }
  })

  it('SG pack carries the corrected CORENET X dates', async () => {
    const sg = await loadNationalPack('SG')
    const dates = sg!.hooks.map((h) => h.effectiveFrom).filter(Boolean)
    expect(dates).toEqual(['2025-10-01', '2026-10-01', '2027-10-01'])
    expect(sg!.hooks.every((h) => h.verified)).toBe(true)
  })

  it('ES pack cites Orden PCM/818/2023, phased, not "mandatory since 2019"', async () => {
    const es = await loadNationalPack('ES')
    const src = await loadSources()
    const hook = es!.hooks[0]
    expect(hook.phased).toBe(true)
    expect(hook.effectiveFrom).toBe('2023-07-20')
    expect(hook.sources.map((s) => src.sources[s].url).join(' ')).toContain('BOE-A-2023-16784')
  })

  it('tool quirks filter by major version', async () => {
    const revit = (await loadToolPack('revit'))!
    const ids = (v?: number) => quirksForVersion(revit, v).map((q) => q.id)
    expect(ids(2026)).toContain('exporter-addin-conflict')
    expect(ids(2027)).not.toContain('exporter-addin-conflict')
    expect(ids(2027)).toContain('param-mapping-ui')
    expect(ids(undefined)).not.toContain('param-mapping-ui')
    const ac = (await loadToolPack('archicad'))!
    expect(quirksForVersion(ac, 28).map((q) => q.id)).not.toContain('ifc43-native')
    expect(quirksForVersion(ac, 29).map((q) => q.id)).toContain('ifc43-native')
  })
})
