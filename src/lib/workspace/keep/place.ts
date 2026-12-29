// What is open on this page, for whoever has to know it without the rest of ../live.

let id = ''
export const isOpenHere = (x: string): void => { id = x }
export const openHere = (): string => id
