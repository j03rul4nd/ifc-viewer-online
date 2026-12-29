import { useState } from 'react'
import { useTh } from '../../theirs/strings'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'

/** A page as it is now, with its filter, by the name one gives it. */
export default function PinView({ label, onSay, onClose }: { label: string; onSay: (label: string) => void; onClose: () => void }) {
  const { t } = useTh(), [s, setS] = useState(label), say = (): void => onSay(s.trim() || label)
  return <Dialog title={t('Keep this view in the menu')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Leave it')}</Quiet><Primary onClick={say}>{t('Keep')}</Primary></>}><Field label={t('How you call it')}><input data-autofocus value={s} maxLength={40} onChange={(e) => setS(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); say() } }} className={inputClass} /></Field></Dialog>
}
