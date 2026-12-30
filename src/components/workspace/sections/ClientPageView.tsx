// ─── The branded client page ──────────────────────────────────────────────────
// What a studio's client sees, from a saved config (lib/client-pages). Five
// compositions, each for a different moment of a job; they share the pieces
// (register, dates, scene, contact) but not the layout. Every composition tells
// the same story first: the verdict, what changed, what we need from you, then
// the evidence. One brand colour arrives as CSS variables on this root (--cp-*)
// and only marks the accent (button, links, focus, a 3 px rule); it never fills
// a large area or reaches the workspace theme. `narrow` lays it out for a phone.

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { AlertTriangle, ArrowUpRight, Check, CheckCircle2, XCircle } from 'lucide-react'
import { useTx, wsLocale, type Tx } from '../i18n'
import { STATUS_COLORS, brandVars, keyFigures, typeCss, changeFeed, patternUrl, storyOrder, type BlockId, type ChangeItem, type ClientPage, type ProjectStatus } from '../../../lib/client-pages/config'
import type { FileScene } from '../../../lib/workspace/cde/file-scenes'
import type { WorkspaceData } from '../sample-data'
import { modelText } from '../../../lib/workspace/round-send/name'
import { trFor } from '../../../lib/workspace/round-send/strings'
import { ViewThumb } from '../studio/ViewThumb'
import { countedIn, isOpen } from '../../../lib/workspace/issues/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useIssues } from '../../../lib/workspace/issues/store'

type Data = Pick<WorkspaceData, 'projects' | 'certificates' | 'own'>
export type EditField = 'welcomeTitle' | 'welcome'
export interface ClientPageProps {
  page: ClientPage
  data: Data
  scenes?: FileScene[]
  /** Studio's name, for the title block and footer. */
  owner?: string
  narrow?: boolean
  /** In the builder, text is written on the page itself. */
  onEdit?: (field: EditField, value: string) => void
  /** Without it, nothing offers to open the model. */
  onOpenScene?: (id: string) => void
  /** Open issues, already counted: a page on the net has nobody to ask. */
  openPoints?: number
}

const fmtDate = (d: string, style: 'medium' | 'long' = 'medium') => { try { return new Intl.DateTimeFormat(wsLocale(), { dateStyle: style }).format(new Date(d.length === 10 ? `${d}T00:00:00` : d)) } catch { return d } }

export function pageData(page: ClientPage, data: Data) {
  const projects = page.projectId ? data.projects.filter((p) => p.id === page.projectId) : data.projects
  const names = new Set(projects.map((p) => p.name))
  return { projects, certificates: data.certificates.filter((c) => names.has(c.project) && !c.revoked) }
}

export function pageScene(page: ClientPage, scenes: FileScene[]): FileScene | undefined {
  const seen = scenes.filter((s) => s.views?.length)
  return seen.find((s) => s.id === page.sceneId) ?? seen.find((s) => !!page.projectId && s.projectId === page.projectId) ?? (page.projectId ? undefined : seen[0])
}

// ── Pieces ────────────────────────────────────────────────────────────────────

