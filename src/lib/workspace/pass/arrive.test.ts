// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ApiPassed } from '../../cloud/together-api'
import type { Project } from '../projects/model'
import { nextOf, showable, typeOf } from './arrive'

const project = (more: Partial<Project> = {}): Project => ({ id: 'p_1', name: 'Escuela', deliveries: [], ...more }) as unknown as Project
const passed = (names: string[], inside = 'p_1', titled = false): ApiPassed => ({ id: 'x', from: 'user_b', note: '', things: inside ? [{ thing: { kind: titled ? 'issue' : 'project', project: inside, id: 'g' }, title: titled ? 'Losa' : '' }] : [], at: '', sent: true, until: '', taken_back: false, over: false, edited: false, to: [], files: names.map((n) => ({ n, h: n, s: 1 })) })
describe('the next step of what was passed', () => {
  it('a model is a version of the project it was passed in; a photo or a paper is kept in it', () => {
    expect(nextOf(passed(['a.ifc']), [project()])).toMatchObject({ do: 'version', stream: null })
    expect(nextOf(passed(['a.jpg', 'b.pdf']), [project()]).do).toBe('keep')
  })
  it('of a project that is not here, of an example or put away, or mixed, it asks where', () => {
    expect(nextOf(passed(['a.ifc']), []).do).toBe('place'); expect(nextOf(passed(['a.ifc'], ''), [project()]).do).toBe('place')
    expect(nextOf(passed(['a.jpg']), [project({ archived: true })]).do).toBe('place'); expect(nextOf(passed(['a.ifc', 'b.pdf']), [project()]).do).toBe('place')
  })
  it('without files it is opened', () => { expect(nextOf(passed([], 'p_1', true), [project()]).do).toBe('open') })
  it('only what a browser shows by itself has a look: nothing that could run', () => { expect(['a.PDF', 'b.jpg', 'c.txt'].every(showable)).toBe(true); expect(['a.html', 'b.svg', 'c.ifc', 'd.csv'].some(showable)).toBe(false); expect(typeOf('x.svg')).toBe('') })
})
