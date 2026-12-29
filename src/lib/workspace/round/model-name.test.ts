import { describe, expect, it } from 'vitest'
import { codesOf, deliveryNumber, knownSisters, modelWords, related } from './model-name'
import { disciplineOf, onlyTrade, suggestName } from './intake'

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

describe('a file called as this app calls a discipline', () => {
  const NAMES: Record<string, string[]> = { A: ['Architektur', '意匠', '建筑'], S: ['Structure', 'Tragwerk', '構造', '结构', 'โครงสร้าง'], M: ['Air conditioning', 'Heizung und Lüftung', 'CVC', '空調', '暖通', 'ปรับอากาศ'], E: ['Elektro', '電気', 'Impianti elettrici'], P: ['Lampisteria', 'Sanitär', '衛生'], F: ['Protección contra incendios', '消防'] }
  it('is of it, alone, with its version or behind the building', () => {
    for (const [code, l] of Object.entries(NAMES)) for (const n of l) for (const f of [`${n}.ifc`, `${n}_v2.ifc`, `Torre_${n}_v2.ifc`]) expect([f, disciplineOf({ fileName: f })]).toEqual([f, code])
  })
  it('its next version is the same model, another discipline is not, and the building is called without it', () => {
    for (const l of Object.values(NAMES)) for (const n of l) expect([n, related(`Torre ${n}.ifc`, `Torre_${n.replace(/ /g, '_')}_v2.ifc`)]).toEqual([n, 'same'])
    expect([related('Torre Air conditioning.ifc', 'Torre Tragwerk.ifc'), knownSisters('Torre 空調.ifc', 'Torre 構造.ifc')]).toEqual(['sister', true])
    expect([suggestName({ fileName: 'Torre Air conditioning.ifc', projectName: '' }), suggestName({ fileName: 'Air conditioning.ifc', projectName: '' })]).toEqual(['Torre', 'Air conditioning'])
    expect([onlyTrade('Air conditioning'), onlyTrade('構造'), onlyTrade('Casa del aire')]).toEqual([true, true, false])
  })
  it('heating and ventilation are of one discipline and two models: one never goes on top of the other', () => {
    expect(['Heizung.ifc', 'Lüftung.ifc', 'Haus_Klima.ifc'].map((f) => disciplineOf({ fileName: f }))).toEqual(['M', 'M', 'M'])
    expect([related('Haus_Heizung.ifc', 'Haus_Lüftung.ifc'), related('Haus_Heizung und Lüftung.ifc', 'Haus_Lüftung.ifc')]).not.toContain('same')
  })
})