function Text({ as: As = 'p', field, value, placeholder, onEdit, className, style }: { as?: 'h1' | 'p'; field: EditField; value: string; placeholder: string; onEdit?: ClientPageProps['onEdit']; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLElement>(null)
  // The browser owns the text while it is being typed; outside changes still arrive.
  useEffect(() => { const el = ref.current; if (el && onEdit && document.activeElement !== el && el.textContent !== value) el.textContent = value }, [value, onEdit])
  if (!onEdit) return value || As === 'h1' ? <As className={className} style={style}>{value || placeholder}</As> : null
  return (
    <As ref={ref as never} contentEditable={'plaintext-only' as never} suppressContentEditableWarning role="textbox" aria-label={placeholder} aria-multiline={field === 'welcome'} data-ph={placeholder} spellCheck
      onInput={(e: React.FormEvent<HTMLElement>) => onEdit(field, (e.currentTarget.innerText ?? '').replace(/\n+$/, '').slice(0, field === 'welcome' ? 600 : 120))}
      onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' && field === 'welcomeTitle') { e.preventDefault(); (e.currentTarget as HTMLElement).blur() } }}
      className={`${className} cursor-text rounded-[4px] outline-dashed outline-1 outline-offset-4 outline-transparent hover:outline-[var(--cp-border-strong)] focus:outline-[var(--cp-link)] empty:before:content-[attr(data-ph)] empty:before:opacity-50`} style={style} />
  )
}

function Mark({ page, owner, size = 36 }: { page: ClientPage; owner?: string; size?: number }) {
  return page.logo ? <img src={page.logo} alt={owner || page.name} style={{ height: size, maxWidth: size * 5 }} className="object-contain object-left" />
    : <span className="font-semibold [overflow-wrap:anywhere]" style={{ fontSize: size * 0.5 }}>{owner || page.name}</span>
}

const H = ({ children }: { children: ReactNode }) => <h2 className="text-[length:var(--cp-fs-2)] leading-[1.2] font-semibold">{children}</h2>

const STATUS_ICON = { 'on-track': CheckCircle2, 'at-risk': AlertTriangle, 'off-track': XCircle } as const
export const statusLabel = (tx: Tx, s: ProjectStatus): string => ({ 'on-track': tx('On track'), 'at-risk': tx('At risk'), 'off-track': tx('Off track'), none: tx('No status') })[s]

/** An adjective with its icon, never the colour alone, and never a link or a button (GOV.UK tag rule). */
export function StatusChip({ status, surface, tx, big = false }: { status: ProjectStatus; surface: ClientPage['surface']; tx: Tx; big?: boolean }) {
  if (status === 'none') return null
  const c = STATUS_COLORS[status][surface], Icon = STATUS_ICON[status]
  return <span data-testid="cp-status" data-status={status} className={`inline-flex items-center gap-1.5 rounded-[6px] font-semibold ${big ? 'h-8 px-3 text-[length:var(--cp-fs-1)]' : 'h-6 px-2 text-[length:var(--cp-fs-small)]'}`} style={{ color: c.fg, background: c.bg }}><Icon aria-hidden size={big ? 17 : 14} strokeWidth={2.25} />{statusLabel(tx, status)}</span>
}

/** Quality out of 100 as a plain bar: the track in the border colour, the value in the accent. */
function Bar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value))
  return <span role="img" aria-label={label} className="mt-2 block h-1.5 w-full max-w-[240px] rounded-full overflow-hidden" style={{ background: 'var(--cp-border)' }}><span className="block h-full" style={{ width: `${v}%`, background: 'var(--cp-link)' }} /></span>
}

function changeText(tx: Tx, c: ChangeItem): string {
  if (c.kind === 'version') return tx('{{project}}: new version {{version}}', { project: c.project, version: c.version })
  if (c.kind === 'score') return tx('{{project}} {{version}}: quality {{delta}} points', { project: c.project, version: c.version, delta: c.value > 0 ? `+${c.value}` : `${c.value}` })
  return tx('{{project}} {{version}}: {{n}} points solved', { project: c.project, version: c.version, n: c.value })
}
const None = ({ children }: { children: ReactNode }) => <p className="mt-2 text-[length:var(--cp-fs-1)]" style={{ color: 'var(--cp-dim)' }}>{children}</p>

interface Row { id: string; name: string; meta: string; rev?: string; date?: string; action?: string }

