// ─── Client pages: the builder ────────────────────────────────────────────────
// Branded pages a studio's clients land on (features P3 client link / T4
// client portal): several pages, each with a logo, brand colours checked for
// contrast, a background pattern, a welcome text, the blocks to show and a
// slug. Stored in this browser only (lib/client-pages/config) until the paid
// backend is live; nothing is uploaded. /workspace/pages/view/<slug> renders a
// saved page on its own, full screen, as the client would see it.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Monitor, Plus, Smartphone, Trash2, Upload } from 'lucide-react'
import type { SectionProps } from '../registry'
import { Banner, Danger, Empty, Field, Head, Panel, Primary, Quiet, SectionLabel, Toggle, inputClass } from '../ui'
import { useTx, type Tx } from '../i18n'
import ClientPageView from './ClientPageView'
import {
  BLOCK_IDS, MAX_PAGES, MAX_WELCOME, PAGES_EVENT, PATTERN_IDS, checkContrast, findBySlug, loadPages, logoProblem, moveBlock,
  newPage, normalizeHex, patternUrl, previewPath, savePages, slugFromPreviewPath, slugProblem, slugify, toggleBlock,
  type BlockId, type ClientPage, type ContrastCheck, type PatternId,
} from '../../../lib/client-pages/config'

const blockLabel = (tx: Tx, b: BlockId) => ({
  models: tx('Models'), certificates: tx('Certificates'), delivery: tx('Delivery status'), documents: tx('Documents'), contact: tx('Contact'),
})[b]

const patternLabel = (tx: Tx, p: PatternId) => ({
  none: tx('None'), dots: tx('Dots'), grid: tx('Grid'), diagonal: tx('Diagonal lines'), blueprint: tx('Blueprint'), waves: tx('Waves'), hex: tx('Hexagons'),
})[p]

