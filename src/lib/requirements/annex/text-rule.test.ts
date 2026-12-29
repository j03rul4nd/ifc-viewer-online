import { describe, expect, it } from 'vitest'
import { toldBy } from './text-rule'

describe('a sentence as the start of a rule', () => {
  it('takes the element, the data and the values it names', () => {
    expect(toldBy('Las puertas deberán indicar su resistencia al fuego (EI 60, EI2 90 o REI 120).')).toEqual({ classes: ['IfcDoor'], needs: [{ set: '', name: 'FireRating', values: ['EI 60', 'EI2 90', 'REI 120'] }] })
  })
  it('in other languages, in one or in many', () => {
    expect(toldBy('Für tragende Wände ist der Feuerwiderstand anzugeben.').classes).toEqual(['IfcWall'])
    expect(toldBy('Für tragende Wände ist der Feuerwiderstand anzugeben.').needs.map((n) => n.name)).toContain('FireRating')
    expect(toldBy('Each door shall have its fire resistance.').classes).toEqual(['IfcDoor'])
    expect(toldBy('Toutes les fenêtres doivent être renseignées').classes).toEqual(['IfcWindow'])
    expect(toldBy('ドアの耐火性能を入力すること').classes).toEqual(['IfcDoor'])
  })
  it('takes the names of the file as they are written', () => {
    expect(toldBy('IfcWall shall provide Pset_WallCommon.LoadBearing')).toEqual({ classes: ['IfcWall'], needs: [{ set: 'Pset_WallCommon', name: 'LoadBearing', values: [] }] })
    expect(toldBy('02_JAND_CANTIDADES: 02_03_JAND_LONGITUD y 02_04_JAND_AREA').needs.map((n) => [n.set, n.name])).toEqual([['02_JAND_CANTIDADES', '02_03_JAND_LONGITUD'], ['02_JAND_CANTIDADES', '02_04_JAND_AREA']])
  })
  it('says nothing when there is nothing', () => {
    expect(toldBy('El adjudicatario entregará la documentación en plazo.')).toEqual({ classes: [], needs: [] })
    expect(toldBy('')).toEqual({ classes: [], needs: [] })
  })
})
