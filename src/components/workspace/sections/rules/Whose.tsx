// Under the name of a rule set of a company: whose it is, and who can say yes to
// it, for whoever cannot. One line, and only when something cannot be done.

import { othersSign, useTogether } from '../../../../lib/workspace/live/together'
import { firstName } from '../../together/Face'
import { said } from '../../together/NotHere'
import { useR } from './rules-i18n'

export interface Signers { /** The company has said who they are. */ known: boolean; names: string[]; /** "Tomeu and Inma" */ said: string }
/** Who else can approve the rules of the company. */
export function useSigners(): Signers {
  useTogether(); const l = othersSign(), names = (l ?? []).flatMap((p) => (p.name?.trim() ? [firstName(p.name)] : []))
  // Somebody who has not written their name yet is somebody too: then nobody is alone.
  return { known: !!l && names.length === l.length, names, said: said(names) }
}
export function Whose({ is, signers }: { is: 'read' | 'only' | 'on-way' | null; signers: Signers }) {
  const r = useR(), who = signers.said
  if (!is) return null
  return <p role="status" data-testid={`rules-${is}`} className={`mt-1.5 max-w-[62ch] text-[13px] ${is === 'on-way' ? 'text-[var(--warn)]' : 'text-[var(--text-dim)]'}`}>{
    is === 'on-way' ? r('Your approval has not gone out yet: it goes by itself when there is a connection. Until then no project can use it.')
      : is === 'read' ? (who ? r('You read these rules. {{who}} can change and approve them.', { who }) : r('You read these rules. Whoever manages your company can change and approve them.'))
        : who ? r('Only on this computer. {{who}} can add rules to the company.', { who }) : r('Only on this computer. Whoever manages your company can add rules to it.')
  }</p>
}
