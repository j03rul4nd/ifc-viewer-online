// Transactional + trial lifecycle emails for ifc-viewer-jobs (T-410b).
// Plain text first, minimal HTML alternative. 10 locales, fallback en.
// Rules: no "lifetime" offers; the founder offer is the one of the site, for a number of purchases and with a deadline.

export const LOCALES = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']
export const pickLang = (l) => {
  const s = String(l ?? '').toLowerCase().slice(0, 2)
  return LOCALES.includes(s) ? s : 'en'
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const fmtDate = (ms, lang) => {
  try { return new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(ms)) } catch { return new Date(ms).toISOString().slice(0, 10) }
}

// {x} placeholders. summary: {elements} elements, {issues} issues, {changes} changes.
const T = {
  en: {
    readySubject: 'Your deliverable is ready', readyIntro: 'Your deliverable is ready:', readyExpires: 'The link works until {date}. You can revoke it at any time.',
    sumElements: 'Your model has {n} elements.', sumIssues: 'We found {n} issues to review.', sumChanges: '{n} elements changed between versions.',
    d3Subject: 'Try it on your next revision', d3Body: 'You have a few deliverables left in your trial. When the next revision of your model arrives, run it again and send the link to your team.',
    d10Subject: 'What you lose when the trial ends', d10Body: 'Your trial ends on {date}. After that your projects, shared links and history stop being kept.',
    d14Subject: 'Your trial has ended', d14Body: 'Your trial has ended. Thank you for trying it.', offer: "Founder offer: -{d} % the first year of Pro or Project, paid yearly, for the first {n} purchases or until {date}, whichever comes first.",
    d30Subject: 'One last note', d30Body: 'This is the last email about your trial. The free viewer keeps working in your browser. If you ever need deliverables again, just reply.',
    plans: 'Plans:', footer: 'Made with IFC Viewer Online', unsub: 'Unsubscribe:', sign: 'Joel - IFC Viewer Online',
  },
  es: {
    readySubject: 'Tu entregable está listo', readyIntro: 'Tu entregable está listo:', readyExpires: 'El enlace funciona hasta el {date}. Puedes revocarlo cuando quieras.',
    sumElements: 'Tu modelo tiene {n} elementos.', sumIssues: 'Hemos encontrado {n} incidencias que revisar.', sumChanges: '{n} elementos cambiaron entre versiones.',
    d3Subject: 'Pruébalo con tu próxima revisión', d3Body: 'Te quedan entregables en tu prueba. Cuando llegue la próxima revisión del modelo, vuelve a pasarla y envía el enlace a tu equipo.',
    d10Subject: 'Lo que pierdes cuando acabe la prueba', d10Body: 'Tu prueba termina el {date}. Después dejamos de guardar tus proyectos, enlaces compartidos e historial.',
    d14Subject: 'Tu prueba ha terminado', d14Body: 'Tu prueba ha terminado. Gracias por probarlo.', offer: "Oferta de fundador: -{d} % el primer año de Pro o Proyecto con pago anual, para las primeras {n} compras o hasta el {date}, lo que ocurra antes.",
    d30Subject: 'Una última nota', d30Body: 'Este es el último correo sobre tu prueba. El visor gratuito sigue funcionando en tu navegador. Si vuelves a necesitar entregables, responde a este correo.',
    plans: 'Planes:', footer: 'Hecho con IFC Viewer Online', unsub: 'Darse de baja:', sign: 'Joel - IFC Viewer Online',
  },
  ca: {
    readySubject: 'El teu entregable és a punt', readyIntro: 'El teu entregable és a punt:', readyExpires: "L'enllaç funciona fins al {date}. El pots revocar quan vulguis.",
    sumElements: 'El teu model té {n} elements.', sumIssues: 'Hem trobat {n} incidències per revisar.', sumChanges: '{n} elements han canviat entre versions.',
    d3Subject: 'Prova-ho amb la propera revisió', d3Body: "Et queden entregables a la prova. Quan arribi la propera revisió del model, torna-la a passar i envia l'enllaç al teu equip.",
    d10Subject: 'El que perds quan acabi la prova', d10Body: 'La teva prova acaba el {date}. Després deixem de guardar els teus projectes, enllaços compartits i historial.',
    d14Subject: 'La teva prova ha acabat', d14Body: 'La teva prova ha acabat. Gràcies per provar-ho.', offer: "Oferta de fundador: -{d} % el primer any de Pro o Projecte amb pagament anual, per a les primeres {n} compres o fins al {date}, el que passi abans.",
    d30Subject: 'Una última nota', d30Body: "Aquest és l'últim correu sobre la teva prova. El visor gratuït continua funcionant al navegador. Si tornes a necessitar entregables, respon aquest correu.",
    plans: 'Plans:', footer: 'Fet amb IFC Viewer Online', unsub: 'Donar-se de baixa:', sign: 'Joel - IFC Viewer Online',
  },
  de: {
    readySubject: 'Ihr Ergebnis ist fertig', readyIntro: 'Ihr Ergebnis ist fertig:', readyExpires: 'Der Link gilt bis {date}. Sie können ihn jederzeit widerrufen.',
    sumElements: 'Ihr Modell hat {n} Elemente.', sumIssues: 'Wir haben {n} Probleme zur Prüfung gefunden.', sumChanges: '{n} Elemente haben sich zwischen den Versionen geändert.',
    d3Subject: 'Probieren Sie es mit der nächsten Revision', d3Body: 'In Ihrer Testphase sind noch Ergebnisse frei. Wenn die nächste Revision Ihres Modells kommt, führen Sie es erneut aus und senden Sie den Link an Ihr Team.',
    d10Subject: 'Was Sie verlieren, wenn die Testphase endet', d10Body: 'Ihre Testphase endet am {date}. Danach werden Projekte, geteilte Links und Verlauf nicht mehr aufbewahrt.',
    d14Subject: 'Ihre Testphase ist beendet', d14Body: 'Ihre Testphase ist beendet. Danke fürs Ausprobieren.', offer: "Gründerangebot: -{d} % im ersten Jahr auf Pro oder Projekt bei jährlicher Zahlung, für die ersten {n} Käufe oder bis {date}, je nachdem, was zuerst eintritt.",
    d30Subject: 'Eine letzte Nachricht', d30Body: 'Dies ist die letzte E-Mail zu Ihrer Testphase. Der kostenlose Viewer funktioniert weiter im Browser. Wenn Sie wieder Ergebnisse brauchen, antworten Sie einfach.',
    plans: 'Pläne:', footer: 'Erstellt mit IFC Viewer Online', unsub: 'Abmelden:', sign: 'Joel - IFC Viewer Online',
  },
  fr: {
    readySubject: 'Votre livrable est prêt', readyIntro: 'Votre livrable est prêt :', readyExpires: "Le lien fonctionne jusqu'au {date}. Vous pouvez le révoquer à tout moment.",
    sumElements: 'Votre maquette compte {n} éléments.', sumIssues: 'Nous avons trouvé {n} problèmes à vérifier.', sumChanges: '{n} éléments ont changé entre les versions.',
    d3Subject: 'Essayez-le sur votre prochaine révision', d3Body: "Il vous reste des livrables dans votre essai. Quand la prochaine révision de la maquette arrive, relancez-le et envoyez le lien à votre équipe.",
    d10Subject: "Ce que vous perdez à la fin de l'essai", d10Body: "Votre essai se termine le {date}. Ensuite, vos projets, liens partagés et historique ne sont plus conservés.",
    d14Subject: 'Votre essai est terminé', d14Body: "Votre essai est terminé. Merci de l'avoir essayé.", offer: "Offre fondateur : -{d} % la première année de Pro ou Projet en paiement annuel, pour les {n} premiers achats ou jusqu'au {date}, selon ce qui arrive en premier.",
    d30Subject: 'Un dernier mot', d30Body: "C'est le dernier e-mail concernant votre essai. Le visualiseur gratuit fonctionne toujours dans votre navigateur. Si vous avez de nouveau besoin de livrables, répondez simplement.",
    plans: 'Offres :', footer: 'Réalisé avec IFC Viewer Online', unsub: 'Se désabonner :', sign: 'Joel - IFC Viewer Online',
  },
  it: {
    readySubject: 'Il tuo deliverable è pronto', readyIntro: 'Il tuo deliverable è pronto:', readyExpires: 'Il link funziona fino al {date}. Puoi revocarlo in qualsiasi momento.',
    sumElements: 'Il tuo modello ha {n} elementi.', sumIssues: 'Abbiamo trovato {n} problemi da rivedere.', sumChanges: '{n} elementi sono cambiati tra le versioni.',
    d3Subject: 'Provalo con la prossima revisione', d3Body: 'Hai ancora deliverable nella prova. Quando arriva la prossima revisione del modello, rilancialo e invia il link al tuo team.',
    d10Subject: 'Cosa perdi quando finisce la prova', d10Body: 'La tua prova termina il {date}. Dopo, progetti, link condivisi e cronologia non vengono più conservati.',
    d14Subject: 'La tua prova è terminata', d14Body: 'La tua prova è terminata. Grazie per averlo provato.', offer: "Offerta fondatori: -{d} % il primo anno di Pro o Progetto con pagamento annuale, per i primi {n} acquisti o fino al {date}, a seconda di cosa avviene prima.",
    d30Subject: "Un'ultima nota", d30Body: "Questa è l'ultima email sulla tua prova. Il visualizzatore gratuito continua a funzionare nel browser. Se ti servono di nuovo deliverable, rispondi pure.",
    plans: 'Piani:', footer: 'Realizzato con IFC Viewer Online', unsub: 'Annulla iscrizione:', sign: 'Joel - IFC Viewer Online',
  },
  pt: {
    readySubject: 'O seu entregável está pronto', readyIntro: 'O seu entregável está pronto:', readyExpires: 'O link funciona até {date}. Pode revogá-lo a qualquer momento.',
    sumElements: 'O seu modelo tem {n} elementos.', sumIssues: 'Encontrámos {n} problemas para rever.', sumChanges: '{n} elementos mudaram entre versões.',
    d3Subject: 'Experimente na próxima revisão', d3Body: 'Ainda tem entregáveis no seu teste. Quando chegar a próxima revisão do modelo, volte a executá-lo e envie o link à sua equipa.',
    d10Subject: 'O que perde quando o teste terminar', d10Body: 'O seu teste termina a {date}. Depois disso, projetos, links partilhados e histórico deixam de ser guardados.',
    d14Subject: 'O seu teste terminou', d14Body: 'O seu teste terminou. Obrigado por experimentar.', offer: "Oferta de fundador: -{d} % no primeiro ano do Pro ou Projeto com pagamento anual, para as primeiras {n} compras ou até {date}, o que acontecer primeiro.",
    d30Subject: 'Uma última nota', d30Body: 'Este é o último email sobre o seu teste. O visualizador gratuito continua a funcionar no navegador. Se voltar a precisar de entregáveis, basta responder.',
    plans: 'Planos:', footer: 'Feito com IFC Viewer Online', unsub: 'Cancelar subscrição:', sign: 'Joel - IFC Viewer Online',
  },
  ja: {
    readySubject: '成果物の準備ができました', readyIntro: '成果物の準備ができました:', readyExpires: 'リンクは{date}まで有効です。いつでも取り消せます。',
    sumElements: 'モデルには{n}個の要素があります。', sumIssues: '確認すべき問題が{n}件見つかりました。', sumChanges: 'バージョン間で{n}個の要素が変更されました。',
    d3Subject: '次のリビジョンで試してみてください', d3Body: 'トライアルにはまだ成果物の枠が残っています。次のモデルのリビジョンが届いたら、もう一度実行してリンクをチームに送ってください。',
    d10Subject: 'トライアル終了で失うもの', d10Body: 'トライアルは{date}に終了します。その後、プロジェクト、共有リンク、履歴は保持されません。',
    d14Subject: 'トライアルが終了しました', d14Body: 'トライアルが終了しました。お試しいただきありがとうございました。', offer: "創業者特典: Proまたはプロジェクトの年払いで初年度{d}%オフ。先着{n}件の購入まで、または{date}まで（いずれか早い方）。",
    d30Subject: '最後のお知らせ', d30Body: 'トライアルに関する最後のメールです。無料ビューアは引き続きブラウザで使えます。再び成果物が必要な場合は、このメールに返信してください。',
    plans: 'プラン:', footer: 'IFC Viewer Online で作成', unsub: '配信停止:', sign: 'Joel - IFC Viewer Online',
  },
  zh: {
    readySubject: '您的交付成果已就绪', readyIntro: '您的交付成果已就绪：', readyExpires: '链接有效期至{date}。您可以随时撤销。',
    sumElements: '您的模型有{n}个构件。', sumIssues: '我们发现了{n}个需要检查的问题。', sumChanges: '两个版本之间有{n}个构件发生变化。',
    d3Subject: '在下一个修订版上试试', d3Body: '您的试用中还剩余交付次数。下一个模型修订版到来时，再运行一次并把链接发给您的团队。',
    d10Subject: '试用结束后您会失去什么', d10Body: '您的试用将于{date}结束。之后，项目、共享链接和历史记录将不再保留。',
    d14Subject: '您的试用已结束', d14Body: '您的试用已结束。感谢您的试用。', offer: "创始优惠：Pro或项目方案按年付费，首年 -{d}%，前{n}笔购买或截至{date}，以先到者为准。",
    d30Subject: '最后一封邮件', d30Body: '这是关于您试用的最后一封邮件。免费查看器仍可在浏览器中使用。如果再次需要交付成果，直接回复即可。',
    plans: '方案：', footer: '使用 IFC Viewer Online 制作', unsub: '退订：', sign: 'Joel - IFC Viewer Online',
  },
  th: {
    readySubject: 'งานส่งมอบของคุณพร้อมแล้ว', readyIntro: 'งานส่งมอบของคุณพร้อมแล้ว:', readyExpires: 'ลิงก์ใช้ได้ถึง {date} คุณยกเลิกได้ทุกเมื่อ',
    sumElements: 'โมเดลของคุณมี {n} องค์ประกอบ', sumIssues: 'เราพบ {n} ปัญหาที่ควรตรวจสอบ', sumChanges: 'มี {n} องค์ประกอบที่เปลี่ยนระหว่างเวอร์ชัน',
    d3Subject: 'ลองใช้กับรีวิชันถัดไป', d3Body: 'คุณยังมีสิทธิ์งานส่งมอบเหลือในช่วงทดลอง เมื่อรีวิชันถัดไปของโมเดลมาถึง ให้รันอีกครั้งแล้วส่งลิงก์ให้ทีมของคุณ',
    d10Subject: 'สิ่งที่คุณจะเสียเมื่อการทดลองสิ้นสุด', d10Body: 'การทดลองของคุณสิ้นสุดวันที่ {date} หลังจากนั้นโปรเจกต์ ลิงก์ที่แชร์ และประวัติจะไม่ถูกเก็บไว้',
    d14Subject: 'การทดลองของคุณสิ้นสุดแล้ว', d14Body: 'การทดลองของคุณสิ้นสุดแล้ว ขอบคุณที่ลองใช้', offer: "ข้อเสนอผู้ก่อตั้ง: ลด {d}% ในปีแรกของ Pro หรือโครงการเมื่อจ่ายรายปี สำหรับการซื้อ {n} ครั้งแรก หรือถึงวันที่ {date} แล้วแต่อย่างใดถึงก่อน",
    d30Subject: 'ข้อความสุดท้าย', d30Body: 'นี่คืออีเมลฉบับสุดท้ายเกี่ยวกับการทดลองของคุณ โปรแกรมดูฟรียังใช้งานได้ในเบราว์เซอร์ หากต้องการงานส่งมอบอีก ตอบกลับอีเมลนี้ได้เลย',
    plans: 'แผน:', footer: 'สร้างด้วย IFC Viewer Online', unsub: 'ยกเลิกการรับอีเมล:', sign: 'Joel - IFC Viewer Online',
  },
}
export const STRINGS = T
/** PRICES.founder (src/lib/pricing/plans.ts), which plain JS cannot import; founder-one-offer.test.ts keeps them equal. */
export const FOUNDER = { discountPct: 30, customers: 50 }
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''))

