// ─── ids-report tests ─────────────────────────────────────────────────────────
import { describe, it, expect } from 'vitest'
import { toIdsJson, toIdsCsv, toIdsHtml, idsResultToBcfTopics, reportReasons } from './ids-report'
import { exportBcfZip } from '../bcf'
import { IDS_REPORT_TEXTS, idsReportLang, type IdsReportLang } from './ids-report-texts'
import { IDS_REASON_CODES, type IdsReason, type IdsResult } from './ids-types'
import { checkSpec } from './ids-engine'
import { parseCsv } from '../../components/twin-builder/csv'
import { IdsResultSchema } from '../worker-schemas'
import { listedCount, listedFailures, setStoreys, withoutMore } from './ids-failures'
import { parseBcfZip } from '../../workers/bcf-parser.worker'

const RESULT: IdsResult = {
  title: 'T',
  modelSchema: 'IFC4',
  totalSpecs: 3,
  passedSpecs: 1,
  failedSpecs: 1,
  naSpecs: 1,
  score: 50,
  specs: [
    {
      name: 'Walls need FireRating', status: 'fail',
      applicableCount: 2, passedCount: 1, failedCount: 1, unsupported: [],
      failures: [{ expressId: 7, ifcClass: 'IFCWALL', name: 'W "quote"', globalId: '3vB2eR$Gn0kQz1AbCdEf01', reasons: [{ code: 'missingRequired', params: { what: 'property Pset_WallCommon.FireRating' } }] }],
    },
    { name: 'Doors have a Name', status: 'pass', applicableCount: 3, passedCount: 3, failedCount: 0, unsupported: [], failures: [] },
    { name: 'IFC4-only spec', status: 'na', skippedReason: 'ifcVersion', applicableCount: 0, passedCount: 0, failedCount: 0, unsupported: [], failures: [] },
  ],
}

describe('toIdsJson', () => {
  it('serializes a complete, honest report (reasons carry code + text)', () => {
    const json = JSON.parse(toIdsJson(RESULT, { idsFile: 'a.ids', modelFile: 'm.ifc' }))
    expect(json).toMatchObject({ idsFile: 'a.ids', modelFile: 'm.ifc', modelSchema: 'IFC4', score: 50 })
    expect(json.specs).toHaveLength(3)
    expect(json.specs[0].failures[0].reasons[0]).toEqual({
      code: 'missingRequired',
      params: { what: 'property Pset_WallCommon.FireRating' },
      text: 'missing required property Pset_WallCommon.FireRating',
    })
    // skipped spec is represented, not dropped (honesty)
    expect(json.specs[2]).toMatchObject({ status: 'na', skippedReason: 'ifcVersion' })
  })
})

// A report is the artifact that gets attached to a delivery. If entities could
// not be read, all three formats must say so — a green score standing alone is a
// claim about the whole model that the check never made.
describe('unreadable entities reach every export format', () => {
  const PARTIAL: IdsResult = { ...RESULT, unreadableEntities: 12 }

  it('is a number in the JSON report, zero when the read was complete', () => {
    expect(JSON.parse(toIdsJson(PARTIAL)).unreadableEntities).toBe(12)
    expect(JSON.parse(toIdsJson(RESULT)).unreadableEntities).toBe(0)
  })

  it('is a leading note row in the CSV, absent when the read was complete', () => {
    const rows = toIdsCsv(PARTIAL).split('\r\n')
    expect(rows[1]).toContain('12 IFC entities could not be read')
    expect(toIdsCsv(RESULT)).not.toContain('could not be read')
  })

  it('is a banner in the HTML report, absent when the read was complete', () => {
    const html = toIdsHtml(PARTIAL)
    expect(html).toContain('12 IFC entities could not be read')
    // Above the per-spec sections, where the score is — not buried at the bottom.
    expect(html.indexOf('could not be read')).toBeLessThan(html.indexOf('<section'))
    expect(toIdsHtml(RESULT)).not.toContain('could not be read')
  })

  it('says "entity" for exactly one', () => {
    expect(toIdsHtml({ ...RESULT, unreadableEntities: 1 })).toContain('1 IFC entity could not be read')
  })
})

