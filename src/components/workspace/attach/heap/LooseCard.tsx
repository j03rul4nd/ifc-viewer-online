// What was dropped with no project open (./loose), in the bar of the workspace:
// a copy of ours says what it is and is brought back; a heap asks of which
// project it is, or makes one with its own name.

import { useState } from 'react'
import { bringHeap } from './run'
import { setLoose, type Waits } from './loose'
import { useH } from './strings'
import { Primary, Quiet } from '../../ui'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { openWorkspace } from '../../sections/MyChecklist'
import { useRestore } from '../../sections/projects/full-copy/restore'
import WhichProject from '../../sections/site/WhichProject'

const tap = '!h-[44px] sm:!h-[34px]'

export default function Loose({ waits }: { waits: Waits }) {
  const { t, many } = useH(), some = useProjects().some((p) => !p.example && !p.archived), end = (): void => setLoose(null)
  if (waits.is === 'copy') return <Copy files={waits.files} />
  const n = waits.got.files.length
  return <WhichProject testid="heap-loose" start={waits.name} onEnd={end} onGive={(id) => { openWorkspace(`projects/${id}`); void bringHeap(waits.got, id) }}
    title={!some ? t('It needs a project: this one is made for it.') : waits.name ? t('{{name}}: which project is it for?', { name: waits.name }) : many('{{n}} file. Which project is it for?/{{n}} files. Which project are they for?', n)} />
}

function Copy({ files }: { files: File[] }) {
  const { t, many } = useH(), [said, setSaid] = useState<string | null>(null), [busy, setBusy] = useState(false), { restore, rest } = useRestore(setSaid)
  const bring = (): void => { setBusy(true); void restore(files).catch(() => setSaid(t('It could not be opened. Nothing changed.'))).finally(() => setBusy(false)) }
  return (
    <div role="group" aria-label={t('A copy of projects')} data-testid="copy-loose" className="py-3">
      <p className="text-[14.5px] font-medium [overflow-wrap:anywhere]">{files.length === 1 ? t('{{name}} is a copy of projects', { name: files[0].name }) : many('{{n}} file of a copy of projects/{{n}} files of a copy of projects', files.length)}</p>
      <p role="status" className="mt-0.5 text-[14px] text-[var(--text-dim)] max-h-[30dvh] overflow-y-auto">{said ?? (busy ? t('Bringing it in…') : t('What is missing here is added. If a task or an issue changed in both places, the last change stays and you see which one.'))}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {said === null
          ? <><Primary className={tap} disabled={busy} onClick={bring}>{t('Bring it in')}</Primary><Quiet className={tap} disabled={busy} onClick={() => setLoose(null)}>{t('Leave it')}</Quiet></>
          : <><Primary className={tap} onClick={() => { setLoose(null); openWorkspace('projects') }}>{t('See the projects')}</Primary><Quiet className={tap} onClick={() => setLoose(null)}>{t('Close')}</Quiet></>}
      </div>
      {rest}
    </div>
  )
}
