// ─── Client pages: the builder ────────────────────────────────────────────────
// Branded pages a studio's clients land on (features P3 client link / T4
// client portal): several pages, each with a logo, brand colours checked for
// contrast (one colour, its OKLCH scale), a status, a layout made for a moment of the job, text written on the page
// itself, the blocks to show and a slug. Stored in this browser only (lib/client-pages/config) until the paid
// backend is live; nothing is uploaded. /workspace/pages/view/<slug> renders a
// saved page on its own, full screen, as the client would see it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, Monitor, Plus, Smartphone, Trash2, Upload, X } from 'lucide-react'
import type { SectionProps } from '../registry'
import { Banner, Danger, Empty, Field, Head, Primary, Quiet, Toggle, inputClass, notifyNav } from '../ui'
import { useTx, type Tx } from '../i18n'
import { useRoundOn } from './round/on'
import { showsSamples } from '../sample-data'
import ClientPageView, { pageData, pageScene, statusLabel } from './ClientPageView'
import PublishPage, { PublishedElsewhere, usePublished } from './company/PublishPage'
import { useC } from './company/strings'
import { usePaidLive } from '../../../hooks/usePaidQuery'
import { clientPagesOpen } from '../../../lib/client-pages/publish'
import { useScenes } from '../studio/useScenes'
import type { FileScene } from '../../../lib/workspace/cde/file-scenes'
import { brandFor, loadOwns } from '../../../lib/brand/own'
import { loadProjects } from '../../../lib/workspace/projects/store'
import { loadCompanyBrand } from '../../../lib/brand/company-brand'
import { localDay } from '../../../lib/workspace/work/model'
import {
  BLOCK_IDS, MAX_PAGES, MAX_STATUS_NOTE, PAGES_EVENT, PATTERN_IDS, STATUS_IDS, TEMPLATE_BLOCKS, brandScale, TEMPLATE_IDS, checkContrast, findBySlug, isLogoDataUrl, loadPages, logoProblem, moveBlock,
  PALETTES, PALETTE_IDS, TYPE_DIRECTIONS, TYPE_IDS, surfaceFor, MAX_HERO_BYTES, MAX_HERO_CAPTION, newPage, normalizeHex, previewPath, savePages, slugFromPreviewPath, slugProblem, slugify, toggleBlock,
  type BlockId, type ClientPage, type ContrastCheck, type PaletteId, type TypeId, type PatternId, type ProjectStatus, type TemplateId,
} from '../../../lib/client-pages/config'

/** A preview is a picture of a page: its links and buttons are out of reach, for the keyboard too. */
const STILL = { inert: '', 'aria-hidden': true } as Record<string, unknown>

const blockLabel = (tx: Tx, b: BlockId) => ({
  verdict: tx('Where we are'), changes: tx('What has changed'), scene: tx('The model'), asks: tx('What we need from you'), milestones: tx('Key dates'), models: tx('Models'), certificates: tx('Certificates'), delivery: tx('State of the delivery'), documents: tx('Documents'), contact: tx('Contact'),
})[b]

const patternLabel = (tx: Tx, p: PatternId) => ({
  none: tx('None'), grid: tx('Grid'), blueprint: tx('Blueprint'),
})[p]

const typeLabel = (tx: Tx, t: TypeId) => `${({ precise: tx('Precise'), editorial: tx('Editorial'), technical: tx('Technical') })[t]} · ${TYPE_DIRECTIONS[t].label}`

const pairLabel = (tx: Tx, c: ContrastCheck) => ({
  'brand-on-page': tx('Brand colour on the page'), 'button-on-page': tx('Buttons on the page'), 'text-on-button': tx('Text on buttons'), 'link-on-page': tx('Links on the page'),
})[c.pair]

function usePages() {
  const [pages, setPages] = useState<ClientPage[]>(() => loadPages())
  useEffect(() => {
    const on = () => setPages(loadPages())
    addEventListener(PAGES_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(PAGES_EVENT, on); removeEventListener('storage', on) }
  }, [])
  return pages
}

