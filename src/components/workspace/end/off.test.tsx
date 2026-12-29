// With the switch off, its two doors are not there.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { createProject } from '../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../lib/workspace/projects/store'
import { ThemeProvider } from '../../../theme'
import { RoundContext } from '../sections/round/on'
import ProjectPage from '../sections/round/ProjectPage'

vi.mock('../../../lib/evidence/flag', () => ({ isSiteOn: () => false }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
it.each(['', '?tab=settings'])('nobody offers to hand over the job: %s', async (sub) => {
  localStorage.clear(); changeProjects((l) => createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } })[0]); history.replaceState(null, '', `/workspace/projects/${loadProjects()[0].id}${sub}`)
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  act(() => root.render(<ThemeProvider><RoundContext.Provider value><ProjectPage project={loadProjects()[0]} onBack={() => undefined} /></RoundContext.Provider></ThemeProvider>)); await act(async () => { await new Promise((r) => setTimeout(r, 100)) })
  if (!sub) act(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'More')!.click())
  expect(document.body.textContent).toContain(sub ? 'Give this project to somebody' : 'Activity'); expect(document.body.textContent).not.toContain('Hand over the job')
  act(() => root.unmount()); box.remove()
})
