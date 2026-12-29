// Privacy: what this browser keeps, a copy of it and deleting it. Real, unlike
// the requests to the server below it.

import { useEffect, useState } from 'react'
import { Danger, Dialog, Quiet, SettingGroup, SettingRow } from '../ui'
import { useTx, wsLocale } from '../i18n'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { isSiteOn } from '../../../lib/evidence/flag'
import { siteCount } from '../../../lib/site/site-copy'
import { eraseLocalData, localData, type LocalData as Data } from '../../../lib/workspace/local-data'
import { downloadBackup, FullBackup } from './projects/RealProjects'
import { useJ } from './projects/strings'

export default function LocalData() {
  const tx = useTx(), j = useJ()
  const [d, setD] = useState<Data | null>(null)
  const [ask, setAsk] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  /** Things of the site made in the viewer, and whether they go too. */
  const [site, setSite] = useState(0), [too, setToo] = useState(true)
  useEffect(() => { let live = true; if (isSiteOn()) void siteCount().then((n) => { if (live) setSite(n) }); return () => { live = false } }, [])
  useEffect(() => { let live = true; void localData().then((x) => { if (live) setD(x) }); return () => { live = false } }, [])
  if (!d) return null
  const held = j('Projects: {{p}} · Deliveries: {{d}} · Issues: {{i}} · Files: {{f}} ({{size}})', { p: d.projects, d: d.deliveries, i: d.issues, f: d.files, size: fmtBytes(d.bytes, wsLocale()) })
  const erase = async (): Promise<void> => {
    setState('busy')
    if (await eraseLocalData(site > 0 && too)) location.reload(); else setState('failed')
  }
  return (
    <SettingGroup title={j('In this browser')}>
      <SettingRow title={j('What this browser keeps')} detail={<span role="status">{note ?? (d.any ? held : j('Nothing of yours yet.'))}</span>}>
        {(d.projects > 0 || d.issues > 0) && <Quiet onClick={() => void downloadBackup(j).then(setNote)}>{j('Back up projects')}</Quiet>}
        {d.any && <FullBackup onNote={setNote} />}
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
          {site > 0 && <label className="mt-3 flex items-start gap-2 text-[13px] cursor-pointer"><input type="checkbox" checked={too} onChange={(e) => setToo(e.target.checked)} className="mt-0.5 accent-[var(--accent)]" /><span>{j('Also what was made in the viewer for the site: incidents with their photos, daily reports, inspections, progress and handovers ({{n}}).', { n: site })}</span></label>}
          <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{j('Your logo, data connections and what the free tools keep are not touched.')}</p>
          <p className="mt-4 mb-2 text-[13px]" role="status">{note ?? j('To keep it, make a full copy first: you can restore it on another computer, in Projects.')}</p>
          <FullBackup onNote={setNote} />
        </Dialog>
      )}
    </SettingGroup>
  )
}
