// Something was dropped where no project is open: the ones there are, and a new
// one with only its name. Whoever drops it says what it is, with `title`.

import { useState } from 'react'
import { requestPersistence } from '../../../../lib/opfs-cache'
import { createProject } from '../../../../lib/workspace/projects/model'
import { changeProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { mayChange } from '../../../../lib/workspace/live/together'
import { inputClass, Primary, Quiet } from '../../ui'
import { blankForm } from '../projects/ProjectForm'
import { useS } from './strings'

const FEW = 4, tap = '!h-[44px] sm:!h-[34px]'

export default function WhichProject({ title, start = '', testid, onGive, onEnd }: { title: string; /** A name for a new one, if what came has one: with no project yet, it is only to be accepted. */ start?: string; testid: string; onGive: (projectId: string) => void; onEnd: () => void }) {
  const { t } = useS(), [name, setName] = useState(start), [failed, setFailed] = useState(false), own = [...useProjects()].filter((p) => !p.example && !p.archived && mayChange(p.id)).sort((a, b) => b.updated.localeCompare(a.updated)), few = own.length > FEW ? own.slice(0, FEW - 1) : own, [making, setMaking] = useState(!own.length && !!start)
  const give = (id: string): void => { onEnd(); onGive(id) }
  // Only its name: who comes from the site has no more to say yet, and all the rest can be said later.
  const make = (): void => {
    let id = ''
    const ok = changeProjects((l) => { const [next, p] = createProject(l, { name, client: '', discipline: '', check: blankForm().check, minScore: null }); id = p?.id ?? ''; return next })
    if (ok && id) { requestPersistence(); give(id) } else setFailed(true)
  }
  /** With nothing to choose from, there is only the name. */
  const only = making && !own.length
  return (
    <div role="group" aria-label={title} data-testid={testid} className="py-3">
      <p role="status" className="text-[14.5px]">{title}</p>
      {!only && <div className="mt-2.5 flex flex-wrap gap-2">
        {few.map((p) => <Quiet key={p.id} className={`${tap} max-w-full`} onClick={() => give(p.id)}><span className="truncate">{p.name}</span></Quiet>)}
        {own.length > few.length && <select aria-label={t('Other project…')} value="" onChange={(e) => give(e.target.value)} className="h-[44px] sm:h-[34px] max-w-full px-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] text-[14px]"><option value="">{t('Other project…')}</option>{own.slice(few.length).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        {!making && (own.length ? <Quiet className={tap} onClick={() => setMaking(true)}>{t('In a new project')}</Quiet> : <Primary className={tap} onClick={() => setMaking(true)}>{t('In a new project')}</Primary>)}
        <Quiet className={tap} onClick={onEnd}>{t('Leave it')}</Quiet>
      </div>}
      {making && <form className="mt-2.5 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length > 1) make() }}>
        <label className="text-[14px]">{t('Name of the project')}<input autoFocus data-testid={`${testid}-name`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={`${inputClass} !h-[44px] sm:!h-[34px] mt-1 block !w-[260px] max-w-full`} /></label>
        <Primary className={tap} type="submit" disabled={name.trim().length < 2}>{t('Create it')}</Primary>
        {only && <Quiet className={tap} onClick={onEnd}>{t('Leave it')}</Quiet>}
        {failed && <p role="alert" className="basis-full text-[14px] text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</p>}
      </form>}
    </div>
  )
}
