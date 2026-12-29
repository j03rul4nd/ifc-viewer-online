// ─── The dates of a tender ───────────────────────────────────────────────────
// "The BIM plan, one month after signing", "models every month with the
// certificate". No rule can check them, and who reads a list of rules thinks
// that is all there is. So the sentences with a time and a delivery next to it
// are shown, with their page, as they are written: no date is worked out.
// How long the contract lasts and when what is bought has to arrive are shown
// too, and apart: they are not the delivery of a model.
//
// Pure. Spanish, Catalan, Portuguese, French, Italian, German, English, Dutch,
// Norwegian, Danish and Swedish.

import { fold, inIndex } from './mentions'

export interface Deadline { page: number; before: string; hit: string; after: string; /** Of the whole contract, or of what is bought: not of a model. */ of?: 'contract' }

const N = '(?:\\(?\\d{1,3}\\)? ?|(?:un|una|uno|dos|dues|tres|tre|trois|deux|due|duas|dois|cuatro|quatre|quattro|quatro|cinco|cinc|cinq|cinque|seis|sis|six|sei|siete|set|sept|sette|sete|ocho|vuit|huit|otto|oito|diez|deu|dix|dieci|dez|quince|quinze|quindici|veinte|vint|vingt|venti|vinte|treinta|trenta|trente|trinta|one|two|three|four|five|seven|eight|ten|fifteen|twenty|thirty|ein|eine|einem|einer|zwei|drei|vier|funf|sechs|acht|zehn|een|twee|drie|vijf|zes|tien|en|to|fire|fem|seks|sex|ti|tva|fyra)\\)? )'
const UNIT = '(?:dias?|dies|jours?|giorni?|tag(?:e|en)?|(?:arbeits|werk|kalender)tage?n?|(?:working |calendar |business )?days?|werkdagen|arbeidsdage?r?|dagen|dager|dage|dagar|semanas?|setmanas?|semaines?|settiman[ae]|wochen?|weeks?|weken|uker?|uger?|veckor?|mes(?:es)?|mesos|mois|mesi|monat(?:e|en|s)?|months?|maand(?:en)?|maneder?|manader?|horas?|hours?|stunden)'
/** Again and again: "mensuales", "wöchentlich", "every month". */
const EVERY = `\\b(?:mensual(?:es|s|mente|ment)?|mensa(?:l|is|lmente)|mensuel(?:s|les?|lement)?|mensil(?:e|i|mente)|monatlich\\w*|monthly|maandelijks\\w*|manedlig\\w*|semanal(?:es|mente)?|semanais|setmanal(?:s|ment)?|hebdomadaires?(?:ment)?|settimanal(?:e|i|mente)|wochentlich\\w*|weekly|wekelijks\\w*|ukentlig\\w*|quincenal(?:es|mente)?|quinzena(?:l|ls|is|lmente|lment)|bimensuel(?:s|les?)?|zweiwochentlich\\w*|fortnightly|tweewekelijks\\w*|trimestra(?:l|les|ls|is|lmente|lment)|trimestriel(?:s|les?|lement)?|vierteljahrlich\\w*|quarterly|(?:cada|every|each|chaque|ogni|jede[nrs]?|elke|iedere|hver|varje) (?:mes|month|mois|mese|monat|maand|maned|manad|semana|setmana|week|semaine|settimana|woche|uke|uge|vecka|quinze(?:na|ne)|quincena|trimestre|quarter|quartal))\\b`
const TIME = new RegExp(`(?:(?<![a-z\\d.,])${N}(?:\\([^)]{1,14}\\) ?)?(?:dias? )?${UNIT}\\b(?: (?:habiles|naturales|laborables|habils|naturals|uteis|ouvres|ouvrables|calendaires|lavorativi|working|calendario?s?|business|werkdagen))?)|${EVERY}`, 'g')
const GIVEN = /\bbim\b|\bmodelos?\b|\bmodels?\b|\bmodells?e?n?\b|\bmaquettes?\b|\bmodelli?o?\b|\bifc\b|\bpeb\b|\bbep\b|\bbap\b|\bpgi\b|\bpeib\b/
const HANDED = /entreg|entregable|lliura|presenta|remit|facilita|livrable|livraison|remis|consegn|abgabe|ubergabe|ubergeben|vorzulegen|liefer|deliver|submit|submission|issue|opleveri|indienen|aanlever|levering|overlever|leverans|plazo|termini|prazo|delai|scadenz|\bfrist|deadline|actualiz|actualitz|atualiz|mise a jour|aggiorna|aktualisier|\bupdate|firma|formaliza|signature|unterzeichn|adjudicac|award|zuschlag|reunion|reunio|besprechung|meeting|certificac|hito|\bfites?\b|milestone|meilenstein/
/** How long something is kept, guaranteed or was worked before is not a delivery. */
const OTHER = /garanti|gewahrleist|warranty|experiencia|experience|erfahrung|ultimos|last \w+ years|penali|sancion|factura|invoice|\bpago\b|payment|recurso|alegacion|licenci|conservar|custodia|observatorio|indicador/
/** What is made of the site itself again and again, whatever it is kept in: photos, scans, flights. */
const RECORD = '(?:\\bfoto(?:s|grafi\\w*|grametri\\w*)?|\\bphoto(?:s|graph\\w*|grammetr\\w*)?|\\blichtbild\\w*|escane\\w*|escaneig\\w*|laser ?scan\\w*|laserscan\\w*|scansion\\w*|digitalizac\\w* laser|(?:vuelos?|vols?|voos?|flight|flug|bilder) [^.;:]{0,20}?dro[nh]\\w*)'
const SITE = new RegExp(`${RECORD}[^.;:]{0,25}?${EVERY}|${EVERY}[^.;:]{0,25}?${RECORD}`)

