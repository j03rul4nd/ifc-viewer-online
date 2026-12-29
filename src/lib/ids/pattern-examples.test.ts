import { describe, expect, it } from 'vitest'
import { exactOf, examplesOf } from './pattern-examples'
import { matchValue } from './ids-value'

describe('a pattern, said with values it accepts', () => {
  it.each<[string, string[]]>([
    ['(-?\\d+[a-zA-Z]? .+|[Tt]ejado|[Aa]zotea)', ['12 …', 'Tejado', 'Azotea']],
    ['[A-Z]{2}[0-9]{2}', ['AB12']],
    ['MU-[0-9]{3}', ['MU-123']],
    ['REI[0-9]+', ['REI12']],
    ['Pr_.*', ['Pr_…']],
    ['IFC(WALL|SLAB|BEAM).*', ['IFCWALL…', 'IFCSLAB…', 'IFCBEAM…']],
    ['P\\d{2}(\\.\\d{2})?', ['P12', 'P12.12']],
    ['[^n].*', ['A…']],
  ])('%s', (p, want) => { expect(examplesOf(p)).toEqual(want) })
  it('each one is accepted by the checker that reads the models', () => {
    for (const p of ['[^n].*|n([^/].*)?|n\\/([^a].*)?|n\\/a.+', '\\w+', '(A|B)(1|2)-[a-c]{1,3}', '\\S{3}', '[A-Z][A-Za-z0-9_\\-]*', '\\d{4}-\\d{2}-\\d{2}', '(?:X|Y)+Z']) {
      const l = examplesOf(p)
      expect(l, p).toBeTruthy()
      for (const x of l!) expect(matchValue(x, { restriction: { base: 'xs:string', pattern: p } }).matched, `${p} ${x}`).toBe(true)
    }
  })
  it('what it cannot follow gives nothing, never a wrong one', () => {
    for (const p of ['(?=a)b', '[a-z-[aeiou]]', '(', 'a**', '\\p{L}+', '[z-a]', 'a{2', '(?!x).*', '(a)\\1', '^AB$', '.*?x']) expect(examplesOf(p), p).toBeNull()
  })
  it('a list written as a pattern is a list', () => {
    expect(exactOf('Uniclass Classification')).toEqual(['Uniclass Classification']); expect(exactOf('Tejado|Azotea')).toEqual(['Tejado', 'Azotea']); expect(exactOf('MU-\\d')).toBeNull()
  })
})
