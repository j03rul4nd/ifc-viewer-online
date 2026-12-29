// Where the two addresses come in: with the round on they are pages, and with it off there is nothing of them.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { newId } from '../../../lib/workspace/projects/model'
import { linkTo } from '../../../lib/workspace/links/link'
import { ThemeProvider } from '../../../theme'
import { sectionFromPath } from '../registry'

const on = vi.hoisted(() => ({ round: true, goes: '' }))
vi.mock('../../../lib/workspace/round/flag', () => ({ isRoundOn: () => on.round }))
vi.mock('./LinkDoor', async () => { const { useEffect } = await import('react'), { replaceWorkspace } = await import('../sections/MyChecklist'); return { default: () => { useEffect(() => { if (on.goes) replaceWorkspace(on.goes) }, []); return createElement('p', { id: 'the-door' }) } } })
vi.mock('../meeting/MeetingPage', () => ({ default: () => createElement('p', { id: 'the-meeting' }) }))
vi.mock('../sections/round/Shell', () => ({ default: () => null }))
const { default: WorkspacePreview } = await import('../WorkspacePreview'), { default: CopyLink } = await import('./CopyLink')
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
const at = async (url: string, wait?: string): Promise<void> => {
  history.replaceState(null, '', url); const box = document.createElement('div'); document.body.append(box); root = createRoot(box)
  await act(async () => { root!.render(createElement(ThemeProvider, null, createElement(WorkspacePreview, { onNavigateHome: () => {} }))) })
  for (let n = 0; wait && n < 300 && !document.querySelector(wait); n++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
}
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; on.round = true; on.goes = '' })
const url = linkTo({ kind: 'project', project: newId('p') })!

describe('the addresses in the workspace', () => {
  it('a link opens its door, with the menu around it', async () => { await at(url, '#the-door'); expect(document.querySelector('#the-door')).toBeTruthy(); expect(document.querySelector('header')!.className).not.toContain('!hidden') })
  it('a door that already knows where to go leaves at once, and the page goes with it', async () => { on.goes = 'meeting'; await at(url, '#the-meeting'); expect(document.querySelector('#the-meeting')).toBeTruthy(); expect(document.querySelector('#the-door')).toBeNull() })
  it('the meeting has the whole screen: neither the bar nor the menus are on it', async () => {
    await at('/workspace/meeting', '#the-meeting'); expect(document.querySelector('#the-meeting')).toBeTruthy(); expect(sectionFromPath('/workspace/meeting')).toBe('work')
    for (const el of document.querySelectorAll('header, nav[aria-label="Workspace"]')) expect(el.className).toMatch(/(^|\s)!hidden\s/)
  })
  it('with the round off there is neither of them, nor the button', async () => {
    on.round = false; expect(sectionFromPath('/workspace/meeting')).toBe('overview'); for (const u of [url, '/workspace/meeting']) { await at(u); expect(document.querySelector('#the-door, #the-meeting')).toBeNull(); expect(document.querySelector('header')!.className).not.toContain('!hidden'); act(() => root?.unmount()); document.body.innerHTML = '' }
    expect(renderToStaticMarkup(createElement(CopyLink, { of: { kind: 'project', project: newId('p') }, name: 'x' }))).toBe('')
  })
})
