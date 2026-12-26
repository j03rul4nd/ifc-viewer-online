// A page that works out what it says from the projects, when there are none yet.
import { Primary } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { useR } from './strings'

export default function Nothing({ title }: { title: string }) {
  const r = useR()
  return <div className="py-8 max-w-[56ch]"><p className="text-[16px] font-medium">{title}</p><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{r('Add the first version of a model to a project and it will be here.')}</p><div className="mt-4"><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace('projects')}>{r('Go to the projects')}</Primary></div></div>
}
