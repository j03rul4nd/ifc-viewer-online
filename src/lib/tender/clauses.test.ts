// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { extractClauses, recordsFromClauses } from './clauses'
import { newRegister } from './register'

const PAGE1 = `EMPLOYER'S INFORMATION REQUIREMENTS
Revision C

4.3 Information models
4.3.1 The supplier shall deliver federated models in IFC4 at each
milestone listed in Appendix B.
4.3.2 All doors shall carry Pset_DoorCommon.FireRating. Values are
taken from the fire strategy.
4.3.3 File names must follow the ISO 19650 naming convention.

This document was prepared by the client team.`

const PAGE2 = `5. Coordination
5.1 Clash detection between structure and MEP must be run weekly and reported in BCF.
Background: the project started in 2025.

El contratista deberá entregar el modelo IFC validado antes del hito 3.`

describe('PDF clause extraction (TC-5)', () => {
  const out = extractClauses([PAGE1, PAGE2])

  it('keeps obligations with their clause and page, joining wrapped lines', () => {
    expect(out.map((c) => [c.ref, c.page])).toEqual([['4.3.1', 1], ['4.3.2', 1], ['4.3.3', 1], ['5.1', 2], [undefined, 2]])
    expect(out[0].text).toBe('The supplier shall deliver federated models in IFC4 at each milestone listed in Appendix B.')
    expect(out[1].text).toBe('All doors shall carry Pset_DoorCommon.FireRating.')
  })

  it('drops headings and plain statements, keeps an unnumbered obligation about the model', () => {
    expect(out.some((c) => /prepared by|Background|Information models/.test(c.text))).toBe(false)
    expect(out[4].text).toMatch(/^El contratista deberá entregar el modelo IFC/)
  })

  it('guesses a category', () => {
    expect(out.map((c) => c.category)).toEqual(['delivery', 'model_data', 'naming', 'coordination', 'delivery'])
  })

  it('becomes proposed records pointing at the document page and quote', () => {
    const reg = recordsFromClauses(newRegister('X'), out, 'doc-1')
    expect(reg.records[1]).toMatchObject({ id: 'R-002', ref: '4.3.2', origin: 'proposed', method: { kind: 'manual' }, source: { doc: 'doc-1', page: 1, quote: 'All doors shall carry Pset_DoorCommon.FireRating.' } })
  })
})

describe('clause words (TC-5)', () => {
  it('reads "CLAUSE 2" and "Cláusula 7" as the clause reference', () => {
    const c = extractClauses(['CLAUSE 2 Minimum quality threshold IFC containers shall achieve a Health Score of at least 80.\n\nCláusula 7 El adjudicatario deberá entregar el BEP firmado.'])
    expect(c.map((x) => x.ref)).toEqual(['2', '7'])
  })
})