describe('toIdsCsv', () => {
  const csv = toIdsCsv(RESULT)

  it('starts with a UTF-8 BOM and the header', () => {
    expect(csv.charCodeAt(0)).toBe(0xFEFF)
    expect(csv.slice(1).split('\r\n')[0]).toBe('spec,specStatus,skippedReason,expressId,globalId,ifcClass,elementName,reasons,storey')
  })

  it('emits one row per failure and a summary row for failure-free specs', () => {
    const rows = csv.split('\r\n')
    // header + fail row + pass summary + na summary
    expect(rows).toHaveLength(4)
    expect(rows[1]).toContain('IFCWALL')
    expect(rows[1]).toContain('3vB2eR$Gn0kQz1AbCdEf01') // GUID column populated
    expect(rows[1]).toContain('missing required property Pset_WallCommon.FireRating')
    expect(rows[3]).toContain('ifcVersion') // skipped spec still represented
  })

  it('escapes quotes in element names (RFC 4180)', () => {
    expect(csv).toContain('"W ""quote"""')
  })
})

describe('toIdsHtml', () => {
  const html = toIdsHtml(RESULT, { idsFile: 'a.ids', modelFile: 'm.ifc' })

  it('is a self-contained HTML document with the score and counts', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true)
    expect(html).not.toMatch(/<(script|link|img)\b/) // no external assets / no scripts
    expect(html).toContain('50 / 100') // score
    expect(html).toContain('1 of 3 requirements not met')
  })

  it('escapes dynamic text (XSS-safe)', () => {
    const evil = toIdsHtml({ ...RESULT, specs: [{ ...RESULT.specs[0], name: '<script>x</script>' }] })
    expect(evil).not.toContain('<script>x</script>')
    expect(evil).toContain('&lt;script&gt;x&lt;/script&gt;')
  })

  it('represents skipped/na specs honestly', () => {
    expect(html).toContain('Not applicable')
    expect(html).toContain('targets a different IFC schema')
  })
})

describe('idsResultToBcfTopics + exportBcfZip', () => {
  it('emits one topic per failing element, EN titles, IDS label', () => {
    const topics = idsResultToBcfTopics(RESULT, 'data:image/png;base64,iVBORw0KGgo=')
    expect(topics).toHaveLength(1) // one fail spec with one failure
    expect(topics[0]).toMatchObject({ topicType: 'Error', priority: 'High', status: 'Open', source: 'generated' })
    expect(topics[0].title).toContain('[IDS: Walls need FireRating]')
    expect(topics[0].labels).toEqual(['IDS'])
    expect(topics[0].viewpoints).toHaveLength(1)
  })

  it('produces a non-empty .bcfzip (valid zip header)', () => {
    const topics = idsResultToBcfTopics(RESULT)
    const zip = exportBcfZip(topics, '2.1')
    expect(zip.byteLength).toBeGreaterThan(0)
    expect(zip[0]).toBe(0x50) // 'P'
    expect(zip[1]).toBe(0x4B) // 'K' — PKZip magic
  })

  it('has no topics when nothing failed', () => {
    const clean: IdsResult = { ...RESULT, failedSpecs: 0, specs: [{ ...RESULT.specs[1] }] }
    expect(idsResultToBcfTopics(clean)).toHaveLength(0)
  })
})

// ── Language of the interface ─────────────────────────────────────────────────

const LANGS = ['en', 'es', 'de', 'fr', 'it', 'pt', 'ca', 'ja', 'zh', 'th'] as const

/** Every text of a language, functions called with markers. */
function flat(lang: IdsReportLang): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (v: unknown, key: string): void => {
    if (typeof v === 'function') out[key] = String((v as (...a: unknown[]) => string)('@1', '@2', '@3'))
    else if (v && typeof v === 'object') for (const [k, w] of Object.entries(v)) walk(w, `${key}.${k}`)
    else out[key] = String(v)
  }
  walk(IDS_REPORT_TEXTS[lang], '')
  return out
}

