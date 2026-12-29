// Three disciplines have three «v1»: the spreadsheet says of which one each is, and
// the options are in it with how each one ended.
import { expect, it } from 'vitest'
import { HOUSE, PLAIN } from '../../../../lib/workspace/round/options-truth'
import type { Project } from '../../../../lib/workspace/projects/model'
import { historyCsv } from '../projects/RealProjects'
import { csvMore } from './history-csv'

const plain = (t: string, v: Record<string, unknown> = {}): string => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v[k]))
const rows = (p: Project): string[][] => historyCsv(p, ['Delivery', 'Date'], csvMore(p, plain, ['Discipline', 'Option'])).replace('\uFEFF', '').trim().split('\r\n').map((l) => l.split(','))
it('each version with its discipline and, of an option, which one and how it ended', () => {
  const p = { ...HOUSE, deliveries: [...HOUSE.deliveries, { ...HOUSE.deliveries[0], id: 's1', stream: 'S', trade: 'S' }] } as Project, l = rows(p)
  expect(l[0]).toEqual(['Discipline', 'Option', 'Delivery', 'Date']); expect(l.slice(1).filter((x) => x[2] === 'v1').map((x) => x[0])).toEqual(['Architecture', 'Structure'])
  const of = (label: string): string => l.find((x) => x[2] === label)![1]
  expect(['v1', 'A2', 'B1', 'C1', 'v3'].map(of)).toEqual(['', 'Option A «patio» (being studied: it does not count)', 'Option B «stairs» (put away: it does not count)', 'Option C «two storeys» (chosen: it is v3)', 'Option C «two storeys» (chosen: it is v3)'])
})
it('without options there is no column for them, and with the switch off the table is the one of always', () => {
  expect(rows(PLAIN)[0]).toEqual(['Discipline', 'Delivery', 'Date']); expect(historyCsv(HOUSE, ['Delivery']).split('\r\n').map((l) => l.replace('\uFEFF', '').split(',')[0])).toEqual(['Delivery', 'v1', 'v2', 'v3', ''])
})
it('who writes 2,5 gets their columns cut where their Excel cuts them', () => {
  const of = (lang?: string): string => historyCsv(PLAIN, ['Delivery', 'Date'], csvMore(PLAIN, plain, ['Discipline', 'Option']), lang).split('\r\n')[0].replace('\uFEFF', '')
  expect([of('es'), of('de'), of('en'), of()]).toEqual(['Discipline;Delivery;Date', 'Discipline;Delivery;Date', 'Discipline,Delivery,Date', 'Discipline,Delivery,Date'])
})
