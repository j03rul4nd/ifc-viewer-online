// Every key of the workspace, once: the screens ask here if it is theirs, and
// the page that shows them is made of this same list (components/workspace/acts/Keys).

import { singleKeys } from '../single-keys'

export type KeyId = 'search' | 'keys' | 'link' | 'new' | 'next' | 'before' | 'filter' | 'undo' | 'again' | 'move' | 'do' | 'menu' | 'back' | 'answers' | 'seen' | 'left' | 'takeBack' | 'all' | 'view'
export type Where = 'everywhere' | 'box' | 'work' | 'review' | 'scene'
export interface Key { id: KeyId; where: Where; /** `mod` is Ctrl, or the one of Apple. */ press: ReadonlyArray<readonly string[]> }
export const KEYS: readonly Key[] = [
  { id: 'search', where: 'everywhere', press: [['mod', 'K']] }, { id: 'link', where: 'everywhere', press: [['Y']] }, { id: 'keys', where: 'everywhere', press: [['?']] },
  { id: 'move', where: 'box', press: [['↑'], ['↓']] }, { id: 'do', where: 'box', press: [['↵']] }, { id: 'menu', where: 'box', press: [['Tab']] }, { id: 'back', where: 'box', press: [['Esc']] },
  { id: 'new', where: 'work', press: [['C']] }, { id: 'next', where: 'work', press: [['J']] }, { id: 'before', where: 'work', press: [['K']] }, { id: 'filter', where: 'work', press: [['/']] }, { id: 'undo', where: 'work', press: [['mod', 'Z']] }, { id: 'again', where: 'work', press: [['mod', 'Shift', 'Z'], ['mod', 'Y']] },
  { id: 'answers', where: 'review', press: [['1'], ['2'], ['3']] }, { id: 'seen', where: 'review', press: [['J'], ['→']] }, { id: 'left', where: 'review', press: [['K'], ['←']] }, { id: 'takeBack', where: 'review', press: [['U']] }, { id: 'all', where: 'review', press: [['L']] },
  { id: 'view', where: 'scene', press: [['V']] },
]
type Pressed = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>
/** The one of one letter is off for whoever turned them off: with dictation a spoken word presses them. */
export function isKey(id: KeyId, e: Pressed): boolean {
  const k = KEYS.find((x) => x.id === id)!, mod = e.ctrlKey || e.metaKey
  return !e.altKey && k.press.some((p) => { const last = p[p.length - 1], m = p.includes('mod'); return m === mod && (m || /^[A-Z]$/.test(last) ? p.includes('Shift') === e.shiftKey : true) && (m || singleKeys()) && e.key.toLowerCase() === last.toLowerCase() })
}
