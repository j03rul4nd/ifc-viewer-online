// Photos and plans dropped where no project is open: they are asked for, and not
// refused. Whoever comes from the site has them in one folder and starts here.

import { useState } from 'react'
import { requestPersistence } from '../../../../lib/opfs-cache'
import { createProject } from '../../../../lib/workspace/projects/model'
import { changeProjects, useProjects } from '../../../../lib/workspace/projects/store'
import { inputClass, Primary, Quiet } from '../../ui'
import { blankForm } from '../projects/ProjectForm'
import { photosOut } from './intake'
import { useS } from './strings'

const FEW = 4, tap = '!h-[44px] sm:!h-[34px]'

export default function Stray({ files, onEnd }: { files: readonly File[]; onEnd: () => void }) {
  const { t, many } = useS(), [making, setMaking] = useState(false), [name, setName] = useState(''), [failed, setFailed] = useState(false), own = [...useProjects()].filter((p) => !p.example && !p.archived).sort((a, b) => b.updated.localeCompare(a.updated)), few = own.length > FEW ? own.slice(0, FEW - 1) : own
  const give = (id: string): void => { onEnd(); photosOut(files, id) }
  // Only its name: who comes from the site has no more to say yet, and all the rest can be said later.
  const make = (): void => {
    let id = ''
    const ok = changeProjects((l) => { const [next, p] = createProject(l, { name, client: '', discipline: '', check: blankForm().check, minScore: null }); id = p?.id ?? ''; return next })
    if (ok && id) { requestPersistence(); give(id) } else setFailed(true)
  }
  return (
    <div role="group" aria-label={many('{{n}} photo or plan. Which project is it from?/{{n}} photos and plans. Which project are they from?', files.length)} data-testid="site-stray" className="py-3">
      <p role="status" className="text-[14.5px]">{own.length ? many('{{n}} photo or plan. Which project is it from?/{{n}} photos and plans. Which project are they from?', files.length) : t('Photos and plans go in a project, and there is none yet.')}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {few.map((p) => <Quiet key={p.id} className={`${tap} max-w-full`} onClick={() => give(p.id)}><span className="truncate">{p.name}</span></Quiet>)}
        {own.length > few.length && <select aria-label={t('Other project…')} value="" onChange={(e) => give(e.target.value)} className="h-[44px] sm:h-[34px] max-w-full px-2 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] text-[14px]"><option value="">{t('Other project…')}</option>{own.slice(few.length).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        {own.length ? <Quiet className={tap} onClick={() => setMaking(true)}>{t('In a new project')}</Quiet> : <Primary className={tap} onClick={() => setMaking(true)}>{t('In a new project')}</Primary>}
        <Quiet className={tap} onClick={onEnd}>{t('Leave it')}</Quiet>
      </div>
      {making && <form className="mt-2.5 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length > 1) make() }}>
        <label className="text-[14px]">{t('Name of the project')}<input autoFocus data-testid="site-stray-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={`${inputClass} !h-[44px] sm:!h-[34px] mt-1 block !w-[260px] max-w-full`} /></label>
        <Primary className={tap} type="submit" disabled={name.trim().length < 2}>{t('Create it')}</Primary>
        {failed && <p role="alert" className="basis-full text-[14px] text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</p>}
      </form>}
    </div>
  )
}
