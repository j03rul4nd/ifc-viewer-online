// The copies of the workspace, in a window: they are seldom needed, and the page has
// one line about them only when one is missing.

import { useEffect, useState } from 'react'
import { BackupBar, type Note } from '../sections/projects/RealProjects'
import { Dialog } from '../ui'
import { useW } from './strings'

const asked = (): boolean => new URLSearchParams(location.search).get('backup') === '1'

/** The copies of the workspace: made, downloaded whole or restored. From the notices and from Today too, by its address. */
export function useBackupDialog(note: Note, restoreOnly = false): { ask: () => void; dialog: JSX.Element | null } {
  const w = useW(), [on, setOn] = useState(asked)
  useEffect(() => { const f = (): void => { if (asked()) setOn(true) }; addEventListener('popstate', f); return () => removeEventListener('popstate', f) }, [])
  const close = (): void => { setOn(false); if (asked()) history.replaceState(history.state, '', location.pathname) }
  return { ask: () => { note.onNote(null); setOn(true) }, dialog: on ? <Dialog title={w('Backup copies')} onClose={close}><div className="[&>div]:!mt-0 [&>div]:!flex-col [&>div]:!items-start"><BackupBar restoreOnly={restoreOnly} {...note} /></div></Dialog> : null }
}

