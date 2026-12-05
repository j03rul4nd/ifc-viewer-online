// ─── Pricing page copy ×10: plan cards, the now/roadmap split, one email form ──
// Only the strings the card layout added (T-387). Everything else — plan names,
// FAQ, row labels, prices text — stays in pricing-i18n.ts and is reused.
// `{q}` `{t}` `{n}` are filled with numbers already formatted for the language.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export type CardPlan = 'free' | 'report' | 'pro' | 'project'

export interface PageCopy {
  /** Badge on the free card. Paid cards reuse price.soon ("Early access: not on sale yet"). */
  now: string
  notifyCta: string
  billing: string
  monthly: string
  yearly: string
  forever: string
  perModel: string
  perMonth: string
  perProject: string
  billedMonthly: string
  billedYearly: string
  outcome: Record<CardPlan, string>
  freeInc: string[]
  reportInc: string[]
  proClash: string
  alt: Record<CardPlan, string>
  splitH2: string
  nowH: string
  nextH: string
  notifyH2: string
  planLegend: string
}

const en: PageCopy = {
  now: 'Available now',
  notifyCta: 'Tell me when it opens',
  billing: 'Billing',
  monthly: 'Monthly',
  yearly: 'Yearly',
  forever: 'forever, no account',
  perModel: 'per model · 5 for {q}',
  perMonth: 'per month',
  perProject: 'per active project / month',
  billedMonthly: 'billed monthly',
  billedYearly: 'billed yearly, {t} a year',
  outcome: {
    free: 'Open, measure and check any IFC in your browser.',
    report: 'Prove one model’s quality to a client, once.',
    pro: 'Deliver checked models to your clients, on your own.',
    project: 'Only accept deliveries that meet your requirements.',
  },
  freeInc: [
    'Viewer, sections and measuring for IFC2x3, IFC4 and IFC4.3',
    'Health Score with 44 rules and fix guides',
    'IDS 1.0 checks and BCF issues',
    'Delivery check against your requirements',
    'Files never leave your device',
  ],
  reportInc: ['One model checked on our servers', 'Shareable report kept for {n} months', 'No subscription'],
  proClash: 'Clash detection across models',
  alt: {
    free: 'Real capture: three federated models and an element’s properties in the viewer',
    report: 'Real capture: a delivery report with each check, the file SHA-256 and its fingerprint',
    pro: 'Real capture: clash detection, 4,827 clashes on a 94 MB tower',
    project: 'Real capture: delivery control, 1 of 4 models meets the requirements',
  },
  splitH2: 'What works today, and what is coming',
  nowH: 'Available now, free',
  nextH: 'Early access and roadmap: not on sale yet',
  notifyH2: 'Hear when your plan opens',
  planLegend: 'Plan',
}

const es: PageCopy = {
  now: 'Disponible ya',
  notifyCta: 'Avísame cuando abra',
  billing: 'Facturación',
  monthly: 'Mensual',
  yearly: 'Anual',
  forever: 'para siempre, sin cuenta',
  perModel: 'por modelo · 5 por {q}',
  perMonth: 'al mes',
  perProject: 'por proyecto activo / mes',
  billedMonthly: 'facturado cada mes',
  billedYearly: 'facturado al año, {t} al año',
  outcome: {
    free: 'Abre, mide y revisa cualquier IFC en tu navegador.',
    report: 'Demuestra la calidad de un modelo a un cliente, una vez.',
    pro: 'Entrega modelos revisados a tus clientes, por tu cuenta.',
    project: 'Acepta solo las entregas que cumplen tus requisitos.',
  },
  freeInc: [
    'Visor, secciones y medición para IFC2x3, IFC4 e IFC4.3',
    'Health Score con 44 reglas y guías de corrección',
    'Comprobación IDS 1.0 e incidencias BCF',
    'Control de entregas contra tus requisitos',
    'Los archivos no salen de tu dispositivo',
  ],
  reportInc: ['Un modelo revisado en nuestros servidores', 'Informe compartible guardado {n} meses', 'Sin suscripción'],
  proClash: 'Detección de colisiones entre modelos',
  alt: {
    free: 'Captura real: tres modelos federados y las propiedades de un elemento en el visor',
    report: 'Captura real: informe de entrega con cada comprobación, el SHA-256 del archivo y su huella',
    pro: 'Captura real: detección de colisiones, 4.827 colisiones en una torre de 94 MB',
    project: 'Captura real: control de entregas, 1 de 4 modelos cumple los requisitos',
  },
  splitH2: 'Qué funciona hoy y qué está por llegar',
  nowH: 'Disponible ya, gratis',
  nextH: 'Acceso anticipado y hoja de ruta: aún no a la venta',
  notifyH2: 'Te avisamos cuando abra tu plan',
  planLegend: 'Plan',
}

