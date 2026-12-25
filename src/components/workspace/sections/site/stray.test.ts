import { expect, it } from 'vitest'
import { linesLaid } from './level-picture'

it('the lines of a laid plan go to the metres of the project, turned and scaled', () => {
  const sheet = (lines: number[]) => ({ id: 's', url: null, ink: false, tall: 1, lines: Float32Array.from(lines), placement: { scale: 10, rotation: Math.PI / 2, x: 100, y: 50 }, opacity: 1 })
  const l = linesLaid('Andén', [sheet([0, 0, 1, 0])] as never)!.lines.map((x) => Math.round(x * 1000) / 1000)
  expect(l).toEqual([100, 50, 100, 60]); expect(linesLaid('Andén', [sheet([])] as never)).toBeNull()
})