// ── Of the contract ──────────────────────────────────────────────────────────
// Only the words that name such a time, and the time in the same sentence: "three
// years" alone is a guarantee, an experience, a fine.
const YEARS = '(?:anos?|anys?|ans|annees?|anni|jahre?n?|years?|jaar|jaren|ar)'
const LONG = `(?<![a-z\\d.,])${N}(?:\\([^)]{1,14}\\) ?)?(?:${UNIT}|${YEARS})\\b(?: (?:habiles|naturales|laborables|habils|naturals|uteis|ouvres|ouvrables|calendaires|lavorativi|naturali|consecutivi|corridos|calendario?|working|calendar|business)(?: days?)?)?`
const THE = '(?:de |del |de la |de las |de los |dels? |de les |d.|do |da |dos |das |du |des |della? |dell.|dei |degli |para |per |per la |per l.|pour |pour la )*'
const WHAT = '(?:entrega|ejecucion|suministros?|contratos?|contratacion|las obras?|obras?|trabajos|los trabajos|duracion|prestacion|servicios?|lliurament|execucio|subministrament|contracte|obres|execucao|fornecimento|vigencia|empreitada|livraison|execution|marche|fourniture|travaux|consegna|esecuzione|fornitura|lavori|appalto|contratto|servizio)'
const HEADS = [
  `(?:plazos?|terminis?|prazos?|delais?|termin[ei]|tempo utile) (?:\\w+ ){0,2}?${THE}${WHAT}\\b`,
  `(?:duracion|vigencia|durada|duracao|duree|durata) (?:\\w+ ){0,2}?${THE}(?:contratos?|contrat|contracte|marche|contratto|appalto|empreitada|suministro|servicio|accord-cadre)\\b`,
  '\\b(?:lieferfrist|lieferzeit|ausfuhrungsfrist|ausfuhrungszeit|vertragslaufzeit|vertragsdauer|leistungszeitraum|bauzeit)\\b', 'laufzeit des (?:vertrag\\w*|rahmenvertrag\\w*)',
  '\\b(?:delivery|lead|contract|completion|execution) (?:period|time|term|duration)\\b', '\\b(?:period of performance|term of (?:the|this) (?:contract|agreement)|duration of (?:the|this) (?:contract|agreement|works))\\b',
  '\\b(?:levertijd|leveringstermijn|uitvoeringstermijn|contractduur|contractsduur)\\b', 'looptijd van de (?:overeenkomst|opdracht|raamovereenkomst)',
  '\\b(?:leveringstid|leveringsfrist|kontraktsperiode|avtaleperiode|leveranstid|avtalstid|kontraktstid)\\w*', '(?:kontraktens|aftalens|avtalets) (?:varighed|varighet|langd|lopetid)',
  // "Fase 2 (anteproyecto), en el plazo de 60 días", "to finish the works within 40 days".
  '\\b(?:fase|phase|etapa) (?:\\d{1,2}|[ivx]{1,4})\\b[^.;]{0,90}? (?:en (?:el|un)|no|num|nel|dans (?:le|un)|en el) (?:plazo|prazo|termini|termine|delai)\\b',
  '\\b(?:concluir|terminar|finalizar|acabar|ejecutar|executar|ultimare|completare|achever|terminer)\\w*(?: \\w+){0,3} (?:obras?|trabajos|obres|trabalhos|lavori|travaux) (?:en (?:el|un)|no|num|nel|dans (?:le|un)) (?:plazo|prazo|termini|termine|delai)\\b',
].join('|')
const OF_CONTRACT = new RegExp(`(?:${HEADS})(?:(?!\\b(?:plazo|termini|prazo|delai))[^;]){0,150}?(?<time>${LONG})`, 'g')
/** With one of these it is another time, or another matter has begun. */
const AWAY = /\. ?[a-z¿]|garanti|penal|sancion|multa|experienc|ultimos|factura|\bpago|recurso|antes de|amplia|prorrog|retras|demora|solicit/
/** Said of a model or of its plan, it is a delivery like the others. */
const MODEL = /\bbim\b|\bmodelos? (?!de contrat)|\bmodels?\b|\bmodells?e?n?\b|\bmaquettes?\b|\bmodelli\b|\bifc\b|\bpeb\b|\bbep\b|\bbap\b/

