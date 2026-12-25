// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findBytes, hasHoles, isCutShort, isRealName, readFacts, readProjectGid } from './facts'

const enc = (t: string): Uint8Array => Uint8Array.from(Buffer.from(t, 'utf8'))
const G = '2hExBg8jj4NRG6zzE$aSi6', id = (n: number): string => `0000000000000000${String(n).padStart(6, '0')}`
const ifc = (lines: string[], end = 'ENDSEC;\nEND-ISO-10303-21;\n'): Uint8Array => enc(`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\nFILE_NAME('a.ifc','',(''),(''),'','','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${lines.join('\n')}\n${end}`)
const facts = (b: Uint8Array, name = 'a.ifc') => readFacts({ name, bytes: b, sha256: 'x' })
const project = (name: string, long: string): string => `#1=IFCPROJECT('${G}',#2,${name},'Desc (a, b); #5=IFCWALL(''',$,${long},$,(#3),#4);`

describe('facts of a file', () => {
  it('reads the project, whatever its text has in it', () => {
    expect(facts(ifc([project("'P-01'", "'Hospital, ''Nord'' (fase 2)'")]))).toMatchObject({ projectGid: G, projectName: "Hospital, 'Nord' (fase 2)", schema: 'IFC4', size: expect.any(Number) })
    expect(readProjectGid(ifc([project('$', '$')]))).toBe(G)
  })
  it('decodes the accents, encoded or as they are', () => {
    const name = (t: string): string => facts(ifc([project(t, '$')])).projectName
    expect([name("'Estaci\\X2\\00F3\\X0\\n'"), name("'M\\X\\FCller Haus'"), name("'Caf\\S\\i Sol'"), name("'Peña Alta'")]).toEqual(['Estación', 'Müller Haus', 'Café Sol', 'Peña Alta'])
    expect(facts(Uint8Array.from(Buffer.from(Buffer.from(ifc([project("'Peña Alta'", '$')])).toString('utf8'), 'latin1'))).projectName).toBe('Peña Alta')
  })
  it('is not taken in by a project library, a CRS or a word in a text', () => {
    const b = ifc(["#7=IFCPROJECTLIBRARY('1111111111111111111111',$,'Library',$,$,$,$,$,$);", "#8=IFCPROJECTEDCRS('EPSG:25831',$,$,$,$,$,$);", "#9=IFCLABEL('#1=IFCPROJECT(''x'')');"])
    expect(facts(b)).toMatchObject({ projectGid: null, projectName: '' })
    expect(facts(ifc(["#7=IFCPROJECTLIBRARY('1111111111111111111111',$,'Library',$,$,$,$,$,$);", '', project('$', "'Tower B'")])).projectName).toBe('Tower B')
  })
  it('a name nobody filled in is not a name', () => {
    for (const n of ['0001', 'Project Number', 'Project Name', 'Project Status', 'Default', 'Default Project', 'Untitled', 'project', '<unnamed>', 'Nombre de proyecto', 'Número de proyecto', 'Projektname', 'Projekt-Nummer', 'Nom du projet', 'Sin título', 'undefined', '12-34', 'x', '']) expect([n, isRealName(n)]).toEqual([n, false])
    for (const n of ['Duplex Apartment', 'Projecte Bàsic Sant Pau', 'Project Runway', 'Torre 1', 'T1', '東京駅', 'Test House', 'P-0001']) expect([n, isRealName(n)]).toEqual([n, true])
    expect(facts(ifc([project("'0001'", "'Project Name'")])).projectName).toBe('')
    expect(facts(ifc([project("'Casa Milà'", "'Project Name'")])).projectName).toBe('Casa Milà')
  })
  it('samples elements, not relations or types, and tells the trade when it is clear', () => {
    const beams = Array.from({ length: 30 }, (_, n) => `#${100 + n}=IFCBEAM('${id(n)}',$,$,$,$,$,$,$,$);`)
    const f = facts(ifc([project('$', '$'), ...beams, `#900=IFCRELAGGREGATES('${id(900)}',$,$,$,#1,(#2));`, `#901=IFCWALLTYPE('${id(901)}',$,$,$,$,$,$,$,$,.SOLID.);`, `#902 = IFCWALL( '${id(902)}',$,$,$,$,$,$,$,$);`]))
    expect(f.sample).toEqual([...beams.map((_, n) => id(n)), id(902)])
    expect(f.discipline).toBe('S')
    expect(facts(ifc(beams.slice(0, 4))).discipline).toBeUndefined()
    expect(facts(ifc([...beams, ...beams.map((b, n) => b.replace('IFCBEAM', 'IFCDOOR').replace(id(n), id(n + 500)))])).discipline).toBeUndefined()
  })
  it('a big file: the sample is spread over all of it and the project is found wherever it is', () => {
    const line = (n: number): string => `#${n}=IFCWALL('${id(n)}',$,$,$,$,$,$,$,$);\n${'#1=IFCCARTESIANPOINT((0.,0.,0.));\n'.repeat(20)}`
    const b = ifc([Array.from({ length: 30_000 }, (_, n) => line(n)).join(''), project('$', "'At the end'")])
    expect(b.length).toBeGreaterThan(20e6)
    const f = facts(b), at = f.sample.map((g) => Number(g))
    expect(f).toMatchObject({ projectGid: G, projectName: 'At the end' })
    expect(f.sample.length).toBe(400)
    expect([Math.min(...at) < 2000, Math.max(...at) > 28_000, new Set(f.sample).size]).toEqual([true, true, 400])
    expect(facts(b)).toEqual(f)
  })
  it('finds a word at any place', () => {
    const b = enc('xxIFCIFCPROJECTyy')
    expect([findBytes(b, 'IFCPROJECT'), findBytes(b, 'IFCPROJECT', 6), findBytes(b, 'x'), findBytes(enc('IFC'), 'IFCPROJECT')]).toEqual([5, -1, 0, -1])
  })
})

