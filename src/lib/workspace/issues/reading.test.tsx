// @vitest-environment jsdom
// Today reads the issues again when they change. If reading them were a change,
// it would read for ever and never say anything: it did.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, it } from 'vitest'
import { installBrowser } from '../round/test-kit'
import { newIssue } from './model'
import { allIssues, changeIssues, useIssues } from './store'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeAll(() => installBrowser({ validator: async () => undefined, ids: async () => undefined }))

it('reading the issues tells no screen that they changed, and saving one does', async () => {
  await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'One' }, next(), 'me')!] }))
  const seen: Array<ReturnType<typeof useIssues>> = [], Screen = (): null => { seen.push(useIssues()); return null }, root = createRoot(document.createElement('div')), last = () => seen[seen.length - 1]
  await act(async () => { root.render(<Screen />) })
  await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  expect(last()).toHaveLength(1)
  const times = seen.length
  await act(async () => { expect(await allIssues()).toHaveLength(1); await allIssues() })
  expect(seen.length).toBe(times)
  await act(async () => { await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Two' }, next(), 'me')!] })) })
  expect([last()?.length, (await allIssues()).length]).toEqual([2, 2])
  await act(async () => root.unmount())
})
