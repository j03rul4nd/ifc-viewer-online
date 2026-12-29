import { ASK_LANGS, asksOf } from './asks'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { helpWords, lineKey } from '../../../components/workspace/help/text'
import { entriesFor, findHelp, isQuestion } from '../../../components/workspace/help/find'
import { DICT as COVERS } from '../../../components/covers/strings'
import { DICT as CLEAN } from '../../../components/workspace/clean/strings'
import { ROUND_NAV, SECTIONS } from '../../../components/workspace/registry'
import { ALL_TOOLS } from '../../../components/workspace/tools/list'
import { numberOf } from '../../../components/workspace/sections/rules/rule-form'
import { minOf } from '../../../components/workspace/sections/projects/ProjectForm'
import { readHeight } from '../../../components/workspace/sections/site/LevelsDialog'
import { readGround } from '../../evidence/own-ground'
import { readStation } from '../../evidence/axis'
import { readWorld } from '../../evidence/world'
import { readWfs } from '../../evidence/land'
import { parseIds } from '../../ids/ids-parser'
import { valueMatches } from '../../ids/ids-value'
// @ts-expect-error plain .mjs, no types
import { architecture } from '../../../../scripts/example/building.mjs'
import { checkNaming, isoPreset } from '../../requirements/iso-naming'
import { patternFromExamples } from '../../requirements/asks/asks'
import { parsePrice } from '../round/cost'
import { readHours } from '../hours/period'
import { understand } from '../suggest/understand'
import { bare, nameThatFits, patternIs } from './checks'
import { ENTRIES, entryOf, EXAMPLES as X, HELP_GOALS } from './entries'
import { DICT, HELP_LANGS, helpT } from './strings'

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [] })
const SOURCE = files('src/components').map((p) => ({ p, s: readFileSync(p, 'utf8') }))
const LANGS = ['en', ...HELP_LANGS]

describe('the entries', () => {
  it('have one of each, and every related one exists', () => {
    expect(new Set(ENTRIES.map((e) => e.id)).size).toBe(ENTRIES.length)
    for (const e of ENTRIES) for (const r of e.related ?? []) { expect(entryOf(r), `${e.id} → ${r}`).toBeTruthy(); expect(r).not.toBe(e.id) }
    for (const e of ENTRIES) expect(HELP_GOALS.some((g) => g.id === e.goal), e.id).toBe(true)
  })
  it('are there for every place of the menu and every tool', () => {
    for (const id of ROUND_NAV) expect(ENTRIES.some((e) => e.section === id && e.kind === 'page'), id).toBe(true)
    for (const t of ALL_TOOLS) expect(ENTRIES.filter((e) => e.tool === t.id).length, t.id).toBe(1)
  })
  it('every “?” of the app opens one that exists, and every field with a form has its “?”', () => {
    const used = new Set(SOURCE.flatMap(({ s }) => [...s.matchAll(/(?:\bhelp="([a-z-]+)"|<HelpButton id="([a-z-]+)")/g)].map((m) => m[1] ?? m[2])))
    for (const id of used) expect(entryOf(id), id).toBeTruthy()
    for (const id of ['pattern', 'rule-number', 'minutes']) expect(SOURCE.some(({ s }) => s.includes(`'${id}'`) && /HelpButton|help=/.test(s)), id).toBe(true)
    const seen = new Set([...used, 'pattern', 'rule-number'])
    // A naming rule is written in the page of a link and in a package, where there is no round: the error of the field carries the example.
    for (const e of ENTRIES.filter((e) => e.kind === 'field' && e.id !== 'file-name')) expect(seen.has(e.id) || ENTRIES.some((o) => seen.has(o.id) && o.related?.includes(e.id)), e.id).toBe(true)
  })
  it('go to a place that exists', () => { for (const e of ENTRIES) if (e.to) expect(e.to === 'tools' || SECTIONS.some((s) => s.id === e.to!.split(/[/?]/)[0]), `${e.id} → ${e.to}`).toBe(true) })
})

