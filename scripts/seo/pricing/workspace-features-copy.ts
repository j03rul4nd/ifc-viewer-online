// ─── "What we are building in the paid workspace" on /pricing ×10 ─────────────
// Each item names the plan that opens it, read from the workspace's own gating
// (src/components/workspace/registry.ts: `requires: 'pro'` → Pro, `'team'` →
// sold as Project, see PUBLIC_PLAN_OF in src/lib/pricing/catalog.ts). The
// workspace is a preview (App.tsx, isPricingPreview): it keeps everything in the
// visitor's browser. What cannot be used even there carries the "coming" mark.
// Once it is open for customers, workspace-ready-copy.ts changes those sentences.
// `certs` is Project: the logo is free for everyone (lib/brand/brand-logo.ts),
// the colours and the company name are W7, which Project opens.

import type { PricingLang } from '../../../src/lib/pricing/pricing-paths'
import { whenReady } from '../workspace-ready'

export type FeatureId = 'files' | 'scenes' | 'workflows' | 'tender' | 'certs' | 'opencde' | 'search' | 'gate' | 'roles' | 'pages'
export const FEATURE_PLAN: Record<FeatureId, 'pro' | 'project'> = {
  files: 'pro', scenes: 'pro', workflows: 'pro', tender: 'pro', opencde: 'pro', search: 'pro',
  certs: 'project', gate: 'project', roles: 'project', pages: 'project',
}
export const FEATURE_ORDER: FeatureId[] = ['files', 'scenes', 'workflows', 'tender', 'opencde', 'search', 'certs', 'gate', 'roles', 'pages']

export interface WorkspaceCopy {
  h2: string
  sub: string
  clip: string
  items: Record<FeatureId, [title: string, body: string]>
}

