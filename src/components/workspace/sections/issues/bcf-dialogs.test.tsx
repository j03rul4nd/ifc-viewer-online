// What a person sees when a BCF goes out and when one comes back changed.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../../lib/workspace/round/test-kit'
import type { Came } from '../../../../lib/workspace/bcf/bring'

const file = vi.hoisted(() => ({ came: null as unknown }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'en' }, t: (x: string) => x }) }))
vi.mock('../../../../lib/workspace/issues/bcf-file', async (real) => ({ ...(await real<object>()), readBcf: async () => file.came }))
let F: typeof import('../../../../lib/workspace/bcf/test-file'), B: typeof import('../../../../lib/workspace/bcf/bring'), I: typeof import('../../../../lib/workspace/issues/store'), W: typeof import('../../../../lib/workspace/issues/bcf-file'), P: typeof import('../../../../lib/workspace/issues/papers'), D: typeof import('./BcfDialogs'), C: typeof import('./ChangedBy')
beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }); await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('../../../../lib/workspace/bcf/test-file'); B = await import('../../../../lib/workspace/bcf/bring'); I = await import('../../../../lib/workspace/issues/store'); W = await import('../../../../lib/workspace/issues/bcf-file'); P = await import('../../../../lib/workspace/issues/papers'); D = await import('./BcfDialogs'); C = await import('./ChangedBy')
}, 60_000)
let root: Root | null = null
beforeEach(() => clearDbs())
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = '' })
const show = (e: React.ReactElement): void => { const at = document.createElement('div'); document.body.append(at); root = createRoot(at); act(() => root!.render(e)) }
const until = async (f: () => unknown): Promise<void> => { for (let k = 0; k < 200 && !f(); k++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); expect(f(), document.body.textContent ?? '').toBeTruthy() }
const text = (): string => document.body.textContent ?? '', press = (t: string): void => act(() => ([...document.querySelectorAll('button')].find((b) => b.textContent === t) as HTMLButtonElement).click())
const came = async (z: Record<string, Uint8Array>): Promise<Came> => { const x = await F.bring(z); return { name: 'back.bcfzip', version: '2.1', topics: x.topics, kept: x.kept, whole: x.whole, left: [] } }
const start = async (): Promise<void> => { const c = await came(F.FILE21), p = (await B.plan(c))!, l = await P.newPapers(c, p.rows); await B.bring(c, p, new Set(), 'Ivan', 'p1'); await P.attachCame(l, 'Ivan') }

it('another picture, another document and the words that somebody changed are asked with who did it, and theirs can be chosen', async () => {
  await start(); const m = await W.writeBcf(await I.allIssues(), '2.1', true); await m.given(); const z = unzipSync(new Uint8Array(await m.blob.arrayBuffer())), mark = `${F.T1}/markup.bcf`, other = Uint8Array.from([...F.PNG, 0])
  for (const [p, b] of Object.entries(z)) { if (/Foto\.png$/.test(p)) z[p] = other; if (strFromU8(b) === 'PDF') z[p] = strToU8('PDF 2') }
  z[mark] = strToU8(strFromU8(z[mark]).replace('Mira esto', 'No mires').replace('<ModifiedDate>2026-12-03T09:00:00Z</ModifiedDate>', '<ModifiedDate>2027-03-09T09:00:00Z</ModifiedDate><ModifiedAuthor>Paula</ModifiedAuthor>'))
  file.came = await came(z); const onDone = vi.fn(); localStorage.setItem('x', '1')
  show(createElement(D.ImportBcf, { projects: [], start: new File(['x'], 'back.bcfzip'), onClose: () => undefined, onDone }))
  await until(() => text().includes('3 things to choose')); expect(text()).toContain('Comment by ana@example.com, changed by Paula'); expect(text()).toContain('Mira esto'); expect(text()).toContain('No mires'); expect(text()).toContain('nota.pdf · '); expect(document.querySelectorAll('fieldset img')).toHaveLength(2)
  // Ours stay until somebody chooses the others.
  expect([...document.querySelectorAll<HTMLInputElement>('fieldset input:checked')].every((x) => x.parentElement!.textContent!.includes('Here'))).toBe(true); press('All as in the file'); expect([...document.querySelectorAll<HTMLInputElement>('fieldset input:checked')].every((x) => x.parentElement!.textContent!.includes('In the file'))).toBe(true)
  const name = document.querySelector<HTMLInputElement>('input[type=text], input:not([type])'); if (name) act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Gael'); name.dispatchEvent(new Event('input', { bubbles: true })) })
  press('Bring in'); await until(() => text().includes('Brought in: ')); expect(text()).toContain('1 that was here, with news and 1 attached file')
  const [i] = await I.allIssues(), c = i.comments[0]; expect(c).toMatchObject({ by: 'ana@example.com', text: 'Mira esto', changed: { by: 'Paula', text: 'No mires' } })
  act(() => root!.unmount()); show(createElement(C.default, { c })); expect(text()).toBe('Paula changed it in another program:No mires')
})
it('one of the new ones can be left out: nothing of it is kept, and another day it is new again', async () => {
  const c = await came(F.FILE21), t = c.topics[0], two = 'c1b2c3d4-0000-4000-8000-000000000002'
  file.came = { ...c, topics: [t, { ...t, guid: two, title: 'The other one', viewpoints: [], comments: [] }], kept: [...c.kept, { ...c.kept[0], guid: two }] }
  show(createElement(D.ImportBcf, { projects: [], start: new File(['x'], 'back.bcfzip'), onClose: () => undefined, onDone: () => undefined })); await until(() => text().includes('2 new'))
  const box = [...document.querySelectorAll('label')].find((l) => l.textContent === 'The other one')!.querySelector('input')!; act(() => box.click()); expect(text()).toContain('1 new')
  const name = document.querySelector<HTMLInputElement>('input[type=text], input:not([type])'); if (name) act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Gael'); name.dispatchEvent(new Event('input', { bubbles: true })) })
  press('Bring in'); await until(() => text().includes('Brought in: ')); expect((await I.allIssues()).map((i) => i.guid)).toEqual([t.guid])
  expect((await B.plan(file.came as Came))!.fresh.map((x) => x.guid)).toEqual([two])
})
it('before it goes out: how many go with a camera, and how many without a picture', async () => {
  await start(); const [i] = await I.allIssues(), bare = { ...i, guid: 'b1b2c3d4-0000-4000-8000-000000000009', n: 2, viewpoints: [], comments: [] }
  show(createElement(D.ExportBcf, { shown: [], all: [i, bare], tell: async (l) => l, onClose: () => undefined })); await until(() => text().includes('With a camera that shows where: 1 of 2')); expect(text()).toContain('1 issue goes without a picture.')
  press('BCF 3.0'); await until(() => text().includes('the elements that 1 view chooses, because it is not known where they are')); expect(text()).not.toContain('Includes cameras')
})