describe('the words', () => {
  const texts = [...new Set([...ENTRIES.flatMap((e) => [e.title, ...(e.steps ?? []), e.value?.text, e.value?.why, e.then, e.inside?.says, e.ask]).filter((t): t is string => !!t), X.quick])]
  it('are in the ten languages, each one once, and none is left over', () => {
    for (const [en, rest] of Object.entries(DICT)) { expect(rest.length, en).toBe(9); expect(rest.every((t) => t.trim()), en).toBe(true) }
    const raw = readFileSync('src/lib/workspace/help/strings.ts', 'utf8').split('SHEET = `')[1].split('`')[0].trim().split('\n')
    expect(raw.length).toBe(Object.keys(DICT).length); for (const l of raw) expect(l.split('|').length, l.slice(0, 60)).toBe(10)
    const same = new Set(['IFC', 'IDS', 'EIR', 'BCF', 'GlobalId', 'Health Score'])
    for (const t of texts) expect(DICT[t] || same.has(t), t).toBeTruthy()
    const all = SOURCE.map((x) => x.s).join('\n') + readFileSync('src/lib/workspace/help/entries.ts', 'utf8')
    for (const en of Object.keys(DICT)) expect(all.includes(`'${en}'`), en).toBe(true)
  })
  it('keep what is filled in, and the codes, in every language', () => {
    for (const [en, rest] of Object.entries(DICT)) for (const m of en.match(/\{\{?\w+\}?\}|FF-\S+|\[0-9\]\+|\[A-Z\]/g) ?? []) for (const [i, t] of rest.entries()) expect(t.includes(m.replace(/[.|]$/, '')), `${HELP_LANGS[i]}: ${en}`).toBe(true)
  })
  it('take the first line from the cover or the tool, and it is in the ten languages', () => {
    for (const e of ENTRIES) {
      const t = lineKey(e); expect(t, e.id).toBeTruthy()
      expect(DICT[t] ?? COVERS[t] ?? CLEAN[t], e.id).toBeTruthy()
      if (e.fn || e.tool) expect(e.what, e.id).toBeUndefined()
      for (const l of HELP_LANGS) expect(helpWords(l).lineOf(e), `${l} ${e.id}`).not.toBe(t)
      expect(helpWords('es').titleOf(e), e.id).toBeTruthy()
    }
  })
  it('are short', () => {
    for (const e of ENTRIES) { expect(lineKey(e).split(/\s+/).length, e.id).toBeLessThanOrEqual(18); expect(e.steps?.length ?? 0).toBeLessThanOrEqual(3); if (e.value?.bad) expect(e.value.why, e.id).toBeTruthy() }
    for (const [en, rest] of Object.entries(DICT)) for (const t of [en, ...rest]) expect(t.length, t).toBeLessThanOrEqual(175)
  })
  it('can be asked for in every language, and each way is of an entry that exists', () => {
    const ids = [...asksOf('en').keys()]; expect(ASK_LANGS).toHaveLength(10); for (const id of ids) expect(ENTRIES.some((e) => e.id === id), id).toBe(true)
    for (const l of ASK_LANGS) { expect([...asksOf(l).keys()], l).toEqual(ids); for (const [id, ways] of asksOf(l)) { expect(ways.length, `${l} ${id}`).toBeGreaterThan(0); expect(ways.every((w) => w.trim() && !/[、，]/.test(w)), `${l} ${id}`).toBe(true) } }
  })
  it('promise nothing that is not so', () => {
    for (const l of Object.entries(DICT).flatMap(([a, b]) => [a, ...b])) expect(l).not.toMatch(/500 ?MB|compatib|€|\bEUR\b/)
  })
})

