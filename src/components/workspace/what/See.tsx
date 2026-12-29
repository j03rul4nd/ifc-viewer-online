// The element in its model, over what was being done: closing it, all is as it was.

import { useState } from 'react'
import type { About } from '../../../lib/workspace/what/about'
import ReviewViewer from '../sections/round/viewer/ReviewViewer'
import { useFiles } from '../sections/round/review/files'
import { Dialog } from '../ui'
import { useNames } from './names'
import { useQ } from './strings'

export default function See({ of, onClose }: { of: Extract<About, { kind: 'element' }>; onClose: () => void }) {
  const q = useQ(), { elementName } = useNames(), d = of.delivery, files = useFiles(of.project, [d.id]), [shown, setShown] = useState(true)
  return (
    <Dialog title={elementName(of.el)} size="xl" onClose={onClose}>
      <div className="h-[58dvh] min-h-[280px]" data-testid="what-see">
        <ReviewViewer className="h-full" scene={{ key: `${d.id}|${of.el.g}`, parts: [{ d: d.id, ids: [of.el.g] }], show: [d.id] }} next={null} files={files} name={() => d.fileName} onShown={(_, ok) => setShown(ok)} />
      </div>
      {files[d.id] !== null && <p className="mt-3 text-[13px] leading-[1.5] text-[var(--text-dim)]">{shown ? q('In colour, this piece; the rest is the model around it. Drag to turn it.') : q('It could not be found in the drawing of the model: the file may have no shape for it.')}</p>}
    </Dialog>
  )
}
