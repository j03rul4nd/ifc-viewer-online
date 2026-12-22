import { expect, it } from 'vitest'
import { scenarioData, showsSamples, withOwnProjects } from './sample-data'

it('example work never sits next to the user’s own projects', () => {
  const sample = scenarioData('active')
  expect(showsSamples(sample)).toBe(true)
  const own = withOwnProjects(sample, sample.projects.slice(0, 1))
  expect(showsSamples(own)).toBe(false)
  expect([own.jobs, own.certificates, own.activity].flat()).toEqual([])
  // Real projects with nothing delivered yet: an empty account, not the examples.
  expect(showsSamples(withOwnProjects(sample, []))).toBe(false)
  // Never the made-up company on a page a client opens.
  expect(own.account).toEqual({ ...sample.account, org: '' })
  expect(withOwnProjects(sample, own.projects, 'Joan').account.name).toBe('Joan')
})
