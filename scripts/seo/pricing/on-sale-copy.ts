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
  workspaceH2: string
  /** Still true after opening day: what is done in it stays in the browser until it is shared (PR 1035). */
  workspaceSub: string
  /** The one form left: the plans that start with a conversation. */
  notifyH2: string
  notifySub: string
  /** Project's button: it starts with the pilot. */
  pilotCta: string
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
    workspaceH2: "The workspace, with Project",
    workspaceSub: "Models, drawings, photos and tasks in one place. We set it up with you. For now what you do is kept in your browser; sharing it online with your team is on its way.",
    notifyH2: "Project, Organization, API or Enterprise? Leave your email",
    notifySub: "Tell us which one and we write to you, in your language, to set it up together. It starts with a guided pilot.",
    pilotCta: "Ask for a free pilot",
    packCut: " On sale from",
  },
  es: {
    description: 'Revisa un IFC gratis, entrega un informe verificable o gestiona tus versiones y las entregas del equipo.',
    status: "Lo marcado como «próximamente» se está construyendo y todavía no está disponible.",
    nextH: "En los planes de pago y en la hoja de ruta",
    payToday: "Sí. Pro y el informe puntual se compran en línea, en la página segura de Stripe. Proyecto, Organización, API y Enterprise empiezan con un correo. Lo marcado como próximamente aún no está disponible.",
    softAsk: "¿Aún no lo tienes claro? Empieza gratis hoy: no se cobra nada hasta que compres un plan.",
    workspaceH2: "El espacio de trabajo, con Proyecto",
    workspaceSub: "Modelos, planos, fotos y tareas en un solo sitio. Lo ponemos en marcha contigo. Por ahora lo que haces se guarda en tu navegador; compartirlo en línea con tu equipo está en camino.",
    notifyH2: "¿Proyecto, Organización, API o Enterprise? Deja tu correo",
    notifySub: "Dinos cuál y te escribimos, en tu idioma, para ponerlo en marcha contigo. Se empieza con un piloto guiado.",
    pilotCta: "Pedir un piloto gratis",
    packCut: " A la venta",
  },
  de: {
    description: 'IFC kostenlos prüfen, Berichte liefern oder Versionen und Abgaben im Team verwalten.',
    status: "Als „demnächst“ markierte Funktionen sind in Entwicklung und noch nicht verfügbar.",
    nextH: "In den bezahlten Plänen und auf der Roadmap",
    payToday: "Ja. Pro und den Einzelbericht kaufen Sie online auf der sicheren Seite von Stripe. Projekt, Organisation, API und Enterprise beginnen mit einer E-Mail. Als demnächst markierte Funktionen sind noch nicht verfügbar.",
    softAsk: "Noch unentschieden? Starten Sie heute kostenlos: Es wird nichts berechnet, bis Sie einen Plan kaufen.",
    workspaceH2: "Der Arbeitsbereich, mit Projekt",
    workspaceSub: "Modelle, Pläne, Fotos und Aufgaben an einem Ort. Wir richten ihn mit Ihnen ein. Vorerst wird Ihre Arbeit in Ihrem Browser gespeichert; das Teilen mit Ihrem Team im Netz ist in Arbeit.",
    notifyH2: "Projekt, Organisation, API oder Enterprise? Hinterlassen Sie Ihre E-Mail",
    notifySub: "Sagen Sie uns, welcher Plan, und wir schreiben Ihnen in Ihrer Sprache, um ihn gemeinsam einzurichten. Den Anfang macht ein begleiteter Pilot.",
    pilotCta: "Kostenlosen Piloten anfragen",
    packCut: " Erhältlich ab",
  },
  fr: {
    description: 'Vérifiez un IFC gratuitement, livrez un rapport vérifiable ou gérez les versions et les livraisons en équipe.',
    status: "Les fonctions marquées « bientôt » sont en cours de développement et ne sont pas encore disponibles.",
    nextH: "Dans les offres payantes et sur la feuille de route",
    payToday: "Oui. Pro et le rapport ponctuel s’achètent en ligne, sur la page sécurisée de Stripe. Projet, Organisation, API et Enterprise commencent par un e-mail. Les fonctions marquées « bientôt » ne sont pas encore disponibles.",
    softAsk: "Pas encore décidé ? Commencez gratuitement aujourd’hui : rien n’est débité tant que vous n’achetez pas une offre.",
    workspaceH2: "L’espace de travail, avec Projet",
    workspaceSub: "Modèles, plans, photos et tâches au même endroit. Nous le mettons en place avec vous. Pour l’instant, votre travail est conservé dans votre navigateur ; le partage en ligne avec votre équipe est en préparation.",
    notifyH2: "Projet, Organisation, API ou Enterprise ? Laissez votre e-mail",
    notifySub: "Dites-nous laquelle et nous vous écrivons, dans votre langue, pour la mettre en place avec vous. On commence par un pilote accompagné.",
    pilotCta: "Demander un pilote gratuit",
    packCut: " En vente",
  },
  pt: {
    description: 'Verifique um IFC grátis, entregue um relatório verificável ou faça a gestão de versões e entregas em equipa.',
    status: "O que está marcado como “em breve” está em desenvolvimento e ainda não está disponível.",
    nextH: "Nos planos pagos e no roteiro",
    payToday: "Sim. O Pro e o relatório avulso compram-se online, na página segura da Stripe. Projeto, Organização, API e Enterprise começam com um e-mail. O que está marcado como em breve ainda não está disponível.",
    softAsk: "Ainda não decidiu? Comece grátis hoje: nada é cobrado até comprar um plano.",
    workspaceH2: "O espaço de trabalho, com Projeto",
    workspaceSub: "Modelos, desenhos, fotos e tarefas num só lugar. Pomo-lo em marcha consigo. Por agora, o que faz fica guardado no seu navegador; a partilha online com a sua equipa está a caminho.",
    notifyH2: "Projeto, Organização, API ou Enterprise? Deixe o seu e-mail",
    notifySub: "Diga-nos qual e escrevemos-lhe, no seu idioma, para o pôr em marcha consigo. Começa com um piloto guiado.",
    pilotCta: "Pedir um piloto grátis",
    packCut: " À venda",
  },
  it: {
    description: 'Verifica un IFC gratis, invia un report verificabile o gestisci le versioni e le consegne del gruppo.',
    status: "Le funzioni segnate come «in arrivo» sono in sviluppo e non sono ancora disponibili.",
    nextH: "Nei piani a pagamento e nella roadmap",
    payToday: "Sì. Pro e il report singolo si acquistano online, sulla pagina sicura di Stripe. Progetto, Organizzazione, API ed Enterprise iniziano con un’email. Le funzioni segnate come in arrivo non sono ancora disponibili.",
    softAsk: "Non hai ancora deciso? Inizia gratis oggi: non viene addebitato nulla finché non acquisti un piano.",
    workspaceH2: "Lo spazio di lavoro, con Progetto",
    workspaceSub: "Modelli, disegni, foto e attività in un solo posto. Lo avviamo insieme a te. Per ora quello che fai resta nel tuo browser; la condivisione online con il tuo team è in arrivo.",
    notifyH2: "Progetto, Organizzazione, API o Enterprise? Lascia la tua email",
    notifySub: "Dicci quale e ti scriviamo, nella tua lingua, per avviarlo insieme. Si comincia con un pilota guidato.",
    pilotCta: "Chiedi un pilota gratuito",
    packCut: " In vendita",
  },
  ca: {
    description: 'Revisa un IFC de franc, lliura un informe verificable o gestiona les versions i els lliuraments de l’equip.',
    status: "El que està marcat com a «aviat» s’està construint i encara no està disponible.",
    nextH: "Als plans de pagament i al full de ruta",
    payToday: "Sí. Pro i l’informe puntual es compren en línia, a la pàgina segura de Stripe. Projecte, Organització, API i Enterprise comencen amb un correu. El que està marcat com a aviat encara no està disponible.",
    softAsk: "Encara no ho tens clar? Comença gratis avui: no es cobra res fins que compris un pla.",
    workspaceH2: "L’espai de treball, amb Projecte",
    workspaceSub: "Models, plànols, fotos i tasques en un sol lloc. El posem en marxa amb tu. De moment, el que fas es desa al teu navegador; compartir-ho en línia amb el teu equip està en camí.",
    notifyH2: "Projecte, Organització, API o Enterprise? Deixa el teu correu",
    notifySub: "Digues-nos quin i t’escrivim, en el teu idioma, per posar-lo en marxa amb tu. Es comença amb un pilot guiat.",
    pilotCta: "Demanar un pilot gratuït",
    packCut: " A la venda",
  },
  zh: {
    description: '免费检查 IFC，提交可验证的报告，管理模型版本与团队交付。',
    status: "标注“即将推出”的功能正在开发中，目前尚不可用。",
    nextH: "付费方案内容与路线图",
    payToday: "可以。Pro 和单次报告可在 Stripe 的安全页面在线购买。项目、组织、API 和 Enterprise 从一封邮件开始。标注“即将推出”的功能目前尚不可用。",
    softAsk: "还没决定？今天先免费开始：购买方案之前不会产生任何费用。",
    workspaceH2: "工作区，随项目方案提供",
    workspaceSub: "模型、图纸、照片和任务都在一处。我们与您一起完成设置。目前您的工作保存在自己的浏览器中；与团队在线共享正在开发。",
    notifyH2: "需要项目、组织、API 或 Enterprise 方案？请留下邮箱",
    notifySub: "告诉我们是哪一个，我们会用您的语言写信，与您一起完成设置。先从有人陪同的试点开始。",
    pilotCta: "申请免费试点",
    packCut: "2027",
  },
  ja: {
    description: 'IFC の無料チェック、検証可能なレポートの提出、版の管理とチームの納品に対応します。',
    status: "「近日公開」と表示した機能は開発中で、まだ利用できません。",
    nextH: "有料プランの内容とロードマップ",
    payToday: "はい。Pro と単発レポートは Stripe の安全なページでオンライン購入できます。プロジェクト、組織、API、Enterprise はメールでのご連絡から始めます。「近日公開」と表示した機能はまだ利用できません。",
    softAsk: "まだ決めかねていますか？今日は無料で始めてください。プランを購入するまで請求はありません。",
    workspaceH2: "ワークスペース（プロジェクトプラン）",
    workspaceSub: "モデル、図面、写真、タスクを一か所に。設定は私たちが一緒に行います。今のところ作業内容はお使いのブラウザに保存されます。チームとのオンライン共有は準備中です。",
    notifyH2: "プロジェクト、組織、API、Enterprise をご検討ですか？メールアドレスをお知らせください",
    notifySub: "ご希望のプランをお知らせください。あなたの言語でメールし、一緒に設定を進めます。まずはガイド付きパイロットから始めます。",
    pilotCta: "無料パイロットを申し込む",
    packCut: "2027",
  },
  th: {
    description: 'ตรวจ IFC ฟรี ส่งรายงานที่ตรวจสอบได้ หรือจัดการรุ่นและการส่งมอบของทีม',
    status: "ฟีเจอร์ที่ระบุว่า “เร็ว ๆ นี้” กำลังพัฒนาอยู่และยังใช้งานไม่ได้",
    nextH: "ในแผนแบบชำระเงินและแผนงาน",
    payToday: "ได้ Pro และรายงานแบบครั้งเดียวซื้อออนไลน์ได้บนหน้าที่ปลอดภัยของ Stripe ส่วนโครงการ องค์กร API และ Enterprise เริ่มด้วยอีเมล ฟีเจอร์ที่ระบุว่าเร็ว ๆ นี้ยังใช้งานไม่ได้",
    softAsk: "ยังไม่แน่ใจ? เริ่มใช้ฟรีวันนี้ ไม่มีการเรียกเก็บเงินจนกว่าคุณจะซื้อแผน",
    workspaceH2: "พื้นที่ทำงาน มากับแผนโครงการ",
    workspaceSub: "โมเดล แบบ รูปถ่าย และงาน อยู่ในที่เดียว เราตั้งค่าไปด้วยกันกับคุณ ตอนนี้สิ่งที่คุณทำจะเก็บไว้ในเบราว์เซอร์ของคุณ ส่วนการแชร์ออนไลน์กับทีมกำลังจะมา",
    notifyH2: "โครงการ องค์กร API หรือ Enterprise? ฝากอีเมลไว้",
    notifySub: "บอกเราว่าแผนไหน แล้วเราจะเขียนถึงคุณในภาษาของคุณ เพื่อเริ่มใช้งานไปด้วยกัน โดยเริ่มจากโครงการนำร่องที่มีคนดูแล",
    pilotCta: "ขอโครงการนำร่องฟรี",
    packCut: " เปิดขาย",
  },
}
