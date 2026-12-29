import { describe, expect, it } from 'vitest'
import { cluesOf, countryAt, countryOfMap, joinClues, standardSet } from './clues'

const ifc = (...l: string[]): Uint8Array => new TextEncoder().encode(['ISO-10303-21;', 'DATA;', ...l, 'ENDSEC;'].join('\n'))
const set = (n: number, name: string): string => `#${n}=IFCPROPERTYSET('2x$aB0000000000000000${n}',#2,'${name}',$,(#9,#10));`

describe('clues of a model', () => {
  it('are its own groups of data, the most used first, and not the ones of every program', () => {
    const c = cluesOf(ifc(set(1, 'Pset_WallCommon'), set(2, '01_JAND_IDENTIFICACION'), set(3, 'BaseQuantities'), set(4, '02_JAND_CANTIDADES'), set(5, '02_JAND_CANTIDADES')))
    expect(c.sets).toEqual(['02_JAND_CANTIDADES', '01_JAND_IDENTIFICACION'])
  })
  it('read accents, quotes and commas in a name', () => {
    expect(cluesOf(ifc(set(1, "Datos de l''obra, fase 1"), set(2, 'Identificaci\\X2\\00F3\\X0\\n'))).sets.sort()).toEqual(["Datos de l'obra, fase 1", 'Identificación'])
  })
  it('read the classification, with or without its fourth place', () => {
    expect(cluesOf(ifc("#7=IFCCLASSIFICATION('BIM','1.2',$,'GuBIMclass');", "#8=IFCCLASSIFICATION($,$);")).systems).toEqual(['GuBIMclass'])
  })
  it('know a country by its own map, never by one that several share', () => {
    expect(cluesOf(ifc("#1=IFCPROJECTEDCRS('EPSG:28992',$,$,$,$,$,#3);")).country).toBe('NL')
    expect(cluesOf(ifc("#1=IFCPROJECTEDCRS('EPSG:25832',$,$,$,$,$,#3);")).country).toBeUndefined()
    expect(countryOfMap('2039')).toBe('IL'); expect(countryOfMap('25830')).toBeUndefined()
  })
  it('or by its place, when it is well inside', () => {
    const site = (lat: string, lon: string): string => `#5=IFCSITE('2x$aB000000000000000005',#2,'Parcela (norte), 2','a, b',$,#6,$,$,.ELEMENT.,${lat},${lon},0.,$,$);`
    expect(cluesOf(ifc(site('(37,23,20)', '(-5,-59,-4)'))).country).toBe('ES')
    expect(cluesOf(ifc(site('(52,31,12)', '(13,24,17)'))).country).toBe('DE')
    expect(cluesOf(ifc(site('(42,21,31)', '(-71,-3,-24)'))).country).toBeUndefined()
    expect(cluesOf(ifc(site('$', '$'))).country).toBeUndefined()
    // Next to a border: Irun, Badajoz, Salzburg, Görlitz, Geneva.
    for (const [a, b] of [[43.34, -1.79], [38.88, -6.97], [47.8, 13.04], [51.15, 14.99], [46.2, 6.14]]) expect(countryAt(a, b)).toBeUndefined()
  })
  it('know what is built', () => {
    expect(cluesOf(ifc('#1=IFCRAILWAY($);', '#2=IFCBRIDGE($);')).work).toBe('rail')
    expect(cluesOf(ifc('#1=IFCSPACE($);')).work).toBe('building')
    expect(cluesOf(ifc('#1=IFCSPACETYPE($);')).work).toBeUndefined()
  })
  it('of a file that is cut or is something else are none', () => {
    expect(cluesOf(new Uint8Array())).toEqual({ sets: [], systems: [] })
    expect(cluesOf(ifc("#1=IFCPROPERTYSET('2x$aB"))).toEqual({ sets: [], systems: [] })
  })
  it('of several files agree or are not said', () => {
    const a = { sets: ['X'], systems: [], country: 'ES', work: 'rail' as const }
    expect(joinClues([a, { sets: ['X', 'Y'], systems: ['U'] }])).toEqual({ sets: ['X', 'Y'], systems: ['U'], country: 'ES', work: 'rail' })
    expect(joinClues([a, { sets: [], systems: [], country: 'PT' }]).country).toBeUndefined()
  })
  it('tell the groups of a program from those of a client', () => {
    for (const s of ['Pset_DoorCommon', 'Qto_WallBaseQuantities', 'AC_Pset_RenovationAndPhasing', 'Identity Data']) expect(standardSet(s), s).toBe(true)
    for (const s of ['bSSp_Pset_Descripcion', '05_ETS_Ubicacion', 'DB_Bauteil', 'Textures']) expect(standardSet(s), s).toBe(false)
  })
})
