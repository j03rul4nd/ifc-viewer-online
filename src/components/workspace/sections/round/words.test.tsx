import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { RevisionChange } from '../../../../lib/compare/revision-types'
import { useRevisionText } from '../../../compare/useRevisionText'
import { useRoundText } from './useRoundText'

vi.mock('react-i18next', () => { const t = (k: string, p?: Record<string, unknown>) => (p && 'dir' in p ? `${k} ${p.dir}` : k), i18n = { language: 'es' }; return { useTranslation: () => ({ t, i18n }) } })
const moved = { summary: { key: 'moved_mm', params: { mm: 200, dir: 'E' } } } as unknown as RevisionChange
it('a move goes the same way in the changes and in who it affects; the free comparison keeps its words', () => {
  const Round = () => <>{useRoundText().phrase(moved)}</>, Free = () => <>{useRevisionText().phrase(moved)}</>
  expect(renderToStaticMarkup(<Round />)).toBe('rc.summary.moved_mm hacia la derecha del plano')
  expect(renderToStaticMarkup(<Free />)).toBe('rc.summary.moved_mm rc.dir.E')
})
