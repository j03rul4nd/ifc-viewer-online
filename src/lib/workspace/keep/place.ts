// What is open on this page, for whoever has to know it without the rest of ../live.

let id = ''
export const isOpenHere = (x: string): void => { id = x }
export const openHere = (): string => id
/** A menu of its row is open: somebody is about to change it. */
export const inHand = (key: string): boolean => typeof document !== 'undefined' && typeof document.querySelectorAll === 'function' && [...document.querySelectorAll<HTMLElement>('li [data-row]')].some((x) => x.dataset.row === key && !!x.closest('li')?.querySelector('[aria-expanded=true]'))