export const WORKSPACE_COPY: Record<PricingLang, WorkspaceCopy> = whenReady({
  en: {
    h2: 'What we are building in the paid workspace',
    sub: 'Today it is a preview: what you do stays in your browser and is not shared with your team yet. Billing starts in January 2027, and we write to the waitlist then.',
    clip: 'A small CDE: files that sort themselves into folders',
    items: {
      files: ['A small CDE', 'Add files and they sort themselves into folders by type, discipline and status, with every version kept. Today, in your browser.'],
      scenes: ['3D scenes from your files', 'Combine IFC models and point clouds with WFS layers, 3D Tiles, terrain and live assets in one scene.'],
      workflows: ['Workflows and client templates', 'Steps for each delivery, and templates per client so every project starts with their rules.'],
      tender: ['Tender and EIR compliance register', 'Each requirement from the tender or EIR, with its status and the evidence that meets it.'],
      certs: ['Certificates with your brand', 'Your logo on the certificates you download is already free. Your colours and company name · coming.'],
      opencde: ['OpenCDE', 'Connect to another CDE that speaks OpenCDE, and bring in or send its BCF issues and documents (in testing).'],
      search: ['Search', 'Find any project, file, section or action from one search box.'],
      gate: ['Quality gate', 'Check each file against your house standard before you accept it. Today, in your browser.'],
      roles: ['Roles and team access', 'Invite people with a role, so each one sees and does what their job needs · coming.'],
      pages: ['Branded client pages', 'Design a page for each client with your logo and colours. Publishing it with a link · coming.'],
    },
  },
  es: {
    h2: 'Lo que estamos preparando en el espacio de pago',
    sub: 'Hoy es una vista previa: lo que haces se queda en tu navegador y aún no se comparte con tu equipo. El cobro empieza en enero de 2027, y entonces escribimos a la lista de espera.',
    clip: 'Un pequeño CDE: archivos que se ordenan solos en carpetas',
    items: {
      files: ['Un pequeño CDE', 'Añade archivos y se ordenan solos en carpetas por tipo, disciplina y estado, con todas las versiones guardadas. Hoy, en tu navegador.'],
      scenes: ['Escenas 3D desde tus archivos', 'Combina modelos IFC y nubes de puntos con capas WFS, 3D Tiles, terreno y activos en vivo en una escena.'],
      workflows: ['Flujos de trabajo y plantillas de cliente', 'Pasos para cada entrega y plantillas por cliente, para que cada proyecto empiece con sus reglas.'],
      tender: ['Registro de cumplimiento de licitación y EIR', 'Cada requisito de la licitación o el EIR, con su estado y la evidencia que lo cumple.'],
      certs: ['Certificados con tu marca', 'Tu logo en los certificados que descargas ya es gratis. Tus colores y el nombre de tu empresa · próximamente.'],
      opencde: ['OpenCDE', 'Conecta con otro CDE que hable OpenCDE y trae o envía sus incidencias BCF y documentos (en pruebas).'],
      search: ['Búsqueda', 'Encuentra cualquier proyecto, archivo, sección o acción desde un solo buscador.'],
      gate: ['Control de calidad', 'Comprueba cada archivo con tu estándar antes de darlo por bueno. Hoy, en tu navegador.'],
      roles: ['Roles y acceso del equipo', 'Invita a personas con un rol, para que cada una vea y haga lo que su trabajo necesita · próximamente.'],
      pages: ['Páginas de cliente con tu marca', 'Diseña una página para cada cliente con tu logo y tus colores. Publicarla con un enlace · próximamente.'],
    },
  },
  de: {
    h2: 'Was wir im bezahlten Arbeitsbereich bauen',
    sub: 'Heute ist er eine Vorschau: Was Sie tun, bleibt in Ihrem Browser und wird noch nicht mit Ihrem Team geteilt. Abgerechnet wird ab Januar 2027; dann schreiben wir der Warteliste.',
    clip: 'Ein kleines CDE: Dateien, die sich selbst in Ordner sortieren',
    items: {
      files: ['Ein kleines CDE', 'Dateien hinzufügen, und sie sortieren sich nach Typ, Fachdisziplin und Status in Ordner, jede Version bleibt erhalten. Heute in Ihrem Browser.'],
      scenes: ['3D-Szenen aus Ihren Dateien', 'IFC-Modelle und Punktwolken mit WFS-Layern, 3D Tiles, Gelände und Live-Assets in einer Szene kombinieren.'],
      workflows: ['Workflows und Kundenvorlagen', 'Schritte für jede Lieferung und Vorlagen pro Kunde, damit jedes Projekt mit dessen Regeln startet.'],
      tender: ['Compliance-Register für Ausschreibung und AIA', 'Jede Anforderung aus Ausschreibung oder AIA, mit Status und dem Nachweis, der sie erfüllt.'],
      certs: ['Zertifikate mit Ihrer Marke', 'Ihr Logo auf heruntergeladenen Zertifikaten ist bereits kostenlos. Ihre Farben und Ihr Firmenname · demnächst.'],
      opencde: ['OpenCDE', 'Mit einem anderen CDE verbinden, das OpenCDE spricht, und dessen BCF-Issues und Dokumente holen oder senden (in Erprobung).'],
      search: ['Suche', 'Jedes Projekt, jede Datei, jeden Bereich und jede Aktion aus einem Suchfeld finden.'],
      gate: ['Quality Gate', 'Jede Datei gegen Ihren Hausstandard prüfen, bevor Sie sie annehmen. Heute in Ihrem Browser.'],
      roles: ['Rollen und Teamzugang', 'Personen mit einer Rolle einladen, damit jede sieht und tut, was ihre Aufgabe braucht · demnächst.'],
      pages: ['Kundenseiten mit Ihrer Marke', 'Gestalten Sie für jeden Kunden eine Seite mit Ihrem Logo und Ihren Farben. Veröffentlichen per Link · demnächst.'],
    },
  },
  fr: {
    h2: 'Ce que nous préparons dans l’espace payant',
    sub: 'Aujourd’hui, c’est un aperçu : ce que vous faites reste dans votre navigateur et n’est pas encore partagé avec votre équipe. La facturation commence en janvier 2027, et nous écrivons alors à la liste d’attente.',
    clip: 'Un petit CDE : des fichiers qui se rangent seuls dans des dossiers',
    items: {
      files: ['Un petit CDE', 'Ajoutez des fichiers : ils se rangent seuls dans des dossiers par type, discipline et statut, chaque version conservée. Aujourd’hui, dans votre navigateur.'],
      scenes: ['Scènes 3D à partir de vos fichiers', 'Combinez maquettes IFC et nuages de points avec des couches WFS, des 3D Tiles, le terrain et des actifs en direct dans une scène.'],
      workflows: ['Workflows et modèles client', 'Des étapes pour chaque livraison et des modèles par client, pour que chaque projet démarre avec ses règles.'],
      tender: ['Registre de conformité appel d’offres et EIR', 'Chaque exigence de l’appel d’offres ou de l’EIR, avec son statut et la preuve qui la satisfait.'],
      certs: ['Certificats à votre marque', 'Votre logo sur les certificats que vous téléchargez est déjà gratuit. Vos couleurs et le nom de votre entreprise · bientôt.'],
      opencde: ['OpenCDE', 'Connectez-vous à un autre CDE compatible OpenCDE pour récupérer ou envoyer ses tickets BCF et ses documents (en test).'],
      search: ['Recherche', 'Trouvez un projet, un fichier, une section ou une action depuis un seul champ de recherche.'],
      gate: ['Contrôle qualité', 'Vérifiez chaque fichier selon votre standard maison avant de l’accepter. Aujourd’hui, dans votre navigateur.'],
      roles: ['Rôles et accès d’équipe', 'Invitez des personnes avec un rôle : chacune voit et fait ce que son travail demande · bientôt.'],
      pages: ['Pages client à votre marque', 'Concevez une page pour chaque client avec votre logo et vos couleurs. La publier avec un lien · bientôt.'],
    },
  },
  pt: {
    h2: 'O que estamos a preparar no espaço pago',
    sub: 'Hoje é uma pré-visualização: o que faz fica no seu navegador e ainda não é partilhado com a sua equipa. A cobrança começa em janeiro de 2027, e nessa altura escrevemos à lista de espera.',
    clip: 'Um pequeno CDE: ficheiros que se arrumam sozinhos em pastas',
    items: {
      files: ['Um pequeno CDE', 'Adicione ficheiros e eles arrumam-se sozinhos em pastas por tipo, disciplina e estado, com todas as versões guardadas. Hoje, no seu navegador.'],
      scenes: ['Cenas 3D a partir dos seus ficheiros', 'Combine modelos IFC e nuvens de pontos com camadas WFS, 3D Tiles, terreno e ativos em tempo real numa cena.'],
      workflows: ['Fluxos de trabalho e modelos de cliente', 'Passos para cada entrega e modelos por cliente, para que cada projeto comece com as regras dele.'],
      tender: ['Registo de conformidade de concurso e EIR', 'Cada requisito do concurso ou do EIR, com o seu estado e a evidência que o cumpre.'],
      certs: ['Certificados com a sua marca', 'O seu logótipo nos certificados que descarrega já é grátis. As suas cores e o nome da empresa · em breve.'],
      opencde: ['OpenCDE', 'Ligue-se a outro CDE que fale OpenCDE e traga ou envie as incidências BCF e os documentos (em testes).'],
      search: ['Pesquisa', 'Encontre qualquer projeto, ficheiro, secção ou ação numa só caixa de pesquisa.'],
      gate: ['Controlo de qualidade', 'Verifique cada ficheiro com o seu padrão antes de o aceitar. Hoje, no seu navegador.'],
      roles: ['Funções e acesso da equipa', 'Convide pessoas com uma função, para que cada uma veja e faça o que o seu trabalho precisa · em breve.'],
      pages: ['Páginas de cliente com a sua marca', 'Desenhe uma página para cada cliente com o seu logótipo e cores. Publicá-la com um link · em breve.'],
    },
  },
  it: {
    h2: 'Cosa stiamo preparando nello spazio a pagamento',
    sub: 'Oggi è un’anteprima: quello che fai resta nel tuo browser e non è ancora condiviso con il tuo team. La fatturazione parte a gennaio 2027, e allora scriviamo alla lista d’attesa.',
    clip: 'Un piccolo CDE: file che si ordinano da soli in cartelle',
    items: {
      files: ['Un piccolo CDE', 'Aggiungi i file e si ordinano da soli in cartelle per tipo, disciplina e stato, con ogni versione conservata. Oggi, nel tuo browser.'],
      scenes: ['Scene 3D dai tuoi file', 'Unisci modelli IFC e nuvole di punti con layer WFS, 3D Tiles, terreno e asset in tempo reale in una scena.'],
      workflows: ['Flussi di lavoro e modelli cliente', 'Passaggi per ogni consegna e modelli per cliente, così ogni progetto parte con le sue regole.'],
      tender: ['Registro di conformità di gara e EIR', 'Ogni requisito della gara o dell’EIR, con il suo stato e l’evidenza che lo soddisfa.'],
      certs: ['Certificati con il tuo marchio', 'Il tuo logo sui certificati che scarichi è già gratis. I tuoi colori e il nome della tua azienda · in arrivo.'],
      opencde: ['OpenCDE', 'Collegati a un altro CDE che parla OpenCDE e ricevi o invia le sue segnalazioni BCF e i documenti (in prova).'],
      search: ['Ricerca', 'Trova qualsiasi progetto, file, sezione o azione da un’unica casella di ricerca.'],
      gate: ['Controllo qualità', 'Verifica ogni file con il tuo standard prima di accettarlo. Oggi, nel tuo browser.'],
      roles: ['Ruoli e accesso del team', 'Invita persone con un ruolo, così ognuna vede e fa ciò che il suo lavoro richiede · in arrivo.'],
      pages: ['Pagine cliente con il tuo marchio', 'Progetta una pagina per ogni cliente con il tuo logo e i tuoi colori. Pubblicarla con un link · in arrivo.'],
    },
  },
  ca: {
    h2: 'El que estem preparant a l’espai de pagament',
    sub: 'Avui és una vista prèvia: el que fas es queda al teu navegador i encara no es comparteix amb el teu equip. El cobrament comença el gener de 2027, i llavors escrivim a la llista d’espera.',
    clip: 'Un petit CDE: fitxers que s’ordenen sols en carpetes',
    items: {
      files: ['Un petit CDE', 'Afegeix fitxers i s’ordenen sols en carpetes per tipus, disciplina i estat, amb totes les versions guardades. Avui, al teu navegador.'],
      scenes: ['Escenes 3D des dels teus fitxers', 'Combina models IFC i núvols de punts amb capes WFS, 3D Tiles, terreny i actius en directe en una escena.'],
      workflows: ['Fluxos de treball i plantilles de client', 'Passos per a cada lliurament i plantilles per client, perquè cada projecte comenci amb les seves regles.'],
      tender: ['Registre de compliment de licitació i EIR', 'Cada requisit de la licitació o l’EIR, amb el seu estat i l’evidència que el compleix.'],
      certs: ['Certificats amb la teva marca', 'El teu logo als certificats que descarregues ja és gratuït. Els teus colors i el nom de la teva empresa · aviat.'],
      opencde: ['OpenCDE', 'Connecta amb un altre CDE que parli OpenCDE i porta o envia les seves incidències BCF i documents (en proves).'],
      search: ['Cerca', 'Troba qualsevol projecte, fitxer, secció o acció des d’un sol cercador.'],
      gate: ['Control de qualitat', 'Comprova cada fitxer amb el teu estàndard abans d’acceptar-lo. Avui, al teu navegador.'],
      roles: ['Rols i accés de l’equip', 'Convida persones amb un rol, perquè cadascuna vegi i faci el que la seva feina necessita · aviat.'],
      pages: ['Pàgines de client amb la teva marca', 'Dissenya una pàgina per a cada client amb el teu logo i colors. Publicar-la amb un enllaç · aviat.'],
    },
  },
  zh: {
    h2: '我们正在为付费工作区开发的功能',
    sub: '目前是预览版：你的操作都留在自己的浏览器中，尚未与团队共享。2027 年 1 月开始收费，届时我们会写信通知候补名单。',
    clip: '小型 CDE：文件自动归入文件夹',
    items: {
      files: ['小型 CDE', '添加文件后按类型、专业和状态自动归入文件夹，并保留每个版本。目前保存在你的浏览器中。'],
      scenes: ['用你的文件搭建 3D 场景', '在一个场景中组合 IFC 模型、点云、WFS 图层、3D Tiles、地形和实时资产。'],
      workflows: ['工作流和客户模板', '每次交付都有步骤，每个客户都有模板，让每个项目从客户的规则开始。'],
      tender: ['招标与 EIR 合规登记', '招标文件或 EIR 中的每项要求，连同其状态和满足它的证据。'],
      certs: ['带你品牌的证书', '在你下载的证书上使用你的标志已经免费。你的配色和公司名称 · 即将推出。'],
      opencde: ['OpenCDE', '连接到支持 OpenCDE 的其他 CDE，获取或发送其 BCF 问题和文档（测试中）。'],
      search: ['搜索', '在一个搜索框中找到任何项目、文件、页面或操作。'],
      gate: ['质量关卡', '接收前按你的内部标准检查每个文件。目前在你的浏览器中运行。'],
      roles: ['角色与团队权限', '按角色邀请成员，每个人看到和操作其工作所需的内容 · 即将推出。'],
      pages: ['带你品牌的客户页面', '用你的标志和配色为每个客户设计一个页面。通过链接发布 · 即将推出。'],
    },
  },
  ja: {
    h2: '有料ワークスペースで準備していること',
    sub: '現在はプレビューです。作業内容はお使いのブラウザに残り、チームとはまだ共有されません。課金は 2027 年 1 月から。その際にウェイティングリストの方へご連絡します。',
    clip: '小さな CDE：ファイルが自動でフォルダに整理されます',
    items: {
      files: ['小さな CDE', 'ファイルを追加すると種類・分野・ステータスごとに自動でフォルダへ整理され、すべての版が残ります。現在はお使いのブラウザ内に保存されます。'],
      scenes: ['ファイルから 3D シーン', 'IFC モデルと点群を、WFS レイヤー、3D Tiles、地形、ライブアセットと一つのシーンに組み合わせます。'],
      workflows: ['ワークフローと顧客テンプレート', '納品ごとの手順と顧客ごとのテンプレートで、各プロジェクトを顧客のルールから始められます。'],
      tender: ['入札・EIR 適合レジスター', '入札書類や EIR の要求事項ごとに、ステータスと満たす根拠を記録します。'],
      certs: ['自社ブランドの証明書', 'ダウンロードする証明書へのロゴ表示はすでに無料です。ブランドカラーと会社名 · 近日公開。'],
      opencde: ['OpenCDE', 'OpenCDE に対応した他の CDE に接続し、BCF の課題とドキュメントを取り込み・送信します（テスト中）。'],
      search: ['検索', 'プロジェクト、ファイル、画面、操作を一つの検索ボックスから探せます。'],
      gate: ['品質ゲート', '受け入れる前に、各ファイルを社内標準でチェックします。現在はお使いのブラウザ内で動きます。'],
      roles: ['ロールとチームのアクセス', 'ロールを付けて招待し、各メンバーは仕事に必要なものを見て操作します · 近日公開。'],
      pages: ['自社ブランドの顧客ページ', '顧客ごとに、ロゴとブランドカラー入りのページをデザインできます。リンクでの公開 · 近日公開。'],
    },
  },
  th: {
    h2: 'สิ่งที่เรากำลังสร้างในพื้นที่ทำงานแบบชำระเงิน',
    sub: 'วันนี้ยังเป็นรุ่นตัวอย่าง: สิ่งที่คุณทำจะอยู่ในเบราว์เซอร์ของคุณและยังไม่แชร์กับทีม เริ่มเรียกเก็บเงินในเดือนมกราคม 2027 และผู้ที่อยู่ในรายชื่อรอจะได้รับอีเมลจากเราเมื่อถึงเวลานั้น',
    clip: 'CDE ขนาดเล็ก: ไฟล์จัดเข้าโฟลเดอร์ให้เอง',
    items: {
      files: ['CDE ขนาดเล็ก', 'เพิ่มไฟล์แล้วระบบจัดเข้าโฟลเดอร์ตามประเภท สาขา และสถานะให้เอง พร้อมเก็บทุกเวอร์ชัน วันนี้เก็บไว้ในเบราว์เซอร์ของคุณ'],
      scenes: ['ฉาก 3D จากไฟล์ของคุณ', 'รวมโมเดล IFC และพอยต์คลาวด์กับเลเยอร์ WFS, 3D Tiles, ภูมิประเทศ และสินทรัพย์แบบเรียลไทม์ไว้ในฉากเดียว'],
      workflows: ['เวิร์กโฟลว์และเทมเพลตลูกค้า', 'ขั้นตอนสำหรับการส่งมอบแต่ละครั้ง และเทมเพลตต่อลูกค้า ให้ทุกโครงการเริ่มด้วยกฎของลูกค้า'],
      tender: ['ทะเบียนความสอดคล้องกับเอกสารประกวดราคาและ EIR', 'ทุกข้อกำหนดจากเอกสารประกวดราคาหรือ EIR พร้อมสถานะและหลักฐานที่ตอบข้อกำหนดนั้น'],
      certs: ['ใบรับรองที่มีแบรนด์ของคุณ', 'ใส่โลโก้ของคุณบนใบรับรองที่ดาวน์โหลดได้ฟรีแล้ว สีและชื่อบริษัทของคุณ · เร็ว ๆ นี้'],
      opencde: ['OpenCDE', 'เชื่อมต่อกับ CDE อื่นที่รองรับ OpenCDE เพื่อรับหรือส่งประเด็น BCF และเอกสาร (กำลังทดสอบ)'],
      search: ['การค้นหา', 'ค้นหาโครงการ ไฟล์ หน้า หรือคำสั่งใดก็ได้จากช่องค้นหาช่องเดียว'],
      gate: ['ด่านคุณภาพ', 'ตรวจแต่ละไฟล์ตามมาตรฐานของคุณก่อนรับ วันนี้ทำงานในเบราว์เซอร์ของคุณ'],
      roles: ['บทบาทและสิทธิ์ของทีม', 'เชิญคนพร้อมบทบาท ให้แต่ละคนเห็นและทำสิ่งที่งานของเขาต้องใช้ · เร็ว ๆ นี้'],
      pages: ['หน้าลูกค้าที่มีแบรนด์ของคุณ', 'ออกแบบหน้าสำหรับลูกค้าแต่ละรายด้วยโลโก้และสีของคุณ การเผยแพร่ผ่านลิงก์ · เร็ว ๆ นี้'],
    },
  },
}, 'workspace')
