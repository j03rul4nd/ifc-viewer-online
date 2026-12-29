import { describe, expect, it } from 'vitest'
import { understand, type Around } from './understand'

const people = [{ id: 'm1', name: 'Joel Ruiz', initials: 'JR' }, { id: 'Ana Gil', name: 'Ana Gil', initials: 'AG' }, { id: 'Marta', name: 'Marta', initials: 'M' }, { id: 'Luis Pi', name: 'Luis Pi', initials: 'LP' }, { id: 'Luis Sanz', name: 'Luis Sanz', initials: 'LS' }, { id: 'Rosa', name: 'Rosa', initials: 'R' }]
const projects = [{ id: 'p1', name: 'Casa del muro' }, { id: 'p2', name: 'Nave' }]
// Sunday 27 December 2026.
const at = (locale = 'es', off: string[] = []): Around => ({ people, projects, locale, now: new Date(2026, 11, 27, 10), off: new Set(off) })
const says = (line: string, locale = 'es', off: string[] = []): string => { const u = understand(line, at(locale, off)); return [u.title, ...['who', 'label', 'high', 'day', 'project'].flatMap((k) => u.parts.filter((p) => p.kind === k)).map((p) => (p.kind === 'who' ? p.who : p.kind === 'day' ? p.day : p.kind === 'project' ? p.project : p.kind === 'label' ? `#${p.label}` : '!'))].join(' | ') }

