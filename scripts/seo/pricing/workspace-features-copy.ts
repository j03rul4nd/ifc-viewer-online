// ─── "What the paid workspace does today" on /pricing ×10 ─────────────────────
// Each item names the plan that opens it, read from the workspace's own gating
// (src/components/workspace/registry.ts: `requires: 'pro'` → Pro, `'team'` →
// sold as Project, see PUBLIC_PLAN_OF in src/lib/pricing/catalog.ts). Only what
// is built goes here; sections marked `soon` in the registry stay out.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'

export type FeatureId = 'files' | 'scenes' | 'workflows' | 'tender' | 'certs' | 'opencde' | 'search' | 'gate' | 'roles' | 'pages'
export const FEATURE_PLAN: Record<FeatureId, 'pro' | 'project'> = {
  files: 'pro', scenes: 'pro', workflows: 'pro', tender: 'pro', certs: 'pro', opencde: 'pro', search: 'pro',
  gate: 'project', roles: 'project', pages: 'project',
}
export const FEATURE_ORDER: FeatureId[] = ['files', 'scenes', 'workflows', 'tender', 'certs', 'opencde', 'search', 'gate', 'roles', 'pages']

export interface WorkspaceCopy {
  h2: string
  sub: string
  clip: string
  items: Record<FeatureId, [title: string, body: string]>
}

