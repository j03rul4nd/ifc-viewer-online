// The windows of the workspace with the round on, opened one by one, for what
// can be counted of them (docs/WORK_FAST.md, Q). The measures are looked at on
// the screen. A new window goes in the list.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ThemeProvider } from '../../theme'
import { newIssue } from '../../lib/workspace/issues/model'
import type { Delivery, Project, StoredIssue } from '../../lib/workspace/projects/model'
import { changeProjects, putIssues } from '../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../lib/workspace/round/test-kit'
import PickPaper from './attach/PickPaper'
import ContactDialog from './ContactDialog'
import HandOver from './end/HandOver'
import Who from './hours/Who'
import { ExportBcf, ImportBcf } from './sections/issues/BcfDialogs'
import IssueDialog from './sections/issues/IssueDialog'
import NewIssue from './sections/issues/NewIssue'
import DeliveryDetail from './sections/projects/DeliveryDetail'
import { NewProject } from './sections/projects/RealProjects'
import Prices from './sections/round/cost/Prices'
import GiveCopy from './sections/round/GiveCopy'
import MoveDialog from './sections/round/MoveDialog'
import ChooseDialog from './sections/round/options/ChooseDialog'
import KeepDialog, { DescribeDialog } from './sections/round/options/KeepDialog'
import { RoundContext } from './sections/round/on'
import RuleForm from './sections/rules/RuleForm'
import SaveSet from './sections/site/SaveSet'
import { Choose, Danger, Dialog, Fold, Primary, Quiet } from './ui'

const none = (): void => {}, later = async (): Promise<boolean> => true
const d = (n: number, stream = ''): Delivery => ({ id: `${stream}d${n}`, stream, label: `v${n}`, at: `2026-01-0${n}T00:00:00.000Z`, fileName: `casa-P0${n}.ifc`, sha256: `${stream}${n}`, size: 1, score: 50, total: 7, errors: 7, warnings: 0, byRule: { R1: 7 }, newIssues: 0, fixedIssues: 3, checkKey: 'profile:quality' }) as unknown as Delivery
const project = (id: string, name: string): Project => ({ id, name, client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null, created: '', updated: '', deliveries: [d(1), d(2), d(1, 'S')] }) as Project
const studied: Project = { ...project('o', 'Two'), lines: [{ id: '~oB', at: '2026-01-03T00:00:00.000Z', from: 'd2' }], deliveries: [d(1), d(2), { ...d(1, '~oB'), at: '2026-01-03T00:00:00.000Z' }] }
const home = project('p', 'House'), school = project('q', 'School'), issue = newIssue({ title: 'Wall without fire rating', assignee: 'Ana', projectId: 'p' }, 1, 'Marta')!

const WINDOWS: Record<string, () => ReactElement> = {
  'a new issue': () => <NewIssue projects={[home, school]} issues={[]} onClose={none} onCreated={none} />,
  'an issue': () => <IssueDialog issue={issue} issues={[issue]} projects={[home]} can3d onView={none} onClose={none} />,
  'issues to another program': () => <ExportBcf shown={[issue]} all={[issue]} tell={async (l) => l} onClose={none} />,
  'issues from another program': () => <ImportBcf projects={[home]} onClose={none} onDone={none} />,
  'a new project': () => <NewProject onClose={none} onCreated={none} />,
  'a version': () => <DeliveryDetail project={home} d={home.deliveries[1]} onClose={none} onView={none} />,
  'an option is the one': () => <ChooseDialog project={studied} stream="~oB" onClose={none} />,
  'the current one is kept': () => <KeepDialog project={studied} stream="" streams={['~oB']} then={() => ({ figures: [], opinions: [] })} onClose={none} />,
  'what an option tries': () => <DescribeDialog project={studied} stream="~oB" onClose={none} />,
  'to another project': () => <MoveDialog project={home} d={home.deliveries[1]} onClose={none} />,
  'a copy for somebody': () => <GiveCopy project={home} onClose={none} />,
  'handing over the job': () => <HandOver project={home} onClose={none} />,
  'a new rule': () => <RuleForm elements={null} onSave={none} onClose={none} />,
  'the set of today': () => <SaveSet project={home} onSave={later} onClose={none} />,
  'the prices': () => <Prices project={home} lines={[]} onClose={none} />,
  'a document of the project': () => <PickPaper papers={[]} here={[]} onPick={none} onClose={none} />,
  'writing to us': () => <ContactDialog section="today" onClose={none} />,
}

