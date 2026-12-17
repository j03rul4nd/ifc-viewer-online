// Privacy: what this browser keeps, a copy of it and deleting it. Real, unlike
// the requests to the server below it.

import { useEffect, useState } from 'react'
import { Danger, Dialog, Quiet, SettingGroup, SettingRow } from '../ui'
import { useTx, wsLocale } from '../i18n'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { eraseLocalData, localData, type LocalData as Data } from '../../../lib/workspace/local-data'
import { downloadBackup } from './projects/RealProjects'
import { useJ } from './projects/strings'

export default function LocalData() {
  const tx = useTx(), j = useJ()
  const [d, setD] = useState<Data | null>(null)
  const [ask, setAsk] = useState(false)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  useEffect(() => { let live = true; void localData().then((x) => { if (live) setD(x) }); return () => { live = false } }, [])
  if (!d) return null
  const held = j('Projects: {{p}} · Deliveries: {{d}} · Issues: {{i}} · Files: {{f}} ({{size}})', { p: d.projects, d: d.deliveries, i: d.issues, f: d.files, size: fmtBytes(d.bytes, wsLocale()) })
  const erase = async (): Promise<void> => {
    setState('busy')
    if (await eraseLocalData()) location.reload(); else setState('failed')
  }
  return (
    <SettingGroup title={j('In this browser')}>
      <SettingRow title={j('What this browser keeps')} detail={d.any ? held : j('Nothing of yours yet.')}>
        {(d.projects > 0 || d.issues > 0) && <Quiet onClick={() => void downloadBackup()}>{j('Back up projects')}</Quiet>}
      </SettingRow>
      {d.any && (
        <SettingRow title={j('Delete it from this browser')} detail={j('For a computer that is not yours. Nobody can bring it back, not even us: it was never uploaded.')}>
          <Danger onClick={() => { setState('idle'); setAsk(true) }}>{j('Delete from this browser…')}</Danger>
        </SettingRow>
      )}
      {ask && (
        <Dialog title={j('Delete everything from this browser?')} onClose={() => setAsk(false)}
          footer={<><Quiet onClick={() => setAsk(false)}>{tx('Cancel')}</Quiet><Danger disabled={state === 'busy'} onClick={() => void erase()}>{j('Delete for good')}</Danger></>}>
          {state === 'failed' && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{j('Not everything could be deleted. Close the other tabs of this site and try again.')}</p>}
          <p className="text-[13px]">{held}</p>
          <p className="mt-2 text-[13px]">{j('Scenes, tasks, rules and client pages made here go too.')}</p>
          <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{j('Your logo, data connections and what the free tools keep are not touched.')}</p>
          {(d.projects > 0 || d.issues > 0) && <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{j('A backup keeps projects, issues and rules; not files, scenes, tasks or pages.')} <button className="text-[var(--accent-text)] hover:underline" onClick={() => void downloadBackup()}>{j('Back up projects')}</button></p>}
        </Dialog>
      )}
    </SettingGroup>
  )
}
