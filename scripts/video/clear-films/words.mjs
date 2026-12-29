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
  // Seconds of the film. Lowest 16 % quiet in all of them; the stair knock is at 2.3, the name comes when she of the door is inside.
  pro: [
    [1.0, 4.9, { es: '¿Nadie lo vio|antes?', en: 'Did nobody|see it before?', ca: 'Ningú no ho|va veure abans?', fr: 'Personne ne l’a|vu avant ?', de: 'Hat das vorher|keiner gesehen?', it: 'Nessuno l’ha|visto prima?', pt: 'Ninguém viu|isto antes?', ja: '誰も|気づかなかった？', zh: '之前|没人发现吗？', th: 'ไม่มีใครเห็น|ก่อนเลยหรือ' }],
    [9.4, 11.5, { es: 'Ya estaba|dibujado así.', en: 'It was drawn|like that.', ca: 'Ja estava|dibuixat així.', fr: 'C’était déjà|dessiné comme ça.', de: 'Es war schon|so gezeichnet.', it: 'Era già|disegnato così.', pt: 'Já estava|desenhado assim.', ja: '図面が、|もうこうでした。', zh: '图纸上早就|这样画了。', th: 'ในแบบก็วาดไว้|อย่างนี้แล้ว' }],
    [13.9, 16.4, { es: 'El programa|los encuentra solo.', en: 'The program finds|them by itself.', ca: 'El programa|els troba tot sol.', fr: 'Le programme|les trouve tout seul.', de: 'Das Programm|findet sie von selbst.', it: 'Il programma|le trova da solo.', pt: 'O programa|encontra-os sozinho.', ja: '見つけるのは、|プログラム。', zh: '程序|自己找出来。', th: 'โปรแกรม|หาเจอเอง' }],
    [18.4, 20.8, { es: 'Y lo envías|con tu logo.', en: 'And you send it|with your logo.', ca: 'I ho envies|amb el teu logo.', fr: 'Et vous l’envoyez|avec votre logo.', de: 'Sie senden es|mit Ihrem Logo.', it: 'E lo invii|con il tuo logo.', pt: 'E envia-o com|o seu logótipo.', ja: '自社のロゴで|送れます。', zh: '带上您的标志|发出去。', th: 'แล้วส่งไป|พร้อมโลโก้ของคุณ' }],
    [21.1, 22.75, { es: 'Lo corriges|en tu plano.', en: 'You fix it|in your drawing.', ca: 'Ho corregeixes|al teu plànol.', fr: 'Vous corrigez|sur votre plan.', de: 'Sie ändern es|in Ihrem Plan.', it: 'Lo correggi|nel tuo disegno.', pt: 'Corrige-o|no seu desenho.', ja: '直すのは、|自分の図面で。', zh: '您在自己的|图纸里改好。', th: 'คุณแก้|ในแบบของคุณ' }],
    [23.3, 25.95, { es: 'Y la versión nueva|lo confirma.', en: 'And the new version|confirms it.', ca: 'I la versió nova|ho confirma.', fr: 'Et la nouvelle version|le confirme.', de: 'Und die neue Version|bestätigt es.', it: 'E la nuova versione|lo conferma.', pt: 'E a nova versão|confirma-o.', ja: '新しい版で、|確かめられます。', zh: '新版本会确认|已经改好。', th: 'แล้วเวอร์ชันใหม่|ก็ยืนยัน' }],
  ],
  // The tall one shows the window a second later: that line waits for it.
  'pro-tall': [
    [1.0, 4.9, { es: '¿Nadie lo vio|antes?', en: 'Did nobody|see it before?', ca: 'Ningú no ho|va veure abans?', fr: 'Personne ne l’a|vu avant ?', de: 'Hat das vorher|keiner gesehen?', it: 'Nessuno l’ha|visto prima?', pt: 'Ninguém viu|isto antes?', ja: '誰も|気づかなかった？', zh: '之前|没人发现吗？', th: 'ไม่มีใครเห็น|ก่อนเลยหรือ' }],
    [9.4, 11.5, { es: 'Ya estaba|dibujado así.', en: 'It was drawn|like that.', ca: 'Ja estava|dibuixat així.', fr: 'C’était déjà|dessiné comme ça.', de: 'Es war schon|so gezeichnet.', it: 'Era già|disegnato così.', pt: 'Já estava|desenhado assim.', ja: '図面が、|もうこうでした。', zh: '图纸上早就|这样画了。', th: 'ในแบบก็วาดไว้|อย่างนี้แล้ว' }],
    [13.9, 16.4, { es: 'El programa|los encuentra solo.', en: 'The program finds|them by itself.', ca: 'El programa|els troba tot sol.', fr: 'Le programme|les trouve tout seul.', de: 'Das Programm|findet sie von selbst.', it: 'Il programma|le trova da solo.', pt: 'O programa|encontra-os sozinho.', ja: '見つけるのは、|プログラム。', zh: '程序|自己找出来。', th: 'โปรแกรม|หาเจอเอง' }],
    [19.4, 20.85, { es: 'Y lo envías|con tu logo.', en: 'And you send it|with your logo.', ca: 'I ho envies|amb el teu logo.', fr: 'Et vous l’envoyez|avec votre logo.', de: 'Sie senden es|mit Ihrem Logo.', it: 'E lo invii|con il tuo logo.', pt: 'E envia-o com|o seu logótipo.', ja: '自社のロゴで|送れます。', zh: '带上您的标志|发出去。', th: 'แล้วส่งไป|พร้อมโลโก้ของคุณ' }],
    [21.1, 22.75, { es: 'Lo corriges|en tu plano.', en: 'You fix it|in your drawing.', ca: 'Ho corregeixes|al teu plànol.', fr: 'Vous corrigez|sur votre plan.', de: 'Sie ändern es|in Ihrem Plan.', it: 'Lo correggi|nel tuo disegno.', pt: 'Corrige-o|no seu desenho.', ja: '直すのは、|自分の図面で。', zh: '您在自己的|图纸里改好。', th: 'คุณแก้|ในแบบของคุณ' }],
    [23.3, 25.95, { es: 'Y la versión nueva|lo confirma.', en: 'And the new version|confirms it.', ca: 'I la versió nova|ho confirma.', fr: 'Et la nouvelle version|le confirme.', de: 'Und die neue Version|bestätigt es.', it: 'E la nuova versione|lo conferma.', pt: 'E a nova versão|confirma-o.', ja: '新しい版で、|確かめられます。', zh: '新版本会确认|已经改好。', th: 'แล้วเวอร์ชันใหม่|ก็ยืนยัน' }],
  ],
  // Seconds of the film. The three lines of the product come in from 1.5 s, above, and answer the question. Lowest 16 % quiet in both.
  project: [
    [0.3, 2.9, { en: 'What is waiting for me today?', es: '¿Qué me espera hoy?', de: 'Was wartet heute auf mich?', fr: 'Qu’est-ce qui m’attend aujourd’hui ?', pt: 'O que me espera hoje?', it: 'Che cosa mi aspetta oggi?', ca: 'Què m’espera avui?', zh: '今天有什么在等我？', ja: '今日、私を待っているのは？', th: 'วันนี้มีอะไรรอฉันอยู่' }],
    [12.0, 14.0, { en: 'From the list|to the place.', es: 'De la lista|al sitio.', de: 'Von der Liste|an den Ort.', fr: 'De la liste|au bon endroit.', pt: 'Da lista|ao local.', it: 'Dalla lista|al posto giusto.', ca: 'De la llista|al lloc.', zh: '从清单，|直接到现场。', ja: '一覧から、|その場所へ。', th: 'จากรายการ|ไปถึงจุดนั้นเลย' }],
    [14.6, 17.6, { en: 'John changes it|on his plan.', es: 'Jorge lo cambia|en su plano.', de: 'Jonas ändert es|in seinem Plan.', fr: 'Jonas le change|sur son plan.', pt: 'João muda isso|no seu projeto.', it: 'Jonas lo cambia|nel suo progetto.', ca: 'Jordi ho canvia|al seu plànol.', zh: 'Jonas 在自己的|图纸上修改。', ja: 'Jonasが自分の|図面を直します。', th: 'Jonas แก้|ในแบบของเขา' }],
    [23.4, 25.6, { en: 'The others do|their part.', es: 'Los demás,|lo suyo.', de: 'Die anderen machen|ihren Teil.', fr: 'Les autres font|leur part.', pt: 'Os outros fazem|a sua parte.', it: 'Gli altri fanno|la loro parte.', ca: 'Els altres,|la seva part.', zh: '其他人也做好|自己的部分。', ja: 'ほかの人も、|自分の分を。', th: 'คนอื่นก็ทำ|ส่วนของตัวเอง' }],
  ],
  // Seconds of the film. Lowest 16 % quiet in both.
  free: [
    [0.2, 2.0, { en: 'Can I see my home?', es: '¿Puedo ver mi casa?', de: 'Kann ich mein Zuhause sehen?', fr: 'Je peux voir mon logement ?', pt: 'Posso ver a minha casa?', it: 'Posso vedere casa mia?', ca: 'Puc veure casa meva?', zh: '能看看我的家吗？', ja: '私の家、見られますか？', th: 'ขอดูบ้านของฉันได้ไหม' }],
    [10.6, 13.4, { en: 'Will the sofa fit?', es: '¿Cabrá el sofá?', de: 'Passt das Sofa hinein?', fr: 'Le canapé va-t-il passer ?', pt: 'Será que o sofá cabe?', it: 'Ci starà il divano?', ca: 'Hi cabrà el sofà?', zh: '沙发放得下吗？', ja: 'ソファは入る？', th: 'โซฟาจะวางได้ไหม' }],
  ],
  // Seconds of its board.
  'ws-behind': [
    [0.3, 3, { en: 'What was behind this wall?', es: '¿Qué había detrás de esta pared?', de: 'Was war hinter dieser Wand?', fr: 'Qu’y avait-il derrière ce mur ?', pt: 'O que havia atrás desta parede?', it: 'Cosa c’era dietro questa parete?', ca: 'Què hi havia darrere d’aquesta paret?', zh: '这面墙后面原来有什么？', ja: 'この壁の裏には何があった？', th: 'หลังผนังนี้มีอะไรอยู่' }],
    [7.2, 9.8, { en: 'The photo stays|on its wall.', es: 'La foto se queda|en su pared.', de: 'Das Foto bleibt|an seiner Wand.', fr: 'La photo reste|sur son mur.', pt: 'A fotografia fica|na sua parede.', it: 'La foto resta|sulla sua parete.', ca: 'La foto es queda|a la seva paret.', zh: '照片，|一直留在这面墙上。', ja: '写真は、|その壁に残っています。', th: 'รูปอยู่คู่กับ|ผนังของมันเสมอ' }],
  ],
  // Seconds of its board.
  'ws-changed': [
    [0.3, 2.9, { en: 'What have they changed?', es: '¿Qué han cambiado?', de: 'Was wurde geändert?', fr: 'Qu’ont-ils changé ?', pt: 'O que mudaram?', it: 'Che cosa hanno cambiato?', ca: 'Què han canviat?', zh: '他们改了什么？', ja: 'どこが変わった？', th: 'เขาเปลี่ยนอะไรไปบ้าง' }],
    [5.7, 8.2, { en: 'See only|what changed.', es: 'Ve solo|lo que ha cambiado.', de: 'Sehen Sie nur,|was sich geändert hat.', fr: 'Ne voyez que|ce qui a changé.', pt: 'Veja só|o que mudou.', it: 'Vedi solo|ciò che è cambiato.', ca: 'Veu només|el que ha canviat.', zh: '只看|改动的地方。', ja: '変わったところだけが、|見えます。', th: 'เห็นเฉพาะ|ส่วนที่เปลี่ยน' }],
    // Without this line nobody knew whether the blue thing was the mistake or its repair.
    [8.9, 10.9, { en: 'Now this door|hits a column.', es: 'Ahora esta puerta|choca con un pilar.', de: 'Diese Tür stößt jetzt|an eine Säule.', fr: 'Maintenant, cette porte|bute sur un poteau.', pt: 'Agora esta porta|bate num pilar.', it: 'Ora questa porta|sbatte contro un pilastro.', ca: 'Ara aquesta porta|topa amb un pilar.', zh: '现在，这扇门|会撞到柱子。', ja: 'このドアは今、|柱に当たります。', th: 'ตอนนี้ประตูบานนี้|ชนกับเสา' }],
  ],
  // Seconds of its board.
  'ws-client': [
    [0.3, 2.6, { en: 'How is my building going?', es: '¿Cómo va mi edificio?', de: 'Wie steht es um mein Gebäude?', fr: 'Où en est mon bâtiment ?', pt: 'Como vai o meu edifício?', it: 'Come va il mio edificio?', ca: 'Com va el meu edifici?', zh: '我的楼进展如何？', ja: '私の建物、どうなっていますか？', th: 'อาคารของฉันไปถึงไหนแล้ว' }],
    [10.9, 13, { en: 'One page.|No account, no program.', es: 'Una página.|Sin cuenta y sin programas.', de: 'Eine Seite.|Ohne Konto, ohne Programm.', fr: 'Une page.|Sans compte ni logiciel.', pt: 'Uma página.|Sem conta e sem programas.', it: 'Una pagina.|Senza account e senza programmi.', ca: 'Una pàgina.|Sense compte i sense programes.', zh: '一个页面。|无需账户，无需软件。', ja: '1ページだけ。|登録もソフトも不要です。', th: 'แค่หน้าเดียว|ไม่ต้องมีบัญชี ไม่ต้องลงโปรแกรม' }],
  ],
}
/** The second where the name and the address come in. */
/** Films whose last picture still says something below: the name goes above it, without darkening it. */
export const END_ON_TOP = ['door', 'pro', 'pro-tall', 'project', 'free', 'ws-behind', 'ws-changed', 'ws-client']
export const END = { door: 36.3, pro: 28, 'pro-tall': 28, project: 29.7, free: 19.6, 'ws-behind': 13.3, 'ws-changed': 12.3, 'ws-client': 13.4 }