function summaryLine(t, summary) {
  if (!summary || typeof summary !== 'object') return null
  const n = (k) => (Number.isFinite(Number(summary[k])) && Number(summary[k]) >= 0 ? Math.round(Number(summary[k])) : null)
  if (n('changes') != null) return fill(t.sumChanges, { n: n('changes') })
  if (n('issues') != null) return fill(t.sumIssues, { n: n('issues') })
  if (n('elements') != null) return fill(t.sumElements, { n: n('elements') })
  return null
}

/** Paragraphs -> { text, html }. A paragraph may be { link } to render as anchor. */
function render(lang, paragraphs, unsubUrl, t) {
  const parts = paragraphs.filter(Boolean)
  const footer = [t.sign, '', `${t.footer}`, `${t.unsub} ${unsubUrl}`]
  const text = [...parts.map((p) => (typeof p === 'string' ? p : p.link)), '', ...footer].join('\n\n').replace(/\n{3,}/g, '\n\n')
  const h = (p) => (typeof p === 'string'
    ? `<p>${escapeHtml(p)}</p>`
    : `<p><a href="${escapeHtml(p.link)}">${escapeHtml(p.link)}</a></p>`)
  const html = `<!doctype html><html lang="${lang}"><body style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#111">`
    + parts.map(h).join('')
    + `<p>${escapeHtml(t.sign)}</p><p style="font-size:12px;color:#666">${escapeHtml(t.footer)} · <a href="${escapeHtml(unsubUrl)}">${escapeHtml(t.unsub.replace(/[:：]\s*$/, ''))}</a></p></body></html>`
  return { text, html }
}

