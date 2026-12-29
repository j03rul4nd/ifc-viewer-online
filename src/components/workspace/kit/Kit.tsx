// The page of the pieces (docs/CRAFT.md), only while developing: every piece in
// every state, so that a change is seen in all of them at once. Never in what is
// published, and so its words are in English and are not translated.

import { useState, type ReactNode } from 'react'
import { Plus, Search } from 'lucide-react'
import { MenuItem, Pop } from '../Pop'
import { Banner, Choose, CopyField, Danger, DataList, Dialog, Empty, Field, Fold, Head, inputClass, Primary, Quiet, SettingGroup, SettingRow, Skeleton, Tabs, Toggle } from '../ui'
import { Middle, Tick } from './Bits'
import { DayField, TextField } from './Fields'
import Track, { part } from './Track'
import SeenParts from './seen/KitSeen'

const NAMES = { es: ['Revisar', 'Lo mío', 'De todos', 'Tablero', 'Guardando…', 'Vorfertigungsbauteile'], de: ['Entwurf zur Prüfung freigeben', 'Meine Aufgaben', 'Alle', 'Übersicht', 'Wird gespeichert…', 'Brandschutzanforderungen'], th: ['ตรวจ', 'ของฉัน', 'ทั้งหมด', 'กระดาน', 'กำลังบันทึก…', 'ความต้านทานไฟของผนัง'] }
const FILES = [{ id: 'a', name: 'NAVE-IVO-ZZ-XX-M3-A-0001-ARQUITECTURA-PLANTA-BAJA-P01.ifc', size: 4.2, when: '2026-12-22', n: 12 }, { id: 'b', name: 'NAVE-IVO-ZZ-XX-M3-A-0001-ARQUITECTURA-PLANTA-BAJA-P02.ifc', size: 14.8, when: '2026-12-27', n: 3 }, { id: 'c', name: 'Memoria.pdf', size: 0.8, when: '2026-11-30', n: 0 }]
const STOREYS = ['Every storey', 'Basement', 'Ground floor', 'First floor', 'Second floor', 'Third floor', 'Fourth floor', 'Roof', 'Not known']

function Part({ name, children }: { name: string; children: ReactNode }) {
  return <section className="py-6 border-t border-[var(--hair)] grid gap-4 lg:grid-cols-[160px_minmax(0,1fr)]"><h2 className="text-[13px] font-medium text-[var(--text-dim)]">{name}</h2><div className="min-w-0 space-y-4">{children}</div></section>
}
const Line = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-2">{children}</div>

