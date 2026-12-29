// What the example has, for who has not opened it yet: the same names, people,
// days and faults that are inside (things.test.ts reads the pack and compares).
// Words: those of the example itself (lib/workspace/example/corner/words).

export type Shown = 'whole' | 'clash' | 'walls' | 'column' | 'door' | 'duct'
export interface Thing { word: string; who: string; /** Days from today. */ in: number; picture?: Shown }
export const THINGS: readonly Thing[] = [
  { word: 'issue.photo', who: 'Leila', in: 1, picture: 'duct' }, { word: 'issue.clash', who: 'Jonas', in: 2, picture: 'clash' }, { word: 'task.window', who: 'Marta', in: 3 },
  { word: 'issue.door', who: 'Marta', in: 4, picture: 'door' }, { word: 'task.photos', who: 'Leila', in: 5 }, { word: 'task.plan', who: 'Jonas', in: 6 },
]
/** What the client asks, and how many things of the last version of the architecture do not meet it. */
export const ASKED: ReadonlyArray<[word: string, wrong: number]> = [['ask.doors', 1], ['ask.windows', 1], ['ask.rooms', 0], ['ask.walls', 0]]

// Only their addresses: none is asked for until it is on the screen.
const FILES = import.meta.glob<string>('../../covers/examples/corner/*.webp', { query: '?url', import: 'default', eager: true })
export const pictureOf = (s: Shown, theme: 'light' | 'dark'): string => FILES[`../../covers/examples/corner/${s}-${theme}.webp`]