const ONE_OF_EACH: IdsReason[] = [
  { code: 'missingRequired', params: { what: 'property Pset_WallCommon.FireRating' } },
  { code: 'wrongValue', params: { what: 'attribute "Name"', expected: 'one of [EI60, one of]' } },
  { code: 'prohibitedPresent', params: { what: 'classification "Uniclass" matching /Ss_.*/' } },
  { code: 'specRequiredButAbsent' },
  { code: 'specProhibitedButPresent' },
  { code: 'wrongDataType', params: { what: 'property P.X', expected: 'IFCLABEL', actual: 'IFCTEXT' } },
  { code: 'unsupportedPattern', params: { what: 'attribute "Tag"', pattern: '\\p{L}+' } },
]

describe('ten languages', () => {
  it('every language has every text, and they are not left in English', () => {
    expect(Object.keys(IDS_REPORT_TEXTS).sort()).toEqual([...LANGS].sort())
    const en = flat('en')
    // Same word in several languages, or a technical name.
    const shared = /^\.(kinds\.(material|classification)|csvHeader\.[3-6]|csvSeparator|element|score|csvModel|csvStatus\.pass)$/
    for (const lang of LANGS) {
      const t = flat(lang)
      expect(Object.keys(t).sort(), lang).toEqual(Object.keys(en).sort())
      for (const [k, v] of Object.entries(t)) {
        expect(v.trim(), `${lang}${k}`).not.toBe('')
        // The numbers and names handed in must all come out.
        for (const m of en[k].match(/@\d/g) ?? []) if (k !== '.csvMore' || m === '@1') expect(v, `${lang}${k}`).toContain(m)
        if (lang !== 'en' && !shared.test(k)) expect(v, `${lang}${k} is English`).not.toBe(en[k])
      }
    }
  })

  it('resolves regions, and falls back to English', () => {
    expect(['es', 'pt-BR', 'zh_CN', 'JA', 'xx', '', null, undefined, 'constructor'].map((l) => idsReportLang(l)))
      .toEqual(['es', 'pt', 'zh', 'ja', 'en', 'en', 'en', 'en', 'en'])
  })

  it('words every reason code in every language and keeps the names of the IDS', () => {
    expect(ONE_OF_EACH.map((r) => r.code).sort()).toEqual([...IDS_REASON_CODES].sort())
    const english = reportReasons(ONE_OF_EACH, 'en')
    for (const lang of LANGS) {
      const out = reportReasons(ONE_OF_EACH, lang)
      expect(out[0]).toContain('Pset_WallCommon.FireRating')
      expect(out[1]).toContain('"Name"')
      expect(out[1]).toContain('[EI60, one of]')
      expect(out[2]).toContain('/Ss_.*/')
      expect(out[5]).toContain('IFCTEXT')
      expect(out[6]).toContain('\\p{L}+')
      if (lang !== 'en') out.forEach((s, i) => {
        expect(s, lang).not.toBe(english[i])
        expect(s, lang).not.toMatch(/missing|expected|matching \/|^one of|\b(property|attribute)\b/)
      })
    }
  })

  it('translates the engine words of a constraint, not the values', () => {
    const say = (what: string, expected: string): string => reportReasons([{ code: 'wrongValue', params: { what, expected } }], 'es')[0]
    expect(say('property one of [A, B].matching /x.*/', '≥ 1 and < 5')).toBe('Valor incorrecto en propiedad uno de [A, B].según el patrón /x.*/. Se esperaba: ≥ 1 y < 5')
    expect(say('attribute "one of"', '"fire and smoke"')).toBe('Valor incorrecto en atributo "one of". Se esperaba: "fire and smoke"')
    expect(say('partOf any relation', 'min length 2 and max length 8')).toContain('longitud mínima 2 y longitud máxima 8')
    expect(say('material', 'a non-empty value')).toBe('Valor incorrecto en material. Se esperaba: un valor no vacío')
    // "$&" is a replacement pattern in String.replace.
    expect(say('property $&.$1', '"$&"')).toBe('Valor incorrecto en propiedad $&.$1. Se esperaba: "$&"')
  })

  it('the words it recognises are the ones the engine writes', () => {
    const spec = checkSpec({
      name: 's', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCWALL' } }],
      requirements: [
        { cardinality: 'required', facet: { kind: 'attribute', name: { simpleValue: 'Name' }, value: { restriction: { enumeration: ['A', 'B'] } } } },
        { cardinality: 'required', facet: { kind: 'attribute', name: { simpleValue: 'Tag' } } },
        { cardinality: 'required', facet: { kind: 'property', propertySet: { simpleValue: 'P' }, baseName: { restriction: { pattern: 'Fire.*' } } } },
        { cardinality: 'required', facet: { kind: 'partOf' } },
      ],
    }, [{ expressId: 1, ifcClass: 'IFCWALL', name: 'x', attributes: { Name: 'x', Tag: '' }, psets: {} }])
    expect(reportReasons(spec.failures[0].reasons, 'es')).toEqual([
      'Valor incorrecto en atributo "Name". Se esperaba: uno de [A, B]',
      'Valor incorrecto en atributo "Tag". Se esperaba: un valor no vacío',
      'Falta: propiedad P.según el patrón /Fire.*/',
      'Falta: relación «parte de» cualquiera',
    ])
  })

  it('HTML: language, date and headings of each language, names untouched', () => {
    for (const lang of LANGS) {
      const html = toIdsHtml(RESULT, { locale: lang, idsFile: 'a.ids', modelFile: 'm.ifc', generatedAt: '2026-12-25T12:00:00Z' })
      expect(html).toContain(`<html lang="${lang}">`)
      expect(html).toContain(IDS_REPORT_TEXTS[lang].title)
      expect(html).toContain('Walls need FireRating')
      expect(html).toContain('2026') // also Thai: Gregorian year
      if (lang !== 'en') expect(html).not.toMatch(/Not met|requirements|Checked on|Not applicable|missing required/)
    }
    expect(toIdsHtml(RESULT, { locale: 'es', generatedAt: '2026-12-25T12:00:00Z' })).toContain('25 de diciembre de 2026')
    expect(toIdsHtml(RESULT, { generatedAt: 'yesterday' })).toContain('yesterday')
  })

  it('CSV: headers and status words follow, columns stay in place', () => {
    const cells = (csv: string): string[] => csv.slice(1).split('\r\n')
    const es = cells(toIdsCsv({ ...RESULT, unreadableEntities: 1 }, { locale: 'es' }))
    expect(es[0]).toBe('Requisito;Estado;Motivo de omisión;ExpressId;GlobalId;Clase IFC;Elemento;Qué falla;Planta')
    expect(es[2]).toBe('"Walls need FireRating";"no se cumple";"";"7";"3vB2eR$Gn0kQz1AbCdEf01";"IFCWALL";"W ""quote""";"Falta: propiedad Pset_WallCommon.FireRating";""')
    expect(es[4]).toContain('"no se aplica";"otra versión de IFC"')
    // Excel's list separator is ";" exactly where the decimal mark is ",".
    for (const lang of LANGS) {
      const x = IDS_REPORT_TEXTS[lang]
      expect(x.csvSeparator, lang).toBe(new Intl.NumberFormat(x.intl).format(1.5).includes(',') ? ';' : ',')
      for (const locale of [lang, undefined]) {
        const csv = toIdsCsv(RESULT, { locale })
        expect(csv.charCodeAt(0)).toBe(0xFEFF)
        // The app's own CSV reader finds the separator by itself.
        for (const row of parseCsv(csv)) expect(row, lang).toHaveLength(9)
      }
    }
    const withStorey = { ...RESULT, specs: [{ ...RESULT.specs[0], failures: [{ ...RESULT.specs[0].failures[0], storey: '=Nivel; 1' }] }] }
    expect(parseCsv(toIdsCsv(withStorey, { locale: 'de' }))[1][8]).toBe("'=Nivel; 1")
  })

  it('JSON stays in English and stable', () => {
    const json = JSON.parse(toIdsJson(RESULT))
    expect(Object.keys(json.specs[0].failures[0])).toEqual(['expressId', 'globalId', 'ifcClass', 'name', 'storey', 'reasons'])
    expect(json.specs[0].listedCount).toBe(1)
    expect(json.specs[0].status).toBe('fail')
  })

  it('BCF: description follows, the fields other tools match on do not, and it reads back', () => {
    for (const lang of LANGS) {
      const [topic] = idsResultToBcfTopics(RESULT, undefined, { locale: lang })
      expect(topic).toMatchObject({ topicType: 'Error', priority: 'High', status: 'Open', labels: ['IDS'], creationAuthor: 'IFC Viewer Online — IDS' })
      expect(topic.title).toBe('[IDS: Walls need FireRating] W "quote"')
      expect(topic.description).toContain(IDS_REPORT_TEXTS[lang].missing('').trim())
      const [back] = parseBcfZip(exportBcfZip([topic], '2.1').slice().buffer as ArrayBuffer).topics
      expect(back).toMatchObject({ guid: topic.guid, title: topic.title, description: topic.description, status: 'Open' })
    }
  })
})

