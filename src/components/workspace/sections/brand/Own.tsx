// A project or a client whose papers go with another look: their own, or none, as
// when one works under the name of another. What is not here is of the company.

import { useState } from 'react'
import { MAX_NAME, type CompanyBrand } from '../../../../lib/brand/company-brand'
import { clientKey, loadOwns, saveOwns, type Own as One } from '../../../../lib/brand/own'
import { useOwnProjects } from '../../../../lib/workspace/projects/store'
import { draft as kept, keepDraft } from '../../../../lib/workspace/keep/draft'
import { Choose, Field, inputClass, Primary, Quiet } from '../../ui'
import { brandOf, draftOf } from './draft'
import DropLogo from './DropLogo'
import { Mark } from './Piece'
import { useB } from './strings'
import { useOwns } from './useBrandPaper'

interface Half { of: string; is: 'none' | 'theirs'; brand: CompanyBrand | null }
const BOX = 'brand-own'

export default function Own({ company }: { company: CompanyBrand }) {
  const { t } = useB(), owns = useOwns(), projects = useOwnProjects(), [x, setX] = useState<Half | null>(() => kept<Half>(BOX)), [full, setFull] = useState(false)
  const clients = [...new Map(projects.flatMap((p) => (p.client.trim() ? [[clientKey(p.client), p.client.trim()] as const] : []))).entries()]
  const set = (v: Half | null): void => { setX(v); setFull(false); keepDraft(BOX, v) }
  const put = (of: string, one: One | null): boolean => {
    const o = loadOwns(), at = of.indexOf(':'), key = of.slice(at + 1)
    if (of.startsWith('p:')) { if (one) o.projects[key] = one; else delete o.projects[key] } else if (one) o.clients[key] = { ...one, name: clients.find(([k]) => k === key)?.[1] ?? o.clients[key]?.name ?? key }; else delete o.clients[key]
    const ok = saveOwns(o); setFull(!ok); return ok
  }
  const l: Array<{ of: string; name: string; one: One }> = [...Object.entries(owns.projects).flatMap(([k, one]) => { const p = projects.find((q) => q.id === k); return p ? [{ of: `p:${k}`, name: p.name, one }] : [] }), ...Object.entries(owns.clients).map(([k, one]) => ({ of: `c:${k}`, name: one.name, one }))]
  if (!projects.length && !l.length) return null
  return (
    <section className="mt-12" data-testid="brand-own">
      <h2 className="text-[15px] font-semibold">{t('With another look')}</h2><p className="mt-1 mb-3 max-w-[64ch] text-[13px] text-[var(--text-dim)]">{t('The papers of a project, or of everything of a client, can go with their logo or without any.')}</p>
      {l.length > 0 && <ul className="mb-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">{l.map((r) => <li key={r.of} className="flex items-center gap-3 min-h-[56px] py-1.5">{r.one.is === 'theirs' && r.one.brand.logo ? <span className="w-[72px] h-[34px] grid place-items-center shrink-0"><Mark logo={r.one.brand.logo} look={r.one.brand.look} ground="#ffffff" className="max-w-full max-h-[30px]" /></span> : null}<span className="flex-1 min-w-0 text-[13px] [overflow-wrap:anywhere]">{r.name}<span className="block text-[12px] text-[var(--text-dim)]">{r.one.is === 'none' ? t('Without any brand') : r.one.brand.name}</span></span><Quiet aria-label={t('Back to yours: {{name}}', { name: r.name })} onClick={() => put(r.of, null)}>{t('Back to yours')}</Quiet></li>)}</ul>}{/* theme-allow-color: a logo is seen on paper */}
      {!x ? <Quiet onClick={() => set({ of: projects[0] ? `p:${projects[0].id}` : `c:${clients[0]?.[0]}`, is: 'theirs', brand: null })}>{t('Choose a project or a client')}</Quiet> : (
        <div className="grid gap-4 max-w-[560px]">
          <Field label={t('Of what')}><select className={inputClass} value={x.of} onChange={(e) => set({ ...x, of: e.target.value })}><optgroup label={t('Projects')}>{projects.map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}</optgroup>{clients.length > 0 && <optgroup label={t('Everything of a client')}>{clients.map(([k, n]) => <option key={k} value={`c:${k}`}>{n}</option>)}</optgroup>}</select></Field>
          <Choose label={t('Its papers go')} options={[{ id: 'theirs', label: t('With their logo') }, { id: 'none', label: t('Without any brand') }]} value={x.is} onChange={(is) => set({ ...x, is })} />
          {x.is === 'theirs' && (!x.brand ? <DropLogo small onLogo={(logo, file) => { const d = draftOf(logo, file, null); set({ ...x, brand: { ...brandOf({ ...d, name: (x.of.startsWith('c:') ? clients.find(([k]) => `c:${k}` === x.of)?.[1] : projects.find((p) => `p:${p.id}` === x.of)?.client) || d.name }, null), look: { ...company.look!, inks: d.inks, clear: d.clear } } }) }} /> : <>
            <div className="h-[96px] grid place-items-center p-4 rounded-[8px] border border-[var(--border)]" style={{ background: '#ffffff' }}><Mark logo={x.brand.logo!} look={x.brand.look} ground="#ffffff" className="max-h-[60px] max-w-full" /></div>{/* theme-allow-color: paper */}
            <Field label={t('Name')}><input className={inputClass} maxLength={MAX_NAME} value={x.brand.name} onChange={(e) => set({ ...x, brand: { ...x.brand!, name: e.target.value } })} /></Field></>)}
          <div className="flex flex-wrap gap-2"><Primary disabled={x.is === 'theirs' && !x.brand} onClick={() => { if (put(x.of, x.is === 'none' ? { is: 'none' } : { is: 'theirs', brand: x.brand! })) set(null) }}>{x.is === 'none' ? t('Leave them without a brand') : t('Use it')}</Primary>{x.brand && <Quiet onClick={() => set({ ...x, brand: null })}>{t('Another logo')}</Quiet>}<Quiet onClick={() => set(null)}>{t('Cancel')}</Quiet></div>
        </div>)}
      {full && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{t('It is not saved: this browser has no room left. Delete an old project and try again.')}</p>}
    </section>
  )
}
