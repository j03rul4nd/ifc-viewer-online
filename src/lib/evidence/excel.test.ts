import { describe, expect, it } from 'vitest'
import { excelText } from './excel'

describe('a table for Excel', () => {
  const rows = [['Muro; A', 'X (m)'], ['=1+1', '-2.22']]
  it('in Spain: columns by ";", numbers with a comma and below zero still numbers', () => { expect(excelText(rows, 'es')).toBe('\uFEFF"Muro; A";X (m)\r\n\'=1+1;"-2,22"\r\n') })
  it('in English: columns by ","', () => { expect(excelText(rows, 'en')).toBe('\uFEFF"Muro; A",X (m)\r\n\'=1+1,-2.22\r\n') })
})