describe('the examples', () => {
  const like = (pattern: string, s: string): boolean => valueMatches(s, { restriction: { base: 'xs:string', pattern } })
  it('of a form', () => {
    expect(like(X.pattern, X.patternFits)).toBe(true); expect(like(X.pattern, 'FF-')).toBe(false); expect(like(X.patternBad, X.patternFits)).toBe(false)
    expect(like('FF-.*', X.patternFits)).toBe(true); expect(patternIs(X.pattern)).toBe('ok')
    expect(['[A-Z', 'FF-(', '*FF'].map(patternIs)).toEqual(['broken', 'broken', 'broken']); expect(patternIs('FF-12')).toBe('plain'); expect(patternIs('Red')).toBe('ok')
    expect(like(patternFromExamples(['FF-12'])!, 'AB-34')).toBe(true)
    expect(bare('^FF-[0-9]+$')).toBe('FF-[0-9]+'); expect(bare('FF-[0-9]+')).toBe('FF-[0-9]+'); expect(bare('^a\\$')).toBe('^a\\$')
  })
  it('of numbers', () => {
    expect(numberOf(X.number)).toBe(0.35); expect(numberOf('1200,5')).toBe(1200.5); expect(numberOf(X.numberBad)).toBeNull()
    expect(minOf(X.score)).toBe(70); expect(Number(X.scoreBad)).toBeGreaterThan(100); expect(Number.isInteger(Number(X.days))).toBe(true)
    expect(parsePrice(X.price)).toEqual({ ok: true, value: 12.5 }); expect(parsePrice(X.priceBad)).toEqual({ ok: false, why: 'ambiguous' })
    expect(readHours(X.hours)).toEqual({ ok: true, hours: 1.5 }); expect(readHours(X.hoursBad)).toEqual({ ok: false, why: 'step' })
    expect(readHeight(X.height)).toBe(-5.4); expect(readHeight(X.heightBad)).toBeNaN()
  })
  it('of places', async () => {
    expect(readStation(X.station)).toBe(3240); expect(readStation('3240 m')).toBe(3240); expect(readStation(X.stationBad)).toBeNull()
    expect(readWorld(X.place)).toMatchObject({ lat: 41.4036, lon: 2.1744 }); expect(readWorld(X.placeBad)).toBeNull()
    expect(await readGround(X.ground)).toMatchObject({ layers: [{ template: X.ground }] }); expect(await readGround(X.groundBad)).toBe('not-https')
    expect(X.land).toMatch(/^https:/); expect(await readWfs(X.landBad)).toBe('not-https')
  })
  it('of names of data and of files', () => {
    expect(valueMatches(X.set, { simpleValue: X.set })).toBe(true); expect(valueMatches(X.setBad, { simpleValue: X.set })).toBe(false); expect(valueMatches(X.dataBad, { simpleValue: X.data })).toBe(false)
    const rule = isoPreset(['a', 'b', 'c', 'd', 'e', 'f', 'g'])
    expect(checkNaming(rule, `${X.file}.ifc`).issues).toEqual([]); expect(checkNaming(rule, `${X.fileBad}.ifc`).ok).toBe(false); expect(checkNaming(rule, `${nameThatFits(rule)}.ifc`).issues).toEqual([])
  })
  it('of what is inside a file: the door is the one of our example, and the piece of an IDS is read by the reader of the app', () => {
    expect(architecture(2)).toContain(entryOf('ifc')!.inside!.text)
    const spec = `<ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>x</title></info><specifications><specification name="x" ifcVersion="IFC4">${entryOf('ids')!.inside!.text}</specification></specifications></ids>`, read = parseIds(spec)
    expect(read.specifications[0].requirements).toHaveLength(1); expect(JSON.stringify(read)).toMatch(/Pset_DoorCommon/); expect(JSON.stringify(read)).toMatch(/FireRating/)
  })
  it('of one line, in every language', () => {
    for (const l of LANGS) {
      const u = understand(helpT(l, X.quick), { people: [{ id: 'Marta', name: 'Marta' }], projects: [], locale: l } as unknown as Parameters<typeof understand>[1])
      expect(u.parts.map((p) => p.kind).sort(), l).toEqual(['day', 'who']); expect(u.title, l).not.toMatch(/Marta/)
      // And if nobody knows Marta yet, she is asked about.
      expect(understand(helpT(l, X.quick), { people: [], projects: [], locale: l } as unknown as Parameters<typeof understand>[1]).newcomer, l).toBe('Marta')
    }
  })
})

