// The file of a set (.ifcfed.json) dropped in the workspace: it says how the
// models were placed and does not have them inside. When some are not here,
// it says which ones, and they can be chosen without starting again.

import { useMemo, useRef } from 'react'
import { whoIsHere, type SetFile } from '../../../../lib/workspace/from-viewer'
import type { FederationManifestV1 } from '../../../../lib/federation-manifest'
import { Dialog, fmtInt, Primary, Quiet } from '../../ui'
import { useS } from './strings'

export interface SetAsked { /** Null: the file could not be read. */ set: FederationManifestV1 | null; name: string; files: SetFile[]; into?: string }

export default function SetDialog({ asked, onFiles, onGo, onClose }: { asked: SetAsked; onFiles: (l: File[]) => void; onGo: () => void; onClose: () => void }) {
  const { t, many } = useS(), { set, files } = asked, input = useRef<HTMLInputElement>(null)
  const refs = useMemo(() => (set ? whoIsHere(set, files) : []), [set, files]), here = refs.filter((r) => r.fileIndex !== undefined).length
  const mb = (n: number): string => `${fmtInt(Math.max(1, Math.round(n / 1048576)))} MB`
  if (!set) return <Dialog title={t('This set cannot be read')} onClose={onClose} footer={<Primary className="!h-[44px] sm:!h-[36px]" onClick={onClose}>{t('Close')}</Primary>}><p className="text-[14px]">{t('{{name}} is not a set saved by the viewer, or it is cut. Nothing was changed.', { name: asked.name })}</p></Dialog>
  return (
    <Dialog title={set.name || t('From the viewer')} onClose={onClose} footer={<>
      {here > 0 && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={onGo}>{many('Go on with {{n}}/Go on with {{n}}', here)}</Quiet>}
      <Primary className="!h-[44px] sm:!h-[36px]" onClick={() => input.current?.click()}>{t('Choose the files')}</Primary>
    </>}>
      <p className="text-[14px]">{t('This file says where each model goes. The models are not inside: choose the ones that are missing.')}</p>
      <ul className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">{set.models.map((m) => { const on = refs.find((r) => r.refId === m.refId)?.fileIndex !== undefined; return <li key={m.refId} className="py-2 flex items-baseline gap-3 text-[13.5px]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{m.fileName}</span><span className={`shrink-0 tabular-nums ${on ? 'text-[var(--text-dim)]' : 'font-medium'}`}>{on ? t('It is here') : `${t('Missing')} · ${mb(m.size)}`}</span></li> })}</ul>
      <input ref={input} type="file" multiple accept=".ifc" className="sr-only" aria-label={t('Choose the files')} onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; if (l.length) onFiles(l) }} />
    </Dialog>
  )
}
