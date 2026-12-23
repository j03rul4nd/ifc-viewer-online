// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'
import AddDataHub from './AddDataHub'

// The "+ Add data" hub is the only door to the phone's photo / video / drone sheet.
describe('AddDataHub: photo, video and drone on a phone', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
  })
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })

  const show = (onClose: () => void, onOpenMedia?: () => void): HTMLElement | null => {
    act(() => root.render(
      <AddDataHub onClose={onClose} onPick={() => {}} onOpenPanel={() => {}} onOpenSamples={() => {}} onOpenDemos={() => {}} onOpenMedia={onOpenMedia} />,
    ))
    return document.querySelector<HTMLElement>('[data-testid="add-data-media"]')
  }

  it('closes the hub, then opens the media sheet', () => {
    const calls: string[] = []
    const button = show(() => calls.push('close'), () => calls.push('media'))
    act(() => button?.click())
    expect(calls).toEqual(['close', 'media'])
  })
  it('has no dead button where the sheet is not mounted', () => {
    expect(show(() => {})).toBeNull()
  })
})
