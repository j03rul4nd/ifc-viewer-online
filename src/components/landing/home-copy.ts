// ─── Home page: headline and the three ways in ────────────────────────────────
// The first screen says what the tool does and for whom (docs-planning/24 P2):
// the people who deliver models, the people who receive them (the plan that
// is charged, doc 17) and the people who build on IFC. Kept as data so a test
// can pin every language and every link.

import { pricingPath } from '../../lib/pricing/pricing-paths'

export const HOME_LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const
export type HomeLang = (typeof HOME_LANGS)[number]

export type PathId = 'deliver' | 'receive' | 'build'

interface HomeCopy {
  /** First line of the h1: the term people search for (GSC: «ifc viewer», 18k impressions). */
  kicker: string
  /** h1: the result, in plain words. */
  h1: string
  pathsTitle: string
  paths: Record<PathId, { who: string; title: string; body: string; cta: string }>
  moreFeatures: string
}

export const HOME_COPY: Record<HomeLang, HomeCopy> = {
  en: {
    kicker: 'IFC viewer online, free in your browser',
    h1: 'Find what is wrong with an IFC model before anyone else does',
    pathsTitle: 'Where do you sit in the delivery?',
    paths: {
      deliver: { who: 'You deliver models', title: 'Send it without rejections', body: 'Health Score, 44 rules, the client’s IDS and BCF issues — before the model leaves your office.', cta: 'Check a model' },
      receive: { who: 'You receive models', title: 'Know what you are accepting', body: 'Check what subcontractors and designers send against your requirements, and keep a report for the client.', cta: 'See model reception' },
      build: { who: 'You build on IFC', title: 'Put the viewer in your product', body: 'Embed it in your CDE, website or store: SDK, WordPress, Shopify and an MCP server.', cta: 'Read the SDK docs' },
    },
    moreFeatures: 'Also included',
  },
  es: {
    kicker: 'Visor IFC gratis online',
    h1: 'Encuentra los fallos de un modelo IFC antes que nadie',
    pathsTitle: '¿En qué lado de la entrega estás?',
    paths: {
      deliver: { who: 'Entregas modelos', title: 'Entrega sin rechazos', body: 'Health Score, 44 reglas, el IDS del cliente e incidencias BCF, antes de que el modelo salga de tu oficina.', cta: 'Comprobar un modelo' },
      receive: { who: 'Recibes modelos', title: 'Sabe qué estás aceptando', body: 'Revisa lo que mandan subcontratas y proyectistas contra tus requisitos y guarda un informe para la propiedad.', cta: 'Ver recepción de modelos' },
      build: { who: 'Desarrollas sobre IFC', title: 'Mete el visor en tu producto', body: 'Intégralo en tu CDE, web o tienda: SDK, WordPress, Shopify y servidor MCP.', cta: 'Ver la documentación del SDK' },
    },
    moreFeatures: 'También incluye',
  },
  de: {
    kicker: 'IFC Viewer kostenlos online',
    h1: 'Fehler im IFC-Modell finden, bevor es jemand anderes tut',
    pathsTitle: 'Auf welcher Seite der Übergabe stehen Sie?',
    paths: {
      deliver: { who: 'Sie liefern Modelle', title: 'Abgeben ohne Rückweisung', body: 'Health Score, 44 Regeln, die IDS des Auftraggebers und BCF-Themen – bevor das Modell Ihr Büro verlässt.', cta: 'Modell prüfen' },
      receive: { who: 'Sie erhalten Modelle', title: 'Wissen, was Sie annehmen', body: 'Lieferungen von Nachunternehmern und Planern gegen Ihre Anforderungen prüfen und einen Bericht für den Bauherrn behalten.', cta: 'Modellannahme ansehen' },
      build: { who: 'Sie entwickeln mit IFC', title: 'Den Viewer in Ihr Produkt einbauen', body: 'In CDE, Website oder Shop einbetten: SDK, WordPress, Shopify und ein MCP-Server.', cta: 'SDK-Dokumentation lesen' },
    },
    moreFeatures: 'Außerdem enthalten',
  },
  fr: {
    kicker: 'Visionneuse IFC gratuite en ligne',
    h1: 'Trouvez les erreurs d’une maquette IFC avant tout le monde',
    pathsTitle: 'De quel côté de la livraison êtes-vous ?',
    paths: {
      deliver: { who: 'Vous livrez des maquettes', title: 'Livrer sans refus', body: 'Health Score, 44 règles, l’IDS du client et les sujets BCF, avant que la maquette ne quitte votre bureau.', cta: 'Contrôler une maquette' },
      receive: { who: 'Vous recevez des maquettes', title: 'Savoir ce que vous acceptez', body: 'Contrôlez ce qu’envoient sous-traitants et concepteurs selon vos exigences, et gardez un rapport pour le maître d’ouvrage.', cta: 'Voir la réception des maquettes' },
      build: { who: 'Vous développez sur l’IFC', title: 'Intégrer la visionneuse à votre produit', body: 'Dans votre CDE, votre site ou votre boutique : SDK, WordPress, Shopify et serveur MCP.', cta: 'Lire la documentation du SDK' },
    },
    moreFeatures: 'Également inclus',
  },
  pt: {
    kicker: 'Visualizador IFC grátis online',
    h1: 'Encontre os erros de um modelo IFC antes de mais ninguém',
    pathsTitle: 'De que lado da entrega está?',
    paths: {
      deliver: { who: 'Entrega modelos', title: 'Entregar sem rejeições', body: 'Health Score, 44 regras, o IDS do cliente e questões BCF, antes de o modelo sair do seu escritório.', cta: 'Verificar um modelo' },
      receive: { who: 'Recebe modelos', title: 'Saiba o que está a aceitar', body: 'Verifique o que subempreiteiros e projetistas enviam face aos seus requisitos e guarde um relatório para o dono de obra.', cta: 'Ver receção de modelos' },
      build: { who: 'Desenvolve sobre IFC', title: 'Coloque o visualizador no seu produto', body: 'Integre-o no seu CDE, site ou loja: SDK, WordPress, Shopify e servidor MCP.', cta: 'Ler a documentação do SDK' },
    },
    moreFeatures: 'Também inclui',
  },
  it: {
    kicker: 'Visualizzatore IFC online gratuito',
    h1: 'Trova gli errori di un modello IFC prima di chiunque altro',
    pathsTitle: 'Da che parte della consegna sei?',
    paths: {
      deliver: { who: 'Consegni modelli', title: 'Consegna senza respinte', body: 'Health Score, 44 regole, l’IDS del committente e segnalazioni BCF, prima che il modello esca dal tuo studio.', cta: 'Controlla un modello' },
      receive: { who: 'Ricevi modelli', title: 'Sai cosa stai accettando', body: 'Verifica ciò che inviano subappaltatori e progettisti rispetto ai tuoi requisiti e conserva un report per il committente.', cta: 'Vedi la ricezione dei modelli' },
      build: { who: 'Sviluppi su IFC', title: 'Porta il visualizzatore nel tuo prodotto', body: 'Integralo nel tuo CDE, sito o negozio: SDK, WordPress, Shopify e server MCP.', cta: 'Leggi la documentazione SDK' },
    },
    moreFeatures: 'Inoltre',
  },
  ca: {
    kicker: 'Visor IFC gratuït en línia',
    h1: 'Troba els errors d’un model IFC abans que ningú',
    pathsTitle: 'A quin costat del lliurament ets?',
    paths: {
      deliver: { who: 'Lliures models', title: 'Lliura sense rebutjos', body: 'Health Score, 44 regles, l’IDS del client i incidències BCF, abans que el model surti del teu despatx.', cta: 'Comprovar un model' },
      receive: { who: 'Reps models', title: 'Sàpigues què acceptes', body: 'Revisa el que envien subcontractes i projectistes segons els teus requisits i desa un informe per a la propietat.', cta: 'Veure recepció de models' },
      build: { who: 'Desenvolupes sobre IFC', title: 'Posa el visor al teu producte', body: 'Integra’l al teu CDE, web o botiga: SDK, WordPress, Shopify i servidor MCP.', cta: 'Llegir la documentació de l’SDK' },
    },
    moreFeatures: 'També inclou',
  },
  zh: {
    kicker: '免费在线 IFC 查看器',
    h1: '抢在别人之前，找出 IFC 模型里的问题',
    pathsTitle: '您在交付链的哪一端？',
    paths: {
      deliver: { who: '您负责交付模型', title: '一次交付，不被退回', body: '健康评分、44 条规则、业主的 IDS 和 BCF 问题——在模型离开办公室之前完成检查。', cta: '检查模型' },
      receive: { who: '您负责接收模型', title: '清楚自己验收的是什么', body: '按您的要求检查分包和设计方提交的模型，并为业主保留报告。', cta: '了解模型验收' },
      build: { who: '您基于 IFC 开发', title: '把查看器放进您的产品', body: '嵌入 CDE、网站或网店：SDK、WordPress、Shopify 和 MCP 服务器。', cta: '阅读 SDK 文档' },
    },
    moreFeatures: '还包括',
  },
  ja: {
    kicker: '無料のオンライン IFC ビューア',
    h1: 'IFC モデルの問題を、誰よりも先に見つける',
    pathsTitle: '納品のどちら側ですか？',
    paths: {
      deliver: { who: 'モデルを納品する', title: '差し戻しなしで納品', body: 'Health Score、44 ルール、発注者の IDS、BCF 課題を、モデルが社外に出る前に確認。', cta: 'モデルをチェック' },
      receive: { who: 'モデルを受け取る', title: '何を受け入れるのかを把握', body: '協力会社や設計者から届くモデルを自社の要件で確認し、発注者向けのレポートを残せます。', cta: 'モデル受入れを見る' },
      build: { who: 'IFC で開発する', title: 'ビューアを自社製品に', body: 'CDE、Web サイト、ストアに組み込み：SDK、WordPress、Shopify、MCP サーバー。', cta: 'SDK ドキュメントを読む' },
    },
    moreFeatures: 'そのほかの機能',
  },
  th: {
    kicker: 'โปรแกรมดูไฟล์ IFC ออนไลน์ฟรี',
    h1: 'หาจุดผิดในโมเดล IFC ก่อนคนอื่นจะเจอ',
    pathsTitle: 'คุณอยู่ฝั่งไหนของการส่งมอบ',
    paths: {
      deliver: { who: 'คุณส่งมอบโมเดล', title: 'ส่งมอบโดยไม่ถูกตีกลับ', body: 'Health Score, 44 กฎ, IDS ของเจ้าของงาน และประเด็น BCF ก่อนโมเดลออกจากสำนักงาน', cta: 'ตรวจโมเดล' },
      receive: { who: 'คุณรับโมเดล', title: 'รู้ว่ากำลังรับมอบอะไร', body: 'ตรวจโมเดลที่ผู้รับเหมาช่วงและผู้ออกแบบส่งมาตามข้อกำหนดของคุณ และเก็บรายงานไว้ให้เจ้าของโครงการ', cta: 'ดูการรับมอบโมเดล' },
      build: { who: 'คุณพัฒนาบน IFC', title: 'ใส่ตัวดูลงในผลิตภัณฑ์ของคุณ', body: 'ฝังใน CDE เว็บไซต์ หรือร้านค้า: SDK, WordPress, Shopify และเซิร์ฟเวอร์ MCP', cta: 'อ่านเอกสาร SDK' },
    },
    moreFeatures: 'มีให้เพิ่มเติม',
  },
}

