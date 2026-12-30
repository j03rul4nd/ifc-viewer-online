// The page closed while photos were being added: the ones it had not got to are
// nowhere, and only a note of how many they were can say it. It is written as
// they go in and taken away when they are all in.

const PRE = 'ifc:workspace-taking:'
/** Older than this and still there: nobody is adding them in another tab. */
const QUIET_MS = 20_000
interface Note { of: number; seen: number; at: number }

export function noteTaking(projectId: string, of: number, seen: number): void {
  try { if (seen < of) localStorage.setItem(PRE + projectId, JSON.stringify({ of, seen, at: Date.now() } satisfies Note)); else localStorage.removeItem(PRE + projectId) } catch { /* without the note, all the rest is the same */ }
}
export const dropNote = (projectId: string): void => { try { localStorage.removeItem(PRE + projectId) } catch { /* there is none */ } }

/** How many never got in, the last time. 0: none, or they are still going in. */
export function leftOut(projectId: string): number {
  try {
    const x = JSON.parse(localStorage.getItem(PRE + projectId) ?? 'null') as Note | null
    return x && Number.isFinite(x.of) && Number.isFinite(x.seen) && Date.now() - x.at > QUIET_MS ? Math.max(0, x.of - x.seen) : 0
  } catch { return 0 }
}
