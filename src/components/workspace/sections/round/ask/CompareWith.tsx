// The button that asks "what do you compare it with?" in the workspace. The
// question and the result are of CompareHost, in ../Shell: here there is only
// what is being looked at.

import { GitCompare } from 'lucide-react'
import { askWhat } from '../../../../../lib/compare/any/open'
import { ofDelivery, ofKept } from '../../../../../lib/compare/any/version'
import type { CdeFile } from '../../../../../lib/workspace/cde/model'
import { official } from '../../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import { useA } from '../../../../compare/any/strings'
import { MenuItem } from '../../../Pop'
import { Quiet } from '../../../ui'
import { chainName } from '../../projects/chain-name'
import { useJ } from '../../projects/strings'

/** Asks about one version of a project. */
export function useCompareVersion(): (p: Project, d: Delivery) => void {
  const j = useJ()
  return (p, d) => askWhat({ bases: [ofDelivery(p, d, chainName(j, p, streamOf(d)))], projectId: p.id })
}
/** Asks about a file of Files: the version it is, when it is of a project. */
function useCompareFile(f: CdeFile): (() => void) | null { return useCompareFiles([f]) }
/** The same with the files of a scene: the first one is ticked, the others can be chosen. */
function useCompareFiles(files: readonly CdeFile[]): (() => void) | null {
  const j = useJ(), projects = useProjects(), ifcs = files.filter((f) => f.type === 'ifc' && /\.ifc$/i.test(f.name))
  if (!ifcs.length) return null
  return () => {
    let projectId: string | undefined
    const bases = ifcs.map((f) => {
      for (const p of projects) { const d = [...official(p), ...p.deliveries].find((x) => x.fileId === f.id); if (d) { projectId ??= p.id; return ofDelivery(p, d, chainName(j, p, streamOf(d))) } }
      return ofKept(f)
    })
    askWhat({ bases, ...(projectId ? { projectId } : {}) })
  }
}

export function CompareVersion({ project, d, name, className = '' }: { project: Project; d: Delivery; /** Said to who does not see the line it is in. */ name?: string; className?: string }) {
  const a = useA(), ask = useCompareVersion()
  return <Quiet className={className} aria-label={name ? `${a('Compare with another version')}: ${name}` : undefined} data-testid="compare-with" onClick={() => ask(project, d)}>{a('Compare with another version')}</Quiet>
}
export function CompareFileItem({ f, close }: { f: CdeFile; close: () => void }) {
  const a = useA(), ask = useCompareFile(f)
  return ask && <MenuItem icon={<GitCompare size={16} aria-hidden />} onClick={() => { close(); ask() }}>{a('Compare with another version')}</MenuItem>
}
export function CompareFileButton({ f }: { f: CdeFile }) {
  const a = useA(), ask = useCompareFile(f)
  return ask && <Quiet className="!h-[40px] sm:!h-[32px]" data-testid="compare-with" onClick={ask}><GitCompare size={15} aria-hidden />{a('Compare')}</Quiet>
}
/** In the room of a scene, among its other buttons. */
export function CompareSceneButton({ files, className }: { files: readonly CdeFile[]; className: string }) {
  const a = useA(), ask = useCompareFiles(files)
  return ask && <button type="button" data-testid="compare-with" onClick={ask} aria-label={a('Compare with another version')} className={className}><GitCompare size={16} aria-hidden /><span className="hidden md:inline">{a('Compare')}</span></button>
}
