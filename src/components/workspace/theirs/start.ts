// The words of the company, before the first screen is drawn, and again when they
// change here or in another tab. Nothing is brought when there are none.

import { i18n } from '../../../i18n'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import { useTheirWords } from '../../../lib/workspace/theirs/my-words'
import { onTheirs } from '../../../lib/workspace/theirs/store'
import { onWords } from '../../../lib/workspace/theirs/words'

let begun = false
// If it does not arrive, our words stay until the page is loaded again: a browser does not ask twice for a file that failed.
// eslint-disable-next-line react-hooks/rules-of-hooks
const use = (): Promise<void> => useTheirWords(isRoundOn()).catch(() => undefined)
export async function startWords(): Promise<void> {
  if (!begun) {
    begun = true
    onTheirs(() => { void use() })
    // Every text asks again: it is what react-i18next listens to.
    onWords(() => { i18n.emit('loaded', {}) })
  }
  // A company without its words is better than no workspace.
  await use()
}