const de: PageCopy = {
  now: 'Jetzt verfügbar',
  notifyCta: 'Bei Start benachrichtigen',
  billing: 'Abrechnung',
  monthly: 'Monatlich',
  yearly: 'Jährlich',
  forever: 'dauerhaft, ohne Konto',
  perModel: 'pro Modell · 5 für {q}',
  perMonth: 'pro Monat',
  perProject: 'pro aktivem Projekt / Monat',
  billedMonthly: 'monatliche Abrechnung',
  billedYearly: 'jährliche Abrechnung, {t} pro Jahr',
  outcome: {
    free: 'Jedes IFC im Browser öffnen, messen und prüfen.',
    report: 'Die Qualität eines Modells einmalig gegenüber dem Auftraggeber belegen.',
    pro: 'Geprüfte Modelle an Ihre Auftraggeber liefern, als Einzelperson.',
    project: 'Nur Lieferungen annehmen, die Ihre Anforderungen erfüllen.',
  },
  freeInc: [
    'Viewer, Schnitte und Messen für IFC2x3, IFC4 und IFC4.3',
    'Health Score mit 44 Regeln und Fehler-Anleitungen',
    'IDS-1.0-Prüfung und BCF-Themen',
    'Lieferprüfung gegen Ihre Anforderungen',
    'Dateien verlassen Ihr Gerät nie',
  ],
  reportInc: ['Ein Modell auf unseren Servern geprüft', 'Teilbarer Bericht, {n} Monate gespeichert', 'Kein Abo'],
  proClash: 'Kollisionsprüfung zwischen Modellen',
  alt: {
    free: 'Echter Screenshot: drei föderierte Modelle und die Eigenschaften eines Bauteils im Viewer',
    report: 'Echter Screenshot: Lieferbericht mit jeder Prüfung, SHA-256 der Datei und Fingerabdruck',
    pro: 'Echter Screenshot: Kollisionsprüfung, 4.827 Kollisionen an einem 94-MB-Turm',
    project: 'Echter Screenshot: Lieferkontrolle, 1 von 4 Modellen erfüllt die Anforderungen',
  },
  splitH2: 'Was heute funktioniert und was kommt',
  nowH: 'Jetzt verfügbar, kostenlos',
  nextH: 'Early Access und Roadmap: noch nicht käuflich',
  notifyH2: 'Erfahren Sie, wenn Ihr Plan startet',
  planLegend: 'Plan',
}

const fr: PageCopy = {
  now: 'Disponible maintenant',
  notifyCta: 'Me prévenir à l’ouverture',
  billing: 'Facturation',
  monthly: 'Mensuel',
  yearly: 'Annuel',
  forever: 'pour toujours, sans compte',
  perModel: 'par maquette · 5 pour {q}',
  perMonth: 'par mois',
  perProject: 'par projet actif / mois',
  billedMonthly: 'facturé chaque mois',
  billedYearly: 'facturé à l’année, {t} par an',
  outcome: {
    free: 'Ouvrez, mesurez et contrôlez tout IFC dans votre navigateur.',
    report: 'Prouvez une fois la qualité d’une maquette à un client.',
    pro: 'Livrez des maquettes contrôlées à vos clients, en indépendant.',
    project: 'N’acceptez que les livrables conformes à vos exigences.',
  },
  freeInc: [
    'Visionneuse, coupes et mesures pour IFC2x3, IFC4 et IFC4.3',
    'Health Score avec 44 règles et guides de correction',
    'Contrôle IDS 1.0 et sujets BCF',
    'Contrôle des livrables selon vos exigences',
    'Les fichiers ne quittent jamais votre appareil',
  ],
  reportInc: ['Une maquette contrôlée sur nos serveurs', 'Rapport partageable conservé {n} mois', 'Sans abonnement'],
  proClash: 'Détection de conflits entre maquettes',
  alt: {
    free: 'Capture réelle : trois maquettes fédérées et les propriétés d’un élément dans la visionneuse',
    report: 'Capture réelle : rapport de livraison avec chaque contrôle, le SHA-256 du fichier et son empreinte',
    pro: 'Capture réelle : détection de conflits, 4 827 conflits sur une tour de 94 Mo',
    project: 'Capture réelle : contrôle des livrables, 1 maquette sur 4 conforme',
  },
  splitH2: 'Ce qui fonctionne aujourd’hui, et ce qui arrive',
  nowH: 'Disponible maintenant, gratuit',
  nextH: 'Accès anticipé et feuille de route : pas encore en vente',
  notifyH2: 'Soyez prévenu à l’ouverture de votre offre',
  planLegend: 'Offre',
}

