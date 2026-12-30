// Where the question and the result appear. One for the viewer and one for the
// workspace; nothing of it is loaded until somebody asks.

import { Component, Suspense, type ReactNode } from 'react'
import { closeCompare, useCompareAny, type Shown } from '../../../lib/compare/any/open'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import { page } from '../../workspace/page'

const CompareSheet = page(() => import('./CompareSheet'), true), CompareOver = page(() => import('./CompareOver'), true), DropQuestion = page(() => import('./DropQuestion'), true)
// Only in the workspace: the free viewer never loads it.
const ManyOver = page(() => import('./many/ManyOver'), true)
const atOnce = (s: Shown): boolean => !!s.several || (s.list.length > 2 && !s.pairs && isRoundOn() && !!document.getElementById('workspace-main'))

/** If it breaks, the page below goes on as it was. */
class Safe extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError(): { bad: boolean } { return { bad: true } }
  componentDidCatch(e: unknown): void { console.error('compare', e); closeCompare() }
  render(): ReactNode { return this.state.bad ? null : this.props.children }
}

export function CompareHost() {
  const asked = useCompareAny((s) => s.asked), shown = useCompareAny((s) => s.shown), dropped = useCompareAny((s) => s.dropped)
  if (!asked && !shown && !dropped) return null
  return <Safe><Suspense fallback={null}>{shown && (atOnce(shown) ? <ManyOver shown={shown} under={!!asked} /> : <CompareOver shown={shown} under={!!asked} />)}{asked && <CompareSheet asked={asked} />}{dropped && !asked && !shown && <DropQuestion dropped={dropped} />}</Suspense></Safe>
}
