// ─── Is the founder offer still open? ────────────────────────────────────────
// The one answer for the app, the page generators and the script on the pages.
// The offer runs through its whole closing day, Madrid time.

import { PRICES } from './plans'

/** First instant (ms) after the closing day in Madrid. `day` is YYYY-MM-DD. */
export function founderOfferEnd(day: string = PRICES.founder.closesOn): number {
  // Midnight with the winter offset; in summer that is already 01:00 in Madrid.
  const winter = Date.parse(`${day}T24:00:00+01:00`)
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(winter)
  return Number(hour) === 1 ? winter - 3_600_000 : winter
}

export function founderOfferOpen(now: Date | number = Date.now(), day?: string): boolean {
  return Number(now) < founderOfferEnd(day)
}
