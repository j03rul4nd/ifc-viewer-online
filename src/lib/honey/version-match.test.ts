// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { versionStem, normalizeProjectName, guidOverlap, matchPair, findVersionMatch, sampleGuids, bannerProjectName, prettyStem } from './version-match'

const ids = (prefix: string, n: number, from = 0): string[] => Array.from({ length: n }, (_, i) => `${prefix}${i + from}`)

describe('versionStem', () => {
  it.each([
    ['Hotel_Vela_v2.ifc', 'hotel vela'],
    ['Hotel Vela rev B.ifc', 'hotel vela'],
    ['HOTEL-VELA_R03.ifc', 'hotel vela'],
    ['hotel_vela_2026-12-07.ifc', 'hotel vela'],
    ['Hotel Vela (2).IFC', 'hotel vela'],
    ['Hotel_Vela_final.ifc', 'hotel vela'],
    ['ARQ_Hotel_Vela.ifc', 'arq hotel vela'],
  ])('%s → %s', (f, stem) => expect(versionStem(f)).toBe(stem))
})

describe('normalizeProjectName', () => {
  it('drops placeholders and empties', () => {
    expect(normalizeProjectName('Project')).toBeNull()
    expect(normalizeProjectName('  ')).toBeNull()
    expect(normalizeProjectName(null)).toBeNull()
    expect(normalizeProjectName('Hotel  Vela!')).toBe('hotel vela')
  })
})

describe('guidOverlap', () => {
  it('measures the head sample against the base', () => {
    expect(guidOverlap(ids('g', 100), ids('g', 100, 50))).toBeCloseTo(0.5)
  })
  it('is null for tiny samples', () => {
    expect(guidOverlap(ids('g', 5), ids('g', 5))).toBeNull()
  })
})

describe('matchPair', () => {
  it('matches by GUID overlap ≥ 30 % even with unrelated names', () => {
    const m = matchPair({ id: 'a', fileName: 'x.ifc', guids: ids('g', 100) }, { id: 'b', fileName: 'y.ifc', guids: ids('g', 100, 65) })
    expect(m?.reason).toBe('guids')
  })
  it('does not match below 30 % overlap with unrelated names', () => {
    expect(matchPair({ id: 'a', fileName: 'x.ifc', guids: ids('g', 100) }, { id: 'b', fileName: 'y.ifc', guids: ids('g', 100, 80) })).toBeNull()
  })
  it('matches versioned file names', () => {
    const m = matchPair({ id: 'a', fileName: 'Hotel_Vela_v1.ifc' }, { id: 'b', fileName: 'Hotel_Vela_v2.ifc' })
    expect(m?.reason).toBe('fileName')
    expect(m?.project).toBe('Hotel Vela')
  })
  it('names the project, never the new file (Duplex_v2 → Duplex)', () => {
    expect(matchPair({ id: 'a', fileName: 'Duplex.ifc' }, { id: 'b', fileName: 'Duplex_v2.ifc' })?.project).toBe('Duplex')
    expect(matchPair({ id: 'a', fileName: 'Duplex.ifc', projectName: 'Project' }, { id: 'b', fileName: 'Duplex_v2.ifc', projectName: 'Project' })?.project).toBe('Duplex')
    expect(bannerProjectName({ id: 'a', fileName: 'Duplex.ifc', projectName: 'Duplex House' }, { id: 'b', fileName: 'Duplex_v2.ifc' })).toBe('Duplex House')
    expect(bannerProjectName({ id: 'a', fileName: 'x.ifc', projectName: ' ' }, { id: 'b', fileName: 'y.ifc', projectName: 'Tower A' })).toBe('Tower A')
    expect(prettyStem('C:/m/Duplex_rev B_2026-12-07.ifc')).toBe('Duplex')
  })
  it('matches the same project name and uses it in the banner', () => {
    const m = matchPair({ id: 'a', fileName: 'a.ifc', projectName: 'Hotel Vela' }, { id: 'b', fileName: 'b.ifc', projectName: 'hotel vela' })
    expect(m).toMatchObject({ reason: 'projectName', project: 'Hotel Vela', baseId: 'a', headId: 'b' })
  })
  it('does not treat federation discipline files as versions', () => {
    expect(matchPair(
      { id: 'a', fileName: 'ARQ_Hotel.ifc', projectName: 'Hotel', guids: ids('a', 100) },
      { id: 'b', fileName: 'EST_Hotel.ifc', projectName: 'Hotel', guids: ids('s', 100) },
    )).toBeNull()
  })
  it('ignores placeholder project names and the same model twice', () => {
    expect(matchPair({ id: 'a', fileName: 'a.ifc', projectName: 'Project' }, { id: 'b', fileName: 'b.ifc', projectName: 'Project' })).toBeNull()
    expect(matchPair({ id: 'a', fileName: 'a_v1.ifc' }, { id: 'a', fileName: 'a_v2.ifc' })).toBeNull()
  })
})

describe('findVersionMatch', () => {
  it('prefers the strongest evidence', () => {
    const loaded = [
      { id: 'p', fileName: 'other.ifc', projectName: 'Hotel' },
      { id: 'g', fileName: 'zzz.ifc', guids: ids('g', 50) },
    ]
    const m = findVersionMatch(loaded, { id: 'n', fileName: 'new.ifc', projectName: 'Hotel', guids: ids('g', 50) })
    expect(m?.baseId).toBe('g')
  })
  it('returns null with nothing loaded', () => {
    expect(findVersionMatch([], { id: 'n', fileName: 'n.ifc' })).toBeNull()
  })
})

describe('sampleGuids', () => {
  it('walks the tree and caps', () => {
    const tree = [{ globalId: 'p', children: [{ globalId: 's', children: [{ globalId: 'b' }] }, { globalId: 'x' }] }]
    expect(sampleGuids(tree)).toEqual(['p', 's', 'b', 'x'])
    expect(sampleGuids(tree, 2)).toEqual(['p', 's'])
  })
  it('takes the elements, and not what every discipline of a building shares', () => {
    const of = (...e: string[]) => sampleGuids([{ globalId: 'project', children: [{ globalId: 'storey', containedElements: e.map((globalId) => ({ globalId })) }] }])
    expect(of('w1', 'w2')).toEqual(['w1', 'w2'])
    const arq = { id: 'a', fileName: 'PASI-M3-A-0001-P01.ifc', projectName: 'Casa del muro', guids: of(...ids('w', 9)) }
    expect(matchPair(arq, { id: 's', fileName: 'PASI-M3-S-0001-P01.ifc', projectName: 'Casa del muro', guids: of(...ids('c', 6)) })).toBeNull()
    expect(matchPair(arq, { id: 'b', fileName: 'PASI-M3-A-0001-P02.ifc', projectName: 'Casa del muro', guids: of(...ids('w', 9, 1)) })?.reason).toBe('projectName')
  })
})
