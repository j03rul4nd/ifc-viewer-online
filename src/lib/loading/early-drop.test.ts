// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { useHomeDrop } from '../../hooks/useHomeDrop'
import { opensWithoutViewer } from '../plain-home'
import { takeEarlyDrop } from './early-drop'

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
const script = [...readFileSync('index.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1]).find((s) => s.includes('window.__earlyDrop = {'))!

const start = (url: string): boolean => {
  delete window.__earlyDrop
  // eslint-disable-next-line no-new-func
  new Function('location', script)(new URL(url, 'https://x.test'))
  return !!window.__earlyDrop
}
const send = (type: string, names: string[] | null): boolean => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  const files = (names ?? []).map((n) => new File(['x'], n))
  Object.defineProperty(e, 'dataTransfer', { value: { types: names ? ['Files'] : ['text/plain'], files, items: [] } })
  document.body.dispatchEvent(e)
  return e.defaultPrevented
}
afterEach(() => { window.__earlyDrop?.stop(); delete window.__earlyDrop })

describe('a file dropped before the app starts', () => {
  it('waits on the same addresses as the plain home', () => {
    for (const u of ['/', '/es/', '/de', '/?utm_source=x&ref=y', '/th/?gclid=1', '/?model=a.ifc', '/es/?scan=a.laz', '/#scene=x', '/blog/', '/es/blog/', '/privacy', '/#faq']) {
      expect(start(u), u).toBe(opensWithoutViewer(new URL(u, 'https://x.test')))
      window.__earlyDrop?.stop()
    }
  })
  it('is held, handed over once, and the script stops listening', () => {
    start('/es/')
    expect(send('dragover', ['a.ifc'])).toBe(true)
    expect(send('drop', ['a.ifc'])).toBe(true)
    expect(send('drop', null)).toBe(false)
    expect(takeEarlyDrop()?.files.map((f) => f.name)).toEqual(['a.ifc'])
    expect(takeEarlyDrop()).toBeNull()
    expect(send('drop', ['b.ifc'])).toBe(false)
    expect(window.__earlyDrop?.got).toBe(true)
  })
  it('opens once the home is there, and later drops arrive once', () => {
    start('/')
    send('drop', ['a.ifc'])
    const got: string[][] = []
    const root = createRoot(document.createElement('div'))
    const Probe = (): null => { useHomeDrop(true, (f) => { got.push(f.map((x) => x.name)) }); return null }
    act(() => root.render(createElement(Probe)))
    send('drop', ['b.ifc'])
    expect(got).toEqual([['a.ifc'], ['b.ifc']])
    act(() => root.unmount())
  })
})