describe('what a line means', () => {
  it('a day, a person and a project at the end, in any order', () => {
    expect(says('Revisar la losa mañana Ana')).toBe('Revisar la losa | Ana Gil | 2026-12-28')
    expect(says('Revisar la losa Ana Gil el viernes')).toBe('Revisar la losa | Ana Gil | 2027-01-01')
    expect(says('Revisar la losa en Casa del muro 15/1 Marta')).toBe('Revisar la losa | Marta | 2027-01-15 | p1')
    expect(says('Check the slab tomorrow Ana', 'en')).toBe('Check the slab | Ana Gil | 2026-12-28')
  })
  it('the day after tomorrow is not tomorrow, in the languages that say it with several words', () => {
    expect(says('Revisar la losa pasado mañana')).toBe('Revisar la losa | 2026-12-29')
    expect(says('Revisar la llosa demà passat', 'ca')).toBe('Revisar la llosa | 2026-12-29')
    expect(says('Decke prüfen übermorgen', 'de')).toBe('Decke prüfen | 2026-12-29')
  })
  it('what it is about is not who does it', () => {
    for (const l of ['Llamar a Ana', 'Preparar los planos para Marta', 'Reunión con Marta', 'La reunión del lunes', 'Ana trae el acta', 'Pintar de rosa', 'Pared rosa', 'Mañana', 'Ana']) expect(says(l), l).toBe(l)
  })
  it('for somebody: she does it, or it is made for her, so it is asked; once it is hers the name leaves the title', () => {
    const f = (l: string, locale = 'es', picks: string[] = []): unknown[] => { const u = understand(l, { ...at(locale), picks: new Set(picks) }); return [u.title, u.parts.flatMap((p) => (p.kind === 'who' ? [p.who] : [])), u.asks.flatMap((p) => (p.kind === 'who' ? [p.who] : []))] }, ana = (understand('Medir @Ana', at()).parts[0] as { who: string }).who
    for (const [l, loc, bare] of [['Medir la rampa para Ana mañana', 'es', 'Medir la rampa'], ['Medir la rampa para Ana Gil mañana', 'es', 'Medir la rampa'], ['Measure the ramp for Ana tomorrow', 'en', 'Measure the ramp'], ['Mesurar la rampa per a Ana demà', 'ca', 'Mesurar la rampa'], ['Mesurer la rampe pour Ana demain', 'fr', 'Mesurer la rampe'], ['Rampe messen für Ana morgen', 'de', 'Rampe messen'], ['Misurare la rampa per Ana domani', 'it', 'Misurare la rampa'], ['Medir a rampa para Ana amanhã', 'pt', 'Medir a rampa']] as const) {
      const whole = f(l, loc); expect(whole.slice(1), l).toEqual([[], [ana]]); expect(whole[0], l).toMatch(/ Ana/)
      expect(f(l, loc, [`who:${ana}`]), l).toEqual([bare, [ana], []])
    }
    expect(f('Medir la rampa para Ana Gómez')).toEqual(['Medir la rampa para Ana Gómez', [], []]); expect(f('Para Ana')).toEqual(['Para Ana', [], []])
  })
  it('two people with that name: nobody is chosen', () => { expect(says('Revisar la losa Luis')).toBe('Revisar la losa Luis'); expect(says('Revisar la losa Luis Pi')).toBe('Revisar la losa | Luis Pi') })
  it('with signs, anywhere', () => { expect(says('Conductos @marta #MEP jueves !')).toBe('Conductos | Marta | #mep | ! | 2026-12-31'); expect(says('Medir a 3 @nadie')).toBe('Medir a 3 @nadie') })
  it('somebody that nobody knows here is asked about, and the name stays in the title', () => {
    const who = (l: string, locale = 'es'): string | undefined => { const u = understand(l, at(locale)); if (u.newcomer) { expect(u.title.endsWith(` ${u.newcomer}`), l).toBe(true); expect(u.parts.map((p) => p.kind), l).toEqual(['day']) } return u.newcomer }
    expect(who('Revisar la losa mañana Olga')).toBe('Olga'); expect(who('Revisar la losa el viernes Olga Pons')).toBe('Olga Pons'); expect(who('Check the slab tomorrow Olga', 'en')).toBe('Olga'); expect(who('Decke prüfen morgen Olga', 'de')).toBe('Olga')
    for (const l of ['Viga en Barcelona', 'Llamar a Olga', 'Revisar la losa mañana', 'Revisar la losa mañana Ana', 'Revisar la losa mañana Luis', 'mañana Olga', 'Revisar mañana la losa', 'Hablar mañana con Olga']) expect(who(l), l).toBeUndefined()
    expect(who('Prüfung der Decke morgen', 'de')).toBeUndefined()
    expect(says('Revisar la losa el viernes Olga')).toBe('Revisar la losa Olga | 2027-01-01'); expect(says('Revisar la losa mañana Olga', 'es', ['day:2026-12-28'])).toBe('Revisar la losa mañana Olga')
  })
  it('what it takes, in hours; what could be the time of the day is asked', () => {
    const h = (l: string, locale = 'es', more: Partial<Around> = {}): unknown[] => { const u = understand(l, { ...at(locale), ...more }), p = u.parts.find((x) => x.kind === 'hours'); return [u.title, p?.kind === 'hours' ? p.hours : undefined, u.asks.flatMap((x) => (x.kind === 'hours' ? [x.hours] : []))[0]] }
    expect(h('Revisar la losa mañana Ana 2h')).toEqual(['Revisar la losa', 2, undefined]); expect(h('Revisar la losa 1,5 h mañana')).toEqual(['Revisar la losa', 1.5, undefined]); expect(h('Armar el muro 12 horas')).toEqual(['Armar el muro', 12, undefined])
    expect(h('Decke prüfen 3 Std. morgen', 'de')).toEqual(['Decke prüfen', 3, undefined]); expect(h('スラブ確認 2時間', 'ja')).toEqual(['スラブ確認', 2, undefined]); expect(h('Check it 2hrs', 'en')).toEqual(['Check it', 2, undefined])
    expect(h('Réunion 9h', 'fr')).toEqual(['Réunion 9h', undefined, 9]); expect(h('Réunion 9h', 'fr', { takes: 9 })).toEqual(['Réunion', 9, undefined])
    expect(says('Reunión 10h mañana Ana')).toBe('Reunión 10h | Ana Gil | 2026-12-28')
    for (const l of ['Reunión a las 4h', 'Medir cada 2h', 'Llamar en 2 horas', 'Tubo 2 hb']) expect(h(l), l).toEqual([l, undefined, undefined])
    // Two and a half hours of work, or a cut of three hours: it is asked, and the words stay.
    expect(h('Corte de agua de 3h')).toEqual(['Corte de agua de 3h', undefined, 3])
    expect(h('Revisar la losa 2h', 'es', { off: new Set(['hours:2']) })).toEqual(['Revisar la losa 2h', undefined, undefined])
    expect(understand('Revisar la losa mañana Olga 2h', at()).newcomer).toBe('Olga')
  })
  it('two hours and a half, and minutes; a time of the day stays in the words', () => {
    const h = (l: string): unknown[] => { const u = understand(l, at()), p = u.parts.find((x) => x.kind === 'hours'); return [u.title, p?.kind === 'hours' ? p.hours : undefined] }
    expect(h('Revisar la losa 2h30')).toEqual(['Revisar la losa', 2.5]); expect(h('Revisar la losa 90 min')).toEqual(['Revisar la losa', 1.5]); expect(h('Reunión 15h30')).toEqual(['Reunión 15h30', undefined])
  })
  it('a date said with its month, and the monday that comes', () => {
    expect(says('Revisar la losa el 4 de enero Ana')).toBe('Revisar la losa | Ana Gil | 2027-01-04'); expect(says('Check the slab January 4', 'en')).toBe('Check the slab | 2027-01-04'); expect(says('Decke prüfen 4. Januar', 'de')).toBe('Decke prüfen | 2027-01-04'); expect(says('スラブ確認 1月4日', 'ja')).toBe('スラブ確認 | 2027-01-04')
    expect(says('Revisar la losa el lunes que viene')).toBe('Revisar la losa | 2026-12-28'); expect(says('Comprar 4 de acero')).toBe('Comprar 4 de acero')
  })
  it('what comes back: with its first day, and without losing a word of the title', () => {
    const every = (l: string, locale = 'es', off: string[] = []): unknown[] => { const u = understand(l, at(locale, off)), p = u.parts.find((x) => x.kind === 'every'); return [u.title, ...(p?.kind === 'every' ? [p.every, p.day] : [])] }
    expect(every('Enviar el parte cada lunes')).toEqual(['Enviar el parte', 'week', '2026-12-28']); expect(every('Enviar el parte todos los viernes Ana')).toEqual(['Enviar el parte', 'week', '2027-01-01']); expect(every('Enviar el parte cada domingo')).toEqual(['Enviar el parte', 'week', '2026-12-27'])
    expect(every('Regar cada día')).toEqual(['Regar', 'day', undefined]); expect(every('Certificar la obra cada mes')).toEqual(['Certificar la obra', 'month', undefined])
    for (const [l, loc] of [['Send the report every monday', 'en'], ['Enviar el comunicat cada dilluns', 'ca'], ['Envoyer le rapport chaque lundi', 'fr'], ['Bericht senden jeden Montag', 'de'], ['Inviare il rapporto ogni lunedì', 'it'], ['Enviar o relatório cada segunda-feira', 'pt'], ['日報を送る 毎週月曜日', 'ja'], ['发送日报 每星期一', 'zh'], ['ส่งรายงาน ทุกวันจันทร์', 'th']]) expect(every(l, loc).slice(1), l).toEqual(['week', '2026-12-28'])
    // One week yes and one no, as each one says it.
    for (const [l, loc] of [['Engrasar la grúa cada dos semanas', 'es'], ['Engrasar la grúa cada quince días', 'es'], ['Greixar la grua cada 15 dies', 'ca'], ['Grease the crane every two weeks', 'en'], ['Grease the crane every other Tuesday', 'en'], ['Graisser la grue tous les 15 jours', 'fr'], ['Graisser la grue un mardi sur deux', 'fr'], ['Kran schmieren alle zwei Wochen', 'de'], ['Kran schmieren alle 14 Tage', 'de'], ['Ingrassare la gru ogni due settimane', 'it'], ['Lubrificar a grua de 15 em 15 dias', 'pt'], ['クレーンに注油 隔週', 'ja'], ['给塔吊上油 每两周', 'zh'], ['อัดจารบีเครน ทุก 2 สัปดาห์', 'th']] as const) {
      const [title, turn, day] = every(l, loc); expect([title === l, turn], `${loc} ${l} → ${title}`).toEqual([false, '2weeks']); expect(day).toBe(/uesday|mardi/.test(l) ? '2026-12-29' : undefined)
    }
    // The second one of the month, and every ten days, are not that.
    for (const [l, loc] of [['Reunión cada segundo lunes del mes', 'es'], ['Medir cada 10 días', 'es'], ['Meeting every second Monday of the month', 'en']] as const) expect(every(l, loc), l).toEqual([l])
    for (const l of ['Medir cada pilar', 'Revisar cada mañana', 'cada lunes']) expect(every(l), l).toEqual([l])
    expect(every('Enviar el parte todos los lunes', 'es', ['every:week'])).toEqual(['Enviar el parte todos los lunes'])
  })
  it('weeks by their number and the one after next, as they are said on a site', () => {
    // Written by hand with a calendar: today is sunday 27 December 2026, of week 52. 2026 has 53 weeks; week 1 of 2027 begins on 4 January.
    const day = (l: string, locale = 'de'): unknown[] => { const u = understand(l, at(locale)); return [u.title, u.parts.flatMap((p) => (p.kind === 'day' ? [p.day] : [])).join(), u.asks.flatMap((p) => (p.kind === 'day' ? [`${p.start ? `${p.start}..` : ''}${p.day}`] : [])).join()] }
    for (const [l, title, takes, asks, loc] of [
      ['Decke prüfen übernächste Woche Montag', 'Decke prüfen', '2027-01-04', ''], ['Decke prüfen Mittwoch übernächster Woche', 'Decke prüfen', '2027-01-06', ''], ['Decke prüfen übernächsten Montag', 'Decke prüfen', '2027-01-04', ''], ['Decke prüfen nächste Woche Montag', 'Decke prüfen', '2026-12-28', ''],
      ['Decke prüfen Montag in einer Woche', 'Decke prüfen', '2027-01-04', ''], ['Decke prüfen übernächste Woche', 'Decke prüfen übernächste Woche', '', '2027-01-04,2027-01-08'],
      ['Decke prüfen KW 2', 'Decke prüfen KW 2', '', '2027-01-11,2027-01-15'], ['Decke prüfen KW 53', 'Decke prüfen KW 53', '', '2026-12-28,2027-01-01'], ['Decke prüfen KW 2 Mittwoch', 'Decke prüfen', '2027-01-13', ''], ['Decke prüfen Montag KW 02', 'Decke prüfen', '2027-01-11', ''], ['Decke prüfen KW 2-3', 'Decke prüfen KW 2-3', '', '2027-01-11..2027-01-22'],
      ['Check the slab the week after next on Monday', 'Check the slab', '2027-01-04', '', 'en'], ['スラブを確認 再来週の月曜日', 'スラブを確認', '2027-01-04', '', 'ja'],
    ] as ReadonlyArray<readonly [string, string, string, string, string?]>) expect(day(l, loc), l).toEqual([title, takes, asks])
    // Week 50 has just gone; there is no week 60.
    expect(understand('Decke prüfen KW 50', at('de')).notes.map((n) => n.why)).toEqual(['past']); expect(understand('Decke prüfen KW 60', at('de')).notes.map((n) => n.why)).toEqual(['none'])
  })
  it('a weekday beside a turn is of that turn, and is not a week of its own', () => {
    const turn = (l: string, locale: string): unknown[] => { const u = understand(l, at(locale)), p = u.parts.filter((x) => x.kind === 'every' || x.kind === 'day'); return [u.title, p.map((x) => (x.kind === 'every' ? `${x.every} ${x.day ?? ''}`.trim() : x.kind === 'day' ? x.day : '')).join(), u.notes.map((n) => n.why).join()] }
    for (const [l, loc, title] of [['Kran schmieren alle zwei Wochen dienstags', 'de', 'Kran schmieren'], ['Kran schmieren dienstags alle zwei Wochen', 'de', 'Kran schmieren'], ['Engrasar la grúa cada dos semanas los martes', 'es', 'Engrasar la grúa'], ['Grease the crane every two weeks on Tuesday', 'en', 'Grease the crane']] as const) expect(turn(l, loc), l).toEqual([title, '2weeks 2026-12-29', ''])
    expect(turn('Kran schmieren alle drei Wochen dienstags', 'de')).toEqual(['Kran schmieren alle drei Wochen dienstags', '', 'turn'])
  })
  it('an hour and a half as it is written by hand', () => { for (const l of ['Decke prüfen 1 ½ Std.', 'Decke prüfen 1½ h']) { const u = understand(l, at('de')); expect([u.title, u.parts.map((p) => (p.kind === 'hours' ? p.hours : p.kind))], l).toEqual(['Decke prüfen', [1.5]]) } })
  it('a name after @ that nobody knows here is said, and is not of anybody', () => {
    const u = understand('Medir el hueco @Berta mañana', at()); expect(u.newcomer).toBe('Berta'); expect(u.parts.some((p) => p.kind === 'who')).toBe(false); expect(u.title).toContain('Berta')
    expect(understand('Montar la cercha 15/1 Montajes Ruiz 16h', at()).newcomer).toBe('Montajes Ruiz')
  })
  it('somebody new with the first name of somebody of here is offered whole', () => {
    const l = [{ id: 'm1', name: 'Me', initials: 'M' }, { id: 'Thomas Berger', name: 'Thomas Berger', initials: 'TB' }], say = (line: string, locale: string, more: typeof l = []) => understand(line, { people: [...l, ...more], projects: [], locale, now: new Date(2026, 11, 28, 9), picks: new Set(more.map((p) => `who:${p.id}`)) })
    for (const [locale, line] of [['de', 'Schalung prüfen Thomas Krüger'], ['de', 'Schalung prüfen morgen Thomas Krüger'], ['es', 'Revisar la losa Thomas Krüger mañana'], ['en', 'Check the slab Thomas Krüger']]) expect(say(line, locale).newcomer, line).toBe('Thomas Krüger')
    expect(say('Schalung prüfen Thomas Krüger', 'de').parts).toEqual([]); expect(say('Schalung prüfen Thomas Berger', 'de')).toMatchObject({ title: 'Schalung prüfen', parts: [{ who: 'Thomas Berger' }] })
    expect(say('Schalung prüfen @Sabine Lorenz', 'de').newcomer).toBe('Sabine Lorenz'); expect(say('Losa @Sabine revisar', 'es').newcomer).toBe('Sabine'); expect(say('Estribos @Sabine Lorenz mañana', 'es').newcomer).toBe('Sabine Lorenz')
    for (const [name, line] of [['Sabine Lorenz', 'Schalung prüfen @Sabine Lorenz'], ['Thomas Krüger', 'Schalung prüfen Thomas Krüger']]) expect(say(line, 'de', [{ id: name, name, initials: 'X' }])).toMatchObject({ title: 'Schalung prüfen', parts: [{ who: name }] })
    expect(say('Thomas Bericht schicken', 'de').newcomer).toBeUndefined()
    for (const line of ['fuga en el baño de arriba, Paco, hoy', 'Fuga en el baño, Paco', 'Fuga en el baño, Paco Ruiz, mañana 2h']) expect(say(line, 'es').newcomer, line).toMatch(/^Paco/)
    for (const line of ['Pintar salón, Cocina, Baño, mañana', 'Comprar cemento, arena, mañana', 'Reunión, Lunes', 'Revisar, Cubierta, hoy']) expect(say(line, 'es').newcomer, line).toBeUndefined()
  })
  it('a part that is taken off is words again', () => {
    expect(says('Revisar la losa mañana Ana', 'es', ['who:Ana Gil'])).toBe('Revisar la losa Ana | 2026-12-28')
    expect(says('Revisar la losa Ana mañana', 'es', ['day:2026-12-28'])).toBe('Revisar la losa mañana | Ana Gil')
    expect(says('Conductos #mep Ana', 'es', ['label:mep'])).toBe('Conductos #mep | Ana Gil')
  })
})

