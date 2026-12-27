// The few words that go on the films that anybody understands, in the ten languages, with their seconds.
// A line is only put where no screen of the product is seen: there the product already says it. `|` cuts a line in two.
export const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const ADDRESS = 'ifcvieweronline.eu'
/** Under the name, at the end of a film. */
export const FREE = {
  en: 'Free to look. No account.', es: 'Mirar es gratis. Sin cuenta.', de: 'Ansehen kostenlos. Ohne Konto.', fr: 'Regarder est gratuit. Sans compte.', pt: 'Ver é grátis. Sem conta.',
  it: 'Guardare è gratis. Senza account.', ca: 'Mirar és gratis. Sense compte.', zh: '免费查看，无需账户。', ja: '見るだけなら無料。登録も不要。', th: 'เปิดดูฟรี ไม่ต้องมีบัญชี',
}
/** [from, to, words in each language] */
export const WORDS = {
  door: [
    [0.6, 3.9, { en: 'A building is drawn|by many people.', es: 'Un edificio lo dibuja|mucha gente.', de: 'Ein Gebäude zeichnen|viele Menschen.', fr: 'Un bâtiment est dessiné|par beaucoup de monde.', pt: 'Um edifício é desenhado|por muita gente.', it: 'Un edificio lo disegnano|in tanti.', ca: 'Un edifici el dibuixa|molta gent.', zh: '一栋楼，|由许多人一起画。', ja: '建物は、|大勢の人が描きます。', th: 'อาคารหนึ่งหลัง|มีคนช่วยกันเขียนแบบหลายคน' }],
    [5.4, 9.2, { en: 'Each one on their own.', es: 'Cada uno por su lado.', de: 'Jeder für sich.', fr: 'Chacun de son côté.', pt: 'Cada um por seu lado.', it: 'Ognuno per conto suo.', ca: 'Cadascú pel seu cantó.', zh: '各画各的。', ja: 'それぞれ、別々に。', th: 'ต่างคนต่างเขียน' }],
    [11.9, 15.2, { en: 'And nobody sees this|until it is built.', es: 'Y esto no lo ve nadie|hasta que está construido.', de: 'Und das sieht niemand,|bis es gebaut ist.', fr: 'Et personne ne voit ça|avant que ce soit construit.', pt: 'E ninguém vê isto|até estar construído.', it: 'E questo non lo vede nessuno|finché non è costruito.', ca: 'I això no ho veu ningú|fins que està construït.', zh: '这样的问题，|往往建好了才有人发现。', ja: 'これに気づくのは、|建ってからです。', th: 'แล้วไม่มีใครเห็นแบบนี้|จนกว่าจะสร้างเสร็จ' }],
    [31.9, 34.3, { en: 'Seen while it is still a drawing.', es: 'Visto cuando aún es un dibujo.', de: 'Gesehen, solange es noch ein Plan ist.', fr: 'Vu quand ce n’est encore qu’un dessin.', pt: 'Visto enquanto ainda é um desenho.', it: 'Visto quando è ancora un disegno.', ca: 'Vist quan encara és un dibuix.', zh: '还在图纸上，就看到了。', ja: 'まだ図面のうちに、見つかる。', th: 'เห็นตั้งแต่ยังเป็นแค่แบบ' }],
  ],
}
/** The second where the name and the address come in. */
export const END = { door: 38.3 }