const pairLabel = (tx: Tx, c: ContrastCheck) => ({
  'primary-on-page': tx('Primary colour on the page'), 'text-on-primary': tx('Text on primary buttons'), 'accent-on-page': tx('Accent colour on the page'),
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
function PublicPreview({ slug, data }: { slug: string; data: SectionProps['data'] }) {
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
        <button type="button" onClick={back} className="text-[var(--accent)] hover:underline">{tx('Back to the builder')}</button>
      </div>
      {page ? <ClientPageView page={page} data={data} narrow={narrow} />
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

function Editor({ page, pages, data, onChange, onDelete }: { page: ClientPage; pages: ClientPage[]; data: SectionProps['data']; onChange: (p: ClientPage) => void; onDelete: () => void }) {
  const tx = useTx()
  const [logoError, setLogoError] = useState('')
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

  const onLogo = (f: File | undefined) => {
    if (!f) return
    const problem = logoProblem(f.type, f.size)
    if (problem) { setLogoError(problem === 'type' ? tx('Use a PNG, JPG, SVG, WebP or GIF image.') : tx('The logo must be 256 KB or smaller.')); return }
    setLogoError('')
    const r = new FileReader()
    r.onload = () => { if (typeof r.result === 'string') set('logo', r.result) }
    r.readAsDataURL(f)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
      <div className="space-y-6 min-w-0">
        <section>
          <SectionLabel>{tx('Page')}</SectionLabel>
          <Panel className="p-4 space-y-3">
            <Field label={tx('Name (only you see it)')}><input className={inputClass} value={page.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></Field>
            <Field label={tx('Address')} hint={slugText ? <span className="text-[var(--danger)]">{slugText}</span> : previewPath(page.slug)}>
              <input className={`${inputClass} font-mono`} value={slugDraft} maxLength={48} spellCheck={false} aria-invalid={!!slugIssue}
                onChange={(e) => { const v = e.target.value.toLowerCase(); setSlugDraft(v); if (!slugProblem(v, pages, page.id)) set('slug', v) }}
                onBlur={() => { const v = slugify(slugDraft); if (!slugProblem(v, pages, page.id)) { setSlugDraft(v); set('slug', v) } else setSlugDraft(page.slug) }} />
            </Field>
            <Field label={tx('Project shown')}>
              <select className={inputClass} value={page.projectId} onChange={(e) => set('projectId', e.target.value)}>
                <option value="">{tx('All projects')}</option>
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </Panel>
        </section>

        <section>
          <SectionLabel>{tx('Brand')}</SectionLabel>
          <Panel className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="h-12 w-28 grid place-items-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden">
                {page.logo ? <img src={page.logo} alt="" className="max-h-10 max-w-[104px] object-contain" /> : <span className="text-[11px] text-[var(--text-faint)]">{tx('No logo')}</span>}
              </div>
              <input ref={file} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif" className="hidden" onChange={(e) => { onLogo(e.target.files?.[0]); e.target.value = '' }} data-testid="cp-logo-input" />
              <Quiet onClick={() => file.current?.click()}><Upload size={14} className="mr-1.5" aria-hidden />{tx('Upload logo')}</Quiet>
              {page.logo && <Quiet onClick={() => set('logo', '')}>{tx('Remove')}</Quiet>}
            </div>
            {logoError && <p className="text-[12px] text-[var(--danger)]" role="alert">{logoError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <ColourField label={tx('Primary colour')} value={page.primary} onChange={(v) => set('primary', v)} />
              <ColourField label={tx('Accent colour')} value={page.accent} onChange={(v) => set('accent', v)} />
            </div>
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <span>{tx('Dark page')}</span>
              <Toggle checked={page.surface === 'dark'} onChange={(v) => set('surface', v ? 'dark' : 'light')} label={tx('Dark page')} />
            </div>
            {failing.length > 0 ? (
              <Banner tone={failing.some((c) => c.level === 'fail') ? 'warn' : 'info'} title={failing.some((c) => c.level === 'fail') ? tx('Some text would be hard to read') : tx('Readable only at large sizes')}>
                <ul className="mt-1 space-y-0.5" data-testid="cp-contrast">
                  {failing.map((c) => <li key={c.pair}>{tx('{{pair}}: contrast {{ratio}}:1 (needs 4.5:1)', { pair: pairLabel(tx, c), ratio: c.ratio })}</li>)}
                </ul>
                <p className="mt-1">{tx('Links and headings fall back to the page text colour where the brand colour is not readable.')}</p>
              </Banner>
            ) : <p className="text-[12px] text-[var(--text-dim)]" data-testid="cp-contrast-ok">{tx('All brand colours are readable on this page.')}</p>}
          </Panel>
        </section>

        <section>
          <SectionLabel>{tx('Background pattern')}</SectionLabel>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={tx('Background pattern')}>
            {PATTERN_IDS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={page.pattern === p} onClick={() => set('pattern', p)}
                className={`rounded-[8px] border p-1 text-[11px] text-[var(--text-dim)] ${page.pattern === p ? 'border-[var(--accent)] outline outline-1 outline-[var(--accent)]' : 'border-[var(--border)] hover:border-[var(--border-control)]'}`}>
                <span className="block h-10 rounded-[6px] border border-[var(--border)]" style={{ backgroundColor: 'var(--surface-2)', backgroundImage: patternUrl(p, page.primary) }} />
                <span className="block mt-1 truncate">{patternLabel(tx, p)}</span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <SectionLabel>{tx('Welcome')}</SectionLabel>
          <Panel className="p-4 space-y-3">
            <Field label={tx('Heading')}><input className={inputClass} value={page.welcomeTitle} maxLength={120} placeholder={tx('Welcome to your project')} onChange={(e) => set('welcomeTitle', e.target.value)} /></Field>
            <Field label={tx('Welcome text')} hint={`${page.welcome.length}/${MAX_WELCOME}`}>
              <textarea className={`${inputClass} h-auto min-h-[88px] py-2`} value={page.welcome} maxLength={MAX_WELCOME} onChange={(e) => set('welcome', e.target.value)} />
            </Field>
          </Panel>
        </section>

        <section>
          <SectionLabel>{tx('Blocks')}</SectionLabel>
          <Panel className="divide-y divide-[var(--border)]">
            {[...page.blocks, ...BLOCK_IDS.filter((b) => !page.blocks.includes(b))].map((b) => {
              const on = page.blocks.includes(b), i = page.blocks.indexOf(b)
              return (
                <div key={b} className="flex items-center gap-2 px-4 py-2.5 text-[13px]">
                  <Toggle checked={on} onChange={() => set('blocks', toggleBlock(page.blocks, b))} label={blockLabel(tx, b)} />
                  <span className={`flex-1 ${on ? '' : 'text-[var(--text-faint)]'}`}>{blockLabel(tx, b)}</span>
                  {on && <>
                    <button type="button" aria-label={tx('Move up')} disabled={i === 0} onClick={() => set('blocks', moveBlock(page.blocks, b, -1))} className="p-1 rounded text-[var(--text-dim)] hover:text-[var(--text)] disabled:opacity-30"><ArrowUp size={14} /></button>
                    <button type="button" aria-label={tx('Move down')} disabled={i === page.blocks.length - 1} onClick={() => set('blocks', moveBlock(page.blocks, b, 1))} className="p-1 rounded text-[var(--text-dim)] hover:text-[var(--text)] disabled:opacity-30"><ArrowDown size={14} /></button>
                  </>}
                </div>
              )
            })}
          </Panel>
          {page.blocks.includes('contact') && (
            <Panel className="p-4 mt-3 grid sm:grid-cols-2 gap-3">
              <Field label={tx('Contact name')}><input className={inputClass} value={page.contactName} maxLength={80} onChange={(e) => set('contactName', e.target.value)} /></Field>
              <Field label={tx('Contact email')}><input type="email" className={inputClass} value={page.contactEmail} maxLength={120} onChange={(e) => set('contactEmail', e.target.value.trim())} /></Field>
            </Panel>
          )}
        </section>

        <Danger onClick={onDelete}><Trash2 size={14} className="mr-1.5" aria-hidden />{tx('Delete page')}</Danger>
      </div>

      <section className="min-w-0">
        <div className="flex items-center gap-2 mb-2.5">
          <h2 className="flex-1 text-[13px] font-medium text-[var(--text-dim)]">{tx('Live preview')}</h2>
          <div role="radiogroup" aria-label={tx('Preview width')} className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5">
            {(['desktop', 'phone'] as const).map((w) => (
              <button key={w} type="button" role="radio" aria-checked={width === w} onClick={() => setWidth(w)}
                className={`inline-flex items-center gap-1.5 h-[28px] px-2.5 rounded-[6px] text-[12px] ${width === w ? 'bg-[var(--surface-2)] text-[var(--text)]' : 'text-[var(--text-dim)]'}`}>
                {w === 'desktop' ? <Monitor size={13} aria-hidden /> : <Smartphone size={13} aria-hidden />}{w === 'desktop' ? tx('Desktop') : tx('Phone')}
              </button>
            ))}
          </div>
          <a href={previewPath(page.slug)} onClick={(e) => { e.preventDefault(); history.pushState(null, '', previewPath(page.slug)); dispatchEvent(new PopStateEvent('popstate')) }}
            className="inline-flex items-center gap-1 text-[12px] text-[var(--accent)] hover:underline"><ExternalLink size={13} aria-hidden />{tx('Open page')}</a>
        </div>
        <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-3 overflow-auto">
          <div className={`mx-auto overflow-hidden border border-[var(--border)] ${width === 'phone' ? 'w-[375px] max-w-full h-[720px] overflow-y-auto rounded-[24px]' : 'w-full min-w-[640px] max-h-[760px] overflow-y-auto rounded-[8px]'}`} data-testid={`cp-preview-${width}`}>
            <ClientPageView page={page} data={data} narrow={width === 'phone'} />
          </div>
        </div>
      </section>
    </div>
  )
}

export default function ClientPages({ data }: SectionProps) {
  const tx = useTx()
  const [path, setPath] = useState(() => (typeof location !== 'undefined' ? location.pathname : ''))
  useEffect(() => { const on = () => setPath(location.pathname); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  const viewSlug = slugFromPreviewPath(path)

  const pages = usePages()
  const [selected, setSelected] = useState<string>(() => pages[0]?.id ?? '')
  const [saveFailed, setSaveFailed] = useState(false)
  const page = pages.find((p) => p.id === selected) ?? pages[0]

  const commit = useCallback((next: ClientPage[]) => setSaveFailed(!savePages(next)), [])
  const update = (p: ClientPage) => commit(pages.map((o) => (o.id === p.id ? { ...p, updatedAt: new Date().toISOString() } : o)))
  const create = () => {
    const p = newPage(tx('Client page {{n}}', { n: pages.length + 1 }), pages)
    commit([...pages, p]); setSelected(p.id)
  }
  const remove = (id: string) => {
    if (typeof confirm === 'function' && !confirm(tx('Delete this page? Its link stops working.'))) return
    const next = pages.filter((p) => p.id !== id)
    commit(next); setSelected(next[0]?.id ?? '')
  }

  if (viewSlug) return <PublicPreview slug={viewSlug} data={data} />

  return (
    <div data-testid="ws-client-pages">
      <Head title={tx('Client pages')} sub={tx('Branded pages where your clients land: your logo and colours, the models, certificates and delivery status you choose to share.')}
        action={<Primary onClick={create} disabled={pages.length >= MAX_PAGES}><Plus size={15} className="mr-1.5" aria-hidden />{tx('New page')}</Primary>} />
      <Banner tone="info" title={tx('Kept in this browser')}>{tx('Pages are saved on this device only and nothing is uploaded. Sharing them with clients opens with the paid plans.')}</Banner>
      {saveFailed && <div className="mt-3"><Banner tone="danger" title={tx('Could not save')}>{tx('This browser refused to store the page. A smaller logo usually helps.')}</Banner></div>}
      <div className="mt-6">
        {pages.length === 0 || !page ? (
          <Empty title={tx('No client pages yet')} body={tx('Create a page for each client or project: they open one link and see where their delivery stands.')} action={<Primary onClick={create}>{tx('New page')}</Primary>} />
        ) : (
          <>
            {pages.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label={tx('Client pages')}>
                {pages.map((p) => (
                  <button key={p.id} type="button" role="tab" aria-selected={p.id === page.id} onClick={() => setSelected(p.id)}
                    className={`h-[32px] px-3 rounded-[8px] border text-[13px] ${p.id === page.id ? 'border-[var(--accent)] text-[var(--text)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            <Editor key={page.id} page={page} pages={pages} data={data} onChange={update} onDelete={() => remove(page.id)} />
          </>
        )}
      </div>
    </div>
  )
}
