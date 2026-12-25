import { expect, it } from 'vitest'
import type { Tx } from '../i18n'
import { fromTemplate } from './ClientPages'

const tx = ((t: string) => t) as Tx

it('a page for a client starts without dates or sentences that nobody has said', () => {
  expect(fromTemplate(tx, 'progress', [], 'p', 'School')).toMatchObject({ milestones: [], asks: [], status: 'none', statusNote: '' })
  expect(fromTemplate(tx, 'progress', [], 'p', 'School', true).milestones).toHaveLength(4)
})
