import { Suspense } from 'react'
import { page } from '../../../page'
import { closeAnswer, useAnswerOpen } from './paste'

const PasteAnswer = page(() => import('./PasteAnswer')), AnswerIssue = page(() => import('./AnswerIssue'))
export default function AnswerHost() {
  const open = useAnswerOpen()
  return open && <Suspense fallback={null}>{open === 'paste' ? <PasteAnswer onClose={closeAnswer} /> : <AnswerIssue key={open.guid} guid={open.guid} onClose={closeAnswer} />}</Suspense>
}
