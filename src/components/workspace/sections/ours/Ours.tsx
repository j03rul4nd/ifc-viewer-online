// Settings, "How you work": the words, the steps, the fields and the first page of
// a company. Each part says what is changed before it is opened (docs/YOURS.md).

import { useEffect, useMemo, useState } from 'react'
import { ownedIn, fieldsOf, idle } from '../../../../lib/workspace/theirs/fields'
import { TERMS } from '../../../../lib/workspace/theirs/terms'
import { wordsOf } from '../../../../lib/workspace/theirs/my-words'
import { stepsOf } from '../../../../lib/workspace/theirs/steps'
import { cell, MINE_KEY } from '../../../../lib/workspace/theirs/store'
import { useRows } from '../../theirs/rows'
import { useTh } from '../../theirs/strings'
import { useMine, useTheirs } from '../../theirs/use'
import { draft } from '../../../../lib/workspace/keep/draft'
import { openWorkspace } from '../MyChecklist'
import { Choose, Field, Fold, inputClass, Primary, Quiet } from '../../ui'
import { useAll } from '../all-work/data'
import Fields from './Fields'
import Make, { HALF } from './Make'
import Order from './Order'
import { useSave } from './save'
import Steps from './Steps'
import Told from './Told'
import Words from './Words'

/** Its name and, beside it, what is changed in it. */
const Part = ({ name, says }: { name: string; says: string }): JSX.Element => <span className="block min-w-0"><span className="block">{name}</span><span className="block max-w-[62ch] text-[13px] font-normal text-[var(--text-dim)] line-clamp-2">{says}</span></span>

export default function Ours({ go }: { go: (tab: string) => void }) {
  const { t, lang } = useTh(), all = useAll(), c = useTheirs(), mine = useMine(), saved = useSave(), forMe = useSave(MINE_KEY), [project, setProject] = useState(''), [who, setWho] = useState<'company' | 'mine'>('company')
  const [making, setMaking] = useState(() => new URLSearchParams(location.search).has('make') || !!draft(HALF)), [done, setDone] = useState(false), at = project || undefined
  const rows = useRows(all.projects.map((p) => p.id).join('|')), fields = useMemo(() => fieldsOf(c, at), [c, at]), idler = useMemo(() => (rows ? idle(fields, rows, Date.now()).filter((f) => (Number(c[`${f.projectId ? `p/${f.projectId}/` : ''}field/${f.id}/kind`]?.[1]) || Date.now()) < Date.now() - 60 * 86_400_000).map((f) => f.id) : []), [rows, fields, c])
  const filled = useMemo(() => new Set([...(rows ? ownedIn(rows).values() : [])].flatMap((x) => Object.entries(x).filter(([, v]) => v !== null && v !== '').map(([k]) => k))), [rows])
  useEffect(() => { if (!making) { const u = new URL(location.href); if (u.searchParams.has('make')) { u.searchParams.delete('make'); history.replaceState(history.state, '', u) } } }, [making])
  if (making) return <Make saved={saved} onLogo={() => go('brand')} onEnd={(any) => { setMaking(false); setDone(any); if (!any) saved.quiet() }} />
  const l = lang.slice(0, 2), named = TERMS.flatMap((x) => { const w = wordsOf(c)[x.id]?.[l]; return w ? [w.one] : [] }), words = named.length, { steps, from } = stepsOf(c, at), order = ['asks', 'waits', 'site', 'way', 'week', 'projects'].some((b) => cell(c, `today/${b}`) || cell(mine, `today/${b}`)), none = !words && from === 'ours' && !fields.length && !order
  const live = all.projects.filter((p) => !p.archived)
  const scope = live.length > 0 && <Field label={t('For')} className="mb-3 max-w-[320px]"><select value={project} onChange={(e) => setProject(e.target.value)} className={inputClass}><option value="">{t('The whole company')}</option>{live.map((p) => <option key={p.id} value={p.id}>{t('Only {{name}}', { name: p.name })}</option>)}</select></Field>
  return (
    <div data-testid="ours">
      {done && <div className="mb-6 flex flex-wrap items-center gap-3" data-testid="ours-done"><p role="status" className="text-[15px] font-medium">{t('It is yours now.')}</p><Primary onClick={() => openWorkspace('work?view=board&mine=0')}>{t('See your board')}</Primary><Quiet onClick={() => openWorkspace('')}>{t('Go to Today')}</Quiet>{saved.said?.undo && <Quiet onClick={() => { saved.said!.undo!(); setDone(false) }}>{t('Undo')}</Quiet>}</div>}
      {!done && <div className="mb-6"><p className="max-w-[62ch] text-[15px]">{none ? t('Now it speaks and works as we made it. In two questions it does it as you do.') : t('It speaks and works as you do. What you change here is seen everywhere.')}</p><div className="mt-3">{none ? <Primary onClick={() => setMaking(true)}>{t('Make it yours')}</Primary> : <Quiet onClick={() => setMaking(true)}>{t('Begin with the ones of a trade')}</Quiet>}</div></div>}
      <div className="mt-2 max-w-[760px] space-y-3 [&_summary]:!text-[15px] [&_summary]:!text-[var(--text)] [&_summary]:!items-start [&_summary>span:first-child]:mt-[7px] [&_summary]:py-1.5">
        <Fold testid="ours-1" label={<Part name={t('Your words')} says={words ? named.join(', ') : t('like ours')} />}><div className="pb-4"><Words saved={saved} /></div></Fold>
        <Fold testid="ours-2" label={<Part name={t('Your steps')} says={steps.length ? steps.map((s) => s.name).join(' · ') : t('ours')} />}><div className="pb-4">{scope}<Steps key={project} all={all} saved={saved} projectId={at} /></div></Fold>
        <Fold testid="ours-3" label={<Part name={t('Your fields')} says={fields.length ? fields.map((f) => f.name).join(', ') : t('none')} />}><div className="pb-4">{scope}<Fields key={project} saved={saved} projectId={at} idle={idler} filled={filled} /></div></Fold>
        <Fold testid="ours-4" label={<Part name={t('What you see first')} says={order ? t('yours') : t('like ours')} />}><div className="pb-4"><div className="mb-3 max-w-[360px]"><Choose label={t('For')} options={[{ id: 'company', label: t('The whole company') }, { id: 'mine', label: t('Only me') }]} value={who} onChange={setWho} /></div><Order key={who} saved={who === 'mine' ? forMe : saved} mine={who === 'mine'} /></div></Fold>
      </div>
      {!done && <Told float said={saved.said ?? forMe.said} />}
      <p className="mt-6 max-w-[62ch] text-[12px] text-[var(--text-dim)]">{t('It is kept in this browser and goes in the copy you download. Bring that copy to another computer and it is the same there.')}</p>
    </div>
  )
}
