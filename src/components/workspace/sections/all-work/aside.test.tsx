// @vitest-environment jsdom
// What leaves of the issues in a table or in a report, and what each screen
// counts, against the house of `aside-truth.ts`: 3 issues of the house, open;
// one of option B, solved; one of option C, late.
import { act, createElement, type FunctionComponent } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { useStandings } from '../../clean/ProjectCards'
import { ISSUES, SOLVED, WALL } from '../../../../lib/workspace/issues/aside-truth'
import { noExtras } from '../../../../lib/workspace/work/extra'
import { entriesOf } from '../../../../lib/workspace/work/work-all'
import { hoursT } from '../../hours/strings'
import { roundT } from '../round/strings'
import { asideOfIssue, asideText } from '../round/words'
import { issuesReportHtml } from '../issues/report'
import { sumText } from '../day/words'
import { dayWords } from '../day/strings'
import { happened } from '../../../../lib/workspace/memory/happened'
import type { Memory } from '../../../../lib/workspace/memory/data'
import { waiting } from '../round/today'
import { tableOf } from './Files'
import { allT } from './strings'
import { teamText } from './summary'

vi.mock('../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => ISSUES }))
const plain = ((t: string) => t) as never, r = ((t: string, v?: Record<string, unknown>) => roundT('es', t, v)) as never, a = ((t: string, v?: Record<string, unknown>) => allT('es', t, v)) as never
const hours = (t: string, v?: Record<string, unknown>): string => hoursT('es', t, v)
const entries = entriesOf({ issues: ISSUES, work: [], projects: [WALL], extras: noExtras(), me: '' }).filter((e) => e.kind === 'problem'), option = (e: { aside?: string }): string => (e.aside ? asideText(r, WALL, e.aside) : '')

describe('what leaves', () => {
  it('the table of Work: the option in a column of its own, and no column when nobody has two solutions', () => {
    const rows = tableOf(entries, a, (x) => x, 'es', entries, option).split('\r\n'), cell = (t: string): string => rows.find((x) => x.includes(t))!.split(';').pop()!
    expect(rows[0]).toMatch(/;GlobalId;Opción que no cuenta$/); expect(cell(SOLVED)).toBe('Arquitectura · Opción B «tuberías» (en estudio: no cuenta)'); expect(cell('El muro cruza')).toBe('')
    expect(tableOf(entries.filter((e) => !e.aside), a, (x) => x, 'es').split('\r\n')[0]).toMatch(/;GlobalId$/)
  })
  it('the report of issues: 3, none late, and the two of the options after them', () => {
    const html = issuesReportHtml({ issues: [...ISSUES], aside: (i) => asideOfIssue(r, WALL, i), pictures: {}, projectName: () => WALL.name, scope: WALL.name, today: '2026-12-27', brand: { studio: 'x' } }, plain, plain, 'es'), at = html.indexOf('Of options that do not count')
    expect(html).toContain('Issues: 3'); expect(at).toBeGreaterThan(0); expect(html.slice(0, at)).not.toContain(SOLVED); expect(html.slice(at)).toContain(SOLVED); expect(html.slice(at)).toContain('Opción C (en estudio: no cuenta)')
  })
  it('the text of the team: Pau has 1, and 1 of an option', () => {
    const t = teamText(entries, { a, h: hours, today: '2026-12-27', lang: 'es', who: [{ id: 'Pau', name: 'Pau', more: [] }], option }).join('\n')
    expect(t).toMatch(/De opciones que no cuentan: 1/); expect(t).toMatch(/fuego · .*Opción C \(en estudio/)
  })
  it('a day: one line for what was opened, and the ones of the options said apart', () => {
    const m = { project: WALL, today: '2026-12-27', log: [], removed: [], issues: ISSUES, proofs: [], papers: [], map: null, rows: [], floorOf: () => null, dayOf: (iso: string) => iso.slice(0, 10) } as unknown as Memory, things = happened(m).things
    const on = (day: string): string => sumText(dayWords('es'), things.filter((x) => x.day === day))
    expect(on('2026-12-07')).toContain('3 incidencias'); expect(on('2026-12-07')).toContain('Incidencias de opciones que no cuentan: 2'); expect(on('2026-12-08')).not.toMatch(/cerrada|resuelta/); expect(on('2026-12-08')).toContain('Incidencias de opciones que no cuentan: 1')
  })
  it('Today: the late one is of option C, so it goes in a line of its own', () => {
    const l = waiting({ projects: [WALL], versions: [], issues: ISSUES, steps: [], checks: [], gone: new Set(), day: '2026-12-27', backup: { due: false }, looks: [], tells: [], me: 'Pau' } as never).filter((w) => w.about === 'issues')
    expect(l.map((w) => [w.why, (w as { aside?: true }).aside, (w as { issues: { n: number }[] }).issues.map((i) => i.n)])).toEqual([['late', true, [5]]])
  })
})

it('the row and the card of the project: 3 open, and nothing late', async () => {
  const box = document.createElement('div'), root = createRoot(box); let out: ReturnType<typeof useStandings> = []
  const Ask: FunctionComponent = () => { out = useStandings([WALL], { versions: [], left: 0 }); return null }
  await act(async () => { root.render(createElement(Ask)); await new Promise((ok) => setTimeout(ok, 50)) })
  expect(out[0].s).toMatchObject({ open: 3, late: 0 }); act(() => root.unmount())
})