describe('hostile names', () => {
  const EVIL = `"><img src=x onerror=alert(1)>'&`
  const evil: IdsResult = {
    ...RESULT, title: EVIL, modelSchema: EVIL,
    specs: [{ ...RESULT.specs[0], name: EVIL, description: EVIL, unsupported: [EVIL], failures: [
      { expressId: 1, ifcClass: EVIL, name: EVIL, globalId: EVIL, storey: EVIL, reasons: [
        { code: 'wrongValue', params: { what: `property ${EVIL}`, expected: EVIL } }, { code: 'unsupportedPattern', params: { pattern: EVIL } }] },
      { expressId: -1, ifcClass: '', name: '', reasons: [{ code: 'missingRequired', params: { what: EVIL } }] },
    ] }],
  }
  it('nothing from the IDS or the IFC becomes markup, in any language', () => {
    for (const locale of LANGS) {
      const html = toIdsHtml(evil, { locale, idsFile: EVIL, modelFile: EVIL, generatedAt: EVIL })
      expect(html).not.toMatch(/<(img|script|link)\b/)
      expect(html.match(/&lt;img src=x/g)!.length).toBeGreaterThanOrEqual(13)
    }
  })

  it('a cell that a spreadsheet would run as a formula is text', () => {
    for (const bad of ['=HYPERLINK("http://x")', '-1+cmd', "-1+cmd|' /C calc'!A0", '+1-2', '--1', '-A1', '-1\n=1', '\t-1', '@SUM(A1)', '\t=1', ' =1', '\r=1', '＝1']) {
      const f = { ...RESULT.specs[0].failures[0], name: bad, globalId: bad }
      const csv = toIdsCsv({ ...RESULT, specs: [{ ...RESULT.specs[0], name: bad, failures: [f] }] })
      expect(csv.split(`"'${bad.replace(/"/g, '""')}"`)).toHaveLength(4)
    }
    expect(toIdsCsv(RESULT)).not.toContain(`"'`)
  })

  it('a signed number is only a number: storeys called -1 or -2.80 keep their name', () => {
    for (const storey of ['-1', '-2.80', '+3,20', '-1.234,50']) {
      const f = { ...RESULT.specs[0].failures[0], storey }
      expect(parseCsv(toIdsCsv({ ...RESULT, specs: [{ ...RESULT.specs[0], failures: [f] }] }))[1][8]).toBe(storey)
    }
  })
})

