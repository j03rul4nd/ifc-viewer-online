/** Lower case without accents, so "validacion" finds "Validación". Thai and Japanese marks are letters, and stay. */
export const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()
