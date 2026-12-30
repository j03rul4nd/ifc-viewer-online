// The models of that day, in the viewer: the very versions, and not the ones of
// today. What is not here is said, and never another version in its place.

import { useHas, useRestored } from '../../../../lib/workspace/keep/state'
import { togetherUrl } from '../../../../lib/workspace/together-url'
import type { ModelOn } from '../../../../lib/workspace/memory/day'
import type { Project } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { Primary } from '../../ui'
import { mbText, useChoose } from '../site/Choose'
import { useNet } from '../site/useNet'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import { useD } from './strings'

const dim = 'text-[13.5px] text-[var(--text-dim)]'

export default function Open3D({ project, models, past }: { project: Project; models: readonly ModelOn[]; /** A day that is over: the version that counted then may have been deleted. Today counts the one there is. */ past: boolean }) {
  const { t, many } = useD(), r = useR(), lang = wsLocale(), net = useNet()
  // One that was deleted counted that day: with the one before in its place it would be another building.
  const those = models.flatMap((x) => (x.d && !(past && x.gone.length) ? [x.d] : [])), has = useHas(those, useRestored()), here = has ? those.filter((d) => has.get(d.id)?.file !== false && d.fileId) : []
  const { sum, much, picked, list } = useChoose(here.map((d) => ({ s: d.id, name: [chainText(r, project, d) || d.fileName, d.label].join(' · '), bytes: d.size }))), all = models.filter((x) => x.d || (past && x.gone.length)).length
  if (!all || !has) return null
  // Deleted is not "not in this browser": its file may be here, and it is not opened as the one that counted.
  if (!those.length) return <p data-testid="day-3d" className={`mt-3 ${dim}`}>{t('The versions of that day were deleted, so they cannot be opened in 3D.')}</p>
  if (!here.length) return <p data-testid="day-3d" className={`mt-3 ${dim}`}>{t('The files of those versions are not in this browser, so they cannot be opened in 3D.')}</p>
  return (
    <div data-testid="day-3d" className="mt-4">
      <Primary className="!h-[44px] sm:!h-[36px]" disabled={!picked.length || !net} onClick={() => window.open(togetherUrl(project.id, picked.map((x) => `@${x.s}`), undefined, lang), '_blank')}>{much || here.length < all ? many('Open {{n}} in 3D/Open {{n}} in 3D', picked.length) : t('Open the models of that day')}</Primary>
      {here.length < all && <p className={`mt-1.5 ${dim}`}>{t('{{n}} of the {{all}} models are here', { n: here.length, all })}</p>}
      {much && <p className={`mt-1.5 ${dim}`}>{t('Together they are {{mb}}, and the browser may close the tab. Choose the ones that you need.', { mb: mbText(sum) })}</p>}
      {!net && <p role="status" className={`mt-1.5 ${dim}`}>{t('There is no network, and the 3D viewer comes from the web each time it is opened. Your photos, plans and models are still here.')}</p>}
      {list}
    </div>
  )
}
