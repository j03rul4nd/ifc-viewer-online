import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { addDelivery, checkKey, createProject, type Project } from '../../../../lib/workspace/projects/model'
import ScoreHistory, { scale } from './ScoreHistory'

const CHECK = { kind: 'profile' as const, id: 'quality' }
const project = (files: Array<[string, number, string?]>): Project => {
  let [list, p] = createProject([], { name: 'Casa', check: CHECK })
  for (const [fileName, score, stream] of files) [list] = addDelivery(list, p!.id, { fileName, size: 1, sha256: fileName, score, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK), ...(stream ? { stream } : {}) }, null)
  return list[0]
}
const html = (p: Project): string => renderToStaticMarkup(createElement(ScoreHistory, { project: p, onOpen: () => undefined, nameOf: (s: string) => (s === 'S' ? 'Structure' : 'Architecture') }))

describe('the score of each version', () => {
  it('says which version, how much, against which one and from which file', () => {
    const h = html(project([['a-P01.ifc', 82], ['a-P02.ifc', 67]]))
    for (const x of ['v2', '67', '−15', 'a-P02.ifc']) expect(h).toContain(x)
    expect(h).toMatch(/aria-valuetext="v2: 67 · a-P02\.ifc/)
  })
  it('each discipline has its own line, and one version alone has none', () => {
    const h = html(project([['a1.ifc', 80], ['s1.ifc', 40, 'S'], ['a2.ifc', 82], ['s2.ifc', 45, 'S']]))
    expect(h.match(/role="slider"/g)).toHaveLength(2)
    expect(h).toContain('+5')
    expect(html(project([['a1.ifc', 80], ['s1.ifc', 40, 'S']]))).toBe('')
  })
  it('one point of difference is not a cliff', () => {
    expect([scale([82, 82, 83]), scale([0, 1]), scale([100, 99]), scale([67, 83])]).toEqual([[70, 90], [0, 20], [80, 100], [60, 90]])
  })
})
