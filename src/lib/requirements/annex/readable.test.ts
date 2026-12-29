import { describe, expect, it } from 'vitest'
import { readable } from './open-annex'
import { toldBy } from './text-rule'
import { sentences } from '../../../components/workspace/sections/rules/DocText'

describe('the page of a document, to be read', () => {
  it('has whole paragraphs, titles apart and one line for each row of a table', () => {
    expect(readable([['3.1 NIVEL DE INFORMACIÓN'], ['Los muros llevarán su resis-'], ['tencia al fuego. Las puertas,'], ['también.'], ['Se entregará en IFC.'], ['2.5 Puertas', '100', '200', '300'], ['2.6 Ventanas', '100'], ['Fin de la', 'tabla'], ['• Un punto'], ['• Otro']])).toBe(
      ['3.1 NIVEL DE INFORMACIÓN', 'Los muros llevarán su resistencia al fuego. Las puertas, también.', 'Se entregará en IFC.', '2.5 Puertas\u2003100\u2003200\u2003300', '2.6 Ventanas\u2003100', 'Fin de la tabla', '• Un punto', '• Otro'].join('\n'))
  })
  it('parts in sentences, and not at an abbreviation or a number', () => {
    expect(sentences('Según el art. 5 del pliego se exige el nivel 3.2 en todo. Las puertas llevarán su resistencia.').map((s) => s.trim())).toEqual(['Según el art. 5 del pliego se exige el nivel 3.2 en todo.', 'Las puertas llevarán su resistencia.'])
    expect(sentences('')).toEqual([])
  })
  it('loses no word', () => {
    const t = 'Uno dos tres cuatro cinco seis. ¿Siete ocho nueve diez once doce? Fin: Trece y lo que queda hasta el final'
    expect(sentences(t).join('')).toBe(t)
  })
  it('"project phase" is not about the project', () => { expect(toldBy('Fase de proyecto de cada elemento').classes).toEqual([]); expect(toldBy('IfcProject shall have a name').classes).toEqual(['IfcProject']) })
})
