// The photo that an issue was made from, with what is covered in it painted.

import { useEffect, useState } from 'react'
import { useCovers } from '../../../../lib/evidence/covered'
import { picturesToSee } from '../../../../lib/workspace/issues/given'
import type { Issue } from '../../../../lib/workspace/issues/model'

export default function IssuePhoto({ issue: i }: { issue: Issue }) {
  const view = i.site?.view ?? '', [url, setUrl] = useState<string | null>(null), hidden = useCovers(i.projectId ?? '').of(i.site?.proof ?? '').length
  useEffect(() => { let live = true; void picturesToSee([i]).then((l) => { if (live) setUrl(l[view] ?? null) }, () => undefined); return () => { live = false } }, [i.guid, view, hidden]) // eslint-disable-line react-hooks/exhaustive-deps -- its words do not change its picture
  return url && <img data-testid="issue-photo" src={url} alt={i.title} className="block w-full max-h-[46dvh] object-contain rounded-[8px] bg-[var(--surface-2)]" />
}
