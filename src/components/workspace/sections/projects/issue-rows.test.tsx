import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { StoredIssue } from '../../../../lib/workspace/projects/model'
import { IssueRows } from './Comparison'

const row = (g: string, m: string, r = 'X-001'): StoredIssue => ({ r, s: 'warning', g, c: 'IfcWall', n: g, m })
const times = (html: string, text: string) => html.split(text).length - 1

it('says what is wrong with each element, and only once when it is the same for all', () => {
  const same = renderToStaticMarkup(<IssueRows oneRule rows={[row('a', 'Element has no Name'), row('b', 'Element has no Name')]} />)
  expect(times(same, 'Name')).toBe(1)
  const each = renderToStaticMarkup(<IssueRows oneRule rows={[row('a', 'Custom text "One"'), row('b', 'Custom text "Two"')]} />)
  expect(each).toContain('One'); expect(each).toContain('Two')
})

it('comparing versions, leaves out a message that only repeats the rule', () => {
  const html = renderToStaticMarkup(<IssueRows rows={[row('a', 'Plain words'), row('b', 'Custom text "Two"')]} />)
  expect(html).not.toContain('Plain words'); expect(html).toContain('Two')
})

it('never shows the validator’s stand-ins as if they were names', () => {
  const html = renderToStaticMarkup(<IssueRows oneRule rows={[{ ...row('a', 'x "1"'), n: '(225 elements)' }, { ...row('b', 'x "2"'), n: '(unnamed)' }, { ...row('c', 'x "3"'), n: 'Level (2 elements)' }]} />)
  expect(html).toContain('Elements (225)'); expect(html).not.toMatch(/\(225 elements\)|unnamed/)
  expect(html).toContain('Level (2 elements)')
})
