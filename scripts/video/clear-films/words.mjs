// The few words that go on the films that anybody understands, in the ten languages, with their seconds.
// A line is only put where no screen of the product is seen: there the product already says it. `|` cuts a line in two.
export const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
export const ADDRESS = 'ifcvieweronline.eu'
/** Under the name, at the end of a film. */
export const FREE = {
  en: 'Free to look. No account.', es: 'Mirar es gratis. Sin cuenta.', de: 'Ansehen kostenlos. Ohne Konto.', fr: 'Regarder est gratuit. Sans compte.', pt: 'Ver é grátis. Sem conta.',
  it: 'Guardare è gratis. Senza account.', ca: 'Mirar és gratis. Sense compte.', zh: '免费查看，无需账户。', ja: '見るだけなら無料。登録も不要。', th: 'เปิดดูฟรี ไม่ต้องมีบัญชี',
}
/** Under the name in the films of the workspace, which is not free. */
export const PLACE = {
  en: 'Your projects, in one place.', es: 'Tus proyectos, en un solo sitio.', de: 'Ihre Projekte an einem Ort.', fr: 'Vos projets, au même endroit.', pt: 'Os seus projetos num só lugar.', it: 'I tuoi progetti in un solo posto.', ca: 'Els teus projectes, en un sol lloc.', zh: '您的所有项目，集中在一处。', ja: 'プロジェクトを、ひとつの場所に。', th: 'ทุกโครงการของคุณ อยู่ในที่เดียว',
}
/** [from, to, words in each language] */
export const WORDS = {
  door: [
    [0.6, 3.9, { en: 'A building is drawn|by many people.', es: 'Un edificio lo dibuja|mucha gente.', de: 'Ein Gebäude zeichnen|viele Menschen.', fr: 'Un bâtiment est dessiné|par beaucoup de monde.', pt: 'Um edifício é desenhado|por muita gente.', it: 'Un edificio lo disegnano|in tanti.', ca: 'Un edifici el dibuixa|molta gent.', zh: '一栋楼，|由许多人一起画。', ja: '建物は、|大勢の人が描きます。', th: 'อาคารหนึ่งหลัง|มีคนช่วยกันเขียนแบบหลายคน' }],
    [5.2, 8.0, { en: 'Each one on their own.', es: 'Cada uno por su lado.', de: 'Jeder für sich.', fr: 'Chacun de son côté.', pt: 'Cada um por seu lado.', it: 'Ognuno per conto suo.', ca: 'Cadascú pel seu cantó.', zh: '各画各的。', ja: 'それぞれ、別々に。', th: 'ต่างคนต่างเขียน' }],
    [11.9, 15.2, { en: 'And nobody sees this|until it is built.', es: 'Y esto no lo ve nadie|hasta que está construido.', de: 'Und das sieht niemand,|bis es gebaut ist.', fr: 'Et personne ne voit ça|avant que ce soit construit.', pt: 'E ninguém vê isto|até estar construído.', it: 'E questo non lo vede nessuno|finché non è costruito.', ca: 'I això no ho veu ningú|fins que està construït.', zh: '这样的问题，|往往建好了才有人发现。', ja: 'これに気づくのは、|建ってからです。', th: 'แล้วไม่มีใครเห็นแบบนี้|จนกว่าจะสร้างเสร็จ' }],
    [29.3, 31.6, { en: 'Seen while it is still a drawing.', es: 'Visto cuando aún es un dibujo.', de: 'Gesehen, solange es noch ein Plan ist.', fr: 'Vu quand ce n’est encore qu’un dessin.', pt: 'Visto enquanto ainda é um desenho.', it: 'Visto quando è ancora un disegno.', ca: 'Vist quan encara és un dibuix.', zh: '还在图纸上，就看到了。', ja: 'まだ図面のうちに、見つかる。', th: 'เห็นตั้งแต่ยังเป็นแค่แบบ' }],
  ],
  // Seconds of the sketch: put them right with the final cut.
  'ws-behind': [
    [0.5, 3.0, { en: 'What was behind this wall?', es: '¿Qué había detrás de esta pared?', de: 'Was war hinter dieser Wand?', fr: 'Qu’y avait-il derrière ce mur ?', pt: 'O que havia atrás desta parede?', it: 'Cosa c’era dietro questa parete?', ca: 'Què hi havia darrere d’aquesta paret?', zh: '这面墙后面原来有什么？', ja: 'この壁の裏には何があった？', th: 'หลังผนังนี้มีอะไรอยู่' }],
    [10.4, 12.4, { en: 'The photo stays|on its wall.', es: 'La foto se queda|en su pared.', de: 'Das Foto bleibt|an seiner Wand.', fr: 'La photo reste|sur son mur.', pt: 'A fotografia fica|na sua parede.', it: 'La foto resta|sulla sua parete.', ca: 'La foto es queda|a la seva paret.', zh: '照片，|一直留在这面墙上。', ja: '写真は、|その壁に残っています。', th: 'รูปอยู่คู่กับ|ผนังของมันเสมอ' }],
  ],
  // Seconds of the sketch: put them right with the final cut.
  'ws-changed': [
    [0.5, 3.0, { en: 'What have they changed?', es: '¿Qué han cambiado?', de: 'Was wurde geändert?', fr: 'Qu’ont-ils changé ?', pt: 'O que mudaram?', it: 'Che cosa hanno cambiato?', ca: 'Què han canviat?', zh: '他们改了什么？', ja: 'どこが変わった？', th: 'เขาเปลี่ยนอะไรไปบ้าง' }],
    [10.4, 12.4, { en: 'See only|what changed.', es: 'Ve solo|lo que ha cambiado.', de: 'Sehen Sie nur,|was sich geändert hat.', fr: 'Ne voyez que|ce qui a changé.', pt: 'Veja só|o que mudou.', it: 'Vedi solo|ciò che è cambiato.', ca: 'Veu només|el que ha canviat.', zh: '只看|改动的地方。', ja: '変わったところだけが、|見えます。', th: 'เห็นเฉพาะ|ส่วนที่เปลี่ยน' }],
  ],
  // Seconds of the sketch: put them right with the final cut.
  'ws-client': [
    [0.5, 3.0, { en: 'How is my building going?', es: '¿Cómo va mi edificio?', de: 'Wie steht es um mein Gebäude?', fr: 'Où en est mon bâtiment ?', pt: 'Como vai o meu edifício?', it: 'Come va il mio edificio?', ca: 'Com va el meu edifici?', zh: '我的楼进展如何？', ja: '私の建物、どうなっていますか？', th: 'อาคารของฉันไปถึงไหนแล้ว' }],
    [10.4, 12.4, { en: 'A link.|No account, no program.', es: 'Un enlace.|Sin cuenta y sin programas.', de: 'Ein Link.|Ohne Konto, ohne Programm.', fr: 'Un lien.|Sans compte ni logiciel.', pt: 'Uma ligação.|Sem conta e sem programas.', it: 'Un link.|Senza account e senza programmi.', ca: 'Un enllaç.|Sense compte i sense programes.', zh: '一个链接。|无需账户，无需软件。', ja: 'リンクひとつ。|登録もソフトも不要です。', th: 'แค่ลิงก์เดียว|ไม่ต้องมีบัญชี ไม่ต้องลงโปรแกรม' }],
  ],
}
/** The second where the name and the address come in. */
export const END = { door: 35.6, 'ws-behind': 12.8, 'ws-changed': 12.8, 'ws-client': 12.8 }
