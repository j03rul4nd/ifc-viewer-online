// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { DICT as COVERS } from '../../../components/covers/strings'
import { DICT } from '../../../components/workspace/help/with/strings'
import { entryOf } from './entries'
import { firstStep, nextStep, WITH } from './with'

const marks = execFileSync('grep', ['-rhoE', 'data-do=("[a-z-]+"|\\{[^}]*\\}?)', 'src/components', '--include=*.tsx'], { encoding: 'utf8' })
describe('do it with me', () => {
  it('each step has its element in the sources, and each guide its entry in the help', () => {
    for (const [id, w] of Object.entries(WITH)) {
      expect(entryOf(id)?.kind, id).toBe('page'); expect(w.steps.length, id).toBeLessThanOrEqual(3)
      for (const s of w.steps) { const tool = /^tool-(.*)$/.exec(s.at); expect(tool ? marks.includes('`tool-${t.id}') : new RegExp(`["']${s.at}["']`).test(marks), s.at).toBe(true); if (tool) expect(entryOf(tool[1])?.tool).toBe(tool[1]) }
    }
  })
  it('the button is called in the sentence as it is on the screen, in the ten languages', () => {
    for (const name of ['Compare two versions', 'Clashes between models', 'Photos on the plan']) COVERS[name].forEach((there, i) => expect(DICT[`Press “${name}”.`][i]).toContain(there))
  })
  it('a choice that does not come is passed over, and what was done already is not asked again', () => {
    const w = WITH.clashes, on = (...l: string[]) => (at: string): boolean => l.includes(at)
    expect(nextStep(w, 1, on())).toBe(1); expect(nextStep(w, 1, on('pick-project'))).toBe(1); expect(nextStep(w, 1, on('cause'))).toBe(2)
    expect(firstStep(w, on())).toBe(0); expect(firstStep(w, on('cause'))).toBe(2); expect(firstStep(WITH.work, on('row'))).toBe(0)
  })
})
