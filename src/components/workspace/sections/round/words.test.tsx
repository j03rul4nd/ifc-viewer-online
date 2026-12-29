import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { RevisionChange } from '../../../../lib/compare/revision-types'
import { useRevisionText } from '../../../compare/useRevisionText'
import { useRoundText } from './useRoundText'
import { reasonText } from './words'

vi.mock('react-i18next', () => { const t = (k: string, p?: Record<string, unknown>) => (p && 'dir' in p ? `${k} ${p.mm} mm ${p.dir}` : k), i18n = { language: 'es' }; return { useTranslation: () => ({ t, i18n }) } })
const moved = { summary: { key: 'moved_mm', params: { mm: 200, dir: 'E' } } } as unknown as RevisionChange
it('of a move the round says how much, and which way only up or down; the free comparison keeps its words', () => {
  const Round = () => <>{useRoundText().phrase(moved)}</>, Free = () => <>{useRevisionText().phrase(moved)}</>
  expect(renderToStaticMarkup(<Round />)).toBe('rc.summary.moved_mm_nodir 20 cm ')
  const Lift = () => <>{useRoundText().phrase({ summary: { key: 'moved_mm', params: { mm: 200, dir: 'up' } } } as unknown as RevisionChange)}</>; expect(renderToStaticMarkup(<Lift />)).toBe('rc.summary.moved_mm 20 cm hacia arriba, en altura')
  expect(renderToStaticMarkup(<Free />)).toBe('rc.summary.moved_mm 200 mm rc.dir.E')
})
it('an option that was put away is said by its name, with when and why', () => {
  const r = ((x: string, v: Record<string, unknown> = {}) => x.replace(/{{(\w+)}}/g, (_, k: string) => String(v[k]))) as never, end = { what: 'kept', at: '2026-12-03T10:00:00Z', by: 'Ana', why: 'dear' }
  const said = (lines: unknown[]): string => reasonText(r, { projectId: 'p', stream: '~oB', reasons: ['same-elements', 'put-away'] } as never, { id: 'p', deliveries: [], lines } as never)
  const at = said([{ id: '~oB', name: 'patio', at: '', end }]); expect(at).toMatch(/^It seems to follow Option B «patio», which was put away on .*2026.* because: «dear»\.$/)
  expect(said([{ id: '~oB', at: '', end: { ...end, why: undefined } }])).toContain('Nobody wrote why.')
  expect(said([{ id: '~oB', at: '', end }, { id: '~oC', at: '', end: { ...end, what: 'chosen' } }])).toContain('when Option C was chosen.')
})
it('what it has the same elements as is always said by its name, also when both come in together', () => {
  const r = ((x: string, v?: Record<string, unknown>) => x.replace('{{label}}', String(v?.label))) as never, c = { projectId: 'new:1', stream: 'A', newStream: false, label: 'B1', afterId: null, score: 0, reasons: ['same-elements'], shared: { is: 'same' } } as never
  expect(reasonText(r, c, undefined, 'v1')).toBe('It has the same elements as v1.'); expect(reasonText(r, c, undefined)).toBe('')
})