describe('what the client sees first', () => {
  const at = (html: string, s: string): number => { const i = html.indexOf(s); expect(i, s).toBeGreaterThan(-1); return i }

  it('verdict, counts, file, IDS and date come before the first failing element', () => {
    const html = toIdsHtml({ ...RESULT, specs: [RESULT.specs[1], RESULT.specs[0]].concat(RESULT.specs[2]) }, { idsFile: 'a.ids', modelFile: 'm.ifc', generatedAt: '2026-12-25T12:00:00Z' })
    const row = at(html, 'W &quot;quote&quot;')
    for (const s of ['1 of 3 requirements not met', 'm.ifc', 'a.ids', '25 December 2026']) expect(at(html, s)).toBeLessThan(row)
    // What fails goes before what passes, whatever the order in the IDS.
    expect(row).toBeLessThan(at(html, 'Doors have a Name'))
    expect(html).toContain('3vB2eR$Gn0kQz1AbCdEf01')
  })

  it('shows the storey column only when the model gave storeys', () => {
    expect(toIdsHtml(RESULT)).not.toContain('Storey')
    const f = { ...RESULT.specs[0].failures[0], storey: 'Level 2' }
    expect(toIdsHtml({ ...RESULT, specs: [{ ...RESULT.specs[0], failures: [f] }] })).toContain('data-l="Storey">Level 2<')
  })

  it('is only green when something passed and everything was read', () => {
    const pass = { ...RESULT, totalSpecs: 1, failedSpecs: 0, naSpecs: 0, specs: [RESULT.specs[1]] }
    expect(toIdsHtml(pass)).toContain('verdict ready')
    expect(toIdsHtml({ ...pass, unreadableEntities: 3 })).toContain('verdict atrisk')
    expect(toIdsHtml({ ...pass, passedSpecs: 0, naSpecs: 1, specs: [RESULT.specs[2]] })).toContain('No requirement applied to this model')
  })

  it('a required element that is absent is a sentence, not a row for element -1', () => {
    const html = toIdsHtml({ ...RESULT, specs: [{ ...RESULT.specs[0], applicableCount: 0, failures: [{ expressId: -1, ifcClass: '', name: '', reasons: [{ code: 'specRequiredButAbsent' }] }] }] })
    expect(html).toContain('the model contains no elements')
    expect(html).not.toContain('<table>')
  })

  it('writes 5,000 failures quickly and says how many are missing from the list', () => {
    const failures = Array.from({ length: 5000 }, (_, i) => ({ ...RESULT.specs[0].failures[0], expressId: i + 1, name: `Wall ${i}`, storey: 'L1' }))
    const big = { ...RESULT, specs: [{ ...RESULT.specs[0], applicableCount: 9000, passedCount: 2500, failedCount: 6500, failures }] }
    const t0 = performance.now()
    const html = toIdsHtml(big, { locale: 'de' })
    expect(performance.now() - t0).toBeLessThan(2000)
    expect(html.match(/<tr>/g)).toHaveLength(5001)
    expect(html).toContain('Fehlerhafte Elemente: 6.500 von 9.000')
    expect(html).toContain('nicht aufgeführt sind: 1.500')
    expect(html.length).toBeLessThan(3_000_000)
    expect(toIdsCsv(big).split('\r\n')).toHaveLength(5002)
  })
})

