// The keys, and how to turn off the ones of one letter: with dictation a spoken
// word presses them one by one.

import { useState } from 'react'
import { setSingleKeys, singleKeys } from '../../../../../lib/workspace/single-keys'
import { Dialog } from '../../../ui'
import type { Words } from './say'

const Key = ({ children }: { children: string }): JSX.Element => <kbd className="inline-grid place-items-center min-w-[26px] h-[26px] px-1.5 rounded-[6px] border border-[var(--border-control)] bg-[var(--surface-2)] text-[12.5px] font-sans">{children}</kbd>
export default function KeyHelp({ w, actions, onClose }: { w: Words; /** What 1, 2 and 3 do: always the same. */ actions: readonly string[]; onClose: () => void }) {
  const [on, set] = useState(singleKeys)
  const rows: Array<[string[], string]> = [...actions.map((a, k): [string[], string] => [[String(k + 1)], a]), [['J', '→'], w.t('Next')], [['K', '←'], w.t('Previous')], [['U'], w.t('Undo the last one')], [['L'], w.t('See them all')], [['?'], w.t('These keys')]]
  return (
    <Dialog title={w.t('Keys')} onClose={onClose}>
      {/* First: the dialog opens where its first control is, and on a low screen the list would be out of sight. */}
      <label className="mb-3 flex items-center gap-3 min-h-[44px] text-[14px] cursor-pointer"><input type="checkbox" className="w-[18px] h-[18px] accent-[var(--accent)]" checked={on} onChange={(e) => { setSingleKeys(e.target.checked); set(e.target.checked) }} />{w.t('Use the keys of one letter')}</label>
      <dl className={`grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-[14px] ${on ? '' : 'opacity-50'}`}>
        {rows.map(([keys, what]) => <div key={what} className="contents"><dt className="flex gap-1">{keys.map((k) => <Key key={k}>{k}</Key>)}</dt><dd>{what}</dd></div>)}
      </dl>
      <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-dim)]">{w.t('Tab, Enter and Escape always work. While you write, no letter does anything else.')}</p>
    </Dialog>
  )
}
