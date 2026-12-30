// A page that works out what it says from the projects, when there are none yet.
import { Primary } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { useR } from './strings'
import WhatItDoes from '../../../covers/WhatItDoes'
import type { FunctionId } from '../../../covers/functions'

export default function Nothing({ title, line, shows, action }: { title: string; /** Instead of asking for a first version; with '', nothing. */ line?: string; /** What will be here. */ shows?: FunctionId; /** Another way out than the projects. */ action?: React.ReactNode }) {
  const r = useR()
  return <div className="py-8 max-w-[56ch]">{shows && <WhatItDoes id={shows} className="mb-6 max-w-[380px]" />}<p className="text-[16px] font-medium">{title}</p>{line !== '' && <p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{line ?? r('Add the first version of a model to a project and it will be here.')}</p>}<div className="mt-4">{action ?? <Primary className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace('projects')}>{r('Go to the projects')}</Primary>}</div></div>
}
