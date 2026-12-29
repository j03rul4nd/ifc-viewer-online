import { describe, expect, it } from 'vitest'
import { elsewhere, pictures } from './elsewhere'
import { mentions } from './mentions'
import { pageRows } from './open-annex'

const page = (...lines: string[]): string[][] => lines.map((l) => [l])

describe('what is not in the document', () => {
  it('names the annexes with data that are in another file, and not the ones that begin in this one', () => {
    const pages = [page('Contents', 'Annex B Room data 12'), page('The attributes of each element are in Annex A3.', 'The classification codes follow Annex B.'), page('Annex B', 'Room data')]
    expect(elsewhere(pages)).toEqual([{ name: 'Annex A3', page: 2 }])
    expect(elsewhere(pages, 'Project_Annex_A3')).toEqual([])
  })
  it('a list of annexes is not the annexes, and an annex of a law is of the law', () => {
    expect(elsewhere([page('- Anlage 1: BIM-Standards', '- Anlage 2: Objektkatalog', '- Anlage 3: Attribute')]).map((x) => x.name)).toEqual(['Anlage 1', 'Anlage 2', 'Anlage 3'])
    expect(elsewhere([page('I parametri secondo l’Allegato I.9 del D.Lgs 36/2023 e le proprietà dell’Allegato II del Decreto')])).toEqual([])
    expect(elsewhere([page('The insurance is in Annex C.')])).toEqual([])
  })
  it('says which pages are pictures', () => {
    const full = page('words '.repeat(80)), blank = page('12')
    expect(pictures([full, blank, blank, full], new Set([2]))).toEqual([2]) // the third is blank, not a picture
    expect(pictures([blank, full, full, blank], new Set([1, 3, 4]))).toEqual([]) // covers, and one with its words
  })
})

// Sentences written by us in the way tenders write them; no published text.
describe('a tender in more languages', () => {
  const said = (s: string): Array<[string, string]> => mentions([s]).map((m) => [m.topic, m.level])
  it('Hebrew', () => {
    expect(said('כל חדר במודל יכלול את הפרמטר מספר חדר. גודל הקובץ לא יעלה על 250 מגה. מערכת הקואורדינטות תהיה רשת ישראל החדשה. יש להעביר דוח התנגשויות.')).toEqual([['rooms', 'asked'], ['position', 'asked'], ['size', 'asked'], ['clashes', 'asked']])
    expect(said('אין צורך לציין את שם המפלס במודל.')).toEqual([['storeys', 'no']])
  })
  it('Polish, Swedish and Czech', () => {
    expect(said('Każdy element modelu musi posiadać parametr odporność ogniowa.')).toEqual([['fire', 'asked']])
    expect(said('Modellen ska innehålla egenskapen rumsnummer.')).toEqual([['rooms', 'asked']])
    expect(said('Každý prvek modelu musí mít vlastnost požární odolnost.')).toEqual([['fire', 'asked']])
  })
  it('German codes', () => {
    expect(mentions(['Alle Bauteile sind nach DIN 276 zu klassifizieren.'])[0]).toMatchObject({ topic: 'code', level: 'asked', value: 'DIN 276' })
  })
  it('shows the whole word it found', () => expect(mentions(['Wykonawca musi przedstawić raport kolizji.'])[0].quotes[0].hit).toBe('kolizji'))
  it('reads a Hebrew page from its right side, with its Latin words the right way round', () => {
    const p = (text: string, x: number, w: number, y = 700) => ({ text, x, y, w, h: 10 })
    expect(pageRows([p('Level', 200, 25), p('of', 228, 10), p('Development', 241, 60), p('פירוט לפי', 305, 50), p('חדר', 400, 20, 680), p('250', 200, 20, 680), p('כל האובייקטים במודל יכללו את הנתונים', 200, 220, 660)])).toEqual([['פירוט לפי Level of Development', ''], ['חדר', '250'], ['כל האובייקטים במודל יכללו את הנתונים']].map((r) => expect.arrayContaining(r.filter(Boolean))))
  })
})
