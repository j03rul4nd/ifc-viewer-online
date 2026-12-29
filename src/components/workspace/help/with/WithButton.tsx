// The way into it, at the foot of an entry of the help. What is on the screen is
// left only if none of its steps is there.

import { MousePointerClick } from 'lucide-react'
import { WITH } from '../../../../lib/workspace/help/with'
import { openWorkspace } from '../../sections/MyChecklist'
import { Quiet } from '../../ui'
import { seenAt } from './find'
import { doWith } from './run'
import { useWith } from './strings'

export default function WithButton({ id, onGo }: { id: string; onGo?: () => void }) {
  const g = useWith(), w = WITH[id]; if (!w) return null
  return <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { onGo?.(); if (!w.steps.some((s) => (s === w.steps[0] || s.start) && seenAt(s.at))) openWorkspace(w.place); doWith(id) }}><MousePointerClick size={16} aria-hidden />{g('Do it with me')}</Quiet>
}
