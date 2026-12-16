// Copy for the pricing funnel layout (T-950): the strings that join the blocks
// together. Tone warms down the page: a soft aside under the plans, a firmer
// ask at the end. Honest only: billing opens January 2027, nothing is charged
// before, and the free viewer stays free.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export interface FunnelCopy {
  /** Under the plan cards, soft: no pressure, just where the next step is. */
  softAsk: string
  /** Summary of the collapsed list of workspace features ({n} = how many). */
  wsMore: string
  /** Summary of the collapsed larger-team plans. */
  teamsMore: string
  /** Above the final email form, firm and concrete. */
  closeAsk: string
  /** Sticky phone bar: the short label for the email jump. */
  sticky: string
  /** Caption under the rendered story clip (Hotel Vela sample model). */
  clip: string
}

export const FUNNEL_COPY: Record<PricingLang, FunnelCopy> = {
  en: {
    softAsk: 'Not ready to choose? Start free today and leave your email at the end of the page: one message when billing opens.',
    wsMore: 'All {n} workspace features',
    teamsMore: 'Organization, API and Enterprise',
    closeAsk: 'Billing opens in January 2027. Leave your email and you get one message the day your plan opens, with the founder price. Nothing is charged before.',
    sticky: 'Get notified',
    clip: 'Rendered from Hotel Vela, a sample model you can open in the viewer: issues show in red, turn green as they are fixed, then the model goes out clean.',
  },
  es: {
    softAsk: '¿Aún no lo tienes claro? Empieza gratis hoy y deja tu correo al final de la página: un único mensaje cuando abra el cobro.',
    wsMore: 'Las {n} funciones del espacio de trabajo',
    teamsMore: 'Organización, API y Enterprise',
    closeAsk: 'El cobro abre en enero de 2027. Deja tu correo y recibirás un único mensaje el día que abra tu plan, con el precio de fundador. No se cobra nada antes.',
    sticky: 'Avísame',
    clip: 'Renderizado a partir de Hotel Vela, un modelo de ejemplo que puedes abrir en el visor: los problemas salen en rojo, pasan a verde al corregirse y el modelo se entrega limpio.',
  },
  de: {
    softAsk: 'Noch unentschieden? Starten Sie heute kostenlos und hinterlassen Sie unten Ihre E-Mail: eine Nachricht, wenn die Abrechnung startet.',
    wsMore: 'Alle {n} Funktionen des Arbeitsbereichs',
    teamsMore: 'Organisation, API und Enterprise',
    closeAsk: 'Die Abrechnung startet im Januar 2027. Hinterlassen Sie Ihre E-Mail: Sie erhalten eine Nachricht, sobald Ihr Plan startet, mit dem Gründerpreis. Vorher wird nichts berechnet.',
    sticky: 'Benachrichtigen',
    clip: 'Gerendert aus Hotel Vela, einem Beispielmodell, das Sie im Viewer öffnen können: Probleme erscheinen rot, werden beim Beheben grün, dann geht das Modell sauber raus.',
  },
  fr: {
    softAsk: 'Pas encore décidé ? Commencez gratuitement aujourd’hui et laissez votre e-mail en bas de page : un seul message à l’ouverture de la facturation.',
    wsMore: 'Les {n} fonctions de l’espace de travail',
    teamsMore: 'Organisation, API et Enterprise',
    closeAsk: 'La facturation ouvre en janvier 2027. Laissez votre e-mail : un seul message le jour où votre offre ouvre, avec le prix fondateur. Rien n’est facturé avant.',
    sticky: 'Me prévenir',
    clip: 'Rendu à partir de Hotel Vela, un modèle d’exemple que vous pouvez ouvrir dans la visionneuse : les problèmes apparaissent en rouge, passent au vert une fois corrigés, puis le modèle part propre.',
  },
  pt: {
    softAsk: 'Ainda não decidiu? Comece grátis hoje e deixe o seu e-mail no fim da página: uma única mensagem quando a faturação abrir.',
    wsMore: 'As {n} funções do espaço de trabalho',
    teamsMore: 'Organização, API e Enterprise',
    closeAsk: 'A faturação abre em janeiro de 2027. Deixe o seu e-mail e recebe uma única mensagem no dia em que o seu plano abrir, com o preço de fundador. Nada é cobrado antes.',
    sticky: 'Avisar-me',
    clip: 'Renderizado a partir do Hotel Vela, um modelo de exemplo que pode abrir no visualizador: os problemas aparecem a vermelho, ficam verdes quando corrigidos e o modelo é entregue limpo.',
  },
  it: {
    softAsk: 'Non hai ancora deciso? Inizia gratis oggi e lascia la tua email in fondo alla pagina: un solo messaggio all’apertura della fatturazione.',
    wsMore: 'Tutte le {n} funzioni dello spazio di lavoro',
    teamsMore: 'Organizzazione, API ed Enterprise',
    closeAsk: 'La fatturazione apre a gennaio 2027. Lascia la tua email: un solo messaggio il giorno in cui apre il tuo piano, con il prezzo fondatore. Nulla viene addebitato prima.',
    sticky: 'Avvisami',
    clip: 'Renderizzato da Hotel Vela, un modello di esempio che puoi aprire nel visualizzatore: i problemi appaiono in rosso, diventano verdi quando sono corretti e il modello viene consegnato pulito.',
  },
  ca: {
    softAsk: 'Encara no ho tens clar? Comença gratis avui i deixa el teu correu al final de la pàgina: un únic missatge quan obri el cobrament.',
    wsMore: 'Les {n} funcions de l’espai de treball',
    teamsMore: 'Organització, API i Enterprise',
    closeAsk: 'El cobrament obre el gener de 2027. Deixa el teu correu i rebràs un únic missatge el dia que obri el teu pla, amb el preu de fundador. No es cobra res abans.',
    sticky: 'Avisa’m',
    clip: 'Renderitzat a partir d’Hotel Vela, un model d’exemple que pots obrir al visor: els problemes surten en vermell, passen a verd quan es corregeixen i el model s’entrega net.',
  },
  zh: {
    softAsk: '还没决定？今天先免费开始，在页面底部留下邮箱：开始收费时我们只发一封邮件。',
    wsMore: '工作区全部 {n} 项功能',
    teamsMore: '组织、API 与企业版',
    closeAsk: '2027 年 1 月开始收费。留下邮箱，您的方案开放当天会收到一封邮件，附创始价格。在此之前不收取任何费用。',
    sticky: '通知我',
    clip: '基于可在查看器中打开的示例模型 Hotel Vela 渲染：问题显示为红色，修复后变为绿色，最后模型干净交付。',
  },
  ja: {
    softAsk: 'まだ決めかねていますか？今日は無料で始めて、ページ下部でメールを登録してください。課金開始時に一度だけお知らせします。',
    wsMore: 'ワークスペースの全 {n} 機能',
    teamsMore: '組織・API・エンタープライズ',
    closeAsk: '課金は 2027 年 1 月に始まります。メールを登録すると、プランの提供開始日に創業者価格とともに一度だけお知らせします。それまで料金は発生しません。',
    sticky: '通知を受け取る',
    clip: 'ビューアーで開けるサンプルモデル Hotel Vela からレンダリング：問題は赤で表示され、修正されると緑に変わり、きれいな状態で納品されます。',
  },
  th: {
    softAsk: 'ยังไม่แน่ใจ? เริ่มใช้ฟรีวันนี้ แล้วฝากอีเมลไว้ท้ายหน้า: เราส่งข้อความเดียวเมื่อเปิดเก็บเงิน',
    wsMore: 'ฟีเจอร์พื้นที่ทำงานทั้ง {n} รายการ',
    teamsMore: 'องค์กร, API และ Enterprise',
    closeAsk: 'เริ่มเก็บเงินในเดือนมกราคม 2027 ฝากอีเมลไว้ แล้วคุณจะได้รับข้อความเดียวในวันที่แผนของคุณเปิด พร้อมราคาผู้ก่อตั้ง ไม่มีการเรียกเก็บเงินก่อนหน้านั้น',
    sticky: 'แจ้งเตือนฉัน',
    clip: 'เรนเดอร์จาก Hotel Vela โมเดลตัวอย่างที่เปิดได้ในโปรแกรมดู: ปัญหาแสดงเป็นสีแดง เปลี่ยนเป็นสีเขียวเมื่อแก้ไขแล้ว จากนั้นส่งมอบโมเดลที่สะอาด',
  },
}
