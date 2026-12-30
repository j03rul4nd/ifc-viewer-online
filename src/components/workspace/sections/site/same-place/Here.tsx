// One line on the page of a photo: there are more from the same place.

import { useP } from './strings'

export default function Here({ n, onOpen }: { n: number; onOpen: () => void }) {
  const { t } = useP()
  return <button type="button" data-testid="place-here" onClick={onOpen} className="mb-2 block w-fit text-left min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('All {{n}} photos from here', { n })}</button>
}