/** The list of what is handed over, ruled like a document register. */
function Register({ rows, narrow, head }: { rows: Row[]; narrow: boolean; head?: [string, string, string] }) {
  return (
    <ul className="mt-2 text-[length:var(--cp-fs-1)]">
      {head && !narrow && <li className="grid grid-cols-[minmax(0,1fr)_120px_110px_90px] gap-4 pb-1.5 text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}><span>{head[0]}</span><span>{head[1]}</span><span>{head[2]}</span><span /></li>}
      {rows.map((r) => (
        <li key={r.id} className={`border-t border-[var(--cp-border)] py-3 ${narrow ? '' : 'grid grid-cols-[minmax(0,1fr)_120px_110px_90px] gap-4 items-baseline'}`}>
          <span className="min-w-0 block"><span className="block font-medium [overflow-wrap:anywhere]">{r.name}</span><span className="block text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{r.meta}</span></span>
          <span className={`tabular-nums [overflow-wrap:anywhere] ${narrow ? 'mr-3 text-[length:var(--cp-fs-small)]' : ''}`}>{r.rev}</span>
          <span className={`tabular-nums whitespace-nowrap ${narrow ? 'text-[length:var(--cp-fs-small)]' : ''}`} style={{ color: 'var(--cp-dim)' }}>{r.date}</span>
          {r.action ? <span className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${narrow ? 'float-right' : 'justify-self-end'}`} style={{ color: 'var(--cp-link)' }}>{r.action}<ArrowUpRight aria-hidden size={15} /></span> : <span />}
        </li>
      ))}
    </ul>
  )
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Dates on a line. Where we are now is the only thing in the accent colour. */
function Milestones({ page, narrow, tx }: { page: ClientPage; narrow: boolean; tx: Tx }) {
  const list = page.milestones
  if (!list.length) return <None>{tx('Turn on “Key dates” and write the ones that matter.')}</None>
  const now = list.findIndex((m) => !m.done), late = now >= 0 && !!list[now].date && list[now].date < iso(new Date())
  return (
    <ol className={narrow ? 'mt-3' : 'mt-5 grid gap-0'} style={narrow ? undefined : { gridTemplateColumns: `repeat(${list.length}, minmax(0, 1fr))` }}>
      {list.map((m, i) => {
        const here = i === now
        return (
          <li key={i} className={narrow ? 'relative pl-7 pb-5 last:pb-0' : 'relative pt-7 pr-4'} aria-current={here ? 'step' : undefined}>
            <span aria-hidden className={`absolute ${narrow ? 'left-[7px] top-2 bottom-[-8px] w-[2px]' : 'left-2 right-[-8px] top-[7px] h-[2px]'}`} style={{ background: i === list.length - 1 ? 'transparent' : m.done ? 'var(--cp-text)' : 'var(--cp-border-strong)' }} />
            <span aria-hidden className={`absolute left-0 ${narrow ? 'top-[3px]' : 'top-0'} w-4 h-4 rounded-full border-2 grid place-items-center`} style={{ borderColor: here ? 'var(--cp-mark)' : m.done ? 'var(--cp-text)' : 'var(--cp-border-strong)', background: here ? 'var(--cp-mark)' : m.done ? 'var(--cp-text)' : 'var(--cp-bg)' }}>{m.done && <Check size={10} strokeWidth={3.5} color="var(--cp-bg)" />}</span>
            <p className={`text-[length:var(--cp-fs-1)] leading-snug [overflow-wrap:anywhere] ${here ? 'font-semibold' : 'font-medium'}`}>{m.name}</p>
            <p className="mt-0.5 text-[length:var(--cp-fs-small)] tabular-nums" style={{ color: 'var(--cp-dim)' }}>{m.date ? fmtDate(m.date) : ''}{here && ` · ${late ? tx('running late') : tx('now')}`}</p>
          </li>
        )
      })}
    </ol>
  )
}

function Scene({ scene, onOpen, tx, className = '', strip = true, button = true }: { scene: FileScene | undefined; onOpen?: (id: string) => void; tx: Tx; className?: string; strip?: boolean; button?: boolean }) {
  if (!scene) return <div className={`grid place-items-center aspect-[16/9] border border-dashed border-[var(--cp-border-strong)] px-6 text-center text-[length:var(--cp-fs-1)] ${className}`} style={{ color: 'var(--cp-dim)' }}>{tx('Choose a scene with saved views to show the model here.')}</div>
  const views = scene.views ?? []
  return (
    <figure className={className}>
      <div className="relative overflow-hidden rounded-[6px] ring-1 ring-[var(--cp-border)]">
        <ViewThumb view={views[0]} />
        {button && onOpen && <button type="button" onClick={() => onOpen(scene.id)} className="absolute left-4 bottom-4 h-[44px] px-4 rounded-[8px] text-[length:var(--cp-fs-1)] font-medium" style={{ background: 'var(--cp-brand)', color: 'var(--cp-on-brand)' }}>{tx('Explore in 3D')}</button>}
      </div>
      {strip && views.length > 1 && <div className="mt-2 grid grid-cols-4 gap-2">{views.slice(1, 5).map((v) => <span key={v.id} className="min-w-0"><ViewThumb view={v} className="rounded-[4px] ring-1 ring-[var(--cp-border)]" /><span className="block mt-1 truncate text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{v.name}</span></span>)}</div>}
    </figure>
  )
}

/** The model, large, under the title: the uploaded image, else the scene's first saved view, else nothing. */
function Hero({ page, scene, className = '' }: { page: ClientPage; scene: FileScene | undefined; className?: string }) {
  const view = scene?.views?.[0]
  if (!page.hero && !view) return null
  const caption = page.heroCaption || view?.name || ''
  return (
    <figure className={className} data-testid="cp-hero">
      {page.hero
        ? <img src={page.hero} alt={caption} className="block w-full aspect-[3/2] object-cover rounded-[4px]" style={{ background: 'var(--cp-card)' }} />
        : <ViewThumb view={view} className="!aspect-[16/9] rounded-[4px]" />}
      {caption && <figcaption className="mt-2 text-[length:var(--cp-fs-small)] tabular-nums" style={{ color: 'var(--cp-dim)' }}>{caption}</figcaption>}
    </figure>
  )
}

/** Three numbers a client reads at a glance: open points, quality and its change, the next date. */
function Figures({ projects, page, tx, narrow, open, one = false, className = '' }: { /** One project of several models: it has no score of its own, and the one of its last file is not it. */ one?: boolean; /** Of one's own projects: the issues somebody follows. What the check of a file counts (names repeated 466 times) is not for a client. */ open?: number; projects: WorkspaceData['projects']; page: ClientPage; tx: Tx; narrow: boolean; className?: string }) {
  const k = keyFigures(projects, page.milestones)
  const cells: Array<[string, string, string]> = [
    [tx('Open points'), String(open ?? k.open), ''],
    ...(k.score != null && !one ? [[tx('Quality score'), `${k.score}`, k.delta ? (k.delta > 0 ? `+${k.delta}` : `${k.delta}`) : '']] as Array<[string, string, string]> : []),
    ...(k.next ? [[tx('Next milestone'), fmtDate(k.next.date), k.next.name]] as Array<[string, string, string]> : []),
  ]
  if (!projects.length) return null
  return (
    <dl className={`grid ${narrow ? 'grid-cols-1 gap-4' : 'grid-cols-3 gap-8'} border-t border-b border-[var(--cp-border)] py-5 ${className}`} data-testid="cp-figures">
      {cells.map(([label, value, note]) => <div key={label} className="min-w-0">
        <dt className="text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{label}</dt>
        <dd className="mt-1 flex items-baseline gap-2 tabular-nums"><span className="text-[length:var(--cp-fs-3)] leading-none font-semibold">{value}</span>{note && <span className="text-[length:var(--cp-fs-small)] [overflow-wrap:anywhere]" style={{ color: 'var(--cp-dim)' }}>{note}</span>}</dd>
      </div>)}
    </dl>
  )
}

/** A project of several models, one after another: a version is compared with the one before of its own model, and never with one of another. */
export function byModel(p: WorkspaceData['projects'][number], named: boolean, lang: string): WorkspaceData['projects'] {
  const keys = [...new Set(p.versions.flatMap((v) => v.stream ?? []))]
  if (keys.length < 2) return [p]
  return keys.map((k) => { const versions = p.versions.filter((v) => v.stream === k), model = modelText(trFor(lang), versions[0].model!); return { ...p, id: `${p.id}|${k}`, name: [named && p.name, model || p.name].filter(Boolean).join(' · '), discipline: '', versions } })
}

// ── The page ──────────────────────────────────────────────────────────────────

export default function ClientPageView({ page, data, scenes = [], owner, narrow = false, onEdit, onOpenScene, openPoints }: ClientPageProps) {
  const tx = useTx()
  const lang = wsLocale(), { projects: shown, certificates } = pageData(page, data), projects = useMemo(() => shown.flatMap((p) => byModel(p, shown.length > 1, lang)), [shown, lang])
  const scene = pageScene(page, scenes)
  const last = (p: WorkspaceData['projects'][number]) => p.versions[p.versions.length - 1]
  const vars = brandVars(page)
  const css = typeCss(page.type)
  const style = {
    ...vars,
    // The accent marks one thing per page, in the readable step of the brand.
    '--cp-mark': vars['--cp-link'],
    borderTop: '3px solid var(--cp-rule)',
    '--cp-border-strong': `color-mix(in srgb, ${vars['--cp-text']} 28%, ${vars['--cp-bg']})`,
    backgroundColor: 'var(--cp-bg)', color: 'var(--cp-text)', colorScheme: page.surface,
  } as CSSProperties

  // In the samples they show what could be there. In a page of one's own nothing looks like a link without being one.
  const does = (what: string): string | undefined => (data.own ? undefined : what)
  const modelRows: Row[] = projects.map((p) => ({ id: p.id, name: p.name, meta: p.discipline, rev: last(p)?.label, date: last(p) ? fmtDate(last(p).date) : undefined, action: does(tx('Open')) }))
  const certRows: Row[] = certificates.map((c) => ({ id: c.id, name: c.file, meta: c.profile, rev: c.id, date: fmtDate(c.issuedAt), action: does(tx('Check')) }))
  const docRows: Row[] = projects.flatMap((p) => p.versions.slice(-2).reverse().map((v) => ({ id: `${p.id}-${v.label}`, name: tx('Quality report'), meta: p.name, rev: v.label, date: fmtDate(v.date), action: does(tx('Read')) })))

  const issues = useIssues(), all = useProjects(), open = openPoints ?? (data.own ? countedIn((issues ?? []).filter((i) => isOpen(i) && shown.some((p) => p.id === i.projectId)), all).ours.length : undefined)
  const changes = changeFeed(projects).filter((c) => !data.own || c.kind !== 'fixed')
  const blocks = storyOrder(data.own ? page.blocks.filter((b) => b !== 'documents') : page.blocks)
  const title = (b: BlockId): string => ({ verdict: tx('Where we are'), changes: tx('What has changed'), scene: tx('The model'), asks: tx('What we need from you'), milestones: tx('Key dates'), models: tx('Models'), certificates: tx('Certificates'), delivery: tx('State of the delivery'), documents: tx('Documents'), contact: tx('Questions') })[b]

  const body = (b: BlockId): ReactNode => {
    switch (b) {
      case 'models': return modelRows.length ? <Register rows={modelRows} narrow={narrow} /> : <None>{tx('No models shared yet.')}</None>
      case 'certificates': return certRows.length ? <Register rows={certRows} narrow={narrow} /> : <None>{tx('No certificates issued yet.')}</None>
      case 'documents': return docRows.length ? <Register rows={docRows} narrow={narrow} /> : <None>{tx('Nothing to show yet.')}</None>
      case 'scene': return <Scene scene={scene} onOpen={onOpenScene} tx={tx} className="mt-3" />
      case 'milestones': return <Milestones page={page} narrow={narrow} tx={tx} />
      case 'verdict': return page.status === 'none' && !page.statusNote ? <None>{tx('Set where the project stands in the page settings.')}</None> : (
        <div className="mt-3">
          <StatusChip status={page.status} surface={page.surface} tx={tx} big />
          {page.statusNote && <p className="mt-3 max-w-[62ch] text-[length:var(--cp-fs-1)] leading-[1.5] [overflow-wrap:anywhere]">{page.statusNote}</p>}
          <p className="mt-2 text-[length:var(--cp-fs-small)] tabular-nums" style={{ color: 'var(--cp-dim)' }}>{tx('Updated {{date}}', { date: fmtDate(page.statusAt || page.updatedAt) })}</p>
        </div>)
      case 'changes': return changes.length ? (
        <ul className="mt-2">{changes.map((c, i) => <li key={i} className="flex items-baseline gap-4 border-t border-[var(--cp-border)] py-3 text-[length:var(--cp-fs-1)]"><span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{changeText(tx, c)}</span><span className="shrink-0 whitespace-nowrap tabular-nums text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{fmtDate(c.date)}</span></li>)}</ul>
      ) : <None>{tx('Nothing new since the last version.')}</None>
      case 'asks': return page.asks.length ? (
        <ol className="mt-2">{page.asks.map((a, i) => <li key={i} className="border-t border-[var(--cp-border)] py-3 text-[length:var(--cp-fs-1)]"><p className="[overflow-wrap:anywhere]">{a.text}</p><p className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[length:var(--cp-fs-small)]">{a.due && <span className="whitespace-nowrap tabular-nums font-medium">{tx('by {{date}}', { date: fmtDate(a.due) })}</span>}{page.contactEmail && <a href={`mailto:${page.contactEmail}?subject=${encodeURIComponent(a.text)}`} className="font-medium underline underline-offset-2" style={{ color: 'var(--cp-link)' }}>{tx('Reply')}</a>}</p></li>)}</ol>
      ) : <None>{tx('Nothing for now. We will write it here when there is.')}</None>
      case 'delivery': return projects.length ? (
        <ul className="mt-2">{projects.map((p) => { const v = last(p); if (!v) return null; return (
          <li key={p.id} className="border-t border-[var(--cp-border)] py-3 text-[length:var(--cp-fs-1)]">
            <p className="font-medium [overflow-wrap:anywhere]">{p.name}</p>
            <p className="mt-0.5" style={{ color: 'var(--cp-dim)' }}>{data.own ? `${v.label}.` : v.issues === 0 ? tx('{{version}} has no open points.', { version: v.label }) : tx('{{version}}: {{fixed}} points solved, {{open}} still open.', { version: v.label, fixed: v.fixedIssues, open: v.issues })} {tx('Quality {{score}} of 100.', { score: v.score })}{(() => { const prev = p.versions[p.versions.length - 2]; const d = prev ? v.score - prev.score : 0; return d ? ` ${tx('{{delta}} on {{version}}.', { delta: d > 0 ? `+${d}` : `${d}`, version: prev!.label })}` : '' })()}</p>
            <Bar value={v.score} label={tx('Quality {{score}} of 100.', { score: v.score })} />
          </li>) })}</ul>
      ) : <None>{tx('Nothing to show yet.')}</None>
      case 'contact': return (
        <p className="mt-2 text-[length:var(--cp-fs-1)]">{page.contactName || tx('Your project team')}<br />{page.contactEmail
          ? <a href={`mailto:${page.contactEmail}`} className="underline underline-offset-2 [overflow-wrap:anywhere]" style={{ color: 'var(--cp-link)' }}>{page.contactEmail}</a>
          : <span style={{ color: 'var(--cp-dim)' }}>{onEdit ? tx('Add a contact email in the page settings.') : ''}</span>}</p>
      )
    }
  }
  const block = (b: BlockId, className = '') => (!onEdit && ((b === 'asks' && !page.asks.length) || (b === 'milestones' && !page.milestones.length) || (b === 'verdict' && page.status === 'none' && !page.statusNote) || (data.own && ((b === 'scene' && !scene) || (b === 'certificates' && !certRows.length))))) ? null : <section key={b} className={className} data-testid={`cp-block-${b}`}><H>{title(b)}</H>{body(b)}</section>
  const newest = projects.map(last).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date))[0]
  const project = projects.length === 1 ? projects[0] : undefined
  const heading = (cls: string, ph: string) => <Text as="h1" field="welcomeTitle" value={page.welcomeTitle} placeholder={ph} onEdit={onEdit} className={`font-semibold text-balance [overflow-wrap:anywhere] ${cls}`} />
  const welcome = (cls = '') => <Text field="welcome" value={page.welcome} placeholder={tx('Write a couple of lines to your client')} onEdit={onEdit} className={`max-w-[62ch] leading-[1.5] whitespace-pre-line ${cls}`} />
  const foot = <footer className={`flex flex-wrap gap-x-6 gap-y-1 text-[length:var(--cp-fs-small)] ${narrow ? 'px-5 py-6' : 'px-12 py-8'}`} style={{ color: 'var(--cp-dim)' }}><span className="flex-1">{tx('Updated {{date}}', { date: fmtDate(page.updatedAt) })}</span><span>{tx('Quality checks by IFC Viewer Online')}</span></footer>
  const root = (children: ReactNode) => <div style={style} className="cp-root min-h-full w-full flex flex-col" data-testid="client-page" data-template={page.template} data-type={page.type} data-palette={page.palette} lang={wsLocale()}><style>{css}</style>{children}</div>
  const pattern = { backgroundImage: patternUrl(page.pattern, vars['--cp-text']) }

  switch (page.template) {
    // A letter with its enclosures: who and what on the left, the goods on the right.
    case 'handover': return root(<>
      <div className={`flex-1 ${narrow ? '' : 'grid grid-cols-[320px_minmax(0,1fr)]'}`}>
        <aside className={narrow ? 'px-5 pt-6 pb-6' : 'px-12 py-12 border-r border-[var(--cp-border)]'} style={{ ...pattern, backgroundColor: 'var(--cp-card)' }}>
          <Mark page={page} owner={owner} />
          <dl className={`text-[length:var(--cp-fs-1)] ${narrow ? 'mt-5 grid grid-cols-2 gap-4' : 'mt-14 space-y-5'}`}>
            {([project ? [tx('Project'), project.name] : [tx('Models'), tx('{{count}} models', { count: projects.length })], [tx('Version'), newest?.label], [tx('Delivered'), newest && fmtDate(newest.date, 'long')]] as const).map(([k, v]) => v && <div key={k} className="min-w-0"><dt style={{ color: 'var(--cp-dim)' }} className="text-[length:var(--cp-fs-small)]">{k}</dt><dd className="mt-0.5 font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}
          </dl>
          {page.blocks.includes('contact') && !narrow && <div className="mt-14">{block('contact')}</div>}
        </aside>
        <main className={narrow ? 'px-5 py-8' : 'px-14 py-12 max-w-[860px]'}>
          {heading(narrow ? 'text-[length:var(--cp-fs-3)] leading-tight' : 'text-[length:var(--cp-fs-4)] leading-[1.1]', newest ? tx('Version {{version}} is ready', { version: newest.label }) : tx('Your delivery is ready'))}
          {welcome('mt-4 text-[length:var(--cp-fs-1)]')}
          <Hero page={page} scene={page.blocks.includes('scene') ? undefined : scene} className="mt-8" />
          <div className={narrow ? 'mt-9 space-y-9' : 'mt-12 space-y-12'}>{blocks.filter((b) => narrow || b !== 'contact').map((b) => block(b))}</div>
        </main>
      </div>{foot}</>)

    // Where we are first: the line of dates runs the full width, above everything.
    case 'progress': {
      const lead: BlockId[] = blocks.filter((b) => b === 'verdict' || b === 'changes')
      const rest = blocks.filter((b) => b !== 'milestones' && b !== 'asks' && !lead.includes(b))
      const asks = page.blocks.includes('asks') && (!!onEdit || page.asks.length > 0)
      // With nothing to say on the left, what changed does not leave half a page empty.
      const left = asks || (lead.includes('verdict') && (!!onEdit || page.status !== 'none' || !!page.statusNote))
      return root(<>
        <header className={narrow ? 'px-5 pt-6' : 'px-12 pt-10'}><div className="flex items-center justify-between gap-6"><Mark page={page} owner={owner} />{project && !narrow && <span className="text-[length:var(--cp-fs-1)] text-right" style={{ color: 'var(--cp-dim)' }}>{project.name}</span>}</div></header>
        <main className={`flex-1 ${narrow ? 'px-5 py-8' : 'px-12 py-12'}`}>
          {heading(narrow ? 'text-[length:var(--cp-fs-3)] leading-tight' : 'text-[length:var(--cp-fs-4)] leading-[1.08] max-w-[20ch]', tx('Where your project stands'))}
          {(page.welcome || onEdit) && welcome(`${narrow ? 'mt-4' : 'mt-5'} text-[length:var(--cp-fs-2)] leading-[1.4]`)}
          <Hero page={page} scene={page.blocks.includes('scene') ? undefined : scene} className={narrow ? 'mt-7' : 'mt-10'} />
          <Figures open={open} one={shown.length === 1 && projects.length > 1} projects={projects} page={page} tx={tx} narrow={narrow} className={narrow ? 'mt-7' : 'mt-10'} />
          {/* The story first: verdict and what we need on the left, what changed on the right (one column on a phone, in that order). */}
          {(lead.length > 0 || asks) && <div className={narrow ? 'mt-8 space-y-9' : left ? 'mt-12 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1.35fr)] gap-x-14 gap-y-10' : 'mt-12 max-w-[860px]'}>
            {narrow || !left ? <>{lead.map((b) => block(b))}{asks && block('asks', 'border-t-2 border-[var(--cp-mark)] pt-4')}</>
              : <><div className="space-y-10 min-w-0">{lead.includes('verdict') && block('verdict')}{asks && block('asks', 'border-t-2 border-[var(--cp-mark)] pt-4')}</div><div className="min-w-0">{lead.includes('changes') && block('changes')}</div></>}
          </div>}
          {page.blocks.includes('milestones') && (!!onEdit || page.milestones.length > 0) && <section data-testid="cp-block-milestones" aria-label={title('milestones')} className={narrow ? 'mt-8' : 'mt-12'}><Milestones page={page} narrow={narrow} tx={tx} /></section>}
          {rest.length > 0 && <div className={narrow ? 'mt-9 space-y-9' : 'mt-14 space-y-10 max-w-[860px]'}>{rest.map((b) => block(b))}</div>}
        </main>{foot}</>)
    }

    // The design fills the screen; words come after looking.
    case 'presentation': {
      const rest = blocks.filter((b) => b !== 'scene')
      const views = scene?.views ?? []
      return root(<>
        <header className="relative overflow-hidden">
          {scene ? <ViewThumb view={views[0]} className={narrow ? '!aspect-[4/5]' : '!aspect-[16/8.2]'} /> : <div className={narrow ? 'aspect-[4/5]' : 'aspect-[16/8.2]'} style={{ ...pattern, backgroundColor: 'var(--cp-card)' }} />}
          <span className={`absolute ${narrow ? 'left-5 top-5' : 'left-12 top-10'} rounded-[6px] px-3 py-2`} style={{ background: 'var(--cp-bg)' }}><Mark page={page} owner={owner} size={30} /></span>
        </header>
        <main className={`flex-1 ${narrow ? 'px-5 py-8' : 'px-12 pb-14'}`}>
          <div className={narrow ? '' : 'relative -mt-[92px] w-[min(760px,78%)] pr-12 pt-9 rounded-tr-[10px]'} style={{ background: 'var(--cp-bg)' }}>
            {heading(narrow ? 'text-[length:var(--cp-fs-3)] leading-[1.08]' : 'text-[length:var(--cp-fs-5)] leading-[1.02]', project?.name ?? tx('A first look at your project'))}
            {welcome(narrow ? 'mt-4 text-[length:var(--cp-fs-1)]' : 'mt-5 text-[length:var(--cp-fs-2)]')}
            {page.blocks.includes('scene') && scene && onOpenScene && <button type="button" onClick={() => onOpenScene?.(scene.id)} className="mt-6 h-[48px] px-5 rounded-[8px] text-[length:var(--cp-fs-1)] font-medium" style={{ background: 'var(--cp-brand)', color: 'var(--cp-on-brand)' }}>{tx('Explore in 3D')}</button>}
            {!scene && onEdit && <p className="mt-4 text-[length:var(--cp-fs-1)]" style={{ color: 'var(--cp-dim)' }}>{tx('Choose a scene with saved views to show the model here.')}</p>}
          </div>
          {page.blocks.includes('scene') && views.length > 1 && (
            <div data-testid="cp-block-scene" className={narrow ? 'mt-9 space-y-6' : 'mt-16 grid grid-cols-12 gap-x-6 gap-y-10'}>
              {views.slice(1, 5).map((v, i) => <figure key={v.id} className={narrow ? '' : ['col-span-7', 'col-span-5 self-end', 'col-span-5', 'col-span-7'][i]}><ViewThumb view={v} className="rounded-[4px]" /><figcaption className="mt-2 text-[length:var(--cp-fs-1)]"><span className="font-medium">{v.name}</span>{v.note && <span style={{ color: 'var(--cp-dim)' }}> {v.note}</span>}</figcaption></figure>)}
            </div>
          )}
          {rest.length > 0 && <div className={narrow ? 'mt-10 space-y-9' : 'mt-16 grid grid-cols-2 gap-x-14 gap-y-10'}>{rest.map((b) => block(b, !narrow && b !== 'contact' ? 'col-span-2' : ''))}</div>}
        </main>{foot}</>)
    }

    // A drawing sheet: frame, content, and the title block where everyone in the trade looks for it.
    case 'dossier': {
      const rest = blocks.filter((b) => b !== 'contact' && b !== 'scene')
      const cell = 'border-[var(--cp-border-strong)] px-3 py-2 min-w-0'
      return root(
        <div className={`flex-1 ${narrow ? 'p-2.5' : 'p-6'}`}>
          <div className="min-h-full flex flex-col border border-[var(--cp-text)] bg-[var(--cp-card)]">
            <div className={`flex-1 ${narrow ? 'p-4' : 'p-10 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-12 content-start'}`} style={pattern}>
              <div className="min-w-0">
                {heading(narrow ? 'text-[length:var(--cp-fs-2)] leading-tight' : 'text-[length:var(--cp-fs-3)] leading-[1.15]', project?.name ?? tx('Project record'))}
                {welcome('mt-3 text-[length:var(--cp-fs-1)]')}
                {page.blocks.includes('scene') && (scene || onEdit || !data.own) && <div data-testid="cp-block-scene"><Scene scene={scene} onOpen={onOpenScene} tx={tx} className="mt-8" strip={!narrow} /></div>}
              </div>
              <div className={`min-w-0 space-y-9 ${narrow ? 'mt-8' : ''}`}>{rest.map((b) => block(b))}</div>
            </div>
            <dl className={`border-t border-[var(--cp-text)] text-[length:var(--cp-fs-small)] ${narrow ? 'grid grid-cols-2' : 'ml-auto grid w-[620px] grid-cols-[1.6fr_1fr_1fr] border-l'}`}>
              <div className={`${cell} ${narrow ? 'col-span-2 border-b' : 'row-span-2 border-r'} flex items-center`}><dt className="sr-only">{tx('Author')}</dt><dd><Mark page={page} owner={owner} size={32} /></dd></div>
              {([project ? [tx('Project'), project.name] : [tx('Models'), tx('{{count}} models', { count: projects.length })], [tx('Version'), newest?.label ?? '—'], [tx('Date'), fmtDate(newest?.date ?? page.updatedAt)], [tx('Contact'), page.contactName || page.contactEmail || '—']] as const).map(([k, v], i) => <div key={k} className={`${cell} ${i % 2 === 0 ? 'border-r' : ''} ${i < 2 ? 'border-b' : ''}`}><dt className="text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{k}</dt><dd className="font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}
            </dl>
          </div>
          <p className="pt-2 text-right text-[length:var(--cp-fs-small)]" style={{ color: 'var(--cp-dim)' }}>{tx('Quality checks by IFC Viewer Online')}</p>
        </div>)
    }

    // One column, big targets: the client who opens it on the phone, on site.
    default: return root(<>
      <main className={`flex-1 w-full mx-auto max-w-[680px] ${narrow ? 'px-5 py-8' : 'px-8 py-16'}`}>
        <Mark page={page} owner={owner} />
        {heading(narrow ? 'mt-8 text-[length:var(--cp-fs-3)] leading-tight' : 'mt-12 text-[length:var(--cp-fs-4)] leading-[1.12]', tx('Everything about your project'))}
        {welcome('mt-3 text-[length:var(--cp-fs-1)]')}
        <div className="mt-10 space-y-10">{blocks.map((b) => block(b))}</div>
      </main>{foot}</>)
  }
}