// Converted model: the email names it, so the reader knows which file it is about.
const MODEL_READY = {
  en: ["“{name}” is ready to open", "We converted “{name}”. Open it here:"],
  es: ["«{name}» está listo para abrir", "Hemos convertido «{name}». Ábrelo aquí:"],
  ca: ["«{name}» està a punt per obrir", "Hem convertit «{name}». Obre'l aquí:"],
  de: ["„{name}“ kann geöffnet werden", "Wir haben „{name}“ konvertiert. Hier öffnen:"],
  fr: ["« {name} » est prêt à ouvrir", "Nous avons converti « {name} ». Ouvrez-le ici :"],
  it: ["«{name}» è pronto da aprire", "Abbiamo convertito «{name}». Aprilo qui:"],
  pt: ["«{name}» está pronto a abrir", "Convertemos «{name}». Abra-o aqui:"],
  ja: ["「{name}」を開く準備ができました", "「{name}」を変換しました。こちらから開けます:"],
  zh: ["“{name}”已可打开", "我们已转换“{name}”。在此打开："],
  th: ["“{name}” พร้อมเปิดแล้ว", "เราแปลง “{name}” เรียบร้อยแล้ว เปิดได้ที่นี่:"],
}
export const MODEL_READY_STRINGS = MODEL_READY
// One line, no control characters: the name comes from the uploader and goes into a subject.
const cleanName = (name) => String(name ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\.(ifc|frag)$/i, '').trim().slice(0, 80)

