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
    free: 'Real capture: coordination check of the Hotel Vela federation, units and alignment of three files and 93 issues from 109 clashes',
    report: 'Real capture: delivery report of a passing file, with each check, the file SHA-256, the report fingerprint and how to verify it',
    pro: 'Real capture: clash detection on the Hotel Vela federation, 93 issues from 109 clashes, one clash in a section box with a 340 mm overlap',
    project: 'Real capture: delivery control, 1 of 4 deliveries accepted, three rejected with the reason and the fix',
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
    free: 'Captura real: comprobaciÃ³n de coordinaciÃ³n de la federaciÃ³n Hotel Vela, unidades y alineaciÃ³n de tres archivos y 93 incidencias de 109 colisiones',
    report: 'Captura real: informe de entrega de un archivo que cumple, con cada comprobaciÃ³n, el SHA-256 del archivo, la huella del informe y cÃ³mo verificarlo',
    pro: 'Captura real: detecciÃ³n de colisiones en la federaciÃ³n Hotel Vela, 93 incidencias de 109 colisiones, una colisiÃ³n en caja de secciÃ³n con 340 mm de solape',
    project: 'Captura real: control de entregas, 1 de 4 entregas aceptada, tres rechazadas con el motivo y la correcciÃ³n',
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
    free: 'Echter Screenshot: KoordinationsprÃ¼fung der FÃ¶deration Hotel Vela, Einheiten und Ausrichtung von drei Dateien und 93 Befunde aus 109 Kollisionen',
    report: 'Echter Screenshot: Lieferbericht einer bestandenen Datei mit jeder PrÃ¼fung, SHA-256 der Datei, Fingerabdruck des Berichts und PrÃ¼fanleitung',
    pro: 'Echter Screenshot: KollisionsprÃ¼fung der FÃ¶deration Hotel Vela, 93 Befunde aus 109 Kollisionen, eine Kollision im Schnittquader mit 340 mm Ãœberlappung',
    project: 'Echter Screenshot: Lieferkontrolle, 1 von 4 Lieferungen angenommen, drei abgelehnt mit Grund und Korrektur',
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
    free: 'Capture rÃ©elle : contrÃ´le de coordination de la fÃ©dÃ©ration Hotel Vela, unitÃ©s et alignement de trois fichiers et 93 problÃ¨mes issus de 109 conflits',
    report: 'Capture rÃ©elle : rapport de livraison dâ€™un fichier conforme, avec chaque contrÃ´le, le SHA-256 du fichier, lâ€™empreinte du rapport et comment le vÃ©rifier',
    pro: 'Capture rÃ©elle : dÃ©tection de conflits sur la fÃ©dÃ©ration Hotel Vela, 93 problÃ¨mes issus de 109 conflits, un conflit dans une boÃ®te de coupe avec 340 mm de recouvrement',
    project: 'Capture rÃ©elle : contrÃ´le des livraisons, 1 livraison sur 4 acceptÃ©e, trois refusÃ©es avec le motif et la correction',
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
    free: 'Captura real: verificaÃ§Ã£o de coordenaÃ§Ã£o da federaÃ§Ã£o Hotel Vela, unidades e alinhamento de trÃªs ficheiros e 93 problemas de 109 colisÃµes',
    report: 'Captura real: relatÃ³rio de entrega de um ficheiro conforme, com cada verificaÃ§Ã£o, o SHA-256 do ficheiro, a impressÃ£o digital do relatÃ³rio e como verificÃ¡-lo',
    pro: 'Captura real: deteÃ§Ã£o de colisÃµes na federaÃ§Ã£o Hotel Vela, 93 problemas de 109 colisÃµes, uma colisÃ£o numa caixa de corte com 340 mm de sobreposiÃ§Ã£o',
    project: 'Captura real: controlo de entregas, 1 de 4 entregas aceite, trÃªs rejeitadas com o motivo e a correÃ§Ã£o',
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
    free: 'Cattura reale: controllo di coordinamento della federazione Hotel Vela, unitÃ  e allineamento di tre file e 93 problemi da 109 interferenze',
    report: 'Cattura reale: rapporto di consegna di un file conforme, con ogni controllo, lo SHA-256 del file, lâ€™impronta del rapporto e come verificarlo',
    pro: 'Cattura reale: rilevamento interferenze sulla federazione Hotel Vela, 93 problemi da 109 interferenze, unâ€™interferenza in un box di sezione con 340 mm di sovrapposizione',
    project: 'Cattura reale: controllo consegne, 1 consegna su 4 accettata, tre rifiutate con il motivo e la correzione',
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
    free: 'Captura real: comprovaciÃ³ de coordinaciÃ³ de la federaciÃ³ Hotel Vela, unitats i alineaciÃ³ de tres fitxers i 93 incidÃ¨ncies de 109 colÂ·lisions',
    report: 'Captura real: informe de lliurament dâ€™un fitxer que compleix, amb cada comprovaciÃ³, el SHA-256 del fitxer, lâ€™empremta de lâ€™informe i com verificar-lo',
    pro: 'Captura real: detecciÃ³ de colÂ·lisions a la federaciÃ³ Hotel Vela, 93 incidÃ¨ncies de 109 colÂ·lisions, una colÂ·lisiÃ³ en una caixa de secciÃ³ amb 340 mm de solapament',
    project: 'Captura real: control de lliuraments, 1 de 4 lliuraments acceptat, tres rebutjats amb el motiu i la correcciÃ³',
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
    free: 'çœŸå®žæˆªå›¾ï¼šHotel Vela è”åˆæ¨¡åž‹çš„åè°ƒæ£€æŸ¥ï¼Œä¸‰ä¸ªæ–‡ä»¶çš„å•ä½ä¸Žå¯¹é½ï¼Œ109 å¤„ç¢°æ’žå½’ä¸º 93 ä¸ªé—®é¢˜',
    report: 'çœŸå®žæˆªå›¾ï¼šåˆæ ¼æ–‡ä»¶çš„äº¤ä»˜æŠ¥å‘Šï¼Œå«æ¯é¡¹æ£€æŸ¥ã€æ–‡ä»¶ SHA-256ã€æŠ¥å‘ŠæŒ‡çº¹åŠéªŒè¯æ–¹æ³•',
    pro: 'çœŸå®žæˆªå›¾ï¼šHotel Vela è”åˆæ¨¡åž‹çš„ç¢°æ’žæ£€æµ‹ï¼Œ109 å¤„ç¢°æ’žå½’ä¸º 93 ä¸ªé—®é¢˜ï¼Œå‰–åˆ‡æ¡†ä¸­ä¸€å¤„é‡å  340 mm çš„ç¢°æ’ž',
    project: 'çœŸå®žæˆªå›¾ï¼šäº¤ä»˜æŽ§åˆ¶ï¼Œ4 ä»½äº¤ä»˜ä¸­ 1 ä»½é€šè¿‡ï¼Œ3 ä»½è¢«æ‹’å¹¶é™„åŽŸå› å’Œä¿®æ”¹æ–¹æ³•',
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
    free: 'å®Ÿéš›ã®ç”»é¢ï¼šHotel Vela çµ±åˆãƒ¢ãƒ‡ãƒ«ã®æ•´åˆãƒã‚§ãƒƒã‚¯ã€3 ãƒ•ã‚¡ã‚¤ãƒ«ã®å˜ä½ã¨ä½ç½®åˆã‚ã›ã€109 ä»¶ã®å¹²æ¸‰ã‹ã‚‰ 93 ä»¶ã®èª²é¡Œ',
    report: 'å®Ÿéš›ã®ç”»é¢ï¼šåˆæ ¼ãƒ•ã‚¡ã‚¤ãƒ«ã®ç´å“ãƒ¬ãƒãƒ¼ãƒˆã€‚å„ãƒã‚§ãƒƒã‚¯ã€ãƒ•ã‚¡ã‚¤ãƒ«ã® SHA-256ã€ãƒ¬ãƒãƒ¼ãƒˆã®ãƒ•ã‚£ãƒ³ã‚¬ãƒ¼ãƒ—ãƒªãƒ³ãƒˆã¨æ¤œè¨¼æ–¹æ³•',
    pro: 'å®Ÿéš›ã®ç”»é¢ï¼šHotel Vela çµ±åˆãƒ¢ãƒ‡ãƒ«ã®å¹²æ¸‰ãƒã‚§ãƒƒã‚¯ã€109 ä»¶ã®å¹²æ¸‰ã‹ã‚‰ 93 ä»¶ã®èª²é¡Œã€æ–­é¢ãƒœãƒƒã‚¯ã‚¹å†…ã®é‡ãªã‚Š 340 mm ã®å¹²æ¸‰',
    project: 'å®Ÿéš›ã®ç”»é¢ï¼šç´å“ãƒã‚§ãƒƒã‚¯ã€4 ä»¶ä¸­ 1 ä»¶ã‚’å—ç†ã€3 ä»¶ã‚’ç†ç”±ã¨ä¿®æ­£æ–¹æ³•ä»˜ãã§å·®ã—æˆ»ã—',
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
    free: 'à¸ à¸²à¸žà¸ˆà¸£à¸´à¸‡: à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸›à¸£à¸°à¸ªà¸²à¸™à¸‡à¸²à¸™à¸‚à¸­à¸‡à¹‚à¸¡à¹€à¸”à¸¥à¸£à¸§à¸¡ Hotel Vela à¸«à¸™à¹ˆà¸§à¸¢à¹à¸¥à¸°à¸à¸²à¸£à¸ˆà¸±à¸”à¹à¸™à¸§à¸‚à¸­à¸‡à¸ªà¸²à¸¡à¹„à¸Ÿà¸¥à¹Œ à¹à¸¥à¸° 93 à¸›à¸±à¸à¸«à¸²à¸ˆà¸²à¸ 109 à¸ˆà¸¸à¸”à¸Šà¸™',
    report: 'à¸ à¸²à¸žà¸ˆà¸£à¸´à¸‡: à¸£à¸²à¸¢à¸‡à¸²à¸™à¸à¸²à¸£à¸ªà¹ˆà¸‡à¸¡à¸­à¸šà¸‚à¸­à¸‡à¹„à¸Ÿà¸¥à¹Œà¸—à¸µà¹ˆà¸œà¹ˆà¸²à¸™ à¸žà¸£à¹‰à¸­à¸¡à¸—à¸¸à¸à¸à¸²à¸£à¸•à¸£à¸§à¸ˆ SHA-256 à¸‚à¸­à¸‡à¹„à¸Ÿà¸¥à¹Œ à¸¥à¸²à¸¢à¸™à¸´à¹‰à¸§à¸¡à¸·à¸­à¸‚à¸­à¸‡à¸£à¸²à¸¢à¸‡à¸²à¸™ à¹à¸¥à¸°à¸§à¸´à¸˜à¸µà¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š',
    pro: 'à¸ à¸²à¸žà¸ˆà¸£à¸´à¸‡: à¸à¸²à¸£à¸•à¸£à¸§à¸ˆà¸ˆà¸¸à¸”à¸Šà¸™à¸šà¸™à¹‚à¸¡à¹€à¸”à¸¥à¸£à¸§à¸¡ Hotel Vela 93 à¸›à¸±à¸à¸«à¸²à¸ˆà¸²à¸ 109 à¸ˆà¸¸à¸”à¸Šà¸™ à¸«à¸™à¸¶à¹ˆà¸‡à¸ˆà¸¸à¸”à¸Šà¸™à¹ƒà¸™à¸à¸¥à¹ˆà¸­à¸‡à¸•à¸±à¸”à¸—à¸µà¹ˆà¸‹à¹‰à¸­à¸™à¸—à¸±à¸š 340 à¸¡à¸¡.',
    project: 'à¸ à¸²à¸žà¸ˆà¸£à¸´à¸‡: à¸à¸²à¸£à¸„à¸§à¸šà¸„à¸¸à¸¡à¸à¸²à¸£à¸ªà¹ˆà¸‡à¸¡à¸­à¸š à¸¢à¸­à¸¡à¸£à¸±à¸š 1 à¸ˆà¸²à¸ 4 à¸£à¸²à¸¢à¸à¸²à¸£ à¸›à¸à¸´à¹€à¸ªà¸˜à¸ªà¸²à¸¡à¸£à¸²à¸¢à¸à¸²à¸£à¸žà¸£à¹‰à¸­à¸¡à¹€à¸«à¸•à¸¸à¸œà¸¥à¹à¸¥à¸°à¸§à¸´à¸˜à¸µà¹à¸à¹‰',
  },
  splitH2: 'สิ่งที่ใช้ได้วันนี้ และสิ่งที่กำลังจะมา',
  nowH: 'ใช้ได้แล้ว ฟรี',
  nextH: 'ทดลองใช้ก่อนและแผนงาน: ยังไม่เปิดขาย',
  notifyH2: 'รับแจ้งเมื่อแพ็กเกจของคุณเปิด',
  planLegend: 'แพ็กเกจ',
}

export const PAGE_COPY: Record<PricingLang, PageCopy> = { en, es, de, fr, pt, it, ca, zh, ja, th }
