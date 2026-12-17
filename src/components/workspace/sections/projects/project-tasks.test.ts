import { expect, it } from 'vitest'
import { createWork } from '../../../../lib/workspace/work/model'
import { tasksOf } from './ProjectTasks'

it('a project has the tasks made in it and the ones that link to it, not the rest', () => {
  let l = createWork([], { title: 'In it', author: 'm1', projectId: 'p' })[0]
  l = createWork(l, { title: 'Links to it', author: 'm1', links: [{ type: 'project', id: 'p', label: 'Library' }] })[0]
  l = createWork(l, { title: 'Other', author: 'm1', projectId: 'q', links: [{ type: 'file', id: 'p', label: 'x' }] })[0]
  expect(tasksOf(l, 'p').map((i) => i.title).sort()).toEqual(['In it', 'Links to it'])
})