const pt: PageCopy = {
  now: 'Disponível já',
  notifyCta: 'Avisar-me quando abrir',
  billing: 'Faturação',
  monthly: 'Mensal',
  yearly: 'Anual',
  forever: 'para sempre, sem conta',
  perModel: 'por modelo · 5 por {q}',
  perMonth: 'por mês',
  perProject: 'por projeto ativo / mês',
  billedMonthly: 'faturado mensalmente',
  billedYearly: 'faturado anualmente, {t} por ano',
  outcome: {
    free: 'Abra, meça e verifique qualquer IFC no seu navegador.',
    report: 'Prove a qualidade de um modelo a um cliente, uma vez.',
    pro: 'Entregue modelos verificados aos seus clientes, por conta própria.',
    project: 'Aceite apenas as entregas que cumprem os seus requisitos.',
  },
  freeInc: [
    'Visualizador, cortes e medição para IFC2x3, IFC4 e IFC4.3',
    'Health Score com 44 regras e guias de correção',
    'Verificação IDS 1.0 e questões BCF',
    'Controlo de entregas face aos seus requisitos',
    'Os ficheiros nunca saem do seu dispositivo',
  ],
  reportInc: ['Um modelo verificado nos nossos servidores', 'Relatório partilhável guardado {n} meses', 'Sem subscrição'],
  proClash: 'Deteção de colisões entre modelos',
  alt: {
    free: 'Captura real: três modelos federados e as propriedades de um elemento no visualizador',
    report: 'Captura real: relatório de entrega com cada verificação, o SHA-256 do ficheiro e a sua impressão digital',
    pro: 'Captura real: deteção de colisões, 4827 colisões numa torre de 94 MB',
    project: 'Captura real: controlo de entregas, 1 de 4 modelos cumpre os requisitos',
  },
  splitH2: 'O que funciona hoje e o que está para chegar',
  nowH: 'Disponível já, grátis',
  nextH: 'Acesso antecipado e roteiro: ainda não à venda',
  notifyH2: 'Saiba quando o seu plano abrir',
  planLegend: 'Plano',
}

const it: PageCopy = {
  now: 'Disponibile ora',
  notifyCta: 'Avvisami all’apertura',
  billing: 'Fatturazione',
  monthly: 'Mensile',
  yearly: 'Annuale',
  forever: 'per sempre, senza account',
  perModel: 'per modello · 5 a {q}',
  perMonth: 'al mese',
  perProject: 'per progetto attivo / mese',
  billedMonthly: 'fatturato mensilmente',
  billedYearly: 'fatturato annualmente, {t} all’anno',
  outcome: {
    free: 'Apri, misura e controlla qualsiasi IFC nel browser.',
    report: 'Dimostra una volta la qualità di un modello a un cliente.',
    pro: 'Consegna modelli controllati ai tuoi clienti, in autonomia.',
    project: 'Accetta solo le consegne che rispettano i tuoi requisiti.',
  },
  freeInc: [
    'Visualizzatore, sezioni e misure per IFC2x3, IFC4 e IFC4.3',
    'Health Score con 44 regole e guide alle correzioni',
    'Controllo IDS 1.0 e issue BCF',
    'Controllo delle consegne rispetto ai tuoi requisiti',
    'I file non lasciano mai il tuo dispositivo',
  ],
  reportInc: ['Un modello controllato sui nostri server', 'Report condivisibile conservato {n} mesi', 'Nessun abbonamento'],
  proClash: 'Rilevamento delle interferenze tra modelli',
  alt: {
    free: 'Cattura reale: tre modelli federati e le proprietà di un elemento nel visualizzatore',
    report: 'Cattura reale: report di consegna con ogni controllo, lo SHA-256 del file e la sua impronta',
    pro: 'Cattura reale: rilevamento interferenze, 4.827 interferenze su una torre da 94 MB',
    project: 'Cattura reale: controllo consegne, 1 modello su 4 rispetta i requisiti',
  },
  splitH2: 'Cosa funziona oggi e cosa arriverà',
  nowH: 'Disponibile ora, gratis',
  nextH: 'Accesso anticipato e roadmap: non ancora in vendita',
  notifyH2: 'Ti avvisiamo quando apre il tuo piano',
  planLegend: 'Piano',
}

