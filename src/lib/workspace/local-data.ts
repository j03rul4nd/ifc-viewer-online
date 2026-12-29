// What the workspace keeps in this browser, counted, and deleted for good.
// For whoever worked on a computer that is not theirs. The viewer and the free
// tools keep their own things (drawings, connections, the logo): not touched.

import { allIssues } from './issues/store'
import { loadProjects } from './projects/store'
import { localCdeStore } from './cde/store'
import { SITE_DBS } from '../site/site-copy'

/** All that is deleted, and all that has to be in the full copy or say why it is not (./projects/copy/whole.test.ts). */
export const DATABASES = ['ifc-workspace-projects', 'ifc-workspace-issues', 'ifc-workspace-cde', 'ifc-workspace-rounds', 'ifc-workspace-round-clash', 'ifc-workspace-decisions', 'ifc-workspace-doing', 'ifc-workspace-folders', 'ifc-workspace-evidence', 'ifc-workspace-places', 'ifc-covers', 'ifc-workspace-cuts', 'ifc-workspace-bcf']
/** Not in the copy, because it can be made or read again, or was deleted (the test says why of each one), but it says things of the projects: it goes with the rest. */
export const MADE_AGAIN = ['ifc-workspace-shared', 'ifc-scene-reach', 'ifc-compare-pictures', 'ifc-workspace-bin', 'ifc-workspace-build', 'ifc-workspace-outbox', 'ifc-workspace-faces', 'ifc-workspace-rule-answers']
const KEYS = /^(ifc:workspace-|ifc-ws-|ifc:client-pages:)/

export interface LocalData { projects: number; deliveries: number; issues: number; files: number; bytes: number; any: boolean }

const ours = (): string[] => { try { return Object.keys(localStorage).filter((k) => KEYS.test(k)) } catch { return [] } }

export async function localData(): Promise<LocalData> {
  const projects = loadProjects(), issues = await allIssues(), tree = await localCdeStore.load()
  const files = Object.values(tree?.nodes ?? {}).filter((n) => n.kind === 'file')
  return {
    projects: projects.length, deliveries: projects.reduce((n, p) => n + p.deliveries.length, 0), issues: issues.length,
    files: files.length, bytes: files.reduce((n, f) => n + (f.kind === 'file' ? f.size : 0), 0), // The list of visited sections writes itself on every visit: alone, it is nothing of theirs.
    any: ours().some((k) => !k.startsWith('ifc-ws-quick:')) || issues.length > 0,
  }
}

const drop = (name: string): Promise<boolean> => new Promise((res) => {
  try {
    const r = indexedDB.deleteDatabase(name)
    r.onsuccess = () => res(true)
    r.onerror = () => res(false)
    // Another tab is using it: it goes when that tab lets go, so wait a little before saying it did not.
    r.onblocked = () => setTimeout(() => res(false), 3000)
  } catch { res(false) }
})

/**
 * Deletes it all. False = something is still here (another tab has it open):
 * say so, never "done". Reload afterwards: screens keep what they had read.
 */
export async function eraseLocalData(/** Also the incidents, reports and inspections made in the viewer. */ site = false): Promise<boolean> {
  const gone = typeof indexedDB === 'undefined' ? [true] : await Promise.all([...DATABASES, ...MADE_AGAIN, ...(site ? SITE_DBS : [])].map(drop))
  if (gone.includes(false)) return false
  try { for (const k of ours()) localStorage.removeItem(k) } catch { return false }
  return ours().length === 0
}
