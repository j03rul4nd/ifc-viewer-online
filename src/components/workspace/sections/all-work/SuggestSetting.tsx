// What is recommended comes from counting the work that is here. Whoever does
// not want it takes it away, or makes it begin again from today.

import { useEffect, useState } from 'react'
import { forget, memory, setMemory, SUGGEST_EVENT } from '../../../../lib/workspace/suggest/memory'
import { dueText as dayText } from '../../dates'
import { Quiet, SettingRow, Toggle } from '../../ui'
import { useA } from './strings'

export default function SuggestSetting() {
  const a = useA(), [m, setM] = useState(memory)
  useEffect(() => { const on = (): void => setM(memory()); addEventListener(SUGGEST_EVENT, on); addEventListener('storage', on); return () => { removeEventListener(SUGGEST_EVENT, on); removeEventListener('storage', on) } }, [])
  return <>
    <SettingRow title={a('Say what is usual')} detail={a('When you write something, who usually has it and for when. It is counted in this browser, from your own work.')}><Toggle checked={!m.off} label={a('Say what is usual')} onChange={(on) => setMemory({ ...m, off: !on })} /></SettingRow>
    {!m.off && <SettingRow title={a('Begin to count again')} detail={m.since ? a('Only what was written since {{day}} is counted.', { day: dayText(m.since.slice(0, 10)) }) : a('What was done until now is not counted any more. The work stays as it is.')}>{m.since ? <Quiet onClick={() => setMemory({ ...m, since: undefined })}>{a('Count everything')}</Quiet> : <Quiet onClick={() => forget()}>{a('From today')}</Quiet>}</SettingRow>}
  </>
}
