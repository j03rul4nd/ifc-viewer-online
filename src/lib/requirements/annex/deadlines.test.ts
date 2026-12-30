import { describe, expect, it } from 'vitest'
import { deadlines } from './deadlines'

// Sentences written by us in the way tenders write them; no published text.
const all = (t: string): Array<[string, string]> => deadlines([t]).map((d) => [d.hit, d.of ?? 'model'])

describe('the dates of the contract, apart from the ones of the model', () => {
  it('how long it lasts and when what is bought arrives, in each language', () => {
    for (const [t, hit] of [
      ['El plazo de entrega de las mesas, una vez firmado el pedido, será como máximo de 20 días hábiles.', '20 días hábiles'],
      ['PLAZO DE EJECUCIÓN\nEl plazo máximo del servicio será de 4 AÑOS, prorrogable por otro.', '4 AÑOS'],
      ['El termini d’execució de les obres és de divuit (18) mesos.', '(18) mesos'],
      ['O prazo de execução da empreitada é de 200 dias.', '200 dias'],
      ['a) Fase 1 (Estudo), no prazo de 25 (vinte e cinco) dias, a contar da assinatura;', '25 (vinte e cinco) dias'],
      ['Le délai de livraison des licences est de 30 jours.', '30 jours'], ['La durée du marché est fixée à trois ans.', 'trois ans'],
      ['La durata dell’appalto è di 24 mesi.', '24 mesi'], ['Die Vertragslaufzeit beträgt 2 Jahre.', '2 Jahre'], ['Die Lieferfrist beträgt sechs Wochen.', 'sechs Wochen'],
      ['The contract period is 36 months.', '36 months'], ['The delivery period shall not exceed 10 working days.', '10 working days'], ['De levertijd bedraagt 6 weken.', '6 weken'],
      ['Leveringstid er 14 dage.', '14 dage'], ['Leveranstiden är 30 dagar.', '30 dagar'],
    ] as const) expect(all(t), t).toEqual([[hit, 'contract']])
  })
  it('when it speaks of the model it is a delivery of the model', () => {
    expect(all('The BIM model shall be submitted within 10 working days.')).toEqual([['10 working days', 'model']])
    expect(all('El plazo de entrega del modelo BIM será de 15 días.')).toEqual([['15 días', 'model']])
  })
  it('a guarantee, a fine or another matter between the two is not the length of the contract', () => {
    for (const t of ['El plazo de garantía del suministro será de 2 años.', 'El incumplimiento del plazo de ejecución tendrá una penalización por cada 5 días.', 'Durante el plazo de ejecución se harán visitas. La oferta vale 3 meses.', 'Experiencia en contratos de los últimos 3 años.', 'na fase de formação do contrato, identificados no prazo de 30 dias', '5. PLAZO DE EJECUCIÓN DEL CONTRATO ........ 8 días']) expect(all(t), t).toEqual([])
  })
})

describe('what is handed in again and again', () => {
  it('in the plural too', () => {
    expect(all('Se harán entregas mensuales de los modelos de avance.')).toEqual([['mensuales', 'model']])
    expect(all('Des remises mensuelles de la maquette sont prévues.')).toEqual([['mensuelles', 'model']])
    expect(all('The updated model is submitted every month.')).toEqual([['every month', 'model']])
  })
  it('photos and scans of the site, even when the sentence does not name the model', () => {
    expect(all('Se tomarán fotos 360 semanales de cada planta.')).toEqual([['semanales', 'model']])
    expect(all('Monthly laser scans of the facade are required.')).toEqual([['Monthly', 'model']])
    expect(all('Wöchentliche Fotos der Baustelle.')).toEqual([['Wöchentliche', 'model']])
    expect(all('Se pagarán facturas mensuales con foto del albarán.')).toEqual([])
  })
  it('the month of the certificate is a delivery only when a model goes with it', () => {
    expect(all('El modelo se entregará con las certificaciones mensuales.')).toEqual([['mensuales', 'model']])
    expect(all('El modelo servirá para entender las certificaciones mensuales.')).toEqual([])
  })
  it('each numbered row of a table is one, and the paragraph after it does not count', () => {
    const t = ['Nº\u2003Hito\u2003Plazo de entrega', '1\u2003Plan BIM\u20031 mes', '2\u2003Avance del modelo\u2003Mensualmente', '3\u2003Limpieza\u200310 días'].join('\n')
    expect(all(t).map((x) => x[0]).slice(0, 2)).toEqual(['1 mes', 'Mensualmente'])
    expect(all(['Reunión\u2003Idioma\u2003Asistentes', 'Arranque\u2003mensual\u2003BIM Manager', 'Otras\u2003cuando haga falta\u2003Dirección', 'Fin\u2003de\u2003tabla', 'Final\u2003de\u2003tabla', 'El modelo BIM se entregará completo.'].join('\n'))).toEqual([])
  })
})
