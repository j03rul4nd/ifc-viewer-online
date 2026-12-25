import { expect, it } from 'vitest'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import { asSample } from '../../../lib/workspace/projects/as-sample'
import { keyFigures } from '../../../lib/client-pages/config'
import type { Tx } from '../i18n'
import { fromTemplate } from './ClientPages'
import { byModel } from './ClientPageView'

const tx = ((t: string) => t) as Tx
const d = (stream: string, label: string, at: string, score: number, total: number): Delivery => ({ id: stream + label, stream, trade: stream, label, at: `${at}T10:00:00.000Z`, fileName: `${stream}.ifc`, score, total, newIssues: 0, fixedIssues: 0 }) as unknown as Delivery
const school = { id: 'p', name: 'School', client: '', discipline: '', deliveries: [d('A', 'v1', '2026-12-01', 70, 9), d('S', 'v1', '2026-12-02', 90, 1), d('A', 'v2', '2026-12-03', 80, 5), d('S', 'v2', '2026-12-04', 91, 0)] } as unknown as Project

it('a page for a client starts without dates or sentences that nobody has said', () => {
  expect(fromTemplate(tx, 'progress', [], 'p', 'School')).toMatchObject({ milestones: [], asks: [], status: 'none', statusNote: '' })
  expect(fromTemplate(tx, 'progress', [], 'p', 'School', true).milestones).toHaveLength(4)
})
it('a version is compared with the one before of its own model', () => {
  const models = byModel(asSample(school), false, 'es')
  expect(models.map((m) => [m.name, m.versions.map((v) => v.label)])).toEqual([['Arquitectura', ['v1', 'v2']], ['Estructura', ['v1', 'v2']]])
  expect(keyFigures(models, [])).toMatchObject({ open: 5, delta: 1 })
  // One model: as always.
  const house = { ...school, deliveries: school.deliveries.filter((x) => x.stream === 'A') }
  expect(byModel(asSample(house), false, 'es')).toHaveLength(1); expect(asSample(house).versions[0]).not.toHaveProperty('stream')
})