export const WORKSPACE_COPY: Record<PricingLang, WorkspaceCopy> = {
  en: {
    h2: 'What the paid workspace does today',
    sub: 'Built and open in the early-access workspace. Billing starts in January 2027; until then, the waitlist tries it first.',
    clip: 'A small CDE: files that sort themselves into folders',
    items: {
      files: ['A small CDE', 'Upload files and they sort themselves into folders by type, discipline and status, with every version kept.'],
      scenes: ['3D scenes from your files', 'Combine IFC models and point clouds with WFS layers, 3D Tiles, terrain and live assets in one scene.'],
      workflows: ['Workflows and client templates', 'Steps for each delivery, and templates per client so every project starts with their rules.'],
      tender: ['Tender and EIR compliance register', 'Each requirement from the tender or EIR, with its status and the evidence that meets it.'],
      certs: ['Certificates with your brand', 'Verifiable quality certificates carrying your logo and colours.'],
      opencde: ['OpenCDE', 'BCF and Documents API, so other tools read and write issues and files.'],
      search: ['Search', 'Find any project, file, section or action from one search box.'],
      gate: ['Quality gate', 'Every upload checked against your house standard; only what passes is published.'],
      roles: ['Roles and team access', 'Invite people with a role, so each one sees and does only what their job needs.'],
      pages: ['Branded client pages', 'A page for each client with your logo and colours, showing the models, certificates and delivery status you choose.'],
    },
  },
  es: {
    h2: 'Lo que hace hoy el espacio de pago',
    sub: 'Construido y abierto en el espacio de acceso anticipado. El cobro empieza en enero de 2027; hasta entonces, la lista de espera lo prueba primero.',
    clip: 'Un pequeño CDE: archivos que se ordenan solos en carpetas',
    items: {
      files: ['Un pequeño CDE', 'Sube archivos y se ordenan solos en carpetas por tipo, disciplina y estado, con todas las versiones guardadas.'],
      scenes: ['Escenas 3D desde tus archivos', 'Combina modelos IFC y nubes de puntos con capas WFS, 3D Tiles, terreno y activos en vivo en una escena.'],
      workflows: ['Flujos de trabajo y plantillas de cliente', 'Pasos para cada entrega y plantillas por cliente, para que cada proyecto empiece con sus reglas.'],
      tender: ['Registro de cumplimiento de licitación y EIR', 'Cada requisito de la licitación o el EIR, con su estado y la evidencia que lo cumple.'],
      certs: ['Certificados con tu marca', 'Certificados de calidad verificables con tu logo y tus colores.'],
      opencde: ['OpenCDE', 'API BCF y Documents, para que otras herramientas lean y escriban incidencias y archivos.'],
      search: ['Búsqueda', 'Encuentra cualquier proyecto, archivo, sección o acción desde un solo buscador.'],
      gate: ['Control de calidad', 'Cada subida se comprueba con tu estándar; solo se publica lo que pasa.'],
      roles: ['Roles y acceso del equipo', 'Invita a personas con un rol, para que cada una vea y haga solo lo que su trabajo necesita.'],
      pages: ['Páginas de cliente con tu marca', 'Una página por cliente con tu logo y tus colores, con los modelos, certificados y estado de entrega que elijas.'],
    },
  },
  de: {
    h2: 'Was der bezahlte Arbeitsbereich heute kann',
    sub: 'Gebaut und offen im Early-Access-Arbeitsbereich. Abgerechnet wird ab Januar 2027; bis dahin testet die Warteliste zuerst.',
    clip: 'Ein kleines CDE: Dateien, die sich selbst in Ordner sortieren',
    items: {
      files: ['Ein kleines CDE', 'Dateien hochladen, und sie sortieren sich nach Typ, Fachdisziplin und Status in Ordner, jede Version bleibt erhalten.'],
      scenes: ['3D-Szenen aus Ihren Dateien', 'IFC-Modelle und Punktwolken mit WFS-Layern, 3D Tiles, Gelände und Live-Assets in einer Szene kombinieren.'],
      workflows: ['Workflows und Kundenvorlagen', 'Schritte für jede Lieferung und Vorlagen pro Kunde, damit jedes Projekt mit dessen Regeln startet.'],
      tender: ['Compliance-Register für Ausschreibung und AIA', 'Jede Anforderung aus Ausschreibung oder AIA, mit Status und dem Nachweis, der sie erfüllt.'],
      certs: ['Zertifikate mit Ihrer Marke', 'Prüfbare Qualitätszertifikate mit Ihrem Logo und Ihren Farben.'],
      opencde: ['OpenCDE', 'BCF- und Documents-API, damit andere Werkzeuge Issues und Dateien lesen und schreiben.'],
      search: ['Suche', 'Jedes Projekt, jede Datei, jeden Bereich und jede Aktion aus einem Suchfeld finden.'],
      gate: ['Quality Gate', 'Jeder Upload wird gegen Ihren Hausstandard geprüft; veröffentlicht wird nur, was besteht.'],
      roles: ['Rollen und Teamzugang', 'Personen mit einer Rolle einladen, damit jede nur sieht und tut, was ihre Aufgabe braucht.'],
      pages: ['Kundenseiten mit Ihrer Marke', 'Eine Seite pro Kunde mit Ihrem Logo und Ihren Farben, mit den Modellen, Zertifikaten und dem Lieferstatus Ihrer Wahl.'],
    },
  },
  fr: {
    h2: 'Ce que fait aujourd’hui l’espace payant',
    sub: 'Construit et ouvert dans l’espace en accès anticipé. La facturation commence en janvier 2027 ; d’ici là, la liste d’attente l’essaie en premier.',
    clip: 'Un petit CDE : des fichiers qui se rangent seuls dans des dossiers',
    items: {
      files: ['Un petit CDE', 'Déposez des fichiers : ils se rangent seuls dans des dossiers par type, discipline et statut, chaque version conservée.'],
      scenes: ['Scènes 3D à partir de vos fichiers', 'Combinez maquettes IFC et nuages de points avec des couches WFS, des 3D Tiles, le terrain et des actifs en direct dans une scène.'],
      workflows: ['Workflows et modèles client', 'Des étapes pour chaque livraison et des modèles par client, pour que chaque projet démarre avec ses règles.'],
      tender: ['Registre de conformité appel d’offres et EIR', 'Chaque exigence de l’appel d’offres ou de l’EIR, avec son statut et la preuve qui la satisfait.'],
      certs: ['Certificats à votre marque', 'Des certificats de qualité vérifiables avec votre logo et vos couleurs.'],
      opencde: ['OpenCDE', 'API BCF et Documents, pour que d’autres outils lisent et écrivent tickets et fichiers.'],
      search: ['Recherche', 'Trouvez un projet, un fichier, une section ou une action depuis un seul champ de recherche.'],
      gate: ['Contrôle qualité', 'Chaque dépôt est vérifié selon votre standard maison ; seul ce qui passe est publié.'],
      roles: ['Rôles et accès d’équipe', 'Invitez des personnes avec un rôle : chacune voit et fait seulement ce que son travail demande.'],
      pages: ['Pages client à votre marque', 'Une page par client avec votre logo et vos couleurs, montrant les maquettes, certificats et l’état de livraison choisis.'],
    },
  },
  pt: {
    h2: 'O que o espaço pago faz hoje',
    sub: 'Construído e aberto no espaço de acesso antecipado. A cobrança começa em janeiro de 2027; até lá, a lista de espera experimenta primeiro.',
    clip: 'Um pequeno CDE: ficheiros que se arrumam sozinhos em pastas',
    items: {
      files: ['Um pequeno CDE', 'Carregue ficheiros e eles arrumam-se sozinhos em pastas por tipo, disciplina e estado, com todas as versões guardadas.'],
      scenes: ['Cenas 3D a partir dos seus ficheiros', 'Combine modelos IFC e nuvens de pontos com camadas WFS, 3D Tiles, terreno e ativos em tempo real numa cena.'],
      workflows: ['Fluxos de trabalho e modelos de cliente', 'Passos para cada entrega e modelos por cliente, para que cada projeto comece com as regras dele.'],
      tender: ['Registo de conformidade de concurso e EIR', 'Cada requisito do concurso ou do EIR, com o seu estado e a evidência que o cumpre.'],
      certs: ['Certificados com a sua marca', 'Certificados de qualidade verificáveis com o seu logótipo e as suas cores.'],
      opencde: ['OpenCDE', 'API BCF e Documents, para que outras ferramentas leiam e escrevam incidências e ficheiros.'],
      search: ['Pesquisa', 'Encontre qualquer projeto, ficheiro, secção ou ação numa só caixa de pesquisa.'],
      gate: ['Controlo de qualidade', 'Cada carregamento é verificado contra o seu padrão; só se publica o que passa.'],
      roles: ['Funções e acesso da equipa', 'Convide pessoas com uma função, para que cada uma veja e faça só o que o seu trabalho precisa.'],
      pages: ['Páginas de cliente com a sua marca', 'Uma página por cliente com o seu logótipo e cores, com os modelos, certificados e estado de entrega que escolher.'],
    },
  },
  it: {
    h2: 'Cosa fa oggi lo spazio a pagamento',
    sub: 'Costruito e aperto nello spazio in accesso anticipato. La fatturazione parte a gennaio 2027; fino ad allora, la lista d’attesa lo prova per prima.',
    clip: 'Un piccolo CDE: file che si ordinano da soli in cartelle',
    items: {
      files: ['Un piccolo CDE', 'Carica i file e si ordinano da soli in cartelle per tipo, disciplina e stato, con ogni versione conservata.'],
      scenes: ['Scene 3D dai tuoi file', 'Unisci modelli IFC e nuvole di punti con layer WFS, 3D Tiles, terreno e asset in tempo reale in una scena.'],
      workflows: ['Flussi di lavoro e modelli cliente', 'Passaggi per ogni consegna e modelli per cliente, così ogni progetto parte con le sue regole.'],
      tender: ['Registro di conformità di gara e EIR', 'Ogni requisito della gara o dell’EIR, con il suo stato e l’evidenza che lo soddisfa.'],
      certs: ['Certificati con il tuo marchio', 'Certificati di qualità verificabili con il tuo logo e i tuoi colori.'],
      opencde: ['OpenCDE', 'API BCF e Documents, così altri strumenti leggono e scrivono segnalazioni e file.'],
      search: ['Ricerca', 'Trova qualsiasi progetto, file, sezione o azione da un’unica casella di ricerca.'],
      gate: ['Controllo qualità', 'Ogni caricamento è verificato con il tuo standard; si pubblica solo ciò che passa.'],
      roles: ['Ruoli e accesso del team', 'Invita persone con un ruolo, così ognuna vede e fa solo ciò che il suo lavoro richiede.'],
      pages: ['Pagine cliente con il tuo marchio', 'Una pagina per cliente con il tuo logo e i tuoi colori, con i modelli, i certificati e lo stato di consegna che scegli.'],
    },
  },
  ca: {
    h2: 'El que fa avui l’espai de pagament',
    sub: 'Construït i obert a l’espai d’accés anticipat. El cobrament comença el gener de 2027; fins aleshores, la llista d’espera el prova primer.',
    clip: 'Un petit CDE: fitxers que s’ordenen sols en carpetes',
    items: {
      files: ['Un petit CDE', 'Puja fitxers i s’ordenen sols en carpetes per tipus, disciplina i estat, amb totes les versions guardades.'],
      scenes: ['Escenes 3D des dels teus fitxers', 'Combina models IFC i núvols de punts amb capes WFS, 3D Tiles, terreny i actius en directe en una escena.'],
      workflows: ['Fluxos de treball i plantilles de client', 'Passos per a cada lliurament i plantilles per client, perquè cada projecte comenci amb les seves regles.'],
      tender: ['Registre de compliment de licitació i EIR', 'Cada requisit de la licitació o l’EIR, amb el seu estat i l’evidència que el compleix.'],
      certs: ['Certificats amb la teva marca', 'Certificats de qualitat verificables amb el teu logo i els teus colors.'],
      opencde: ['OpenCDE', 'API BCF i Documents, perquè altres eines llegeixin i escriguin incidències i fitxers.'],
      search: ['Cerca', 'Troba qualsevol projecte, fitxer, secció o acció des d’un sol cercador.'],
      gate: ['Control de qualitat', 'Cada pujada es comprova amb el teu estàndard; només es publica el que passa.'],
      roles: ['Rols i accés de l’equip', 'Convida persones amb un rol, perquè cadascuna vegi i faci només el que la seva feina necessita.'],
      pages: ['Pàgines de client amb la teva marca', 'Una pàgina per client amb el teu logo i colors, amb els models, certificats i estat de lliurament que triïs.'],
    },
  },
  zh: {
    h2: '付费工作区现在能做什么',
    sub: '已在抢先体验工作区中上线。2027 年 1 月开始收费；在此之前，候补名单用户优先试用。',
    clip: '小型 CDE：文件自动归入文件夹',
    items: {
      files: ['小型 CDE', '上传文件后按类型、专业和状态自动归入文件夹，并保留每个版本。'],
      scenes: ['用你的文件搭建 3D 场景', '在一个场景中组合 IFC 模型、点云、WFS 图层、3D Tiles、地形和实时资产。'],
      workflows: ['工作流和客户模板', '每次交付都有步骤，每个客户都有模板，让每个项目从客户的规则开始。'],
      tender: ['招标与 EIR 合规登记', '招标文件或 EIR 中的每项要求，连同其状态和满足它的证据。'],
      certs: ['带你品牌的证书', '带有你的标志和配色、可验证的质量证书。'],
      opencde: ['OpenCDE', 'BCF 和 Documents API，让其他工具读写问题和文件。'],
      search: ['搜索', '在一个搜索框中找到任何项目、文件、页面或操作。'],
      gate: ['质量关卡', '每次上传都按你的内部标准检查；只发布通过的内容。'],
      roles: ['角色与团队权限', '按角色邀请成员，每个人只看到和操作其工作所需的内容。'],
      pages: ['带你品牌的客户页面', '每个客户一个页面，使用你的标志和配色，展示你选择的模型、证书和交付状态。'],
    },
  },
  ja: {
    h2: '有料ワークスペースで今できること',
    sub: 'アーリーアクセスのワークスペースで公開済みです。課金は 2027 年 1 月から。それまではウェイティングリストの方が先に試せます。',
    clip: '小さな CDE：ファイルが自動でフォルダに整理されます',
    items: {
      files: ['小さな CDE', 'ファイルをアップロードすると種類・分野・ステータスごとに自動でフォルダへ整理され、すべての版が残ります。'],
      scenes: ['ファイルから 3D シーン', 'IFC モデルと点群を、WFS レイヤー、3D Tiles、地形、ライブアセットと一つのシーンに組み合わせます。'],
      workflows: ['ワークフローと顧客テンプレート', '納品ごとの手順と顧客ごとのテンプレートで、各プロジェクトを顧客のルールから始められます。'],
      tender: ['入札・EIR 適合レジスター', '入札書類や EIR の要求事項ごとに、ステータスと満たす根拠を記録します。'],
      certs: ['自社ブランドの証明書', 'ロゴとブランドカラー入りの検証可能な品質証明書。'],
      opencde: ['OpenCDE', 'BCF と Documents API で、他のツールが課題とファイルを読み書きできます。'],
      search: ['検索', 'プロジェクト、ファイル、画面、操作を一つの検索ボックスから探せます。'],
      gate: ['品質ゲート', 'アップロードのたびに社内標準でチェックし、合格したものだけを公開します。'],
      roles: ['ロールとチームのアクセス', 'ロールを付けて招待し、各メンバーは仕事に必要なものだけを見て操作します。'],
      pages: ['自社ブランドの顧客ページ', '顧客ごとにロゴとブランドカラーのページを作り、選んだモデル・証明書・納品状況を見せます。'],
    },
  },
  th: {
    h2: 'สิ่งที่พื้นที่ทำงานแบบชำระเงินทำได้วันนี้',
    sub: 'สร้างเสร็จและเปิดใช้ในพื้นที่ทำงานช่วงทดลองก่อนใคร เริ่มเรียกเก็บเงินในเดือนมกราคม 2027 จนถึงตอนนั้นผู้ที่อยู่ในรายชื่อรอได้ลองก่อน',
    clip: 'CDE ขนาดเล็ก: ไฟล์จัดเข้าโฟลเดอร์ให้เอง',
    items: {
      files: ['CDE ขนาดเล็ก', 'อัปโหลดไฟล์แล้วระบบจัดเข้าโฟลเดอร์ตามประเภท สาขา และสถานะให้เอง พร้อมเก็บทุกเวอร์ชัน'],
      scenes: ['ฉาก 3D จากไฟล์ของคุณ', 'รวมโมเดล IFC และพอยต์คลาวด์กับเลเยอร์ WFS, 3D Tiles, ภูมิประเทศ และสินทรัพย์แบบเรียลไทม์ไว้ในฉากเดียว'],
      workflows: ['เวิร์กโฟลว์และเทมเพลตลูกค้า', 'ขั้นตอนสำหรับการส่งมอบแต่ละครั้ง และเทมเพลตต่อลูกค้า ให้ทุกโครงการเริ่มด้วยกฎของลูกค้า'],
      tender: ['ทะเบียนความสอดคล้องกับเอกสารประกวดราคาและ EIR', 'ทุกข้อกำหนดจากเอกสารประกวดราคาหรือ EIR พร้อมสถานะและหลักฐานที่ตอบข้อกำหนดนั้น'],
      certs: ['ใบรับรองที่มีแบรนด์ของคุณ', 'ใบรับรองคุณภาพที่ตรวจสอบได้ พร้อมโลโก้และสีของคุณ'],
      opencde: ['OpenCDE', 'API ของ BCF และ Documents ให้เครื่องมืออื่นอ่านและเขียนประเด็นและไฟล์ได้'],
      search: ['การค้นหา', 'ค้นหาโครงการ ไฟล์ หน้า หรือคำสั่งใดก็ได้จากช่องค้นหาช่องเดียว'],
      gate: ['ด่านคุณภาพ', 'ทุกการอัปโหลดถูกตรวจตามมาตรฐานของคุณ เผยแพร่เฉพาะสิ่งที่ผ่าน'],
      roles: ['บทบาทและสิทธิ์ของทีม', 'เชิญคนพร้อมบทบาท ให้แต่ละคนเห็นและทำได้เฉพาะสิ่งที่งานของเขาต้องใช้'],
      pages: ['หน้าลูกค้าที่มีแบรนด์ของคุณ', 'หน้าสำหรับลูกค้าแต่ละรายพร้อมโลโก้และสีของคุณ แสดงโมเดล ใบรับรอง และสถานะการส่งมอบที่คุณเลือก'],
    },
  },
}