/** The saved page on its own, full screen, as the client lands on it. */
function PublicPreview({ slug, data, scenes, onOpenScene }: { slug: string; data: SectionProps['data']; scenes: FileScene[]; onOpenScene?: (id: string) => void }) {
  const tx = useTx()
  const pages = usePages()
  const page = findBySlug(pages, slug)
  const [narrow, setNarrow] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 639px)').matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const mq = matchMedia('(max-width: 639px)'), on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on)
  }, [])
  const back = () => { history.pushState(null, '', '/workspace/pages'); dispatchEvent(new PopStateEvent('popstate')) }
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-[var(--bg)] [[data-locked-preview]_&]:static [[data-locked-preview]_&]:z-auto" data-testid="client-page-public">
      <div className="sticky top-0 z-10 flex items-center gap-3 px-3 h-9 text-[12px] bg-[var(--surface)] border-b border-[var(--border)] text-[var(--text-dim)]">
        <span className="flex-1 truncate">{tx('Preview of {{path}} — kept in this browser until client pages go live', { path: previewPath(slug) })}</span>
        <button type="button" onClick={back} className="text-[var(--accent-text)] hover:underline">{tx('Back to the builder')}</button>
      </div>
      {page ? <div className="min-h-[calc(100dvh-36px)] grid"><ClientPageView page={page} data={data} scenes={scenes} owner={data.account.org} narrow={narrow} onOpenScene={onOpenScene} /></div>
        : <div className="p-8 max-w-[560px] mx-auto"><Empty title={tx('No page at this address')} body={tx('Check the slug, or create the page in the builder first.')} action={<Primary onClick={back}>{tx('Back to the builder')}</Primary>} /></div>}
    </div>
  )
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <Field label={label}>
      <div className="flex gap-2">
        <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-[38px] sm:h-[34px] w-11 shrink-0 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface-2)] p-1 cursor-pointer" />
        <input className={`${inputClass} font-mono`} value={draft} spellCheck={false} aria-label={`${label} (hex)`}
          onChange={(e) => { setDraft(e.target.value); const h = normalizeHex(e.target.value); if (h) onChange(h) }}
          onBlur={() => setDraft(value)} />
      </div>
    </Field>
  )
}

/** A page drawn at its real width and scaled to the room there is, so nothing is cut off. */
function Fitted({ width, height, children, testId, label }: { width: number; height?: number; children: React.ReactNode; testId?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [width])
  return (
    <div ref={box} className={`relative w-full ${height ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden h-full'}`} style={height ? { height: height * scale } : undefined} data-testid={testId} aria-label={label}>
      <div style={{ width, zoom: scale, minHeight: height ?? `${100 / scale}%` }} className="grid">{children}</div>
    </div>
  )
}

/** The page a template starts as, with this company's brand and its real projects. `example`: with dates and sentences to see what they look like. Nobody has said them, so the page that is made starts without them: a client would believe them. */
export function fromTemplate(tx: Tx, t: TemplateId, pages: ClientPage[], projectId: string, projectName: string | undefined, example = false): ClientPage {
  const brand = brandFor(loadCompanyBrand(), loadOwns(), loadProjects().find((p) => p.id === projectId) ?? { id: projectId }).brand
  const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localDay(d) }
  return {
    ...newPage(projectName ?? templateText(tx, t).name, pages), template: t, projectId, blocks: [...TEMPLATE_BLOCKS[t]], pattern: t === 'dossier' ? 'grid' : 'none',
    ...(brand?.accent && normalizeHex(brand.accent) ? { brand: normalizeHex(brand.accent)! } : {}), ...(brand?.logo && isLogoDataUrl(brand.logo) ? { logo: brand.logo } : {}), ...(brand?.type ? { type: brand.type } : {}), ...(brand?.palette ? { palette: brand.palette, surface: surfaceFor(brand.palette) } : {}),
    ...(example && t === 'progress' ? {
      milestones: [{ name: tx('Design agreed'), date: day(-40), done: true }, { name: tx('Models coordinated'), date: day(-12), done: true }, { name: tx('Client review'), date: day(5), done: false }, { name: tx('Final delivery'), date: day(30), done: false }],
      asks: [{ text: tx('Approve the plans of the ground floor'), due: day(5) }],
      status: 'on-track' as const, statusNote: tx('We are on schedule. The coordinated models are ready and the ground floor plans wait for your approval.'),
    } : {}),
  }
}

