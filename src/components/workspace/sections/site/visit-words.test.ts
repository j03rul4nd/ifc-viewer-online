import { describe, expect, it } from 'vitest'
import type { Fact } from '../../../../lib/evidence/types'
import { visitsOf } from '../../../../lib/evidence/visits'
import { LANGS } from '../projects/strings'
import { siteT } from './strings'
import { sourceText, towardsText, visitText } from './words'

const t = (lang: string) => (text: string, vars?: Record<string, unknown>): string => siteT(lang, text, vars), said = (ats: string[], lang = 'es'): string[] => visitsOf(ats.map((at, i) => ({ id: `p${i}`, at }))).visits.map((v) => visitText(v, t(lang), lang))
const later = ['2026-12-16T00:12:00', '2026-12-16T01:12:00', '2026-12-16T01:47:00']

describe('how a visit is called', () => {
  it('one night is one name, with a photo from before midnight and without it, and so is the week after', () => {
    const [name] = said(later); expect(name).toContain('Noche de martes a miércoles, 15'); expect(name).toContain('16 de diciembre')
    expect(said(['2026-12-15T23:41:00', ...later])).toEqual([name]); expect(said(['2026-12-23T01:31:05', '2026-12-23T01:34:51'])[0]).toContain('Noche de martes a miércoles, 22')
  })
  it('two rounds of the same night have the same name, and one of the day keeps its day', () => { expect(new Set(said(['2026-12-15T22:30:00', '2026-12-16T03:00:00'])).size).toBe(1); expect(said(['2026-12-16T10:00:00'])[0]).toContain('Miércoles, 16 de diciembre') })
  it('has both days in every language', () => { for (const l of ['en', ...LANGS]) { const [x] = said(later, l); expect(x).toMatch(/15/); expect(x).toMatch(/16/); expect(x).not.toMatch(/undefined|\{\{/) } })
  it('a level that a person wrote is not of a model', () => { const f = (made?: true): Fact<unknown> => ({ value: { made }, from: 'deduced', how: 'only-storey', margin: null }); expect([sourceText(f(true), t('es'), 'es'), sourceText(f(), t('es'), 'es')]).toEqual(['El único nivel del proyecto', 'La única planta del modelo']) })
})

it('says which way a photo looks with the plan in front, also around the turn', () => {
  expect([0, 359, 44, 90, 180, 270, 315, -90].map((d) => towardsText(t('es'), d))).toEqual(['Hacia arriba en el plano', 'Hacia arriba en el plano', 'Hacia arriba a la derecha en el plano', 'Hacia la derecha del plano', 'Hacia abajo en el plano', 'Hacia la izquierda del plano', 'Hacia arriba a la izquierda en el plano', 'Hacia la izquierda del plano'])
})
