// An issue as something with a link: by its guid, that is the same in every computer.

import type { Issue } from '../../../../lib/workspace/issues/model'
import { dayText } from '../../dates'
import type { Linked } from '../../links/useLink'
import { statusText } from './shared'

export const linkedIssue = (tt: Parameters<typeof statusText>[0], i: Issue): Linked => ({ of: { kind: 'issue', project: i.projectId ?? '', id: i.guid }, name: i.title, facts: [statusText(tt, i.status), i.due && dayText(i.due)], changed: i.updated, has: [i.assignee], wrote: i.author })
