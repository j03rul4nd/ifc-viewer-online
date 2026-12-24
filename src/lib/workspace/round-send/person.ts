/** "Marta", "marta " and "MARTA" are one person: names are told apart as the lists of issues do, without case. */
export const personKey = (name: string): string => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
