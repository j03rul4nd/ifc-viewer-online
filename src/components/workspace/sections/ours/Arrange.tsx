import { MINE_KEY } from '../../../../lib/workspace/theirs/store'
import { useTh } from '../../theirs/strings'
import { Dialog, Primary } from '../../ui'
import Order from './Order'
import { useSave } from './save'
import Told from './Told'

/** From Today itself, and only for who is looking. */
export default function Arrange({ onClose }: { onClose: () => void }) {
  const { t } = useTh(), saved = useSave(MINE_KEY)
  return <Dialog title={t('What you see first in Today')} onClose={onClose} footer={<Primary onClick={onClose}>{t('Done')}</Primary>}><p className="mb-2 text-[13px] text-[var(--text-dim)]">{t('It changes only for you. In the settings it changes for the whole company.')}</p><Order saved={saved} mine /><Told said={saved.said} /></Dialog>
}
