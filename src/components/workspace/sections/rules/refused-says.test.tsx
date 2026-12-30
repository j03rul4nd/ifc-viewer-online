// What was said of an approval does not stay once the company has not taken it.
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newSet, submitForReview, type RuleSet } from './rules-lib'
import { SetsTab } from './SetsTab'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
let box: HTMLDivElement, root: Root, back: () => void
beforeEach(() => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const waits: RuleSet = submitForReview(newSet('Client', 'ARQ', 'Ana', '2026-12-28', '', [{ id: 'r1', name: 'Doors', entity: 'IFCDOOR', requirements: [] } as never]))
function Page() {
  const [library, setLibrary] = useState<RuleSet[]>([waits]); back = () => setLibrary([waits])
  const p = { library, setLibrary, addSet: () => undefined, open: waits.id, setOpen: () => undefined, describe: () => 'Doors', person: 'Bruno', setPerson: () => undefined, model: null, bar: null, onAsk: () => undefined, there: () => waits, may: true }
  return <SetsTab {...(p as unknown as Parameters<typeof SetsTab>[0])} />
}
const press = (t: RegExp): void => { const l = [...document.querySelectorAll('button')].filter((b) => t.test(b.textContent ?? '')); act(() => l[l.length - 1].click()) }
it('approved is said while it is, and not after it is taken back', () => {
  act(() => root.render(<Page />)); press(/^Approve$/); press(/^Approve/)
  expect(document.body.textContent).toContain('Approved. Projects can use it.')
  act(() => back()); expect(document.body.textContent).not.toContain('Approved. Projects can use it.'); expect(document.body.textContent).toContain('To review')
})