export default function Kit() {
  const [lang, setLang] = useState<keyof typeof NAMES>('es'), w = NAMES[lang], [who, setWho] = useState('all'), [kind, setKind] = useState('task'), [tab, setTab] = useState('a'), [tab6, setTab6] = useState('t0'), [on, setOn] = useState(true), [some, setSome] = useState([true, false, true]), [busy, setBusy] = useState(false), [win, setWin] = useState(''), [day, setDay] = useState('2026-12-28'), [q, setQ] = useState('Muro'), [name, setName] = useState(''), [n, setN] = useState('0,2')
  const save = (): void => { setBusy(true); setTimeout(() => setBusy(false), 1600) }
  return (
    <div data-testid="kit">
      <Head title="The pieces" sub="Every one in every state. What is not here is not a piece." action={<Track role="group" aria-label="Language">{(['es', 'de', 'th'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} data-on={lang === l} onClick={() => setLang(l)} className={part(lang === l)}>{l}</button>)}</Track>} />
      <Part name="Letter">
        <p className="text-[20px] font-semibold leading-[26px]">20 A page</p><p className="text-[15px] font-medium">15 What leads a row, a window, and reading</p><p className="text-[13px]">13 A row and a control</p><p className="text-[12px] text-[var(--text-dim)]">12 A note</p>
      </Part>
      <Part name="Buttons">
        <Line><Primary busy={busy && w[4]} onClick={save}>{w[0]}</Primary><Quiet>{w[2]}</Quiet><Quiet><Plus aria-hidden size={15} />{w[3]}</Quiet><Danger>Delete…</Danger></Line>
        <Line><Primary disabled>{w[0]}</Primary><Quiet disabled>{w[2]}</Quiet><Danger disabled>Delete…</Danger><Primary busy={w[4]}>{w[0]}</Primary></Line>
      </Part>
      <Part name="One of two to five">
        <Line><Track role="group" aria-label="Whose">{[['me', w[1], 4], ['all', w[2], 128]].map(([id, l, c]) => <button key={id} type="button" aria-pressed={who === id} data-on={who === id} onClick={() => setWho(String(id))} className={part(who === id)}>{l}<span className="font-normal tabular-nums text-[var(--text-dim)]">{c}</span></button>)}</Track></Line>
        <div className="max-w-[440px]"><Choose label="What it is" value={kind} onChange={setKind} options={[{ id: 'task', label: 'Task' }, { id: 'problem', label: 'Problem' }, { id: 'question', label: 'Question' }, { id: 'delivery', label: 'Delivery' }]} /></div>
        <div className="max-w-[300px]"><Choose label="Long names go to a second line" value={kind} onChange={setKind} options={[{ id: 'task', label: w[0] }, { id: 'problem', label: w[5] }, { id: 'question', label: w[3] }]} /></div>
        <Tabs label="Tabs" value={tab} onChange={setTab} tabs={[{ id: 'a', label: w[1] }, { id: 'b', label: w[2], count: 12 }, { id: 'c', label: w[3] }]} />
        <Tabs label="Six tabs" value={tab6} onChange={setTab6} tabs={[0, 1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, label: w[i], count: i }))} />
      </Part>
      <Part name="A list that opens">
        <div className="grid gap-3 sm:grid-cols-3 max-w-[720px]">
          <Field label="Three"><select className={inputClass} defaultValue="b"><option value="a">Not finished</option><option value="b">Finished</option><option value="c">All</option></select></Field>
          <Field label="Nine, with a search"><select className={inputClass} defaultValue="Ground floor">{STOREYS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="With its why"><select className={inputClass} defaultValue="ifc4"><option value="ifc2" data-why="What older programs read">IFC2X3</option><option value="ifc4" data-why="What most public clients ask for">IFC4</option><option value="ifc43" data-why="Roads and railways" disabled>IFC4X3</option></select></Field>
          <Field label="It cannot be changed"><select disabled className={inputClass}><option>Casa del muro</option></select></Field>
        </div>
      </Part>
      <Part name="Fields">
        <div className="grid gap-4 max-w-[520px]">
          <TextField label="Title" value={name} onChange={setName} check={(v) => (v.trim() ? '' : 'Write what has to be done.')} />
          <div className="flex flex-wrap gap-4"><DayField label="Day" value={day} onChange={setDay} /><TextField label="Metres" size="number" inputMode="decimal" value={n} onChange={setN} check={(v) => (/^\d*[.,]?\d*$/.test(v) ? '' : 'Only a number, such as 0,2')} /></div>
          <TextField label="Search" value={q} onChange={setQ} clear icon={<Search size={14} />} />
          <TextField label="Wrong, and said" value="abc" onChange={() => undefined} hint="It is said when it is left" />
          <Field label="Several lines" hint="It grows with what is written"><textarea rows={3} className={`${inputClass} !h-auto py-2`} /></Field>
          <TextField label="It cannot be changed" value="Casa del muro" onChange={() => undefined} disabled />
          <CopyField label="Link" value="https://ifcviewer.online/x/8fk2" />
        </div>
      </Part>
      <Part name="Tick and switch">
        <div className="max-w-[420px]">{some.map((s, i) => <Tick key={i} checked={s} onChange={(v) => setSome(some.map((x, k) => (k === i ? v : x)))} why={i === 1 ? 'What happens when it is on, in one line.' : undefined}>{w[i]}</Tick>)}<Tick checked={some.every(Boolean)} some={some.some(Boolean)} onChange={(v) => setSome(some.map(() => v))}>All of them</Tick><Tick checked disabled onChange={() => undefined}>It cannot be changed</Tick></div>
        <SettingGroup title="A switch is already so"><SettingRow title="Say what is usual" detail="Counted in this browser."><Toggle label="Say what is usual" checked={on} onChange={setOn} /></SettingRow><SettingRow title="Off"><Toggle label="Off" checked={false} onChange={() => undefined} /></SettingRow></SettingGroup>
      </Part>
      <Part name="Table"><DataList rows={FILES} rowKey={(r) => r.id} primaryHeader="File" primary={(r) => <Middle text={r.name} />} primarySort={(r) => r.name} columns={[{ key: 'when', header: 'Day', cell: (r) => r.when, sort: (r) => r.when }, { key: 'size', header: 'MB', align: 'right', cell: (r) => r.size.toLocaleString(), sort: (r) => r.size }, { key: 'n', header: 'Problems', align: 'right', cell: (r) => r.n, sort: (r) => r.n }]} actions={() => <><Quiet className="sm:!h-[28px]">Open</Quiet><Quiet className="sm:!h-[28px]">Share</Quiet></>} /></Part>
      <Part name="Menu and window">
        <Line>
          <Pop label="Menu" button={({ open, toggle, ref }) => <button ref={ref} type="button" aria-expanded={open} onClick={toggle} className="k-press inline-flex items-center h-[34px] px-3 rounded-[8px] bg-[var(--soft)] text-[13px] font-medium">Menu</button>}>{(close) => <div className="py-1"><MenuItem onClick={close} checked>To do</MenuItem><MenuItem onClick={close}>Doing</MenuItem><MenuItem onClick={close} disabled>Done</MenuItem><MenuItem onClick={close} danger>Delete…</MenuItem></div>}</Pop>
          <Quiet onClick={() => setWin('short')}>A window…</Quiet><Quiet onClick={() => setWin('long')}>A long one…</Quiet>
        </Line>
        {win && <Dialog title={win === 'short' ? 'Add a version' : 'Many lines'} onClose={() => setWin('')} footer={<><Quiet onClick={() => setWin('')}>Cancel</Quiet><Primary onClick={() => setWin('')}>Add</Primary></>}><div className="space-y-4"><Field label="Name"><input className={inputClass} /></Field><Field label="Storey"><select className={inputClass}>{STOREYS.map((s) => <option key={s}>{s}</option>)}</select></Field>{win === 'long' && Array.from({ length: 14 }, (_, i) => <Field key={i} label={`Field ${i + 1}`}><input className={inputClass} /></Field>)}</div></Dialog>}
      </Part>
      <SeenParts Part={Part} />
      <Part name="Said"><Banner tone="info" title="The plan ends on Friday" action={<Quiet>See</Quiet>}>Nothing is lost.</Banner><Banner tone="danger" title="It could not be saved">The disk of this computer is full.</Banner><Banner tone="warn" title="Two versions have the same name" /><Banner tone="ok" title="Everything is right" /></Part>
      <Part name="Nothing yet"><Empty title="Here will be what you have to do" body="Write it as you would say it: what, for when and who." action={<Primary>Write the first one</Primary>} /></Part>
      <Part name="On its way"><Skeleton rows={3} /></Part>
      <Part name="Closed"><Fold label="More options"><p className="text-[13px]">What is asked rarely.</p></Fold></Part>
    </div>
  )
}
