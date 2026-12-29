// "What do you want from me?", answered with a link: in the menu of a project,
// for whoever is going to deliver. It opens where it is, because what it says is
// read before it is copied: who can read what goes in it.

import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Primary, Quiet } from '../../../ui'
import { downloadText } from '../../../../delivery/download'
import type { Project } from '../../../../../lib/workspace/projects/model'
import type { RulesLink as Made } from '../../../../../lib/workspace/round-send/rules-link'
import { checkName } from '../../projects/ProjectForm'
import { useJ } from '../../projects/strings'
import { rulesUrl } from './out'
import { useS } from './strings'

/** Rules of ours are no secret of anybody: it is said once. */
const TOLD = 'ifc:workspace-rules-link-told'
const told = (): boolean => { try { return localStorage.getItem(TOLD) === '1' } catch { return false } }
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function RulesLink({ project }: { project: Project }) {
  const { s } = useS(), [open, setOpen] = useState(false)
  return <>
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="rules-link" className="w-full min-h-[44px] sm:min-h-[34px] px-3 py-1.5 flex items-center gap-2.5 text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:[box-shadow:inset_0_0_0_2px_var(--menu-ring,transparent)] focus-visible:outline-none">
      <span className="flex-1 min-w-0">{s('Link to check a file before delivering')}</span><ChevronDown aria-hidden size={14} className={`shrink-0 text-[var(--text-dim)] ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <Panel project={project} />}
  </>
}

function Panel({ project }: { project: Project }) {
  const { s } = useS(), j = useJ(), name = checkName(project.check, j), [made, setMade] = useState<Made | 'failed' | null>(null), [said, setSaid] = useState(''), [manual, setManual] = useState(''), [first] = useState(() => !told())
  useEffect(() => {
    let live = true
    void import('../../../../../lib/workspace/round-send/rules-link').then((m) => m.rulesLink(project, { name, day: today() })).then((x) => { if (live) setMade(x) }).catch(() => { if (live) setMade('failed') })
    return () => { live = false }
  }, [project, name])
  if (!made) return <div className="min-h-[84px]" />
  const box = 'px-3 pt-1 pb-3 text-[13px]'
  if (made === 'failed' || 'nothing' in made) return <p className={box}>{made !== 'failed' && made.nothing === 'unreadable' ? s('The requirements of this project cannot be read. Choose them again in Settings.') : s('This browser cannot make the link. Update it or use another one.')}</p>
  const url = rulesUrl('packed' in made ? made.packed : ''), of = { n: made.n, name: made.name }
  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(url); setManual(''); setSaid(s('Copied. Whoever opens it checks the file on their device, and you receive nothing.')); try { localStorage.setItem(TOLD, '1') } catch { /* said again */ } } catch { setSaid(s('It could not be copied. Select the text and copy it.')); setManual(url) }
  }
  return (
    <div className={box} data-testid="rules-panel">
      {(made.theirs || first) && <p>{'file' in made ? s('Whoever has the file can read these requirements: {{n}}, of “{{name}}”.', of) : made.theirs ? s('Whoever has the link can read these requirements: {{n}}, of “{{name}}”.', of) : s('Whoever has the link can read these rules: {{n}}, of “{{name}}”.', of)}</p>}
      {'file' in made && <p className="mt-1.5 text-[var(--text-dim)]">{s('They do not fit in a link: they go in a file, together with the address of the page.')}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2">
        {'file' in made
          ? <><Primary data-autofocus className="!h-[44px] sm:!h-[34px]" onClick={() => downloadText(made.file.text, made.file.name, 'application/json')}>{s('Download the file')}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => void copy()}>{s('Copy the address')}</Quiet></>
          : <Primary data-autofocus className="!h-[44px] sm:!h-[34px]" onClick={() => void copy()}>{s('Copy the link')}</Primary>}
      </div>
      <p role="status" className={said ? 'mt-2.5' : 'sr-only'}>{said}</p>
      {manual && <textarea readOnly rows={4} aria-label={s('Copy the link')} value={manual} ref={(e) => { e?.focus(); e?.select() }} className="mt-2 w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-2 text-[12px]" />}
    </div>
  )
}
