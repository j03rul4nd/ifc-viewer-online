/** "5 minutes ago", in the language of the screen; a date when it is more than a week. */
export function ago(iso: string, lang: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000), a = Math.abs(s)
  if (a > 7 * 86_400) return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso))
  const f = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
  return a < 60 ? f.format(0, 'minute') : a < 3600 ? f.format(Math.trunc(s / 60), 'minute') : a < 86_400 ? f.format(Math.trunc(s / 3600), 'hour') : f.format(Math.trunc(s / 86_400), 'day')
}
