import { describe, expect, it } from 'vitest'
import type { Over } from '../../evidence/types'
import { cornersOf, floorAt, kindIn3d, scaleIn, toProject, toScene } from './seats'

describe('papers in the 3D', () => {
  it('a place goes to the scene and comes back the same', () => { const shift = { x: -430000, y: -650, z: 4580000 }; toProject(toScene([430012.5, 4580007.25, 653], shift), shift).forEach((v, i) => expect(v).toBeCloseTo([430012.5, 4580007.25, 653][i], 6)) })
  it('a sheet lies with its top to the north, and turned to the left', () => {
    expect(cornersOf({ at: [10, 20, 3], wide: 4, turn: 0, over: '' }, 0.5, [])).toEqual([[8, 21, 3], [12, 21, 3], [12, 19, 3], [8, 19, 3]])
    cornersOf({ at: [0, 0, 0], wide: 2, turn: 90, over: '' }, 1, [])[0].forEach((v, i) => expect(v).toBeCloseTo([-1, -1, 0][i], 9))
  })
  it('one that was laid on the plan is where the plan says, and moves with it', () => {
    const over = [{ id: 'o', pairs: [{ from: { x: 0, y: 0 }, to: { x: 100, y: 50 } }, { from: { x: 1, y: 0 }, to: { x: 130, y: 50 } }] }] as unknown as Over[]
    const c = cornersOf({ at: [0, 0, 7], wide: 1, turn: 0, over: 'o' }, 0.5, over); [[100, 50, 7], [130, 50, 7], [130, 35, 7], [100, 35, 7]].forEach((q, i) => q.forEach((v, j) => expect(c[i][j]).toBeCloseTo(v, 6)))
  })
  it('says a scale only when the paper says one', () => {
    expect(scaleIn('Planta baja E 1:100 12/03/2026')).toBe(100); expect(scaleIn('ESCALA 1/50')).toBe(50); expect(scaleIn('Lageplan M 1:1.000')).toBe(1000)
    expect(scaleIn('Planta 1:100, detalle 1:20')).toBeNull(); expect(scaleIn('Fecha 1/12/2026')).toBeNull(); expect(scaleIn('Hoja 1/12')).toBeNull(); expect(scaleIn('a las 11:30')).toBeNull(); expect(scaleIn('pág. 1/3')).toBeNull()
  })
  it('a plan lies, a photo stands and the rest are pins', () => {
    const k = (name: string, kind: 'photo' | 'document' = 'document', note = false): string => kindIn3d({ id: name, name, kind }, [], note)
    expect([k('A.jpg', 'photo'), k('Planta baja.pdf'), k('Grundriss EG.pdf'), k('casa.dxf'), k('Plantas del jardín.docx'), k('Planificación.pdf'), k('Acta.pdf'), k('Plano 3.pdf', 'document', true)]).toEqual(['photo', 'sheet', 'sheet', 'sheet', 'pin', 'pin', 'pin', 'pin'])
  })
  it('finds the floor it is on', () => { const l = [{ y: 0 }, { y: 3 }, { y: 6 }]; expect(floorAt(l, 2.9)?.y).toBe(3); expect(floorAt(l, 2)?.y).toBe(0); expect(floorAt(l, -2)).toBeNull() })
})
