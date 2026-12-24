const num = (n: number, lang: string, digits = 0): string => n.toLocaleString(lang, { maximumFractionDigits: digits })
/** "9 cm", "1.25 m", "12 mm". */
export function lengthText(m: number, lang: string): string {
  const a = Math.abs(m)
  return a >= 0.995 ? `${num(a, lang, 2)} m` : a >= 0.0095 ? `${num(a * 100, lang, 1)} cm` : `${num(a * 1000, lang)} mm`
}
