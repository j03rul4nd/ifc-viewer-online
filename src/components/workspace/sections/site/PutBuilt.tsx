// The report of a visit is written by a person. What was already said of the
// pieces those days is not written twice: one press puts it in the text, and
// from there it is theirs, to change or to take out.

import { useState } from 'react'
import { builtLines } from '../../../../lib/workspace/round-built/said'
import { builtThen } from '../../../../lib/workspace/round-built/check'
import { usePlaces } from '../../../../lib/evidence/rows'
import { localDayOf } from '../../../../lib/site/local-date'
import { builtSentences } from '../../../../lib/workspace/round-send/week'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { Quiet } from '../../ui'
import { useS as useSend } from '../round/send/strings'
import { wordOf } from '../round/send/word'
import { useS } from './strings'

export default function PutBuilt({ project, from, to, text, onPut }: { project: Project; /** yyyy-mm-dd, both in. */ from: string; to: string; text: string; onPut: (text: string) => void }) {
  const { t } = useS(), { tr, lang } = useSend(), places = usePlaces(project.id), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [put, setPut] = useState(''), [none, setNone] = useState(false)
  const all = places === 'loading' || !places.ok ? [] : builtLines(places.rows).filter((l) => l.day <= to), mine = all.filter((l) => l.day >= from), sign = mine.map((l) => `${l.row}${l.ids.length}`).join()
  // Put, and still there: a second press would say it twice.
  if (!mine.length || (put === sign && !!text.trim())) return null
  const write = async (): Promise<void> => {
    setBusy(true); setFailed(false)
    try {
      const force = new Map(project.deliveries.filter((d) => localDayOf(d.at) <= to).map((d) => [streamOf(d), d.id])), then = await builtThen(project, all, force)
      const said = builtSentences({ project, then, from, to, cls: wordOf(lang) }, tr, lang).join('\n')
      setNone(!said); if (said && !text.includes(said)) onPut([text.trimEnd(), said].filter(Boolean).join('\n\n'))
      if (said) setPut(sign)
    } catch { setFailed(true) } finally { setBusy(false) }
  }
  return <div className="mt-2"><Quiet data-testid="put-built" className="!h-auto min-h-[44px] sm:min-h-[34px] text-left" disabled={busy} onClick={() => void write()}>{t('Put in what was said to be built')}</Quiet>{none && <p role="status" className="mt-1 text-[14px]">{t('Nothing new: it had been said of days before.')}</p>}{failed && <p role="alert" className="mt-1 text-[14px] text-[var(--danger)]">{t('It could not be read, and nothing changed. Try again.')}</p>}</div>
}