describe('the full list', () => {
  const walls = Array.from({ length: 1000 }, (_, i) => ({
    expressId: i + 1, ifcClass: i % 2 ? 'IFCWALL' : 'IFCSLAB', name: `E${i}`, globalId: i === 700 ? null : `g${i}`, attributes: {}, psets: {},
  }))
  const both = { restriction: { enumeration: ['IFCWALL', 'IFCSLAB'] } }
  const spec = {
    name: 'S', applicability: [{ kind: 'entity' as const, name: both }],
    requirements: [{ cardinality: 'required' as const, facet: { kind: 'attribute' as const, name: { simpleValue: 'Tag' } } }],
  }
  const wrap = (s: ReturnType<typeof checkSpec>): IdsResult => ({ totalSpecs: 1, passedSpecs: 0, failedSpecs: 1, naSpecs: 0, score: 0, specs: [s] })

  it('is kept only when asked for, and never moves a count', () => {
    for (const s of [spec, { ...spec, cardinality: 'prohibited' as const, requirements: [] }]) {
      const capped = checkSpec(s, walls)
      const full = checkSpec(s, walls, { moreLimit: 5000 })
      expect(capped.more).toBeUndefined()
      expect(full.failures).toEqual(capped.failures)
      const { more: _more, ...rest } = full
      expect(rest).toEqual(capped)
      expect(listedCount(full)).toBe(1000)
      const all = [...listedFailures(full)]
      expect(all.map((f) => f.expressId)).toEqual(walls.map((w) => w.expressId))
      expect(all[699]).toEqual({ expressId: 700, ifcClass: 'IFCWALL', name: 'E699', globalId: 'g699', reasons: capped.failures[0].reasons })
      expect(all[700].globalId).toBeUndefined()
      expect(full.more!.reasons).toHaveLength(1)
    }
  })

  it('survives the worker message, and every export carries it with its storey', () => {
    const full = checkSpec(spec, walls, { moreLimit: 5000 })
    setStoreys([full], new Map([[1, 'L1'], [900, 'L9']]))
    const r = IdsResultSchema.parse(structuredClone(wrap(full)))
    const csv = parseCsv(toIdsCsv(r, { locale: 'es' }))
    expect(csv).toHaveLength(1001)
    expect(csv[1][8]).toBe('L1')
    expect(csv[900][8]).toBe('L9')
    const json = JSON.parse(toIdsJson(r)).specs[0]
    expect(json.failures).toHaveLength(1000)
    expect(json.failures[899].storey).toBe('L9')
    const html = toIdsHtml(r)
    expect(html.match(/<tr>/g)).toHaveLength(1001)
    expect(html).not.toContain('not listed here: 0')
  })

  it('beyond the limit every export says the true number', () => {
    const r = wrap(checkSpec(spec, walls, { moreLimit: 300 }))
    expect(listedCount(r.specs[0])).toBe(500)
    expect(r.specs[0].failedCount).toBe(1000)
    expect(toIdsCsv(r)).toContain('(+500 more failing elements not shown — first 500 listed)')
    expect(toIdsHtml(r)).toContain('not listed here: 500.')
    expect(JSON.parse(toIdsJson(r)).specs[0]).toMatchObject({ failedCount: 1000, listedCount: 500 })
  })

  it('leaves what is kept or sent on as light as before', () => {
    const r = wrap(checkSpec(spec, walls, { moreLimit: 5000 }))
    expect(withoutMore(r)).toEqual(wrap(checkSpec(spec, walls)))
    const light = wrap(checkSpec(spec, walls))
    expect(withoutMore(light)).toBe(light)
  })

  it('BCF keeps one topic for the first 200 and says how many are missing', () => {
    const topics = idsResultToBcfTopics(wrap(checkSpec(spec, walls, { moreLimit: 5000 })), undefined, { locale: 'es' })
    expect(topics).toHaveLength(201)
    expect(topics[200]).toMatchObject({ title: '[IDS: S] +800', labels: ['IDS'], status: 'Open' })
    expect(topics[200].description).toContain('800')
  })

  it('paper gets the first 25 of each requirement and points at the CSV', () => {
    const html = toIdsHtml(wrap(checkSpec(spec, walls, { moreLimit: 5000 })))
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(1000)
    doc.querySelectorAll('.rest, .screen').forEach((e) => e.remove()) // what @media print hides
    expect(doc.querySelectorAll('tbody tr')).toHaveLength(25)
    expect(doc.querySelector('.paper')!.textContent).toBe('More elements that fail and are not listed here: 975. They are included in the counts. The CSV export lists 1,000.')
    expect(html).toContain('.rest, .screen { display: none; }')
    expect(doc.querySelector('header')!.textContent).toContain('When printed')
    // Nothing to say when it all fits.
    expect(toIdsHtml(RESULT)).not.toMatch(/When printed|class="note paper"/)
  })

  it('the panel has its sentence about the limit in ten languages', () => {
    const all = import.meta.glob('../../locales/*/ids.json', { import: 'default', eager: true }) as Record<string, { truncationLimit?: string }>
    expect(Object.keys(all)).toHaveLength(10)
    for (const [path, json] of Object.entries(all)) for (const p of ['{{total}}', '{{listed}}']) expect(json.truncationLimit, path).toContain(p)
  })
})