let root: Root, box: HTMLDivElement
const g = globalThis as unknown as Record<string, unknown>, was = g.indexedDB
const wait = (ms = 60): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)) })
const show = async (x: ReactElement): Promise<HTMLElement> => {
  await act(async () => root.render(<ThemeProvider><RoundContext.Provider value>{x}</RoundContext.Provider></ThemeProvider>)); await wait()
  return vi.waitFor(async () => { await wait(20); const w = document.querySelector<HTMLElement>('[role=dialog]'); expect(w).toBeTruthy(); return w! }, { timeout: 10_000 })
}
const isMain = (b: Element): boolean => /(^|\s)bg-\[var\(--accent\)\]/.test(b.className)
const named = (f: HTMLElement): string => (f.getAttribute('aria-label') ?? '') || (f.getAttribute('aria-labelledby') ?? '') || [...((f as HTMLInputElement).labels ?? [])].map((l) => l.textContent).join('')
beforeEach(async () => {
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener: none, removeEventListener: none }))
  clearDbs(); localStorage.clear(); g.IS_REACT_ACT_ENVIRONMENT = true
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); changeProjects(() => [home, school])
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
})
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; g.indexedDB = was; vi.unstubAllGlobals() })

/** What is wrong of a window, in words: a list of one line says more than an "expected 2 to be 1". */
function faults(w: HTMLElement): string[] {
  const out: string[] = [], title = w.querySelector('h2')?.textContent?.trim() ?? '', buttons = [...w.querySelectorAll('button:not([aria-hidden])')] as HTMLButtonElement[], main = buttons.filter(isMain)
  if (!title) out.push('no title')
  for (const h of w.querySelectorAll('h2,h3,h4')) if (h !== w.querySelector('h2') && h.textContent!.trim() === title) out.push(`the title twice: ${title}`)
  if (w.querySelectorAll('h2').length > 1) out.push(`main titles: ${[...w.querySelectorAll('h2')].map((h) => h.textContent).join(' | ')}`)
  if (main.length > 1) out.push(`main buttons: ${main.map((b) => b.textContent).join(', ')}`)
  if (main[0] && buttons[buttons.length - 1] !== main[0]) out.push(`after the main button: ${buttons[buttons.length - 1].textContent}`)
  // Who does not want it has a way out that is read, not only the ✕.
  if (main[0] && !buttons.some((b) => /^(Cancel|Close)$/.test(b.textContent!.trim()))) out.push('no Cancel')
  for (const b of buttons) { if (/^(OK|Accept|Yes)$/i.test(b.textContent!.trim())) out.push(`says ${b.textContent}`); if (!b.textContent!.trim() && !b.getAttribute('aria-label') && !b.title) out.push('a button without a name') }
  for (const f of w.querySelectorAll<HTMLElement>('input:not([type=hidden]):not([type=file]):not([hidden]),select,textarea')) if (!named(f)) out.push(`no label: ${f.outerHTML.slice(0, 120)}`)
  return out
}

describe('the windows of the workspace', () => {
  for (const [what, make] of Object.entries(WINDOWS)) it(`${what}: one title, one main button at the end, a way out and a name for each field`, async () => { expect(faults(await show(make()))).toEqual([]) })

  it('another person in the hours: the same, once asked for', async () => {
    const all = { people: [], me: 'Marta' } as unknown as Parameters<typeof Who>[0]['all'], hours = { bookings: [], firms: new Map() } as unknown as Parameters<typeof Who>[0]['hours']
    await act(async () => root.render(<RoundContext.Provider value><Who all={all} hours={hours} who="" onWho={none} /></RoundContext.Provider>))
    const s = document.querySelector('select')!; await act(async () => { s.value = '+'; s.dispatchEvent(new Event('change', { bubbles: true })) }); await wait()
    expect(faults(document.querySelector<HTMLElement>('[role=dialog]')!)).toEqual([])
  })
})

