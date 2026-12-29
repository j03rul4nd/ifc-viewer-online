// @vitest-environment jsdom
// The account is connected and its server does not keep rules yet: they are kept in this browser.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { scenarioData } from '../../sample-data'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const answer = vi.hoisted(() => ({ code: 'service_disabled' }))
vi.mock('../../../../hooks/usePaidQuery', async (o) => ({ ...(await o<object>()), usePaidDataSource: () => 'cloud' }))
vi.mock('./library-sync', async (o) => ({ ...(await o<object>()), loadLibrary: async () => ({ ok: false, error: { code: answer.code } }) }))
const { default: RulesStudio } = await import('./RulesStudio')

const text = async (): Promise<string> => {
  const box = document.createElement('div'), root = createRoot(box), none = new Proxy({}, { get: () => () => undefined }) as never
  await act(async () => { root.render(<RulesStudio data={scenarioData('active')} actions={none} />) }); const t = box.textContent ?? ''
  act(() => root.unmount()); return t
}
it('says that they are in this browser, and shows nothing of the sample', async () => {
  const t = await text(); expect(t).toContain('Your library is saved in this browser'); expect(t).not.toContain('Could not load'); expect(t).not.toContain('Sample library')
})
it('a server that failed is another thing: it is said', async () => { answer.code = 'network'; expect(await text()).toContain('Could not load the library') })