const templateText = (tx: Tx, t: TemplateId): { name: string; when: string } => ({
  handover: { name: tx('Delivery'), when: tx('When a version is ready and they have to receive it.') },
  progress: { name: tx('Progress'), when: tx('During the job: dates, and what you need from them.') },
  presentation: { name: tx('Presentation'), when: tx('To show a design. The model comes first.') },
  dossier: { name: tx('Technical record'), when: tx('For technical clients: a sheet with its title block.') },
  simple: { name: tx('Just the links'), when: tx('Small jobs, and clients who open it on site.') },
})[t]

function Gallery({ pages, data, scenes, project, onPick, onClose }: { project?: string; pages: ClientPage[]; data: SectionProps['data']; scenes: FileScene[]; onPick: (p: ClientPage) => void; onClose?: () => void }) {
  const tx = useTx(), round = useRoundOn()
  // Next to what is theirs, nothing invented: only the demo shows what dates and sentences look like.
  const example = !round || showsSamples(data)
  const [projectId, setProjectId] = useState(data.projects.some((p) => p.id === project) ? project! : data.projects[0]?.id ?? '')
  const drafts = useMemo(() => TEMPLATE_IDS.map((t) => fromTemplate(tx, t, pages, projectId, data.projects.find((p) => p.id === projectId)?.name, example)), [tx, pages, projectId, data.projects, example])
  return (
    <div data-testid="cp-gallery">
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Field label={tx('Project shown')} className="w-full sm:w-[280px]">
          <select className={inputClass} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="">{tx('All projects')}</option>
          </select>
        </Field>
        {!example && <span className="flex-1" />}{example && <p className="flex-1 min-w-[220px] pb-1.5 text-[13px] text-[var(--text-dim)]">{tx('These are your own data and your brand. The dates and sentences of “Progress” are an example: yours starts without them.')}</p>}
        {onClose && <Quiet onClick={onClose}>{tx('Cancel')}</Quiet>}
      </div>
      <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-6">
        {drafts.map((p, i) => (
          <li key={p.template} className={`group relative min-w-0 ${i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
            <div {...STILL} className="overflow-hidden rounded-[8px] ring-1 ring-[var(--border)] group-hover:ring-2 group-hover:ring-[var(--accent)] pointer-events-none"><Fitted width={1200} height={i < 2 ? 760 : 900}><ClientPageView page={p} data={data} scenes={scenes} owner={data.account.org} /></Fitted></div>
            <button type="button" onClick={() => onPick(fromTemplate(tx, p.template, pages, projectId, data.projects.find((x) => x.id === projectId)?.name))} className="block w-full text-left after:absolute after:inset-0 after:rounded-[10px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-[var(--accent)]">
              <span className="mt-2.5 block text-[14.5px] font-medium">{templateText(tx, p.template).name}</span>
              <span className="block text-[13px] text-[var(--text-dim)]">{templateText(tx, p.template).when}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Group({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-[var(--border)]">
      <summary className="list-none cursor-pointer flex items-center h-[46px] text-[14px] font-medium rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><span className="flex-1">{title}</span><ChevronDown aria-hidden size={16} className="text-[var(--text-dim)] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" /></summary>
      <div className="pb-5 space-y-3">{children}</div>
    </details>
  )
}

const iconBtn = 'shrink-0 w-[38px] h-[38px] sm:w-[28px] sm:h-[28px] grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

function Editor({ page, pages, data, scenes, onChange, onDelete, onOpenScene }: { page: ClientPage; pages: ClientPage[]; data: SectionProps['data']; scenes: FileScene[]; onChange: (p: ClientPage) => void; onDelete: () => void; onOpenScene: (id: string) => void }) {
  const tx = useTx(), round = useRoundOn()
  const [logoError, setLogoError] = useState('')
  const [heroError, setHeroError] = useState('')
  const heroFile = useRef<HTMLInputElement>(null)
  const [slugDraft, setSlugDraft] = useState(page.slug)
  const [width, setWidth] = useState<'desktop' | 'phone'>('desktop')
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => setSlugDraft(page.slug), [page.id, page.slug])

  const set = <K extends keyof ClientPage>(k: K, v: ClientPage[K]) => onChange({ ...page, [k]: v })
  const checks = useMemo(() => checkContrast(page), [page])
  const failing = checks.filter((c) => c.level !== 'ok')
  const slugIssue = slugProblem(slugDraft, pages, page.id)
  const slugText = slugIssue && ({
    empty: tx('Give the page an address.'), format: tx('Use lowercase letters, numbers and single hyphens.'),
    taken: tx('Another page already uses this address.'), reserved: tx('This word is reserved. Pick another.'),
  })[slugIssue]

  const onHero = (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > MAX_HERO_BYTES) { setHeroError(tx('Use a JPG, PNG or WebP image of 1 MB or less.')); return }
    setHeroError('')
    const r = new FileReader()
    r.onload = () => { if (typeof r.result === 'string') set('hero', r.result) }
    r.readAsDataURL(f)
  }
  const onLogo = (f: File | undefined) => {
    if (!f) return
    const problem = logoProblem(f.type, f.size)
    if (problem) { setLogoError(problem === 'type' ? tx('Use a PNG, JPG, SVG, WebP or GIF image.') : tx('The logo must be 256 KB or smaller.')); return }
    setLogoError('')
    const r = new FileReader()
    r.onload = () => { if (typeof r.result === 'string') set('logo', r.result) }
    r.readAsDataURL(f)
  }
  /** Changing the layout keeps the words and brings the blocks that layout is made for. */
  const setTemplate = (t: TemplateId) => onChange({ ...page, template: t, blocks: [...TEMPLATE_BLOCKS[t]] })

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="min-w-0 max-lg:order-2 border-t border-[var(--border)]">
        <Group title={tx('Layout')} open>
          <div role="radiogroup" aria-label={tx('Layout')} className="grid grid-cols-2 gap-2">
            {TEMPLATE_IDS.map((t) => (
              <div key={t} className="relative min-w-0">
                <div {...STILL} className={`overflow-hidden rounded-[6px] pointer-events-none ring-1 ${page.template === t ? '!ring-2 ring-[var(--accent)]' : 'ring-[var(--border)]'}`}><Fitted width={1200} height={760}><ClientPageView page={{ ...page, template: t, blocks: TEMPLATE_BLOCKS[t] }} data={data} scenes={scenes} owner={data.account.org} /></Fitted></div>
                <button type="button" role="radio" aria-checked={page.template === t} onClick={() => setTemplate(t)} className="block w-full text-left after:absolute after:inset-0 after:rounded-[7px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-[var(--accent)]">
                <span className={`block mt-1 text-[12.5px] ${page.template === t ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{templateText(tx, t).name}</span>
              </button>
              </div>
            ))}
          </div>
        </Group>
        <Group title={tx('What it shows')} open>
          <ul className="-my-1">
            {[...page.blocks, ...BLOCK_IDS.filter((b) => !page.blocks.includes(b))].filter((b) => !data.own || b !== 'documents').map((b) => {
              const on = page.blocks.includes(b), i = page.blocks.indexOf(b)
              return (
                <li key={b} className="py-1 text-[13.5px]">
                  <div className="flex items-center gap-2 min-h-[32px]">
                    <Toggle checked={on} onChange={() => set('blocks', toggleBlock(page.blocks, b))} label={blockLabel(tx, b)} />
                    <span className={`flex-1 min-w-0 pl-1 ${on ? '' : 'text-[var(--text-dim)]'}`}>{blockLabel(tx, b)}</span>
                    {on && <><button type="button" aria-label={tx('Move up')} disabled={i === 0} onClick={() => set('blocks', moveBlock(page.blocks, b, -1))} className={iconBtn}><ArrowUp size={14} aria-hidden /></button>
                      <button type="button" aria-label={tx('Move down')} disabled={i === page.blocks.length - 1} onClick={() => set('blocks', moveBlock(page.blocks, b, 1))} className={iconBtn}><ArrowDown size={14} aria-hidden /></button></>}
                  </div>
                  {on && b === 'scene' && <select aria-label={tx('Scene shown')} className={`${inputClass} mt-1 mb-2`} value={page.sceneId} onChange={(e) => set('sceneId', e.target.value)}><option value="">{tx('Latest of the project')}</option>{scenes.filter((s) => s.views?.length).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
                  {on && b === 'milestones' && (
                    <div className="mt-1 mb-2 space-y-1.5">
                      {page.milestones.map((m, k) => { const put = (p: Partial<typeof m>) => set('milestones', page.milestones.map((x, j) => (j === k ? { ...x, ...p } : x))); return (
                        <div key={k} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
                          <input type="checkbox" checked={m.done} onChange={(e) => put({ done: e.target.checked })} aria-label={tx('{{name}} is done', { name: m.name })} className="w-4 h-4 accent-[var(--accent)]" />
                          <input defaultValue={m.name} onBlur={(e) => { if (e.target.value.trim()) put({ name: e.target.value.trim() }) }} aria-label={tx('Name')} maxLength={80} className={inputClass} />
                          <button type="button" aria-label={tx('Remove')} onClick={() => set('milestones', page.milestones.filter((_, j) => j !== k))} className={iconBtn}><X size={14} aria-hidden /></button>
                          <input type="date" value={m.date} onChange={(e) => put({ date: e.target.value })} aria-label={tx('Date')} className={`${inputClass} col-start-2`} />
                        </div>) })}
                      <Quiet disabled={page.milestones.length >= 8} onClick={() => set('milestones', [...page.milestones, { name: tx('New date'), date: '', done: false }])}>{tx('Add a date')}</Quiet>
                    </div>
                  )}
                  {on && b === 'asks' && (
                    <div className="mt-1 mb-2 space-y-1.5">
                      {page.asks.map((a, k) => { const put = (p: Partial<typeof a>) => set('asks', page.asks.map((x, j) => (j === k ? { ...x, ...p } : x))); return (
                        <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
                          <input defaultValue={a.text} onBlur={(e) => { if (e.target.value.trim()) put({ text: e.target.value.trim() }) }} aria-label={tx('What we need from you')} maxLength={160} className={inputClass} />
                          <button type="button" aria-label={tx('Remove')} onClick={() => set('asks', page.asks.filter((_, j) => j !== k))} className={iconBtn}><X size={14} aria-hidden /></button>
                          <input type="date" value={a.due} onChange={(e) => put({ due: e.target.value })} aria-label={tx('Due date')} className={inputClass} />
                        </div>) })}
                      <Quiet disabled={page.asks.length >= 8} onClick={() => set('asks', [...page.asks, { text: tx('Something to decide'), due: '' }])}>{tx('Add a request')}</Quiet>
                    </div>
                  )}
                  {on && b === 'contact' && <div className="mt-1 mb-2 space-y-1.5"><input className={inputClass} value={page.contactName} maxLength={80} aria-label={tx('Contact name')} placeholder={tx('Contact name')} onChange={(e) => set('contactName', e.target.value)} /><EmailField value={page.contactEmail} onChange={(v) => set('contactEmail', v)} /></div>}
                </li>
              )
            })}
          </ul>
        </Group>
        <Group title={tx('Main image')}>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 aspect-[16/9] max-h-24 grid place-items-center overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]">{page.hero ? <img src={page.hero} alt="" className="w-full h-full object-cover" /> : <span className="px-2 text-center text-[12.5px] text-[var(--text-dim)]">{tx('Without an image, the page uses the first saved view of the model.')}</span>}</div>
            <input ref={heroFile} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { onHero(e.target.files?.[0]); e.target.value = '' }} data-testid="cp-hero-input" />
            {page.hero ? <Quiet onClick={() => set('hero', '')}>{tx('Remove')}</Quiet> : <Quiet onClick={() => heroFile.current?.click()}><Upload size={14} aria-hidden />{tx('Upload image')}</Quiet>}
          </div>
          {heroError && <p className="text-[12px] text-[var(--danger)]" role="alert">{heroError}</p>}
          <Field label={tx('Image caption')}><input className={inputClass} value={page.heroCaption} maxLength={MAX_HERO_CAPTION} placeholder={tx('Federated model · v4 · 14 Oct 2026')} onChange={(e) => set('heroCaption', e.target.value)} /></Field>
        </Group>
        <Group title={tx('Brand')}>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 h-12 px-2 grid place-items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]">{page.logo ? <img src={page.logo} alt="" className="max-h-9 max-w-full object-contain" /> : <span className="max-w-full truncate text-[12.5px] text-[var(--text-dim)]">{data.account.org}</span>}</div>
            <input ref={file} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif" className="hidden" onChange={(e) => { onLogo(e.target.files?.[0]); e.target.value = '' }} data-testid="cp-logo-input" />
            {page.logo ? <Quiet onClick={() => set('logo', '')}>{tx('Remove')}</Quiet> : <Quiet onClick={() => file.current?.click()}><Upload size={14} aria-hidden />{tx('Logo')}</Quiet>}
          </div>
          {logoError && <p className="text-[12px] text-[var(--danger)]" role="alert">{logoError}</p>}
          <Field label={tx('Typography')}><select className={inputClass} value={page.type} onChange={(e) => set('type', e.target.value as TypeId)} data-testid="cp-type">{TYPE_IDS.map((t) => <option key={t} value={t}>{typeLabel(tx, t)}</option>)}</select></Field>
          <Field label={tx('Palette')}><select className={inputClass} value={page.palette} onChange={(e) => { const v = e.target.value as PaletteId; onChange({ ...page, palette: v, surface: surfaceFor(v) }) }} data-testid="cp-palette">{PALETTE_IDS.map((id) => <option key={id} value={id}>{PALETTES[id].label}</option>)}</select></Field>
          <ColourField label={tx('Brand colour')} value={page.brand || PALETTES[page.palette].accent} onChange={(v) => set('brand', v)} />
          {page.brand ? <button type="button" className="self-start text-[12.5px] underline underline-offset-2 text-[var(--text-dim)] hover:text-[var(--text)]" onClick={() => set('brand', '')}>{tx('Use the palette colour')}</button> : null}
          {page.brand ? <div aria-hidden className="flex h-3 overflow-hidden rounded-[4px] ring-1 ring-[var(--border)]" data-testid="cp-scale">{brandScale(page.brand).map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</div> : null}
          {(() => { const link = checks.find((c) => c.pair === 'link-on-page'); return link && link.step !== 9 ? <p className="text-[12.5px] text-[var(--text-dim)]" role="status">{tx('The brand colour is too light to read on this page, so links and buttons use a darker step of it (step {{step}}).', { step: link.step || '—' })}</p> : null })()}
          <Field label={tx('Background pattern')}><select className={inputClass} value={page.pattern} onChange={(e) => set('pattern', e.target.value as PatternId)}>{PATTERN_IDS.map((p) => <option key={p} value={p}>{patternLabel(tx, p)}</option>)}</select></Field>
          {failing.some((c) => c.pair !== 'brand-on-page') && <div className="text-[12.5px] text-[var(--text-dim)]" role="status"><p className="font-medium text-[var(--text)]">{failing.some((c) => c.level === 'fail') ? tx('Some text would be hard to read') : tx('Readable only at large sizes')}</p><ul data-testid="cp-contrast">{failing.filter((c) => c.pair !== 'brand-on-page').map((c) => <li key={c.pair}>{tx('{{pair}}: contrast {{ratio}}:1 (needs 4.5:1)', { pair: pairLabel(tx, c), ratio: c.ratio })}</li>)}</ul><p>{tx('Links and headings fall back to the page text colour where the brand colour is not readable.')}</p></div>}
        </Group>
        <Group title={tx('Status')} open>
          <div role="radiogroup" aria-label={tx('Status')} className="grid grid-cols-2 gap-1.5">
            {STATUS_IDS.map((st: ProjectStatus) => <button key={st} type="button" role="radio" aria-checked={page.status === st} onClick={() => set('status', st)} className={`h-[38px] sm:h-[32px] px-2 rounded-[6px] text-[13px] border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${page.status === st ? 'border-[var(--accent)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>{statusLabel(tx, st)}</button>)}
          </div>
          <Field label={tx('Note for your client')} hint={tx('Where it stands, why, and the next date. {{n}} characters left.', { n: MAX_STATUS_NOTE - page.statusNote.length })}>
            <textarea className={`${inputClass} min-h-[84px] py-2`} value={page.statusNote} maxLength={MAX_STATUS_NOTE} onChange={(e) => set('statusNote', e.target.value)} data-testid="cp-status-note" />
          </Field>
          <div className="flex items-center justify-between gap-3 text-[12.5px] text-[var(--text-dim)]">
            <span>{page.statusAt ? (round ? tx('The date your client reads: {{date}}', { date: new Date(page.statusAt).toLocaleDateString() }) : tx('Published {{date}}', { date: new Date(page.statusAt).toLocaleDateString() })) : round ? tx('Without a date') : tx('Not published yet')}</span>
            <Quiet onClick={() => set('statusAt', new Date().toISOString())}>{round ? tx('Put today’s date') : tx('Publish update')}</Quiet>
          </div>
        </Group>
        <Group title={tx('Name and address')}>
          <Field label={tx('Name (only you see it)')}><input className={inputClass} value={page.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label={tx('Address')} hint={slugText ? <span className="text-[var(--danger)]">{slugText}</span> : <span className="[overflow-wrap:anywhere]">{previewPath(page.slug)}</span>}>
            <input className={`${inputClass} font-mono`} value={slugDraft} maxLength={48} spellCheck={false} aria-invalid={!!slugIssue}
              onChange={(e) => { const v = e.target.value.toLowerCase(); setSlugDraft(v); if (!slugProblem(v, pages, page.id)) set('slug', v) }}
              onBlur={() => { const v = slugify(slugDraft); if (!slugProblem(v, pages, page.id)) { setSlugDraft(v); set('slug', v) } else setSlugDraft(page.slug) }} />
          </Field>
          <Field label={tx('Project shown')}><select className={inputClass} value={page.projectId} onChange={(e) => set('projectId', e.target.value)}><option value="">{tx('All projects')}</option>{data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Danger onClick={onDelete}><Trash2 size={14} className="mr-1.5" aria-hidden />{tx('Delete page')}</Danger>
        </Group>
      </div>

      <section className="min-w-0 max-lg:order-1 lg:sticky lg:top-[60px] lg:self-start" aria-label={tx('Live preview')}>
        <div className="flex items-center gap-2 mb-2">
          <p className="flex-1 min-w-0 text-[13px] text-[var(--text-dim)]">{tx('Click the heading or the text to write on the page.')}</p>
          <div role="radiogroup" aria-label={tx('Preview width')} className="inline-flex shrink-0 rounded-[8px] border border-[var(--border)] overflow-hidden">
            {(['desktop', 'phone'] as const).map((w) => (
              <button key={w} type="button" role="radio" aria-checked={width === w} onClick={() => setWidth(w)} aria-label={w === 'desktop' ? tx('Desktop') : tx('Phone')} title={w === 'desktop' ? tx('Desktop') : tx('Phone')}
                className={`w-[40px] h-[38px] sm:w-[34px] sm:h-[30px] grid place-items-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)] ${width === w ? 'bg-[var(--chosen,var(--surface-2))] text-[var(--text)]' : 'text-[var(--text-dim)]'}`}>{w === 'desktop' ? <Monitor size={15} aria-hidden /> : <Smartphone size={15} aria-hidden />}</button>
            ))}
          </div>
          <Quiet onClick={() => { history.pushState(null, '', previewPath(page.slug)); dispatchEvent(new PopStateEvent('popstate')) }}><ExternalLink size={14} aria-hidden />{tx('Open page')}</Quiet>
        </div>
        <div className={`mx-auto overflow-hidden border border-[var(--border)] h-[70dvh] lg:h-[calc(100dvh-200px)] min-h-[420px] ${width === 'phone' ? 'max-w-[375px] rounded-[22px]' : 'rounded-[8px]'}`}>
          <Fitted width={width === 'phone' ? 375 : 1200} testId={`cp-preview-${width}`}>
            <ClientPageView page={page} data={data} scenes={scenes} owner={data.account.org} narrow={width === 'phone'} onEdit={(f, v) => set(f, v)} onOpenScene={onOpenScene} />
          </Fitted>
        </div>
      </section>
    </div>
  )
}

/** Keeps what is being typed; only a whole address reaches the page. */
function EmailField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const tx = useTx()
  const [draft, setDraft] = useState(value)
  const ok = !draft || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft)
  return <input type="email" className={inputClass} value={draft} maxLength={120} aria-label={tx('Contact email')} placeholder={tx('Contact email')} aria-invalid={!ok} onChange={(e) => { const v = e.target.value.trim(); setDraft(v); if (!v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) onChange(v) }} />
}

export default function ClientPages({ data: given, actions }: SectionProps) {
  const tx = useTx(), round = useRoundOn(), { t } = useC(), online = usePaidLive() && clientPagesOpen() && !!given.own
  // With an account the page is signed by the company, as the client will read it.
  const net = usePublished(online), data = useMemo(() => (net.company ? { ...given, account: { ...given.account, org: net.company } } : given), [given, net.company])
  const [path, setPath] = useState(() => (typeof location !== 'undefined' ? location.pathname : ''))
  useEffect(() => { const on = () => setPath(location.pathname); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  const viewSlug = slugFromPreviewPath(path)
  const { scenes } = useScenes(showsSamples(data))

  const pages = usePages()
  const [selected, setSelected] = useState<string>(() => pages[0]?.id ?? '')
  // /workspace/pages/new/<project>: "show it to the client" from a scene, a project or the overview.
  const wanted = path.match(/\/workspace\/pages\/new(?:\/([^/]+))?\/?$/)
  const [picking, setPicking] = useState(!!wanted)
  useEffect(() => { if (wanted) setPicking(true) }, [path]) // eslint-disable-line react-hooks/exhaustive-deps
  const [saveFailed, setSaveFailed] = useState(false)
  const [gone, setGone] = useState<ClientPage | null>(null)
  const page = pages.find((p) => p.id === selected) ?? pages[0]

  const commit = useCallback((next: ClientPage[]) => setSaveFailed(!savePages(next)), [])
  const update = (p: ClientPage) => commit(pages.map((o) => (o.id === p.id ? { ...p, updatedAt: new Date().toISOString() } : o)))
  const leaveNew = () => { setPicking(false); if (wanted) { history.replaceState(null, '', location.pathname.replace(/\/new(\/.*)?$/, '') + location.search); setPath(location.pathname) } }
  const create = (p: ClientPage) => { commit([...pages, p]); setSelected(p.id); leaveNew() }
  const remove = (p: ClientPage) => { const next = pages.filter((x) => x.id !== p.id); commit(next); setSelected(next[0]?.id ?? ''); setGone(p) }
  const openScene = (id: string) => { actions.go('scenes'); history.replaceState(null, '', `/workspace/scenes/${id}${location.search}`); notifyNav() }

  if (viewSlug) return <PublicPreview slug={viewSlug} data={data} scenes={scenes} onOpenScene={online ? undefined : openScene} />
  const gallery = picking || pages.length === 0 || !page
  return (
    <div data-testid="ws-client-pages">
      <Head title={tx('Client pages')} sub={online ? (gallery ? t('Choose by what you need to tell your client. Then you publish it and send them the link.') : t('What your client opens. It is saved in this browser as you edit.')) : round ? (gallery ? tx('One page with everything for your client. The link cannot be sent yet: only this browser opens it.') : tx('Saved on this device as you edit. The link cannot be sent yet: only this browser opens it.')) : gallery ? tx('One link where your client finds everything. Choose by what you need to tell them.') : tx('Saved on this device as you edit. Sharing the link opens with the paid plans.')}
        action={gallery ? undefined : <Primary onClick={() => setPicking(true)} disabled={pages.length >= MAX_PAGES}><Plus size={15} aria-hidden />{tx('New page')}</Primary>} />
      {saveFailed && <Banner tone="danger" title={tx('Could not save')}>{tx('This browser refused to store the page. A smaller logo usually helps.')}</Banner>}
      {gone && <div role="status" className="mb-4 flex items-center gap-3 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px]"><span className="flex-1 min-w-0">{tx('“{{name}}” deleted.', { name: gone.name })}</span><Quiet onClick={() => { create(gone); setGone(null) }}>{tx('Undo')}</Quiet></div>}
      {gallery ? <Gallery key={wanted?.[1] ?? ''} project={wanted?.[1]} pages={pages} data={data} scenes={scenes} onPick={create} onClose={pages.length ? leaveNew : undefined} /> : <>
        {pages.length > 1 && (
          <div className="flex flex-wrap gap-1 mb-4" role="tablist" aria-label={tx('Client pages')}>
            {pages.map((p) => <button key={p.id} type="button" role="tab" aria-selected={p.id === page.id} onClick={() => setSelected(p.id)} className={`max-w-[240px] truncate h-[38px] sm:h-[32px] px-3 rounded-[8px] text-[13px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${p.id === page.id ? 'bg-[var(--chosen,var(--surface-2))] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{p.name}</button>)}
          </div>
        )}
        {net.pages && <PublishPage key={`net-${page.id}`} page={page} projects={pageData(page, data).projects} scene={pageScene(page, scenes)} pages={net.pages} reload={net.reload} />}
        <Editor key={page.id} page={page} pages={pages} data={data} scenes={scenes} onChange={update} onDelete={() => remove(page)} onOpenScene={openScene} />
      </>}
      {net.pages && <PublishedElsewhere pages={net.pages} here={new Set(pages.map((p) => p.id))} reload={net.reload} />}
    </div>
  )
}