describe('an issue is about the version that is looked at', () => {
  const wait4 = (n: number): Promise<void> => vi.waitFor(async () => { await wait(20); expect(document.querySelector('[role=status]')?.textContent).toContain(`Elements included: ${n}.`) }, { timeout: 10_000 })
  const found = (n: number): StoredIssue[] => Array.from({ length: n }, (_, i) => ({ r: 'R1', s: 'error', g: `g${n}-${i}`, c: 'IfcWall', n: `Wall ${i}`, m: 'x' }))
  it('from a version that is open, though another discipline has a newer file', async () => {
    await putIssues('d2', found(3)); await putIssues('Sd1', found(5))
    await show(<NewIssue projects={[home]} issues={[]} start={{ projectId: 'p', rule: 'R1', deliveryId: 'd2' }} onClose={none} onCreated={none} />); await wait4(3)
  })
  it('and on its own, what fails is told apart by discipline', async () => {
    await putIssues('d2', found(3)); await putIssues('Sd1', found(5))
    await show(<NewIssue projects={[home]} issues={[]} onClose={none} onCreated={none} />)
    const s = [...document.querySelectorAll('select')].find((x) => x.querySelector('optgroup'))!; expect([...s.querySelectorAll('optgroup')].map((o) => o.label.split(' · ').pop())).toEqual(['v2', 'v1'])
    for (const [v, n] of [['d2|R1', 3], ['Sd1|R1', 5]] as const) { await act(async () => { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })) }); await wait4(n); expect(s.value).toBe(v) }
  })
})

describe('what is missing is said at its field', () => {
  it('a new issue without a name or a title: nothing is made, and the cursor goes to the first one', async () => {
    let made = 0; const w = await show(<NewIssue projects={[home]} issues={[]} onClose={none} onCreated={() => { made++ }} />), go = [...w.querySelectorAll('button')].find(isMain)!
    expect(go.disabled).toBe(false); await act(async () => go.click())
    expect(w.querySelectorAll('[role=alert]').length).toBe(2); expect((document.activeElement as HTMLElement).getAttribute('autocomplete')).toBe('name'); expect(made).toBe(0)
  })
})

describe('the pieces they share', () => {
  it('what deletes is told apart in the footer, and only with the round on', async () => {
    const x = <Dialog title="Wall" onClose={none} footer={<><Danger>Delete</Danger><Quiet>Close</Quiet><Primary>Open</Primary></>}>x</Dialog>
    const w = await show(x); expect(w.querySelector('[data-danger]')!.textContent).toBe('Delete'); const foot = w.querySelector('[data-danger]')!.parentElement!.className; expect(foot).toContain('data-danger')
    await act(async () => root.render(<RoundContext.Provider value={false}>{x}</RoundContext.Provider>)); expect(document.querySelector('[data-danger]')!.parentElement!.className).not.toContain('data-danger')
  })
  it('two or three to choose from are all seen, with the keyboard too', async () => {
    const got: string[] = []; await act(async () => root.render(<Choose label="Which" value="a" onChange={(v: string) => got.push(v)} options={[{ id: 'a', label: 'One' }, { id: 'b', label: 'Two' }]} />))
    const l = [...document.querySelectorAll<HTMLInputElement>('input[type=radio]')]; expect(l.map((i) => i.checked)).toEqual([true, false]); await act(async () => l[1].click()); expect(got).toEqual(['b'])
  })
  it('what is rare is closed, and open when it is not as usual', async () => {
    await act(async () => root.render(<><Fold label="More options" testid="shut">x</Fold><Fold label="More options" open testid="open">x</Fold></>))
    expect([...document.querySelectorAll('details')].map((e) => e.open)).toEqual([false, true])
  })
})
