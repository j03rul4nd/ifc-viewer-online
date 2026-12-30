// The clip of an entry of the help that is not about a model: a line of work,
// the hours of a week, a message and its answer.

import { useMemo } from 'react'
import { wsLocale } from '../../i18n'
import Clip from './Clip'
import { hoursScene, sendScene, workScene } from './scenes'
import { useC } from './strings'

export type ClipId = 'work' | 'hours' | 'send'
export default function HelpClip({ id, calm }: { id: ClipId; calm?: boolean }) {
  const c = useC(), locale = wsLocale(), scene = useMemo(() => (id === 'work' ? workScene(c) : id === 'hours' ? hoursScene(c, locale) : sendScene(c)), [id, c, locale])
  return <Clip key={id} scene={scene} calm={calm} />
}
