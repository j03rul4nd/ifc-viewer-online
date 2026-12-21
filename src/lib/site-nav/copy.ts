// Words of the site header, in the ten languages of the site.
export const NAV_LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const
export type NavLang = (typeof NAV_LANGS)[number]
export const LANG_NAMES: Record<NavLang, string> = {
  en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français', pt: 'Português', it: 'Italiano', ca: 'Català', zh: '中文', ja: '日本語', th: 'ภาษาไทย',
}

export interface NavCopy {
  main: string; menu: string; product: string; solutions: string; resources: string
  validator: string; editor: string; integrations: string; sdk: string
  contractors: string; engineering: string; delivery: string; cde: string
  guides: string; blog: string; examples: string; videos: string; help: string; pricing: string
  open: string; openShort: string; signIn: string; create: string; accountWhy: string
  dashboard: string; profile: string; language: string; theme: string
}

export const NAV_COPY: Record<NavLang, NavCopy> = {
  en: { main: 'Main menu', menu: 'Menu', product: 'Product', solutions: 'Solutions', resources: 'Resources',
    validator: 'IFC validator', editor: 'IFC editor', integrations: 'Integrations', sdk: 'SDK for developers',
    contractors: 'Contractors', engineering: 'Engineering firms', delivery: 'Delivery control', cde: 'Lightweight CDE',
    guides: 'Fix guides', blog: 'Blog', examples: 'Examples', videos: 'Videos', help: 'Help', pricing: 'Pricing',
    open: 'Open the viewer', openShort: 'Open', signIn: 'Sign in', create: 'Create a free account', accountWhy: 'Keep your certificates and rule profiles on every device.',
    dashboard: 'Dashboard', profile: 'Profile', language: 'Language', theme: 'Light or dark theme' },
  es: { main: 'Menú principal', menu: 'Menú', product: 'Producto', solutions: 'Soluciones', resources: 'Recursos',
    validator: 'Validador IFC', editor: 'Editor IFC', integrations: 'Integraciones', sdk: 'SDK para desarrollo',
    contractors: 'Constructoras', engineering: 'Ingenierías', delivery: 'Control de entregas', cde: 'CDE ligero',
    guides: 'Guías de corrección', blog: 'Blog', examples: 'Ejemplos', videos: 'Vídeos', help: 'Ayuda', pricing: 'Precios',
    open: 'Abrir el visor', openShort: 'Abrir', signIn: 'Iniciar sesión', create: 'Crear cuenta gratis', accountWhy: 'Guarda tus certificados y perfiles de reglas en todos tus dispositivos.',
    dashboard: 'Mi panel', profile: 'Perfil', language: 'Idioma', theme: 'Tema claro u oscuro' },
  de: { main: 'Hauptmenü', menu: 'Menü', product: 'Produkt', solutions: 'Lösungen', resources: 'Ressourcen',
    validator: 'IFC-Validator', editor: 'IFC-Editor', integrations: 'Integrationen', sdk: 'SDK für Entwickler',
    contractors: 'Bauunternehmen', engineering: 'Ingenieurbüros', delivery: 'Lieferkontrolle', cde: 'Schlanke CDE',
    guides: 'Fehler-Anleitungen', blog: 'Blog', examples: 'Beispiele', videos: 'Videos', help: 'Hilfe', pricing: 'Preise',
    open: 'Viewer öffnen', openShort: 'Öffnen', signIn: 'Anmelden', create: 'Kostenloses Konto anlegen', accountWhy: 'Zertifikate und Regelprofile auf allen Geräten.',
    dashboard: 'Dashboard', profile: 'Profil', language: 'Sprache', theme: 'Helles oder dunkles Design' },
  fr: { main: 'Menu principal', menu: 'Menu', product: 'Produit', solutions: 'Solutions', resources: 'Ressources',
    validator: 'Validateur IFC', editor: 'Éditeur IFC', integrations: 'Intégrations', sdk: 'SDK développeurs',
    contractors: 'Entreprises générales', engineering: 'Bureaux d’études', delivery: 'Contrôle des livraisons', cde: 'CDE léger',
    guides: 'Guides de correction', blog: 'Blog', examples: 'Exemples', videos: 'Vidéos', help: 'Aide', pricing: 'Tarifs',
    open: 'Ouvrir la visionneuse', openShort: 'Ouvrir', signIn: 'Se connecter', create: 'Créer un compte gratuit', accountWhy: 'Vos certificats et profils de règles sur tous vos appareils.',
    dashboard: 'Tableau de bord', profile: 'Profil', language: 'Langue', theme: 'Thème clair ou sombre' },
  pt: { main: 'Menu principal', menu: 'Menu', product: 'Produto', solutions: 'Soluções', resources: 'Recursos',
    validator: 'Validador IFC', editor: 'Editor IFC', integrations: 'Integrações', sdk: 'SDK para programadores',
    contractors: 'Construtoras', engineering: 'Engenharias', delivery: 'Controlo de entregas', cde: 'CDE leve',
    guides: 'Guias de correção', blog: 'Blog', examples: 'Exemplos', videos: 'Vídeos', help: 'Ajuda', pricing: 'Preços',
    open: 'Abrir o visualizador', openShort: 'Abrir', signIn: 'Entrar', create: 'Criar conta gratuita', accountWhy: 'Certificados e perfis de regras em todos os seus dispositivos.',
    dashboard: 'O meu painel', profile: 'Perfil', language: 'Idioma', theme: 'Tema claro ou escuro' },
  it: { main: 'Menu principale', menu: 'Menu', product: 'Prodotto', solutions: 'Soluzioni', resources: 'Risorse',
    validator: 'Validatore IFC', editor: 'Editor IFC', integrations: 'Integrazioni', sdk: 'SDK per sviluppatori',
    contractors: 'Imprese di costruzione', engineering: 'Studi di ingegneria', delivery: 'Controllo consegne', cde: 'CDE leggero',
    guides: 'Guide alle correzioni', blog: 'Blog', examples: 'Esempi', videos: 'Video', help: 'Aiuto', pricing: 'Prezzi',
    open: 'Apri il visualizzatore', openShort: 'Apri', signIn: 'Accedi', create: 'Crea un account gratuito', accountWhy: 'Certificati e profili di regole su tutti i tuoi dispositivi.',
    dashboard: 'Dashboard', profile: 'Profilo', language: 'Lingua', theme: 'Tema chiaro o scuro' },
  ca: { main: 'Menú principal', menu: 'Menú', product: 'Producte', solutions: 'Solucions', resources: 'Recursos',
    validator: 'Validador IFC', editor: 'Editor IFC', integrations: 'Integracions', sdk: 'SDK per a desenvolupament',
    contractors: 'Constructores', engineering: 'Enginyeries', delivery: 'Control de lliuraments', cde: 'CDE lleuger',
    guides: 'Guies de correcció', blog: 'Blog', examples: 'Exemples', videos: 'Vídeos', help: 'Ajuda', pricing: 'Preus',
    open: 'Obrir el visor', openShort: 'Obrir', signIn: 'Inicia la sessió', create: 'Crea un compte gratuït', accountWhy: 'Els teus certificats i perfils de regles a tots els dispositius.',
    dashboard: 'El meu tauler', profile: 'Perfil', language: 'Idioma', theme: 'Tema clar o fosc' },
  zh: { main: '主菜单', menu: '菜单', product: '产品', solutions: '解决方案', resources: '资源',
    validator: 'IFC 验证器', editor: 'IFC 编辑器', integrations: '集成', sdk: '开发者 SDK',
    contractors: '施工企业', engineering: '工程设计公司', delivery: '交付管控', cde: '轻量级 CDE',
    guides: '修复指南', blog: '博客', examples: '示例', videos: '视频', help: '帮助', pricing: '价格',
    open: '打开查看器', openShort: '打开', signIn: '登录', create: '创建免费账户', accountWhy: '在所有设备上保存证书和规则配置。',
    dashboard: '我的面板', profile: '个人资料', language: '语言', theme: '浅色或深色主题' },
  ja: { main: 'メインメニュー', menu: 'メニュー', product: '製品', solutions: 'ソリューション', resources: 'リソース',
    validator: 'IFC バリデーター', editor: 'IFC エディター', integrations: '連携', sdk: '開発者向け SDK',
    contractors: '建設会社', engineering: '設計・エンジニアリング', delivery: '納品管理', cde: '軽量 CDE',
    guides: '修正ガイド', blog: 'ブログ', examples: '事例', videos: '動画', help: 'ヘルプ', pricing: '料金',
    open: 'ビューアを開く', openShort: '開く', signIn: 'ログイン', create: '無料アカウントを作成', accountWhy: '証明書とルール設定をすべての端末で使えます。',
    dashboard: 'ダッシュボード', profile: 'プロフィール', language: '言語', theme: 'ライト／ダークテーマ' },
  th: { main: 'เมนูหลัก', menu: 'เมนู', product: 'ผลิตภัณฑ์', solutions: 'โซลูชัน', resources: 'แหล่งข้อมูล',
    validator: 'ตัวตรวจสอบ IFC', editor: 'ตัวแก้ไข IFC', integrations: 'การเชื่อมต่อ', sdk: 'SDK สำหรับนักพัฒนา',
    contractors: 'ผู้รับเหมา', engineering: 'บริษัทวิศวกรรม', delivery: 'ควบคุมการส่งมอบ', cde: 'CDE ขนาดเบา',
    guides: 'คู่มือแก้ไข', blog: 'บล็อก', examples: 'ตัวอย่าง', videos: 'วิดีโอ', help: 'ช่วยเหลือ', pricing: 'ราคา',
    open: 'เปิดตัวดู', openShort: 'เปิด', signIn: 'เข้าสู่ระบบ', create: 'สร้างบัญชีฟรี', accountWhy: 'เก็บใบรับรองและชุดกฎของคุณไว้ใช้ได้ทุกอุปกรณ์',
    dashboard: 'แดชบอร์ด', profile: 'โปรไฟล์', language: 'ภาษา', theme: 'ธีมสว่างหรือมืด' },
}
