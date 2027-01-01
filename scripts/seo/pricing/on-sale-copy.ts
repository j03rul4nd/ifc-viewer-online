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
    description: 'Check an IFC for free, send a verifiable report or manage revisions and team submissions.',
    status: "Features marked as coming are being built and are not available yet.",
    nextH: "In the paid plans, and on the roadmap",
    payToday: "Yes. Pro and the one-off report are bought online, on Stripe's secure page. Project, Organization, API and Enterprise start with an email. Features marked as coming are not available yet.",
    softAsk: "Not ready to choose? Start free today: nothing is charged until you buy a plan.",
    workspaceSub: "Today it is a preview: what you do stays in your browser and is not shared with your team yet.",
    notifyH2: "Project, Organization, API or Enterprise? Leave your email",
    notifySub: "Tell us which one and we write to you, in your language, when it is available or to set up a guided pilot.",
    packCut: " On sale from",
  },
  es: {
    description: 'Revisa un IFC gratis, entrega un informe verificable o gestiona tus versiones y las entregas del equipo.',
    status: "Lo marcado como «próximamente» se está construyendo y todavía no está disponible.",
    nextH: "En los planes de pago y en la hoja de ruta",
    payToday: "Sí. Pro y el informe puntual se compran en línea, en la página segura de Stripe. Proyecto, Organización, API y Enterprise empiezan con un correo. Lo marcado como próximamente aún no está disponible.",
    softAsk: "¿Aún no lo tienes claro? Empieza gratis hoy: no se cobra nada hasta que compres un plan.",
    workspaceSub: "Hoy es una vista previa: lo que haces se queda en tu navegador y aún no se comparte con tu equipo.",
    notifyH2: "¿Proyecto, Organización, API o Enterprise? Deja tu correo",
    notifySub: "Dinos cuál y te escribimos, en tu idioma, cuando esté disponible o para preparar un piloto guiado.",
    packCut: " A la venta",
  },
  de: {
    description: 'IFC kostenlos prüfen, Berichte liefern oder Versionen und Abgaben im Team verwalten.',
    status: "Als „demnächst“ markierte Funktionen sind in Entwicklung und noch nicht verfügbar.",
    nextH: "In den bezahlten Plänen und auf der Roadmap",
    payToday: "Ja. Pro und den Einzelbericht kaufen Sie online auf der sicheren Seite von Stripe. Projekt, Organisation, API und Enterprise beginnen mit einer E-Mail. Als demnächst markierte Funktionen sind noch nicht verfügbar.",
    softAsk: "Noch unentschieden? Starten Sie heute kostenlos: Es wird nichts berechnet, bis Sie einen Plan kaufen.",
    workspaceSub: "Heute ist er eine Vorschau: Was Sie tun, bleibt in Ihrem Browser und wird noch nicht mit Ihrem Team geteilt.",
    notifyH2: "Projekt, Organisation, API oder Enterprise? Hinterlassen Sie Ihre E-Mail",
    notifySub: "Sagen Sie uns, welcher Plan, und wir schreiben Ihnen in Ihrer Sprache, sobald er verfügbar ist oder um ein begleitetes Pilotprojekt einzurichten.",
    packCut: " Erhältlich ab",
  },
  fr: {
    description: 'Vérifiez un IFC gratuitement, livrez un rapport vérifiable ou gérez les versions et les livraisons en équipe.',
    status: "Les fonctions marquées « bientôt » sont en cours de développement et ne sont pas encore disponibles.",
    nextH: "Dans les offres payantes et sur la feuille de route",
    payToday: "Oui. Pro et le rapport ponctuel s’achètent en ligne, sur la page sécurisée de Stripe. Projet, Organisation, API et Enterprise commencent par un e-mail. Les fonctions marquées « bientôt » ne sont pas encore disponibles.",
    softAsk: "Pas encore décidé ? Commencez gratuitement aujourd’hui : rien n’est débité tant que vous n’achetez pas une offre.",
    workspaceSub: "Aujourd’hui, c’est un aperçu : ce que vous faites reste dans votre navigateur et n’est pas encore partagé avec votre équipe.",
    notifyH2: "Projet, Organisation, API ou Enterprise ? Laissez votre e-mail",
    notifySub: "Dites-nous lequel et nous vous écrirons, dans votre langue, dès qu’il sera disponible ou pour préparer un pilote accompagné.",
    packCut: " En vente",
  },
  pt: {
    description: 'Verifique um IFC grátis, entregue um relatório verificável ou faça a gestão de versões e entregas em equipa.',
    status: "O que está marcado como “em breve” está em desenvolvimento e ainda não está disponível.",
    nextH: "Nos planos pagos e no roteiro",
    payToday: "Sim. O Pro e o relatório avulso compram-se online, na página segura da Stripe. Projeto, Organização, API e Enterprise começam com um e-mail. O que está marcado como em breve ainda não está disponível.",
    softAsk: "Ainda não decidiu? Comece grátis hoje: nada é cobrado até comprar um plano.",
    workspaceSub: "Hoje é uma pré-visualização: o que faz fica no seu navegador e ainda não é partilhado com a sua equipa.",
    notifyH2: "Projeto, Organização, API ou Enterprise? Deixe o seu e-mail",
    notifySub: "Diga-nos qual e escrevemos-lhe, no seu idioma, quando estiver disponível ou para preparar um piloto guiado.",
    packCut: " À venda",
  },
  it: {
    description: 'Verifica un IFC gratis, invia un report verificabile o gestisci le versioni e le consegne del gruppo.',
    status: "Le funzioni segnate come «in arrivo» sono in sviluppo e non sono ancora disponibili.",
    nextH: "Nei piani a pagamento e nella roadmap",
    payToday: "Sì. Pro e il report singolo si acquistano online, sulla pagina sicura di Stripe. Progetto, Organizzazione, API ed Enterprise iniziano con un’email. Le funzioni segnate come in arrivo non sono ancora disponibili.",
    softAsk: "Non hai ancora deciso? Inizia gratis oggi: non viene addebitato nulla finché non acquisti un piano.",
    workspaceSub: "Oggi è un’anteprima: quello che fai resta nel tuo browser e non è ancora condiviso con il tuo team.",
    notifyH2: "Progetto, Organizzazione, API o Enterprise? Lascia la tua email",
    notifySub: "Dicci quale e ti scriviamo, nella tua lingua, quando sarà disponibile o per preparare un pilota guidato.",
    packCut: " In vendita",
  },
  ca: {
    description: 'Revisa un IFC de franc, lliura un informe verificable o gestiona les versions i els lliuraments de l’equip.',
    status: "El que està marcat com a «aviat» s’està construint i encara no està disponible.",
    nextH: "Als plans de pagament i al full de ruta",
    payToday: "Sí. Pro i l’informe puntual es compren en línia, a la pàgina segura de Stripe. Projecte, Organització, API i Enterprise comencen amb un correu. El que està marcat com a aviat encara no està disponible.",
    softAsk: "Encara no ho tens clar? Comença gratis avui: no es cobra res fins que compris un pla.",
    workspaceSub: "Avui és una vista prèvia: el que fas es queda al teu navegador i encara no es comparteix amb el teu equip.",
    notifyH2: "Projecte, Organització, API o Enterprise? Deixa el teu correu",
    notifySub: "Digues-nos quin i t’escrivim, en el teu idioma, quan estigui disponible o per preparar un pilot guiat.",
    packCut: " A la venda",
  },
  zh: {
    description: '免费检查 IFC，提交可验证的报告，管理模型版本与团队交付。',
    status: "标注“即将推出”的功能正在开发中，目前尚不可用。",
    nextH: "付费方案内容与路线图",
    payToday: "可以。Pro 和单次报告可在 Stripe 的安全页面在线购买。项目、组织、API 和 Enterprise 从一封邮件开始。标注“即将推出”的功能目前尚不可用。",
    softAsk: "还没决定？今天先免费开始：购买方案之前不会产生任何费用。",
    workspaceSub: "目前是预览版：你的操作都留在自己的浏览器中，尚未与团队共享。",
    notifyH2: "需要项目、组织、API 或 Enterprise 方案？请留下邮箱",
    notifySub: "告诉我们是哪一个，我们会用您的语言写信：方案可用时通知您，或安排有人陪同的试点。",
    packCut: "2027",
  },
  ja: {
    description: 'IFC の無料チェック、検証可能なレポートの提出、版の管理とチームの納品に対応します。',
    status: "「近日公開」と表示した機能は開発中で、まだ利用できません。",
    nextH: "有料プランの内容とロードマップ",
    payToday: "はい。Pro と単発レポートは Stripe の安全なページでオンライン購入できます。プロジェクト、組織、API、Enterprise はメールでのご連絡から始めます。「近日公開」と表示した機能はまだ利用できません。",
    softAsk: "まだ決めかねていますか？今日は無料で始めてください。プランを購入するまで請求はありません。",
    workspaceSub: "現在はプレビューです。作業内容はお使いのブラウザに残り、チームとはまだ共有されません。",
    notifyH2: "プロジェクト、組織、API、Enterprise をご検討ですか？メールアドレスをお知らせください",
    notifySub: "ご希望のプランを選んでください。利用できるようになったとき、またはガイド付きパイロットの準備について、あなたの言語でメールします。",
    packCut: "2027",
  },
  th: {
    description: 'ตรวจ IFC ฟรี ส่งรายงานที่ตรวจสอบได้ หรือจัดการรุ่นและการส่งมอบของทีม',
    status: "ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” กำลังพัฒนาอยู่และยังใช้งานไม่ได้",
    nextH: "ในแผนแบบชำระเงินและแผนงาน",
    payToday: "ได้ Pro และรายงานแบบครั้งเดียวซื้อออนไลน์ได้บนหน้าที่ปลอดภัยของ Stripe ส่วนโครงการ องค์กร API และ Enterprise เริ่มด้วยอีเมล ฟีเจอร์ที่ระบุว่าเร็ว ๆ นี้ยังใช้งานไม่ได้",
    softAsk: "ยังไม่แน่ใจ? เริ่มใช้ฟรีวันนี้ ไม่มีการเรียกเก็บเงินจนกว่าคุณจะซื้อแผน",
    workspaceSub: "วันนี้ยังเป็นรุ่นตัวอย่าง: สิ่งที่คุณทำจะอยู่ในเบราว์เซอร์ของคุณและยังไม่แชร์กับทีม",
    notifyH2: "โครงการ องค์กร API หรือ Enterprise? ฝากอีเมลไว้",
    notifySub: "บอกเราว่าแผนไหน แล้วเราจะเขียนถึงคุณในภาษาของคุณ เมื่อพร้อมใช้งานหรือเพื่อเตรียมโครงการนำร่องที่มีคนดูแล",
    packCut: " เปิดขาย",
  },
}
