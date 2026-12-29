// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('../../covers/WhatItDoes', () => ({ FunctionPicture: () => null }))
import { RoundContext } from '../sections/round/on'
import { Dialog, Field, Head } from '../ui'
import HelpCard from './HelpCard'
import ProjectForm from '../sections/projects/ProjectForm'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })
const $ = (s: string): HTMLElement | null => document.querySelector(s)
const wait = (): Promise<void> => act(async () => { await vi.dynamicImportSettled() })
const press = (key: string): void => act(() => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })) })

function Form({ onClose }: { onClose: () => void }) { const [v, set] = useState('FF'); return <Dialog title="Rule" onClose={onClose}><Field label="Code" help="pattern"><input value={v} onChange={(e) => set(e.target.value)} /></Field><Field label="Other"><input /></Field></Dialog> }

describe('the “?”', () => {
  it('does not exist with the round off, and the field is as it was', () => {
    act(() => root.render(<><Head title="Work" help="work" /><Field label="Code" help="pattern"><input /></Field></>))
    expect($('[data-help]')).toBeNull(); expect($('label')!.contains($('input'))).toBe(true); expect($('[data-help-host]')).toBeNull(); expect($('h1')!.parentElement!.children.length).toBe(1)
  })
  it('opens beside its field, keeps what was written and gives the focus back', async () => {
    const shut = vi.fn(); void HelpCard
    act(() => root.render(<RoundContext.Provider value><Form onClose={shut} /></RoundContext.Provider>))
    const q = $('[data-help=pattern]') as HTMLButtonElement, input = $('input') as HTMLInputElement
    expect(input.labels![0].textContent).toBe('Code'); expect(q.getAttribute('aria-label')).toContain('Code'); expect(q.closest('label')).toBeNull()
    q.focus(); act(() => q.click()); await wait()
    const card = $('[data-testid=help-card]')!
    expect(card.textContent).toContain('FF-[0-9]+'); expect(card.textContent).toContain('FF-*'); expect(document.activeElement).toBe(card); expect(q.getAttribute('aria-expanded')).toBe('true')
    // Going back to the field to write does not take the help away; another field does.
    act(() => input.focus()); expect($('[data-testid=help-card]')).toBeTruthy()
    // Escape takes the help away and not the window that is under it.
    press('Escape'); expect($('[data-testid=help-card]')).toBeNull(); expect(shut).not.toHaveBeenCalled(); expect(document.activeElement).toBe(q); expect(input.value).toBe('FF')
    act(() => q.click()); await wait(); act(() => (document.querySelectorAll('input')[1] as HTMLElement).focus()); expect($('[data-testid=help-card]')).toBeNull()
  })
  it('goes from one entry to another and back, and from a field nothing leads out of the page', async () => {
    act(() => root.render(<RoundContext.Provider value><Form onClose={() => {}} /></RoundContext.Provider>))
    act(() => $('[data-help=pattern]')!.click()); await wait()
    const find = (t: string): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('[data-testid=help-card] button')].find((b) => b.textContent === t || b.getAttribute('aria-label') === t)
    act(() => find('Name of the data')!.click()); expect($('[data-testid=help-card]')!.textContent).toContain('FireRating')
    act(() => find('Back')!.click()); expect($('[data-testid=help-card]')!.textContent).toContain('FF-[0-9]+')
    expect(find('All the help')).toBeUndefined(); expect(find('Go there')).toBeUndefined()
  })
  it('says that a score over 100 is kept as 100, only while it is over, and nothing with the round off', () => {
    const f = { name: 'Site', client: '', discipline: '', check: { kind: 'none' }, min: '150' } as unknown as Parameters<typeof ProjectForm>[0]['value'], form = (min: string, on: boolean): string => { act(() => root.render(<RoundContext.Provider value={on}><ProjectForm value={{ ...f, min }} onChange={() => {}} /></RoundContext.Provider>)); return host.textContent ?? '' }
    expect(form('150', true)).toContain('100 will be kept'); expect(form('100', true)).not.toContain('100 will be kept'); expect(form('', true)).not.toContain('100 will be kept'); expect(form('150', false)).not.toContain('100 will be kept')
  })
})