/** Job-ready email. modelName: set for a converted model, which is then named in the subject and first line. */
export function readyEmail({ lang, shareUrl, expiresAt, summary, unsubUrl, modelName }) {
  const l = pickLang(lang); const t = T[l]
  const name = cleanName(modelName)
  // A function replacement keeps `$&` and friends in a file name literal.
  const [subject, intro] = name ? MODEL_READY[l].map((x) => x.replace('{name}', () => name)) : [t.readySubject, t.readyIntro]
  const { text, html } = render(l, [intro, { link: shareUrl }, summaryLine(t, summary), fill(t.readyExpires, { date: fmtDate(expiresAt, l) })], unsubUrl, t)
  return { subject, text, html }
}

const EXPIRY = {
  en: ['Your link expires soon', 'Your shared deliverable expires on {date}:'],
  es: ['Tu enlace caduca pronto', 'Tu entregable compartido caduca el {date}:'],
  ca: ["El teu enllaç caduca aviat", "El teu entregable compartit caduca el {date}:"],
  de: ['Ihr Link läuft bald ab', 'Ihr geteiltes Ergebnis läuft am {date} ab:'],
  fr: ['Votre lien expire bientôt', 'Votre livrable partagé expire le {date} :'],
  it: ['Il tuo link scade presto', 'Il tuo deliverable condiviso scade il {date}:'],
  pt: ['O seu link expira em breve', 'O seu entregável partilhado expira a {date}:'],
  ja: ['リンクの有効期限が近づいています', '共有された成果物は{date}に期限切れになります:'],
  zh: ['您的链接即将过期', '您共享的交付成果将于{date}过期：'],
  th: ['ลิงก์ของคุณใกล้หมดอายุ', 'งานส่งมอบที่แชร์ของคุณจะหมดอายุวันที่ {date}:'],
}
export const EXPIRY_STRINGS = EXPIRY

