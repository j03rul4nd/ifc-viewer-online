import type { Way } from '../../../../lib/workspace/build/ways'
import type { BuildWords } from './strings'

/** A schedule by its name; planned and real of the same one, by what they are. */
export const wayText = ({ t }: BuildWords, w: Pick<Way, 'which' | 'name'>, all: readonly Way[]): string => { const what = w.which === 'real' ? t('What really happened') : t('What was planned'); return !w.name ? what : all.some((x) => x.name === w.name && x.which !== w.which) ? `${w.name}: ${what}` : w.name }
