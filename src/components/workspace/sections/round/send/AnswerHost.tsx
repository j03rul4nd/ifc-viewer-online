import { Suspense, lazy } from 'react'
import { closeAnswer, useAnswerOpen } from './paste'

const PasteAnswer = lazy(() => import('./PasteAnswer')), AnswerIssue = lazy(() => import('./AnswerIssue'))
export default function AnswerHost() {
  const open = useAnswerOpen()
  return open && <Suspense fallback={null}>{open === 'paste' ? <PasteAnswer onClose={closeAnswer} /> : <AnswerIssue key={open.guid} guid={open.guid} onClose={closeAnswer} />}</Suspense>
}