/** Expiry notice, 3 days before the link ends. */
export function expiryEmail({ lang, shareUrl, expiresAt, unsubUrl }) {
  const l = pickLang(lang); const t = T[l]; const [subject, body] = EXPIRY[l]
  return { subject, ...render(l, [fill(body, { date: fmtDate(expiresAt, l) }), { link: shareUrl }], unsubUrl, t) }
}

export const LIFECYCLE = ['trial_d3', 'trial_d10', 'trial_d14', 'trial_d30']

/** Trial lifecycle email. stage in LIFECYCLE. offerUntil: ms or null (no offer line). */
export function lifecycleEmail(stage, { lang, trialUntil, offerUntil, pricingUrl, unsubUrl }) {
  const l = pickLang(lang); const t = T[l]
  let subject; let paras
  if (stage === 'trial_d3') { subject = t.d3Subject; paras = [t.d3Body] }
  else if (stage === 'trial_d10') { subject = t.d10Subject; paras = [fill(t.d10Body, { date: fmtDate(trialUntil, l) }), t.plans, { link: pricingUrl }] }
  else if (stage === 'trial_d14') {
    subject = t.d14Subject
    paras = [t.d14Body, offerUntil ? fill(t.offer, { d: FOUNDER.discountPct, n: FOUNDER.customers, date: fmtDate(offerUntil, l) }) : null, t.plans, { link: pricingUrl }]
  } else if (stage === 'trial_d30') { subject = t.d30Subject; paras = [t.d30Body] }
  else throw new Error(`unknown stage ${stage}`)
  return { subject, ...render(l, paras, unsubUrl, t) }
}
