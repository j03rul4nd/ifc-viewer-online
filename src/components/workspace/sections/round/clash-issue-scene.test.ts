// The 3D of an issue is the one of its picture: the same colours, and as close, while its models are the ones it was made with.
import { expect, it } from 'vitest'
import type { Issue } from '../../../../lib/workspace/issues/model'
import type { Project } from '../../../../lib/workspace/projects/model'
import { sceneOfIssue } from './ClashIssueView'
import { CLASH_COLORS } from './viewer/colors'
import { pictureScene } from './viewer/picture-scene'

const d = (id: string, stream: string, label: string): object => ({ id, stream, discipline: stream, label, at: `2026-12-0${label[1]}T10:00:00Z`, fileName: `${id}.ifc` })
const house = (...more: object[]): Project => ({ id: 'p', name: 'Casa', deliveries: [d('a1', 'A', 'v1'), d('f1', 'F', 'v1'), ...more] }) as unknown as Project
const issue = { guid: 'i', elements: [{ g: 'wall' }, { g: 'p1' }, { g: 'p2' }], viewpoints: [], clash: { cause: 'x', pairs: ['F|p1~A|wall', 'F|p2~A|wall'], versions: { A: 'a1', F: 'f1' }, at: [1, 2, 3] } } as unknown as Issue

it('the one that its sentence names first has the first colour, as in the picture, and it is seen from as near', () => {
  const s = sceneOfIssue(issue, house())!, picture = pictureScene(issue, null)!
  expect(s.parts.map((x) => [x.ids[0], x.color])).toEqual([['wall', CLASH_COLORS[0]], ['p1', CLASH_COLORS[1]]]); expect(picture.parts.map((x) => [x.ids[0], x.color])).toEqual(s.parts.map((x) => [x.ids[0], x.color]))
  expect(s.parts[1].more).toEqual(['p2']); expect(s.at).toEqual([1, 2, 3])
})
it('with a newer version of one of them nobody knows if they still cross there: it is not brought near', () => {
  const s = sceneOfIssue(issue, house(d('f2', 'F', 'v2')))!; expect(s.parts.map((x) => x.d)).toEqual(['a1', 'f2']); expect(s.at).toBeUndefined()
})
