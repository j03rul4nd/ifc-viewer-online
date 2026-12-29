// The graphs that somebody put in the report of a project. One that tells one
// person from another goes only when the report says their names, and it is said.

import { useEffect } from 'react'
import { projectsIn } from '../../../lib/workspace/figures/keep'
import type { Block } from '../../../lib/workspace/round-send/minutes'
import ForPaper, { namesPeople } from './ForPaper'
import { useFig } from './strings'
import { useKeptFigures } from './useKeptFigures'

export default function InReport({ project, people, onBlocks }: { project: string; people: boolean; onBlocks: (l: Block[]) => void }) {
  const { t, many } = useFig(), kept = useKeptFigures(), mine = kept?.list.filter((k) => k.pins.includes('report') && projectsIn(k.place).includes(project)), list = mine?.filter((k) => people || !namesPeople(k.place)), out = (mine?.length ?? 0) - (list?.length ?? 0), none = !!kept && !list!.length
  useEffect(() => { if (none) onBlocks([]) }, [none, onBlocks])
  return <>
    {!!out && <p role="status" data-testid="fig-unnamed" className="mb-3 text-[13px] text-[var(--text-dim)]">{many(t('{{n}} graph is left out because it says names./{{n}} graphs are left out because they say names.'), out)}</p>}
    {!!list?.length && <ForPaper head list={list} onBlocks={onBlocks} />}
  </>
}