const ca: PageCopy = {
  now: 'Disponible ja',
  notifyCta: 'Avisa’m quan obri',
  billing: 'Facturació',
  monthly: 'Mensual',
  yearly: 'Anual',
  forever: 'per sempre, sense compte',
  perModel: 'per model · 5 per {q}',
  perMonth: 'al mes',
  perProject: 'per projecte actiu / mes',
  billedMonthly: 'facturat cada mes',
  billedYearly: 'facturat anualment, {t} l’any',
  outcome: {
    free: 'Obre, mesura i revisa qualsevol IFC al navegador.',
    report: 'Demostra la qualitat d’un model a un client, una vegada.',
    pro: 'Lliura models revisats als teus clients, pel teu compte.',
    project: 'Accepta només els lliuraments que compleixen els teus requisits.',
  },
  freeInc: [
    'Visor, seccions i mesura per a IFC2x3, IFC4 i IFC4.3',
    'Health Score amb 44 regles i guies de correcció',
    'Comprovació IDS 1.0 i incidències BCF',
    'Control de lliuraments contra els teus requisits',
    'Els fitxers no surten del teu dispositiu',
  ],
  reportInc: ['Un model revisat als nostres servidors', 'Informe compartible desat {n} mesos', 'Sense subscripció'],
  proClash: 'Detecció de col·lisions entre models',
  alt: {
    free: 'Captura real: tres models federats i les propietats d’un element al visor',
    report: 'Captura real: informe de lliurament amb cada comprovació, el SHA-256 del fitxer i la seva empremta',
    pro: 'Captura real: detecció de col·lisions, 4.827 col·lisions en una torre de 94 MB',
    project: 'Captura real: control de lliuraments, 1 de 4 models compleix els requisits',
  },
  splitH2: 'Què funciona avui i què arribarà',
  nowH: 'Disponible ja, gratuït',
  nextH: 'Accés anticipat i full de ruta: encara no a la venda',
  notifyH2: 'T’avisem quan obri el teu pla',
  planLegend: 'Pla',
}

const zh: PageCopy = {
  now: '现已可用',
  notifyCta: '开放时通知我',
  billing: '计费方式',
  monthly: '按月',
  yearly: '按年',
  forever: '永久免费，无需账户',
  perModel: '每个模型 · 5 个 {q}',
  perMonth: '每月',
  perProject: '每个活跃项目 / 月',
  billedMonthly: '按月计费',
  billedYearly: '按年计费，每年 {t}',
  outcome: {
    free: '在浏览器中打开、测量和检查任何 IFC。',
    report: '一次性向客户证明某个模型的质量。',
    pro: '独立向客户交付经过检查的模型。',
    project: '只接收符合您要求的交付。',
  },
  freeInc: [
    '支持 IFC2x3、IFC4 和 IFC4.3 的查看、剖切和测量',
    '44 条规则的健康评分及修复指南',
    'IDS 1.0 检查和 BCF 问题',
    '按您的要求检查交付',
    '文件从不离开您的设备',
  ],
  reportInc: ['在我们的服务器上检查一个模型', '可共享报告，保存 {n} 个月', '无需订阅'],
  proClash: '跨模型碰撞检测',
  alt: {
    free: '真实截图：查看器中的三个联合模型及构件属性',
    report: '真实截图：交付报告，包含每项检查、文件 SHA-256 和指纹',
    pro: '真实截图：碰撞检测，94 MB 塔楼中 4,827 处碰撞',
    project: '真实截图：交付控制，4 个模型中 1 个符合要求',
  },
  splitH2: '现在可用的和即将推出的',
  nowH: '现已可用，免费',
  nextH: '抢先体验与路线图：尚未开售',
  notifyH2: '您的方案开放时通知您',
  planLegend: '方案',
}

