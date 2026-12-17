import { expect, it } from 'vitest'
import { issuesReportHtml } from './report'
import { newIssue, type Issue } from '../../../../lib/workspace/issues/model'

const same = (s: string, v: Record<string, unknown> = {}) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => String(v[k]))
const make = (n: number, o: Partial<Issue>): Issue => ({ ...newIssue({ title: `T${n}` }, n, 'Ana')!, ...o })
const html = (issues: Issue[], pictures: Record<string, string> = {}) =>
  issuesReportHtml({ issues, pictures, projectName: () => 'Library', today: '2026-01-10', brand: { studio: 'Norte' } }, same as never, same as never, 'en')

it('groups by person, puts nobody’s last and what is late first', () => {
  const h = html([make(1, {}), make(2, { assignee: 'Pau' }), make(3, { assignee: 'Pau', due: '2026-01-02' })])
  expect([...h.matchAll(/<h2>([^<]*?) ?<span|<h3>(#\d)/g)].map((m) => m[1] ?? m[2])).toEqual(['Pau', '#3', '#2', 'Unassigned', '#1'])
  expect(h).toContain('Overdue issues: 1')
})
it('never runs what somebody else wrote in a BCF', () => {
  const view = { guid: 'v', componentGuids: [] }
  const h = html([make(1, { title: '<script>x</script>', description: '"><img onerror=1>', assignee: '<b>', viewpoints: [view], comments: [{ guid: 'c', at: '', by: '<i>', text: '<u>' }] })], { v: 'javascript:alert(1)' })
  expect(h).not.toMatch(/<script|<img|<b>|<i>|<u>|javascript:/)
  expect(html([make(1, { viewpoints: [view] })], { v: 'data:image/jpeg;base64,AA' })).toContain('<img src="data:image/jpeg;base64,AA"')
})
it('names some elements and counts the rest', () => {
  expect(html([make(1, { elements: Array.from({ length: 15 }, (_, g) => ({ g: `g${g}` })) })])).toContain('and 3 more')
})
