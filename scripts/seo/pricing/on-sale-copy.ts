// ── What /pricing says once Pro is on sale ───────────────────────────────────
// The copy files speak for the time before ("not on sale yet", "January 2027",
// "leave your email"). With the switch on (buy-online.ts) these sentences take
// their place; the committed pages never read them.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export interface OnSaleCopy {
  description: string
  status: string
  nextH: string
  /** Answer to "Can I pay today?". */
  payToday: string
  softAsk: string
  /** Still true after opening day: the workspace is a preview until it is shared (PR 1035). */
  workspaceSub: string
  /** The one form left: the plans that start with a conversation. */
  notifyH2: string
  notifySub: string
  /** Where the pack's text starts to say when it goes on sale. */
  packCut: string
}

/** Positions in the copy files, the same in every language. */
export const JANUARY_FAQ = 1
export const PAY_TODAY_FAQ = 2

/** The text before `cut`; fails if the copy changed and the cut is gone. */
export function before(text: string, cut: string): string {
  const i = text.indexOf(cut)
  if (i < 0) throw new Error(`on-sale copy: "${cut}" is not in "${text}"`)
  return text.slice(0, i).trim()
}

export const ON_SALE_COPY: Record<PricingLang, OnSaleCopy> = {
  en: {
    description: "Free in your browser: IFC viewer, Health Score, IDS, BCF. Pro and one-off reports bought online; Project and Organization with a call.",
    status: "Features marked as coming are being built and are not available yet.",
    nextH: "In the paid plans, and on the roadmap",
    payToday: "Yes. Pro and the one-off report are bought online, on Stripe's secure page. Project, Organization, API and Enterprise start with a call. Features marked as coming are not available yet.",
    softAsk: "Not ready to choose? Start free today: nothing is charged until you buy a plan.",
    workspaceSub: "Today it is a preview: what you do stays in your browser and is not shared with your team yet.",
    notifyH2: "Organization, API or Enterprise? Let us talk",
    notifySub: "Leave your email and we write to you to set up a guided pilot.",
    packCut: " On sale from",
  },
  es: {
    description: "Gratis en tu navegador: visor IFC, Health Score, IDS y BCF. Pro e informes puntuales se compran en línea; Proyecto y Organización, con una llamada.",
    status: "Lo marcado como «próximamente» se está construyendo y todavía no está disponible.",
    nextH: "En los planes de pago y en la hoja de ruta",
    payToday: "Sí. Pro y el informe puntual se compran en línea, en la página segura de Stripe. Proyecto, Organización, API y Enterprise empiezan con una llamada. Lo marcado como próximamente aún no está disponible.",
    softAsk: "¿Aún no lo tienes claro? Empieza gratis hoy: no se cobra nada hasta que compres un plan.",
    workspaceSub: "Hoy es una vista previa: lo que haces se queda en tu navegador y aún no se comparte con tu equipo.",
    notifyH2: "¿Organización, API o Enterprise? Hablemos",
    notifySub: "Deja tu correo y te escribimos para preparar un piloto guiado.",
    packCut: " A la venta",
  },
  de: {
    description: "Kostenlos im Browser: IFC-Viewer, Health Score, IDS, BCF. Pro und Einzelberichte online kaufen; Projekt und Organisation nach einem Gespräch.",
    status: "Als „demnächst“ markierte Funktionen sind in Entwicklung und noch nicht verfügbar.",
    nextH: "In den bezahlten Plänen und auf der Roadmap",
    payToday: "Ja. Pro und den Einzelbericht kaufen Sie online auf der sicheren Seite von Stripe. Projekt, Organisation, API und Enterprise beginnen mit einem Gespräch. Als demnächst markierte Funktionen sind noch nicht verfügbar.",
    softAsk: "Noch unentschieden? Starten Sie heute kostenlos: Es wird nichts berechnet, bis Sie einen Plan kaufen.",
    workspaceSub: "Heute ist er eine Vorschau: Was Sie tun, bleibt in Ihrem Browser und wird noch nicht mit Ihrem Team geteilt.",
    notifyH2: "Organisation, API oder Enterprise? Sprechen wir darüber",
    notifySub: "Hinterlassen Sie Ihre E-Mail, und wir schreiben Ihnen, um ein begleitetes Pilotprojekt einzurichten.",
    packCut: " Erhältlich ab",
  },
  fr: {
    description: "Gratuit dans votre navigateur : visionneuse IFC, Health Score, IDS, BCF. Pro et rapports à acheter en ligne ; Projet et Organisation après un appel.",
    status: "Les fonctions marquées « bientôt » sont en cours de développement et ne sont pas encore disponibles.",
    nextH: "Dans les offres payantes et sur la feuille de route",
    payToday: "Oui. Pro et le rapport ponctuel s’achètent en ligne, sur la page sécurisée de Stripe. Projet, Organisation, API et Enterprise commencent par un appel. Les fonctions marquées « bientôt » ne sont pas encore disponibles.",
    softAsk: "Pas encore décidé ? Commencez gratuitement aujourd’hui : rien n’est débité tant que vous n’achetez pas une offre.",
    workspaceSub: "Aujourd’hui, c’est un aperçu : ce que vous faites reste dans votre navigateur et n’est pas encore partagé avec votre équipe.",
    notifyH2: "Organisation, API ou Enterprise ? Parlons-en",
    notifySub: "Laissez votre e-mail et nous vous écrirons pour préparer un pilote accompagné.",
    packCut: " En vente",
  },
  pt: {
    description: "Grátis no seu navegador: visualizador IFC, Health Score, IDS, BCF. Pro e relatórios compram-se online; Projeto e Organização, com uma chamada.",
    status: "O que está marcado como “em breve” está em desenvolvimento e ainda não está disponível.",
    nextH: "Nos planos pagos e no roteiro",
    payToday: "Sim. O Pro e o relatório avulso compram-se online, na página segura da Stripe. Projeto, Organização, API e Enterprise começam com uma chamada. O que está marcado como em breve ainda não está disponível.",
    softAsk: "Ainda não decidiu? Comece grátis hoje: nada é cobrado até comprar um plano.",
    workspaceSub: "Hoje é uma pré-visualização: o que faz fica no seu navegador e ainda não é partilhado com a sua equipa.",
    notifyH2: "Organização, API ou Enterprise? Vamos conversar",
    notifySub: "Deixe o seu e-mail e escrevemos-lhe para preparar um piloto guiado.",
    packCut: " À venda",
  },
  it: {
    description: "Gratis nel browser: visualizzatore IFC, Health Score, IDS, BCF. Pro e report singoli si acquistano online; Progetto e Organizzazione con una chiamata.",
    status: "Le funzioni segnate come «in arrivo» sono in sviluppo e non sono ancora disponibili.",
    nextH: "Nei piani a pagamento e nella roadmap",
    payToday: "Sì. Pro e il report singolo si acquistano online, sulla pagina sicura di Stripe. Progetto, Organizzazione, API ed Enterprise iniziano con una chiamata. Le funzioni segnate come in arrivo non sono ancora disponibili.",
    softAsk: "Non hai ancora deciso? Inizia gratis oggi: non viene addebitato nulla finché non acquisti un piano.",
    workspaceSub: "Oggi è un’anteprima: quello che fai resta nel tuo browser e non è ancora condiviso con il tuo team.",
    notifyH2: "Organizzazione, API o Enterprise? Parliamone",
    notifySub: "Lascia la tua email e ti scriviamo per preparare un pilota guidato.",
    packCut: " In vendita",
  },
  ca: {
    description: "Gratis al navegador: visor IFC, Health Score, IDS i BCF. Pro i informes puntuals es compren en línia; Projecte i Organització, amb una trucada.",
    status: "El que està marcat com a «aviat» s’està construint i encara no està disponible.",
    nextH: "Als plans de pagament i al full de ruta",
    payToday: "Sí. Pro i l’informe puntual es compren en línia, a la pàgina segura de Stripe. Projecte, Organització, API i Enterprise comencen amb una trucada. El que està marcat com a aviat encara no està disponible.",
    softAsk: "Encara no ho tens clar? Comença gratis avui: no es cobra res fins que compris un pla.",
    workspaceSub: "Avui és una vista prèvia: el que fas es queda al teu navegador i encara no es comparteix amb el teu equip.",
    notifyH2: "Organització, API o Enterprise? Parlem-ne",
    notifySub: "Deixa el teu correu i t’escrivim per preparar un pilot guiat.",
    packCut: " A la venda",
  },
  zh: {
    description: "浏览器中免费使用：IFC 查看器、Health Score、IDS、BCF。Pro 和单次报告可在线购买；项目和组织方案先通一次电话。",
    status: "标注“即将推出”的功能正在开发中，目前尚不可用。",
    nextH: "付费方案内容与路线图",
    payToday: "可以。Pro 和单次报告可在 Stripe 的安全页面在线购买。项目、组织、API 和 Enterprise 从一次通话开始。标注“即将推出”的功能目前尚不可用。",
    softAsk: "还没决定？今天先免费开始：购买方案之前不会产生任何费用。",
    workspaceSub: "目前是预览版：你的操作都留在自己的浏览器中，尚未与团队共享。",
    notifyH2: "需要组织、API 或 Enterprise 方案？与我们聊聊",
    notifySub: "留下邮箱，我们会写信与您安排有人陪同的试点。",
    packCut: "2027",
  },
  ja: {
    description: "ブラウザで無料：IFC ビューア、Health Score、IDS、BCF。Pro と単発レポートはオンラインで購入、プロジェクトと組織は通話から始めます。",
    status: "「近日公開」と表示した機能は開発中で、まだ利用できません。",
    nextH: "有料プランの内容とロードマップ",
    payToday: "はい。Pro と単発レポートは Stripe の安全なページでオンライン購入できます。プロジェクト、組織、API、Enterprise は通話から始めます。「近日公開」と表示した機能はまだ利用できません。",
    softAsk: "まだ決めかねていますか？今日は無料で始めてください。プランを購入するまで請求はありません。",
    workspaceSub: "現在はプレビューです。作業内容はお使いのブラウザに残り、チームとはまだ共有されません。",
    notifyH2: "組織、API、Enterprise をご検討ですか？ご相談ください",
    notifySub: "メールアドレスを残していただければ、ガイド付きパイロットの準備についてご連絡します。",
    packCut: "2027",
  },
  th: {
    description: "ใช้ฟรีในเบราว์เซอร์: โปรแกรมดู IFC, Health Score, IDS, BCF ซื้อ Pro และรายงานออนไลน์ได้ ส่วนโครงการและองค์กรเริ่มด้วยการโทรคุย",
    status: "ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” กำลังพัฒนาอยู่และยังใช้งานไม่ได้",
    nextH: "ในแผนแบบชำระเงินและแผนงาน",
    payToday: "ได้ Pro และรายงานแบบครั้งเดียวซื้อออนไลน์ได้บนหน้าที่ปลอดภัยของ Stripe ส่วนโครงการ องค์กร API และ Enterprise เริ่มด้วยการโทรคุย ฟีเจอร์ที่ระบุว่าเร็ว ๆ นี้ยังใช้งานไม่ได้",
    softAsk: "ยังไม่แน่ใจ? เริ่มใช้ฟรีวันนี้ ไม่มีการเรียกเก็บเงินจนกว่าคุณจะซื้อแผน",
    workspaceSub: "วันนี้ยังเป็นรุ่นตัวอย่าง: สิ่งที่คุณทำจะอยู่ในเบราว์เซอร์ของคุณและยังไม่แชร์กับทีม",
    notifyH2: "องค์กร API หรือ Enterprise? มาคุยกัน",
    notifySub: "ฝากอีเมลไว้ แล้วเราจะเขียนถึงคุณเพื่อเตรียมโครงการนำร่องที่มีคนดูแล",
    packCut: " เปิดขาย",
  },
}