const ja: PageCopy = {
  now: '今すぐ利用可能',
  notifyCta: '開始時に通知を受け取る',
  billing: '請求',
  monthly: '月払い',
  yearly: '年払い',
  forever: 'ずっと無料・アカウント不要',
  perModel: '1 モデルあたり · 5 件で {q}',
  perMonth: '月額',
  perProject: 'アクティブなプロジェクトごと / 月',
  billedMonthly: '毎月請求',
  billedYearly: '年額請求（年 {t}）',
  outcome: {
    free: 'あらゆる IFC をブラウザで開き、測定し、チェック。',
    report: '1 つのモデルの品質を発注者に一度だけ証明。',
    pro: 'チェック済みのモデルを個人で発注者に納品。',
    project: '要件を満たす納品だけを受け入れる。',
  },
  freeInc: [
    'IFC2x3・IFC4・IFC4.3 のビューア、断面、測定',
    '44 ルールの Health Score と修正ガイド',
    'IDS 1.0 チェックと BCF 課題',
    '要件に対する納品チェック',
    'ファイルはデバイスの外に出ません',
  ],
  reportInc: ['当社サーバーで 1 モデルをチェック', '共有できるレポートを {n} か月保管', 'サブスクリプション不要'],
  proClash: 'モデル間の干渉チェック',
  alt: {
    free: '実際の画面：ビューアに 3 つの統合モデルと部材のプロパティ',
    report: '実際の画面：各チェック、ファイルの SHA-256 とフィンガープリントを含む納品レポート',
    pro: '実際の画面：干渉チェック、94 MB のタワーで 4,827 件の干渉',
    project: '実際の画面：納品管理、4 モデル中 1 つが要件を満たす',
  },
  splitH2: '今使えるものと、これから来るもの',
  nowH: '今すぐ利用可能・無料',
  nextH: 'アーリーアクセスとロードマップ：まだ販売していません',
  notifyH2: 'プラン開始時にお知らせします',
  planLegend: 'プラン',
}

const th: PageCopy = {
  now: 'ใช้ได้แล้ว',
  notifyCta: 'แจ้งฉันเมื่อเปิด',
  billing: 'การเรียกเก็บเงิน',
  monthly: 'รายเดือน',
  yearly: 'รายปี',
  forever: 'ฟรีตลอดไป ไม่ต้องมีบัญชี',
  perModel: 'ต่อโมเดล · 5 โมเดล {q}',
  perMonth: 'ต่อเดือน',
  perProject: 'ต่อโครงการที่ใช้งาน / เดือน',
  billedMonthly: 'เรียกเก็บรายเดือน',
  billedYearly: 'เรียกเก็บรายปี ปีละ {t}',
  outcome: {
    free: 'เปิด วัด และตรวจ IFC ใดก็ได้ในเบราว์เซอร์',
    report: 'พิสูจน์คุณภาพโมเดลหนึ่งให้ลูกค้าเห็น ครั้งเดียว',
    pro: 'ส่งมอบโมเดลที่ตรวจแล้วให้ลูกค้าด้วยตัวเอง',
    project: 'รับเฉพาะงานส่งมอบที่ผ่านข้อกำหนดของคุณ',
  },
  freeInc: [
    'ตัวดู ตัดหน้าตัด และวัดระยะ สำหรับ IFC2x3, IFC4 และ IFC4.3',
    'Health Score 44 กฎ พร้อมคู่มือแก้ไข',
    'ตรวจ IDS 1.0 และประเด็น BCF',
    'ตรวจงานส่งมอบตามข้อกำหนดของคุณ',
    'ไฟล์ไม่ออกจากอุปกรณ์ของคุณ',
  ],
  reportInc: ['ตรวจหนึ่งโมเดลบนเซิร์ฟเวอร์ของเรา', 'รายงานที่แชร์ได้ เก็บไว้ {n} เดือน', 'ไม่ต้องสมัครสมาชิก'],
  proClash: 'ตรวจการชนกันระหว่างโมเดล',
  alt: {
    free: 'ภาพจริง: สามโมเดลที่รวมกันและคุณสมบัติขององค์ประกอบในตัวดู',
    report: 'ภาพจริง: รายงานการส่งมอบพร้อมผลตรวจแต่ละข้อ SHA-256 ของไฟล์และลายนิ้วมือ',
    pro: 'ภาพจริง: ตรวจการชนกัน 4,827 จุดบนอาคารสูงขนาด 94 MB',
    project: 'ภาพจริง: ควบคุมงานส่งมอบ 1 ใน 4 โมเดลผ่านข้อกำหนด',
  },
  splitH2: 'สิ่งที่ใช้ได้วันนี้ และสิ่งที่กำลังจะมา',
  nowH: 'ใช้ได้แล้ว ฟรี',
  nextH: 'ทดลองใช้ก่อนและแผนงาน: ยังไม่เปิดขาย',
  notifyH2: 'รับแจ้งเมื่อแพ็กเกจของคุณเปิด',
  planLegend: 'แพ็กเกจ',
}

export const PAGE_COPY: Record<PricingLang, PageCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
