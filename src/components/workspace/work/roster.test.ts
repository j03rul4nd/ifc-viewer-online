import { afterEach, beforeEach, expect, it } from 'vitest'
import { createWork } from '../../../lib/workspace/work/model'
import { savePerson } from '../../../lib/workspace/projects/gate'
import { actorName, initials, PEOPLE, personOf, rosterOf, setOwnPeople } from './roster'

beforeEach(() => localStorage.clear())
afterEach(() => setOwnPeople(null))
it('with work of your own there is you and who is in it, nobody made up', () => {
  setOwnPeople('Me')
  const [items] = createWork([], { title: 'x', author: 'm1', assignees: ['Ana Ruiz', 'm1'], reviewers: [{ who: 'pau@x.es', state: 'pending' }] })
  expect(rosterOf(false, items, ['ana ruiz', 'Joan', '']).map((p) => p.name)).toEqual(['Me', 'Ana Ruiz', 'Joan', 'pau@x.es'])
  savePerson('Joan')
  expect(rosterOf(false, items, ['Joan']).map((p) => [p.id, p.name])).toEqual([['m1', 'Joan'], ['Ana Ruiz', 'Ana Ruiz'], ['pau@x.es', 'pau@x.es']])
})
it('the sample studio keeps its people', () => {
  expect(rosterOf(true, [], ['Joan'])).toBe(PEOPLE)
  expect(personOf('m1').name).toBe('Marta Soler')
})
it('names the user in a sentence', () => {
  setOwnPeople('Me', 'The user')
  expect(actorName('m1')).toBe('The user')
  savePerson('Joan')
  expect(actorName('m1')).toBe('Joan')
})
it('makes initials from a name or an address', () => {
  expect(['Ana Ruiz Pla', 'Joan', 'pau.vidal@x.es', ' '].map(initials)).toEqual(['AP', 'JO', 'PV', '?'])
})