export const PATH_ORDER: PathId[] = ['deliver', 'receive', 'build']

/** Features shown as cards (by index in landing.json "features"); the rest go to a compact list. */
export const PRIMARY_FEATURES = [0, 1, 3, 7, 8, 10] as const

export function homeLang(lang: string): HomeLang {
  return (HOME_LANGS as readonly string[]).includes(lang) ? (lang as HomeLang) : 'en'
}

/** One secondary line under the hero: the receiving side, pointing at the delivery-control offer page. */
export const DELIVERY_LINE: Record<HomeLang, { q: string; link: string; href: string }> = {
  en: { q: 'Receiving models from subcontractors?', link: 'IFC delivery control, early access', href: '/ifc-delivery-control/' },
  es: { q: '¿Recibes modelos de subcontratistas?', link: 'Control de entregas IFC — acceso anticipado', href: '/es/control-entregas-ifc/' },
  de: { q: 'Sie erhalten Modelle von Nachunternehmern?', link: 'IFC-Lieferkontrolle — Early Access', href: '/de/ifc-lieferkontrolle/' },
  fr: { q: 'Vous recevez des modèles de sous-traitants ?', link: 'Contrôle des livraisons IFC — accès anticipé', href: '/fr/controle-livraisons-ifc/' },
  pt: { q: 'Recebe modelos de subempreiteiros?', link: 'Controlo de entregas IFC — acesso antecipado', href: '/pt/controlo-entregas-ifc/' },
  it: { q: 'Ricevi modelli dai subappaltatori?', link: 'Controllo consegne IFC — accesso anticipato', href: '/it/controllo-consegne-ifc/' },
  ca: { q: 'Rebeu models de subcontractistes?', link: 'Control de lliuraments IFC — accés anticipat', href: '/ca/control-lliuraments-ifc/' },
  zh: { q: '要接收分包商的模型？', link: 'IFC 交付检查 — 抢先体验', href: '/zh/ifc-delivery-control/' },
  ja: { q: '協力会社からモデルを受け取りますか？', link: 'IFC 納品チェック — 先行アクセス', href: '/ja/ifc-delivery-control/' },
  th: { q: 'รับโมเดลจากผู้รับเหมาช่วงอยู่หรือไม่?', link: 'การตรวจรับไฟล์ IFC — ทดลองใช้ก่อน', href: '/th/ifc-delivery-control/' },
}

/** Where each path leads. `null` = open the viewer in place. */
export function pathHref(id: PathId, lang: string): string | null {
  if (id === 'deliver') return null
  if (id === 'receive') return `${pricingPath(lang)}#plan-project`
  return '/sdk/'
}

/** Button under the first questions. `{n}` = how many more there are. */
export const MORE_FAQ: Record<HomeLang, string> = {
  en: 'Show {n} more questions', es: 'Ver {n} preguntas más', ca: 'Veure {n} preguntes més', de: '{n} weitere Fragen anzeigen',
  fr: 'Afficher {n} autres questions', it: 'Mostra altre {n} domande', pt: 'Ver mais {n} perguntas',
  zh: '显示其余 {n} 个问题', ja: '残り {n} 件の質問を表示', th: 'ดูอีก {n} คำถาม',
}