describe('the search', () => {
  const list = entriesFor(SECTIONS, true), first = (l: string, q: string): string[] => findHelp(list, helpWords(l), q).slice(0, 3).map((e) => e.id)
  it('finds with a sentence', () => {
    expect(first('es', '¿qué es un choque?')[0]).toMatch(/clash/); expect(first('en', 'what is a clash')[0]).toMatch(/clash/)
    expect(first('es', 'el equipo no se pone de acuerdo')).toContain('options'); expect(first('es', 'elegir entre dos opciones')).toContain('options'); expect(first('en', 'two alternatives of the same thing')).toContain('options'); expect(first('de', 'zwei Varianten vergleichen')).toContain('options')
    expect(first('es', 'cómo le pido algo a alguien')).toContain('send'); expect(first('de', 'Was ist eine Kollision')[0]).toMatch(/clash/)
    expect(first('es', 'pliego que pide el cliente').join()).toMatch(/rules|eir/); expect(first('ja', '干渉とは')[0]).toMatch(/clash/)
    expect(first('es', 'qué es una regla')[0]).toBe('rule'); expect(first('es', 'IDS')[0]).toBe('ids'); expect(first('es', 'zzz')).toEqual([])
  })
  // Written before looking at what it answered.
  it.each([
    ['es', 'cómo doy una tarea a alguien', 'work'], ['es', 'cómo comparo dos versiones', 'compare'], ['es', 'apuntar horas', 'hours'], ['es', 'tablero', 'work'], ['es', 'quién tiene mucho trabajo', 'team'], ['es', 'cómo termino una tarea', 'work'], ['es', 'qué es un ifc', 'ifc'], ['es', 'LOD 300', 'lod'], ['es', 'muro portante', 'load-bearing'], ['es', 'elementos genéricos', 'no-kind'], ['es', 'código de clasificación', 'class-code'], ['de', 'ISO 19650', 'iso-19650'], ['es', 'invitar a un compañero', 'team'], ['es', 'cómo pego una respuesta', 'send'], ['es', 'cómo subo un modelo', 'projects'], ['es', 'mover una tarea a otro día', 'work'],
    ['es', 'por dónde empiezo', 'first-steps'], ['en', 'how do I start', 'first-steps'], ['fr', 'par où commencer', 'first-steps'], ['de', 'Wie fange ich an?', 'first-steps'],
    ['en', 'how do I give a task to somebody', 'work'], ['en', 'how do I see what changed', 'compare'], ['ca', 'com dono una tasca a algú', 'work'], ['fr', 'comment donner une tâche à quelqu’un', 'work'], ['de', 'Wie kann ich jemandem eine Aufgabe geben?', 'work'], ['it', 'come registro le ore', 'hours'], ['pt', 'como dar uma tarefa a alguém', 'work'], ['ja', '時間を記録する方法', 'hours'], ['zh', '怎么上传照片', 'photos'], ['th', 'บันทึกชั่วโมงอย่างไร', 'hours'],
  ])('%s: “%s”', (l, q, id) => { expect(first(l, q)[0]).toBe(id) })
  it('knows a question from a name', () => { for (const q of ['cómo comparo dos versiones', 'how do I compare', '¿tablero?', '怎么上传照片', 'was ist ein IFC']) expect(isQuestion(q), q).toBe(true); for (const q of ['tablero', 'Muro del baño', 'casa del muro', 'IFC']) expect(isQuestion(q), q).toBe(false) })
  it('does not offer what this person cannot open', () => { expect(entriesFor([{ id: 'overview' }], false).some((e) => e.id === 'jobs' || e.id === 'photos')).toBe(false) })
})
