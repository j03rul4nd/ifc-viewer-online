import { Suspense, lazy } from 'react'
import { closeAnswer, useAnswerOpen } from './paste'

const PasteAnswer = lazy(() => import('./PasteAnswer'))
export default function AnswerHost() { return useAnswerOpen() ? <Suspense fallback={null}><PasteAnswer onClose={closeAnswer} /></Suspense> : null }
