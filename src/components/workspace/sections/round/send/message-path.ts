import { lastWord, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { newest } from '../view'
import { sendPath } from './SendBar'

/** Where the message to the person who has it is copied: the newest version of its own discipline. */
export function messagePath(i: Issue, p: Project | undefined): string | null {
  const d = p && (lastWord(i, p) ?? [...newest(p)].sort((a, b) => b.at.localeCompare(a.at))[0])
  return p && d ? sendPath(p.id, d.id) : null
}
