import { expect, it } from 'vitest'
import { HOUSE } from '../round/options-truth'
import { beforeOf } from './run'

it('what an option does to the others is measured against the version it would take the place of; a version, against the one before', () => {
  const d = (id: string) => HOUSE.deliveries.find((x) => x.id === id)!
  expect(['a1', 'a2', 'v3'].map((id) => beforeOf(HOUSE, d(id))?.id)).toEqual(['v3', 'v3', 'v2'])
})