/** "The monthly certificates": the month is theirs. It is a delivery when the same sentence hands something in with them. */
const PAID = /(?:certificac\w*|(?<=certi ?- ?)ficac\w*|certificad\w*|certificazion\w*|abrechnung\w*|facturac\w*|\bsal)(?: de obra)?,? $/
const WITH = /entreg|entrega|lliura|adjunt|presenta|remit|aport|suministr|consegn|livr|remis|liefer|ubergeb|submit|deliver/

/** Who does it is not what is handed in. */
const PERSON = /bim[- ](?:manager|coordinador\w*|coordinator\w*|coordonnat\w*|(?:gesamt)?koordinator\w*|modelador\w*|modeller|regisseur|responsab\w*)/g
/** What the columns of a table of dates are called. */
const HEADING = /entregable|entrega\b|lliurable|livrable|deliverable|plazo|termini\b|prazo|delai|frist|deadline|milestone|meilenstein|\bhitos?\b/
const rowsUp = (s: string, line: number, rows = 2): number => { let k = line; for (let n = 0; n < rows && k > 0; n++) k = s.lastIndexOf('\n', k - 2) + 1; return k }
const rowsDown = (s: string, to: number): number => { let k = to; for (let n = 0; n < 3; n++) { const e = s.indexOf('\n', k); if (e < 0) return s.length; k = e + 1 } return k }

const MAX = 40, letter = /\p{L}/u

/** `pages`: the text of each page; a line of its own for each paragraph and each row of a table. */
export function deadlines(pages: readonly string[]): Deadline[] {
  const out: Deadline[] = []
  pages.forEach((given, i) => {
    const src = given.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[^\S\n\u2003]+/g, ' '), t = fold(src).replace(/\s/g, ' '), here: Array<{ from: number; d: Deadline }> = []
    const put = (from: number, to: number, of?: 'contract'): void => {
      let a = Math.max(0, from - 130), b = Math.min(src.length, to + 90)
      while (a > 0 && letter.test(src[a - 1]) && letter.test(src[a])) a++
      while (b < src.length && letter.test(src[b - 1]) && letter.test(src[b])) b--
      const plain = (s: string): string => s.replace(/\s+/g, ' ')
      here.push({ from, d: { page: i + 1, before: `${a ? '…' : ''}${plain(src.slice(a, from))}`, hit: plain(src.slice(from, to)), after: `${plain(src.slice(to, b))}${b < src.length ? '…' : ''}`, ...(of ? { of } : {}) } })
    }
    const taken: Array<[number, number]> = []
    for (const m of t.matchAll(OF_CONTRACT)) {
      const { time } = m.groups!, to = m.index + m[0].length, from = to - time.length
      const start = Math.max(t.lastIndexOf('. ', m.index), src.lastIndexOf('\n', m.index)) + 1
      if (AWAY.test(m[0]) || MODEL.test(t.slice(start, to)) || inIndex(t.slice(Math.max(0, m.index - 80), to + 80))) continue
      taken.push([from, to]); put(from, to, 'contract')
    }
    let last = -400
    for (const m of t.matchAll(TIME)) {
      const from = m.index, to = from + m[0].length
      if (taken.some(([a, b]) => from < b && to > a)) continue
      // Two in one sentence are one; two numbered rows of a table are two.
      const line = src.lastIndexOf('\n', from) + 1
      if (from - last < 200 && !(last >= 0 && line > last && /^\d{1,2}(?:\.\d{1,2})*\.?[ \u2003]/.test(src.slice(line, line + 12)))) continue
      // What is in a table is explained by the rows next to it, not by the paragraph after it.
      const row = src.slice(line, (src.indexOf('\n', from) + 1 || src.length + 1) - 1).includes('\u2003'), up = row ? rowsUp(src, line) : 0, down = row ? rowsDown(src, to) : src.length
      const near = t.slice(Math.max(up, from - 170), Math.min(down, to + 120)).replace(PERSON, ' '), close = t.slice(Math.max(0, from - 110), to + 80)
      if (OTHER.test(close) || inIndex(near)) continue
      if (!(GIVEN.test(near) && (HANDED.test(near) || (row && HEADING.test(t.slice(rowsUp(src, line, 12), line))))) && !SITE.test(t.slice(Math.max(0, from - 60), to + 60))) continue
      if (PAID.test(t.slice(Math.max(0, from - 40), from))) {
        const l = src.slice(Math.max(0, line, from - 170), from), r = src.slice(to, to + 170)
        if (!WITH.test(fold(l.slice(l.search(/(?:\. |[•▪●\uf000-\uf0ff])(?!.*(?:\. |[•▪●\uf000-\uf0ff]))/) + 1) + r.split(/\. |[•▪●\uf000-\uf0ff\n]/)[0]))) continue
      }
      last = from
      put(from, to)
    }
    out.push(...here.sort((a, b) => a.from - b.from).map((x) => x.d))
  })
  return out.slice(0, MAX)
}