describe('is the whole file here', () => {
  const whole = readFileSync(join(process.cwd(), 'tests/fixtures/revision/F1/a.ifc'))
  it('any cut is seen', () => {
    expect(isCutShort(whole)).toBe(false)
    for (const share of [0.1, 0.3, 0.6, 0.9, 0.99]) expect([share, isCutShort(whole.subarray(0, Math.floor(whole.length * share)))]).toEqual([share, true])
    expect(isCutShort(enc(whole.toString('latin1').replace(/ENDSEC;\s*END-ISO-10303-21;\s*$/, '')))).toBe(true)
    // Cut, and closed well by whoever cut it: its lines name others that are not there.
    const lines = whole.toString('latin1').split('\n'), first = lines.findIndex((l) => l.startsWith('#')), body = lines.filter((l) => /^#\d+\s*=/.test(l) && !/IFCPROJECT\(/i.test(l))
    expect(isCutShort(enc([...lines.slice(0, first), ...body.slice(body.length >> 1), 'ENDSEC;', 'END-ISO-10303-21;'].join('\n')))).toBe(true)
    expect([hasHoles(whole), hasHoles(enc("#1=IFCLABEL('see #7');#2=IFCX(#1,'it''s #9');")), hasHoles(enc('#1=IFCX(#2);'))]).toEqual([false, false, true])
  })
  it('one that only lacks the last line, or has something after it, is whole', () => {
    const t = whole.toString('latin1').trimEnd()
    for (const x of [t.replace(/END-ISO-10303-21;$/, ''), `${t}\n\n\0\0`, `${t}\r\n/* made by hand */`, `${t}\nSIGNATURE;\nabc\nENDSEC;`]) expect(isCutShort(enc(x))).toBe(false)
    // Cut right after the header.
    expect(isCutShort(enc(t.slice(0, t.indexOf('ENDSEC;') + 7)))).toBe(true)
  })
})