it('days of work are asked as hours, eight each, and who is before them is given it', () => {
  const people = [{ id: 'marc', name: 'Marc', initials: 'M' }], u = (l: string, locale: string, picks?: ReadonlySet<string>) => { const x = understand(l, { people, projects: [], locale, now: new Date(2026, 11, 27, 10), picks }); return [x.title, x.parts.map((p) => (p.kind === 'who' ? p.who : p.kind === 'hours' ? p.hours : p.kind)), x.asks.map((p) => (p.kind === 'hours' ? p.hours : p.kind))] }
  expect(u('Carrelage salle de bain Marc 2 jours', 'fr')).toEqual(['Carrelage salle de bain 2 jours', ['marc'], [16]])
  expect(u('Carrelage salle de bain Marc 2 jours', 'fr', new Set(['hours:16']))).toEqual(['Carrelage salle de bain', [16, 'marc'], []])
  expect(u('Peindre le couloir 1 jour et demi', 'fr')).toEqual(['Peindre le couloir 1 jour et demi', [], [12]])
  for (const [l, lang, h] of [['Pintar el pasillo 1 día y medio', 'es', 12], ['Pintar el passadís 2 dies', 'ca', 16], ['Paint the hall 3 days', 'en', 24], ['Flur streichen 2 Tage', 'de', 16], ['Dipingere il corridoio 2 giorni', 'it', 16], ['Pintar o corredor 2 dias', 'pt', 16], ['廊下の塗装 2日間', 'ja', 16], ['粉刷走廊 2天', 'zh', 16], ['ทาสีทางเดิน 2 วัน', 'th', 16]] as const) expect(u(l, lang)[2], l).toEqual([h])
  for (const [l, lang] of [['Fuite depuis 2 jours', 'fr'], ['La grúa llega con retraso de 2 días', 'es'], ['The lift is broken since 2 days', 'en'], ['Notice of 3 days late', 'en'], ['Arroser le béton tous les 2 jours', 'fr'], ['Livraison dans 2 jours', 'fr']] as const) expect((u(l, lang)[2] as unknown[]).filter((x) => typeof x === 'number'), l).toEqual([])
})
it('a name nobody knows, just before what it takes, is asked', () => {
  const u = (l: string, locale = 'fr', picks?: ReadonlySet<string>) => understand(l, { people: picks ? [{ id: 'Marc', name: 'Marc', initials: 'M' }] : [], projects: [], locale, now: new Date(2026, 11, 27, 10), picks })
  expect(u('Carrelage salle de bain Marc 2 jours').newcomer).toBe('Marc'); expect(u('Carrelage salle de bain Marc 3h').newcomer).toBe('Marc'); expect(u('Carrelage salle de bain Marc 2 jours', 'fr', new Set(['who:Marc'])).title).toBe('Carrelage salle de bain 2 jours')
  for (const l of ['Appeler Marc 2h', 'Nettoyer la Rotonde 2h', 'Peindre 2h', 'Rue Sant Jordi 2h', 'Marc 2h']) expect(u(l).newcomer, l).toBeUndefined()
})
