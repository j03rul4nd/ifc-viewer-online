import { useState } from 'react'
import { loadCells } from '../../../../lib/workspace/theirs/store'
import { useTh } from '../../theirs/strings'
import { Primary, Quiet } from '../../ui'
import { openWorkspace } from '../MyChecklist'

const KEY = 'ifc-ours-offered'
const was = (): boolean => { try { return localStorage.getItem(KEY) !== null } catch { return true } }
const never = (): void => { try { localStorage.setItem(KEY, '1') } catch { /* it is asked again */ } }
/** After the logo, once: who says no is not asked again. */
export default function NextOurs() {
  const { t } = useTh(), [on, setOn] = useState(() => !was() && !Object.keys(loadCells()).length)
  if (!on) return null
  return (
    <div data-testid="next-ours" className="mb-7 rounded-[12px] bg-[var(--soft)] p-4 sm:p-5 max-w-[640px]">
      <h2 className="text-[15px] font-semibold">{t('Next: how you work')}</h2>
      <p className="mt-1 text-[13px]">{t('It has your logo. In two questions it also speaks and works as you do.')}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Primary onClick={() => { never(); openWorkspace('settings/ours?make=1') }}>{t('Make it yours')}</Primary><Quiet onClick={() => { never(); setOn(false) }}>{t('Not now')}</Quiet></div>
    </div>
  )
}
