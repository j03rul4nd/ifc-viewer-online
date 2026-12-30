// All the models of a project at once, in the viewer, on the page of the
// project. When together they are too much for a tab, it is chosen which ones.

import { useEffect, useMemo } from 'react'
import { positionsOf } from '../../../../lib/evidence/positions'
import { usePlaces } from '../../../../lib/evidence/rows'
import { lookOf } from '../../../../lib/workspace/open-together'
import { newest } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { togetherUrl } from '../../../../lib/workspace/together-url'
import { wsLocale } from '../../i18n'
import { Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { useR } from '../round/strings'
import { readyForTheViewer } from '../round/ready'
import { chainText } from '../round/words'
import { useHas, useRestored } from '../../../../lib/workspace/keep/state'
import { lostText } from './gone'
import AskedLines from './AskedLines'
import { mbText, useChoose } from './Choose'
import { useS } from './strings'
import { useNet } from './useNet'

export default function TogetherLine({ project, brief }: { project: Project; /** Under the picture of the project: with nothing to warn about, only its button. */ brief?: boolean }) {
  const { t, many } = useS(), r = useR(), lang = wsLocale(), places = usePlaces(project.id), look = useMemo(() => (places === 'loading' ? null : lookOf(places.rows)), [places])
  // The project keeps its versions when their files are deleted in Files: those are counted, and they do not open.
  const each = newest(project).filter((d) => d.fileId), has = useHas(each, useRestored()), away = each.filter((d) => has?.get(d.id)?.file === false), all = each.filter((d) => !away.includes(d)).map((d) => ({ s: streamOf(d), name: chainText(r, project, d) || d.fileName, bytes: d.size })), { sum, much, picked, list } = useChoose(all)
  const net = useNet(), here = all.length > 0 ? each.map((d) => d.id).join() : ''
  useEffect(() => { if (here) readyForTheViewer(project.id) }, [project.id, here])
  if (!each.length || (each.length < 2 && !all.length)) return null
  const those = (l: readonly string[] = []): string[] => l.flatMap((s) => all.find((x) => x.s === s)?.name ?? []), odd = those(look?.odd)
  // Said until somebody puts it: a position of its own answers it.
  const lost = those(look?.lost?.filter((s) => places !== 'loading' && !positionsOf(places.rows).has(s)))
  const button = (className: string): JSX.Element | null => (all.length > 0 ? <Quiet className={className} disabled={!picked.length || !net} onClick={() => window.open(togetherUrl(project.id, much ? picked.map((x) => x.s) : null, undefined, lang), '_blank')}>{each.length < 2 ? t('Open in 3D') : much || away.length ? many('Open {{n}} in 3D/Open {{n}} in 3D', picked.length) : t('Open all together')}</Quiet> : null)
  if (each.length < 2 || brief && !much && !away.length && !look && !odd.length && !lost.length && net) return <div data-testid="project-together" className="mt-3">{button('!h-[44px] sm:!h-[36px]')}{places !== 'loading' && <AskedLines project={project} rows={places.rows} lang={lang} />}</div>
  return (
    <div data-testid="project-together" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0">
        <h3 className="text-[15px] font-medium">{t('All the models together')}</h3>
        <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{much ? t('Together they are {{mb}}, and the browser may close the tab. Choose the ones that you need.', { mb: mbText(sum) }) : away.length ? [t('{{n}} of the {{all}} models are here', { n: all.length, all: each.length }), ...(all.length ? [mbText(sum)] : [])].join(' · ') : `${many('{{n}} model/{{n}} models', all.length)} · ${mbText(sum)}`}</p>
        {away.length > 0 && <p data-testid="project-away" className="mt-1 text-[13.5px]">{lostText(lang, project, away.map((d) => ({ stream: streamOf(d), d })))}</p>}
        {look && <p className="mt-1 text-[13.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{t('They open as they were in “{{name}}”.', { name: look.name })}</p>}
        {odd.length > 0 && <p className="mt-1 text-[13.5px]">{t('{{list}}: stretched or leaning in the viewer. That is not kept, and here it is as in its file.', { list: listText(lang, odd) })}</p>}
        {lost.length > 0 && <p className="mt-1 text-[13.5px]">{t('{{list}}: moved in the viewer, but the file of the set does not say from where, or it is another version. Here it is as in its file.', { list: listText(lang, lost) })}</p>}
        {places !== 'loading' && <AskedLines project={project} rows={places.rows} lang={lang} />}
        {!net && all.length > 0 && <p role="status" className="mt-1 text-[13.5px]">{t('There is no network, and the 3D viewer comes from the web each time it is opened. Your photos, plans and models are still here.')}</p>}
        {list}
      </div>
      {button('!h-[44px] sm:!h-[36px] justify-self-start')}
    </div>
  )
}
