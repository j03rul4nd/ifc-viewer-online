// What this browser cannot know of the others: said of here, and not of everybody.

import { useTogether } from '../../../lib/workspace/live/together'
import { inCompany } from '../../../lib/workspace/share/number'
import { useG } from './strings'

/** Another window may be looking for them this very minute. Null: the project is of nobody else. */
export function useNoSearchHere(project: string): string | null { const g = useG(); return inCompany(project) ? g('No search for clashes with these versions is here yet.') : null }
/** A scene does not go with its project. Null: there is nobody else in the company. */
export function useOnlyInThis(): string | null { const g = useG(); return useTogether().on ? g('only in this browser') : null }
