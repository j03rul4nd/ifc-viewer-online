// The pieces that do not meet a rule, of all the models at once, in 3D.

import { useMemo, useState } from 'react'
import type { Project } from '../../../../../lib/workspace/projects/model'
import type { ProjectModel } from '../../../groups/useProjectModels'
import { Dialog } from '../../../ui'
import { useQ } from '../../../what/strings'
import { useFiles } from '../../round/review/files'
import ReviewViewer from '../../round/viewer/ReviewViewer'
import { useB } from './strings'

export default function Which({ title, project, parts, onClose }: { title: string; project: Project; parts: ReadonlyArray<{ m: ProjectModel; ids: string[] }>; onClose: () => void }) {
  const { t } = useB(), q = useQ(), ids = useMemo(() => parts.map((p) => p.m.d.id), [parts]), files = useFiles(project, ids), [shown, setShown] = useState(true), gone = parts.filter((p) => files[p.m.d.id] === null)
  const scene = useMemo(() => ({ key: ids.join('|'), parts: parts.map((p) => ({ d: p.m.d.id, ids: p.ids })), show: ids }), [ids, parts]), name = (d: string): string => parts.find((p) => p.m.d.id === d)?.m.name ?? ''
  return (
    <Dialog title={title} size="xl" onClose={onClose}>
      {gone.length < parts.length && <div className="h-[60dvh] min-h-[260px]"><ReviewViewer className="h-full" scene={scene} next={null} files={files} name={name} onShown={(_, ok) => setShown(ok)} /></div>}
      {gone.map((p) => <p key={p.m.stream} role="status" className="mt-2 text-[13px]">{t('{{name}}: its file is not in this browser.', { name: p.m.name })}</p>)}
      {!shown && <p role="status" className="mt-2 text-[13px] text-[var(--text-dim)]">{q('It could not be found in the drawing of the model: the file may have no shape for it.')}</p>}
    </Dialog>
  )
}
