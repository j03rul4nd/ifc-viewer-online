import { describe, expect, it } from 'vitest'
import { codesOf, deliveryNumber, knownSisters, modelWords, related } from './model-name'

describe('what a name says', () => {
  it('the delivery, the program and what a download adds are not the model', () => {
    expect(modelWords('BW_FAC_RVT25_PHASE3.ifc')).toEqual(['BW', 'FAC'])
    expect(modelWords('Torre ARQ v03 (1).ifc')).toEqual(['TORRE', '@A'])
    expect(modelWords('Casa_Estructura_rev2_2026-12-01_IFC4.ifc')).toEqual(['CASA', '@S'])
    expect(['a_PHASE3', 'Casa Entrega 2', 'x_fase_4', 'Casa_v3'].map((n) => deliveryNumber(`${n}.ifc`))).toEqual([300, 200, 400, null])
  })
  it('the next delivery, another model of the project, or nothing to do', () => {
    const r = (a: string, b: string): string => related(`${a}.ifc`, `${b}.ifc`)
    expect([r('BW_FAC_RVT25_PHASE2', 'BW_FAC_RVT25_PHASE3'), r('BW_FAC_RVT25_PHASE2', 'BW_INT_RVT25_PHASE2'), r('BW_FAC_RVT25_PHASE2', 'BW_FAC-INT_RVT25_PHASE2')]).toEqual(['same', 'sister', 'near'])
    // The same words in another order.
    expect([r('FM_ARC_DigitalHub_v1', 'DigitalHub_FM-ARC_v2'), r('FM_LFT_DigitalHub_v1', 'DigitalHub_FM-HZG_v2')]).toEqual(['same', 'sister'])
    expect([r('Casa_ARQ', 'Casa_Arquitectura_v2'), r('Casa_ARQ_v2', 'Casa_ARQ_final'), r('Bloque 1', 'Bloque 2'), r('Casa_ARQ', 'Torre_ARQ'), r('Hospital', 'Oficinas')]).toEqual(['same', 'same', 'other', 'other', 'other'])
    expect([knownSisters('BW_FAC.ifc', 'BW_INT.ifc'), knownSisters('Casa_Marta.ifc', 'Casa_Luis.ifc')]).toEqual([true, false])
  })
  it('tells each one from the others as it is written', () => {
    expect(codesOf(['BW_FAC_RVT25_PHASE2.ifc', 'BW_INT_RVT25_PHASE4.ifc', 'BW_FAC-INT_RVT25_PHASE2.ifc'])).toEqual(['FAC', 'INT', 'FAC INT'])
    expect(codesOf(['Casa_Estr_v1.ifc', 'Casa_ARQ_v2.ifc'])).toEqual(['Estr', 'ARQ'])
    expect(codesOf(['Casa.ifc'])).toEqual([''])
  })
})
