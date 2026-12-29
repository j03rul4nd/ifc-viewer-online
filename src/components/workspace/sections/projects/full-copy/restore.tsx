// Bringing a copy back in: from its window, and from wherever it is dropped.
// It only adds. What did not come in is said by its name, in a window of its own.

import type { ReactNode } from 'react'
import { isZip, restoreFullBackup } from '../../../../../lib/workspace/projects/full-backup'
import { restoreBackup, type Lacking } from '../../../../../lib/workspace/projects/backup'
import { useRoundOn } from '../../round/on'
import { useJ, type Jt } from '../strings'
import Lacks from './Lacks'
import { useC } from './strings'
import { wsLocale } from '../../../i18n'
import { setCame, setPart, useHosted } from './what-lacks'

const LACKS: Record<Lacking, string> = { projects: 'all the projects', issues: 'the issues', work: 'the tasks and the conversations', problems: 'the problems of each version', rounds: 'the comparisons', decisions: 'what was decided', clashes: 'the clashes', files: 'the files', photos: 'the photos of the site' }
export const lacksText = (j: Jt, l: readonly Lacking[]): string => l.map((x) => j(LACKS[x])).join(', ')
/** A few names, and how many more. */
export const namesText = (l: readonly string[]): string => l.slice(0, 3).join(', ') + (l.length > 3 ? ` +${l.length - 3}` : '')

/** `rest` is the window of what is missing: whoever restores draws it. */
export function useRestore(setMsg: (s: string | null) => void): { restore: (l: readonly File[]) => Promise<void>; rest: ReactNode } {
  const j = useJ(), c = useC(), round = useRoundOn(), hosted = useHosted()
  const restore = async (l: readonly File[]): Promise<void> => {
    const f = l[0]
    if (!f) return
    const { before, compare } = await import('./changed-parts'), was = await before()
    // Several are the parts of one copy, in any order.
    const full = l.length > 1 || (await isZip(f)) ? await restoreFullBackup(l) : null, r = full ?? await restoreBackup(await f.text()), hollow = full?.ok ? full.hollow : undefined
    // What did not come in is said by its name, in a window: a line would not be read.
    const part = !!full?.ok && !!(full.short || full.lacks || full.shut || full.cut)
    // A document that had no file when the copy was made is not a copy that came in half.
    const lost = full?.ok ? (full.short ?? []).filter((x) => x.why !== 'not-in-copy') : [], half = !!full?.ok && !!(lost.length || full.lacks || full.shut || full.cut)
    setPart(part && full?.ok ? { of: full, more: restore } : null)
    // The versions that went with a choice that does not stand: what was looked for with them is looked for again.
    if (r.ok && r.gone?.length) { const { versionGone } = await import('../../round/again'); for (const x of r.gone) await versionGone(x.before, x.d).catch(() => undefined) }
    const diff = r.ok ? compare(was, await before()) : { changed: [], tasks: 0, opinions: 0, hours: [], booked: 0 }
    setCame(diff.changed, r.ok ? r.aside : undefined, diff.hours)
    setMsg(r.ok ? [half && c('The copy has not come in whole') + '.', full?.ok && full.lacks && full.lacks.map((l) => c('File {{n}} of {{of}} is missing', { n: l.part, of: l.of })).join(', ') + '.', lost.length > 0 && c('Without their file: {{list}}.', { list: namesText(lost.map((x) => x.name)) }), j(round ? 'Restored. New projects: {{p}}. New versions: {{d}}.' : 'Restored. New projects: {{p}}. New deliveries: {{d}}.', { p: r.projects, d: r.deliveries }), diff.tasks > 0 && j('New tasks: {{n}}.', { n: diff.tasks }), diff.opinions > 0 && c('New opinions about the solutions: {{n}}.', { n: diff.opinions }), r.ok && !!r.aside?.apart?.length && c('Decided here and in the copy, about the same thing: {{n}}.', { n: r.aside.apart.length }), diff.booked > 0 && c('New hours: {{n}} h.', { n: new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2 }).format(diff.booked) }), diff.changed.length > 0 && c('Of what you had, changed: {{n}}.', { n: diff.changed.length }), full?.ok && j('New files: {{n}}.', { n: full.files }), full?.ok && full.photos && j('New photos of the site: {{n}}.', { n: full.photos }), full?.ok && full.documents && c('New documents: {{n}}.', { n: full.documents }), full?.ok && full.heavy && c('New videos and scans: {{n}}.', { n: full.heavy }), full?.ok && full.photosMended && j('Photos of the site that have their picture again: {{n}}.', { n: full.photosMended }), full?.ok && full.photosLost && j('Photos of the site that are not whole here: {{n}}. Keep this copy: once there is room, restore it again.', { n: full.photosLost }), full?.ok && full.photosBare && j('Photos of the site that came without their picture: {{n}}. Drop them again on the site to add it.', { n: full.photosBare }), r.signs && j('Here you sign as {{name}}. If that is not you, change it in Settings.', { name: r.signs }), hollow && j('The copy came without the contents of {{list}}. Add those files again to open them here.', { list: namesText(hollow) }), round && r.tracked && j('New issues: {{n}}.', { n: r.tracked }), round && r.changed && j('Issues brought up to date: {{n}}.', { n: r.changed }), round && r.decided && j('New decisions: {{n}}.', { n: r.decided }), round && r.twice && j('About the same thing: {{list}}. Keep one of each.', { list: r.twice.slice(0, 5).map(([a, b]) => `#${a} = #${b}`).join(', ') + (r.twice.length > 5 ? ` +${r.twice.length - 5}` : '') }), r.filled && j('Versions that have their problems again: {{n}}.', { n: r.filled }), r.without && j('That copy was made without {{list}}: what there is here was not touched.', { list: lacksText(j, r.without) })].filter(Boolean).join(' ')
      : r.why === 'two-copies' ? c('Those files are of two different copies. Nothing changed. Choose the files of one copy only.') : r.why === 'damaged' ? c('The texts of this copy are damaged. Nothing changed. If you have another copy, or another file of this one, open that one.') : r.why === 'unread' ? j('This browser does not let us read what is kept here, so nothing was restored. Close the other tabs of this page and try again.') : r.why === 'no-room' ? j('Not saved: this browser has no storage left. Delete an old project or free some space.') : j('This file is not a projects backup. Nothing changed.'))
  }
  return { restore, rest: hosted ? null : <Lacks /> }
}
