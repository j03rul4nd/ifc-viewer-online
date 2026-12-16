// ─── Home page: the workspace section ────────────────────────────────────────
// The paid workspace (early access, billing from January 2027) in one section:
// the launch film plus one card per area, each with its launch clip and a link
// to the landing that explains it. React (HomeStory.tsx WorkspaceSection) and
// the static first paint (scripts/seo/home-story-html.ts) both read this file.
//
// Clips come from scripts/video (public/media/launch/manifest.json). A page
// plays the clip recorded in its own language, else the English one. Nothing
// loads until the reader presses play: the card shows a lazy poster image and
// swaps in a <video preload="none"> on click, so the hero stays the LCP.

import manifest from '../../../public/media/launch/manifest.json'
import type { HomeLang } from './home-copy'

export type WorkspaceArea = 'cde' | 'gate' | 'workflows' | 'tender' | 'brand' | 'more'
export const WORKSPACE_AREAS: WorkspaceArea[] = ['cde', 'gate', 'workflows', 'tender', 'brand', 'more']

/** Launch clip id per area (scripts/video clip ids). `more` has none. */
export const AREA_CLIP: Record<WorkspaceArea, string | null> = {
  cde: 'files', gate: 'gate', workflows: 'workflow', tender: 'tender', brand: 'brand', more: null,
}

/** Landing per area. Same paths as scripts/seo/core-landings/pages.ts SLUGS (pinned by a test). */
export const AREA_LANDING: Partial<Record<WorkspaceArea, Record<HomeLang, string>>> = {
  cde: { en: 'lightweight-cde-bim-studio', es: 'es/cde-ligero-estudio-bim', de: 'de/schlanke-cde-bim-buero', fr: 'fr/cde-leger-bureau-bim', pt: 'pt/cde-leve-gabinete-bim', it: 'it/cde-leggero-studio-bim', ca: 'ca/cde-lleuger-estudi-bim', zh: 'zh/lightweight-cde-bim-studio', ja: 'ja/lightweight-cde-bim-studio', th: 'th/lightweight-cde-bim-studio' },
  workflows: { en: 'bim-client-workflows-templates', es: 'es/flujos-plantillas-cliente-bim', de: 'de/bim-workflows-kundenvorlagen', fr: 'fr/workflows-modeles-client-bim', pt: 'pt/fluxos-modelos-cliente-bim', it: 'it/flussi-modelli-cliente-bim', ca: 'ca/fluxos-plantilles-client-bim', zh: 'zh/bim-client-workflows-templates', ja: 'ja/bim-client-workflows-templates', th: 'th/bim-client-workflows-templates' },
  tender: { en: 'tender-requirements-register', es: 'es/registro-requisitos-licitacion', de: 'de/anforderungsregister-ausschreibung', fr: 'fr/registre-exigences-appel-offres', pt: 'pt/registo-requisitos-concurso', it: 'it/registro-requisiti-gara', ca: 'ca/registre-requisits-licitacio', zh: 'zh/tender-requirements-register', ja: 'ja/tender-requirements-register', th: 'th/tender-requirements-register' },
}
// The gate, client pages, scenes and OpenCDE have no landing of their own yet:
// their cards point at the CDE page, which describes the whole workspace.
const FALLBACK_LANDING: WorkspaceArea = 'cde'

export function areaHref(area: WorkspaceArea, l: HomeLang): string {
  return `/${(AREA_LANDING[area] ?? AREA_LANDING[FALLBACK_LANDING]!)[l]}/`
}

interface ClipEntry { id: string; lang: string; orientation: string; width: number; height: number; duration: number; src: string; poster: string }
const CLIPS = (manifest as { videos: ClipEntry[] }).videos

export interface Clip { src: string; poster: string; width: number; height: number; duration: number; lang: string }

/** The horizontal clip in the page's language when recorded, else English. */
export function clipFor(id: string, l: HomeLang): Clip | null {
  const pick = (lang: string) => CLIPS.find((v) => v.id === id && v.lang === lang && v.orientation === 'horizontal')
  const v = pick(l) ?? pick('en')
  return v ? { src: v.src, poster: v.poster, width: v.width, height: v.height, duration: v.duration, lang: v.lang } : null
}

interface Item { title: string; body: string }

export interface WorkspaceCopy {
  label: string
  title: string
  body: string
  /** Button on the film poster. `{s}` = length in seconds. */
  film: string
  /** Play button text on each card. */
  play: string
  /** Under a clip that is not in the page's language. */
  inEnglish: string
  more: string
  items: Record<WorkspaceArea, Item>
}

export const WORKSPACE_COPY: Record<HomeLang, WorkspaceCopy> = {
  en: {
    label: 'The workspace, in early access',
    title: 'When the same project comes back every week',
    body: 'The viewer stays free, with no account. The workspace is for studios that check, share and hand over the same project, revision after revision. It is in early access, and billing opens in January 2027.',
    film: 'Watch the workspace tour ({s} s)',
    play: 'Play the clip',
    inEnglish: 'Clip in English',
    more: 'Read more',
    items: {
      cde: { title: 'Files, a small CDE', body: 'Drop a ZIP and it unpacks into folders. Pin, assign with a note and preview a file without downloading it.' },
      gate: { title: 'A quality gate on every upload', body: 'Each new version is checked and scored. Below your minimum, it waits for a reviewer, and every decision goes to the audit log.' },
      workflows: { title: 'Client workflows', body: 'Add the client’s IDS or Excel list and get requirements, a gate, a checklist and steps you can reuse on the next project.' },
      tender: { title: 'Tender register', body: 'Each tender clause with its source and status, the evidence from the checked model, and a compliance matrix to export.' },
      brand: { title: 'Client pages and your brand', body: 'Set your logo and colour once. Reports, the matrix, BCF files and the page you share with the client carry them.' },
      more: { title: 'Scenes and OpenCDE', body: 'Build a scene on a map with relief from the geodata files in Files, and connect to another CDE through the OpenCDE APIs.' },
    },
  },
  es: {
    label: 'El espacio de trabajo, en acceso anticipado',
    title: 'Cuando el mismo proyecto vuelve cada semana',
    body: 'El visor sigue gratis y sin cuenta. El espacio de trabajo es para estudios que revisan, comparten y entregan el mismo proyecto, revisión tras revisión. Está en acceso anticipado y el cobro empieza en enero de 2027.',
    film: 'Ver el recorrido del espacio de trabajo ({s} s)',
    play: 'Ver el vídeo',
    inEnglish: 'Vídeo en inglés',
    more: 'Más información',
    items: {
      cde: { title: 'Archivos, un CDE pequeño', body: 'Suelta un ZIP y se descomprime en carpetas. Fija, asigna con una nota y previsualiza un archivo sin descargarlo.' },
      gate: { title: 'Un control de calidad en cada subida', body: 'Cada versión nueva se comprueba y puntúa. Si no llega a tu mínimo, espera a un revisor, y cada decisión queda en el registro de auditoría.' },
      workflows: { title: 'Flujos por cliente', body: 'Añade el IDS o el Excel del cliente y obtén requisitos, un control, una lista de comprobación y pasos que reutilizas en el siguiente proyecto.' },
      tender: { title: 'Registro de licitación', body: 'Cada cláusula del pliego con su origen y su estado, la evidencia del modelo comprobado y una matriz de cumplimiento para exportar.' },
      brand: { title: 'Páginas de cliente y tu marca', body: 'Pon tu logo y tu color una vez. Los informes, la matriz, los BCF y la página que compartes con el cliente los llevan.' },
      more: { title: 'Escenas y OpenCDE', body: 'Crea una escena sobre un mapa con relieve a partir de los archivos geoespaciales de Archivos, y conecta con otro CDE mediante las API OpenCDE.' },
    },
  },
  ca: {
    label: 'L’espai de treball, en accés anticipat',
    title: 'Quan el mateix projecte torna cada setmana',
    body: 'El visor continua gratuït i sense compte. L’espai de treball és per a estudis que revisen, comparteixen i lliuren el mateix projecte, revisió rere revisió. És en accés anticipat i el cobrament comença el gener del 2027.',
    film: 'Mira el recorregut de l’espai de treball ({s} s)',
    play: 'Mira el vídeo',
    inEnglish: 'Vídeo en anglès',
    more: 'Més informació',
    items: {
      cde: { title: 'Fitxers, un CDE petit', body: 'Deixa anar un ZIP i es descomprimeix en carpetes. Fixa, assigna amb una nota i previsualitza un fitxer sense baixar-lo.' },
      gate: { title: 'Un control de qualitat a cada pujada', body: 'Cada versió nova es comprova i puntua. Si no arriba al teu mínim, espera un revisor, i cada decisió queda al registre d’auditoria.' },
      workflows: { title: 'Fluxos per client', body: 'Afegeix l’IDS o l’Excel del client i obtén requisits, un control, una llista de comprovació i passos que reutilitzes al projecte següent.' },
      tender: { title: 'Registre de licitació', body: 'Cada clàusula del plec amb el seu origen i estat, l’evidència del model comprovat i una matriu de compliment per exportar.' },
      brand: { title: 'Pàgines de client i la teva marca', body: 'Posa el teu logo i el teu color un cop. Els informes, la matriu, els BCF i la pàgina que comparteixes amb el client els porten.' },
      more: { title: 'Escenes i OpenCDE', body: 'Crea una escena sobre un mapa amb relleu a partir dels fitxers geoespacials de Fitxers, i connecta amb un altre CDE amb les API OpenCDE.' },
    },
  },
  de: {
    label: 'Der Arbeitsbereich, im Early Access',
    title: 'Wenn dasselbe Projekt jede Woche wiederkommt',
    body: 'Der Viewer bleibt kostenlos und ohne Konto. Der Arbeitsbereich ist für Büros, die dasselbe Projekt Revision für Revision prüfen, teilen und übergeben. Er ist im Early Access, abgerechnet wird ab Januar 2027.',
    film: 'Rundgang durch den Arbeitsbereich ansehen ({s} s)',
    play: 'Clip abspielen',
    inEnglish: 'Clip auf Englisch',
    more: 'Mehr dazu',
    items: {
      cde: { title: 'Dateien, eine kleine CDE', body: 'ZIP ablegen, es entpackt sich in Ordner. Anheften, mit Notiz zuweisen und Dateien ansehen, ohne sie herunterzuladen.' },
      gate: { title: 'Ein Quality Gate bei jedem Upload', body: 'Jede neue Version wird geprüft und bewertet. Unter Ihrem Minimum wartet sie auf eine Freigabe, und jede Entscheidung steht im Audit-Log.' },
      workflows: { title: 'Kunden-Workflows', body: 'IDS oder Excel-Liste des Kunden hinzufügen und Anforderungen, Gate, Checkliste und Schritte erhalten, die Sie im nächsten Projekt wiederverwenden.' },
      tender: { title: 'Ausschreibungsregister', body: 'Jede Klausel der Ausschreibung mit Quelle und Status, der Nachweis aus dem geprüften Modell und eine Compliance-Matrix zum Export.' },
      brand: { title: 'Kundenseiten und Ihre Marke', body: 'Logo und Farbe einmal festlegen. Berichte, Matrix, BCF-Dateien und die Seite, die Sie mit dem Kunden teilen, tragen sie.' },
      more: { title: 'Szenen und OpenCDE', body: 'Aus den Geodaten in Dateien eine Szene auf einer Karte mit Relief bauen und über die OpenCDE-APIs eine andere CDE anbinden.' },
    },
  },
  fr: {
    label: 'L’espace de travail, en accès anticipé',
    title: 'Quand le même projet revient chaque semaine',
    body: 'La visionneuse reste gratuite et sans compte. L’espace de travail s’adresse aux bureaux qui vérifient, partagent et livrent le même projet, révision après révision. Il est en accès anticipé, la facturation ouvre en janvier 2027.',
    film: 'Voir la visite de l’espace de travail ({s} s)',
    play: 'Lire la vidéo',
    inEnglish: 'Vidéo en anglais',
    more: 'En savoir plus',
    items: {
      cde: { title: 'Fichiers, un petit CDE', body: 'Déposez un ZIP, il se décompresse en dossiers. Épinglez, assignez avec une note et prévisualisez un fichier sans le télécharger.' },
      gate: { title: 'Un contrôle qualité à chaque dépôt', body: 'Chaque nouvelle version est vérifiée et notée. Sous votre minimum, elle attend un valideur, et chaque décision va dans le journal d’audit.' },
      workflows: { title: 'Workflows par client', body: 'Ajoutez l’IDS ou la liste Excel du client et obtenez exigences, contrôle, liste de vérification et étapes réutilisables au projet suivant.' },
      tender: { title: 'Registre d’appel d’offres', body: 'Chaque clause avec sa source et son statut, la preuve issue du modèle vérifié et une matrice de conformité à exporter.' },
      brand: { title: 'Pages client et votre marque', body: 'Réglez logo et couleur une fois. Rapports, matrice, fichiers BCF et la page partagée avec le client les reprennent.' },
      more: { title: 'Scènes et OpenCDE', body: 'Construisez une scène sur une carte avec relief à partir des fichiers géographiques de Fichiers, et connectez un autre CDE via les API OpenCDE.' },
    },
  },
  it: {
    label: 'Lo spazio di lavoro, in accesso anticipato',
    title: 'Quando lo stesso progetto torna ogni settimana',
    body: 'Il visualizzatore resta gratuito e senza account. Lo spazio di lavoro è per gli studi che controllano, condividono e consegnano lo stesso progetto, revisione dopo revisione. È in accesso anticipato e la fatturazione parte a gennaio 2027.',
    film: 'Guarda il tour dello spazio di lavoro ({s} s)',
    play: 'Guarda il video',
    inEnglish: 'Video in inglese',
    more: 'Scopri di più',
    items: {
      cde: { title: 'File, un piccolo CDE', body: 'Trascina uno ZIP e si estrae in cartelle. Fissa, assegna con una nota e visualizza un file senza scaricarlo.' },
      gate: { title: 'Un controllo qualità a ogni caricamento', body: 'Ogni nuova versione viene controllata e valutata. Sotto il tuo minimo aspetta un revisore, e ogni decisione finisce nel registro di audit.' },
      workflows: { title: 'Flussi per cliente', body: 'Aggiungi l’IDS o l’Excel del cliente e ottieni requisiti, un controllo, una checklist e passi da riusare nel progetto successivo.' },
      tender: { title: 'Registro di gara', body: 'Ogni clausola del bando con fonte e stato, l’evidenza dal modello controllato e una matrice di conformità da esportare.' },
      brand: { title: 'Pagine cliente e il tuo marchio', body: 'Imposta logo e colore una volta. Report, matrice, file BCF e la pagina condivisa con il cliente li riportano.' },
      more: { title: 'Scene e OpenCDE', body: 'Crea una scena su una mappa con rilievo dai file geografici in File, e collega un altro CDE con le API OpenCDE.' },
    },
  },
  pt: {
    label: 'O espaço de trabalho, em acesso antecipado',
    title: 'Quando o mesmo projeto volta todas as semanas',
    body: 'O visualizador continua grátis e sem conta. O espaço de trabalho é para gabinetes que verificam, partilham e entregam o mesmo projeto, revisão após revisão. Está em acesso antecipado e a faturação abre em janeiro de 2027.',
    film: 'Ver a visita ao espaço de trabalho ({s} s)',
    play: 'Ver o vídeo',
    inEnglish: 'Vídeo em inglês',
    more: 'Saber mais',
    items: {
      cde: { title: 'Ficheiros, um CDE pequeno', body: 'Largue um ZIP e ele descompacta-se em pastas. Fixe, atribua com uma nota e pré-visualize um ficheiro sem o descarregar.' },
      gate: { title: 'Um controlo de qualidade em cada envio', body: 'Cada nova versão é verificada e pontuada. Abaixo do seu mínimo, espera por um revisor, e cada decisão fica no registo de auditoria.' },
      workflows: { title: 'Fluxos por cliente', body: 'Adicione o IDS ou o Excel do cliente e obtenha requisitos, um controlo, uma checklist e passos para reutilizar no projeto seguinte.' },
      tender: { title: 'Registo de concurso', body: 'Cada cláusula do caderno de encargos com origem e estado, a evidência do modelo verificado e uma matriz de conformidade para exportar.' },
      brand: { title: 'Páginas de cliente e a sua marca', body: 'Defina o logótipo e a cor uma vez. Relatórios, matriz, ficheiros BCF e a página partilhada com o cliente usam-nos.' },
      more: { title: 'Cenas e OpenCDE', body: 'Crie uma cena num mapa com relevo a partir dos ficheiros geográficos em Ficheiros, e ligue outro CDE pelas API OpenCDE.' },
    },
  },
  ja: {
    label: 'ワークスペース(アーリーアクセス)',
    title: '同じプロジェクトが毎週戻ってくるなら',
    body: 'ビューアーはこれまでどおり無料、アカウントも不要です。ワークスペースは、同じプロジェクトを改訂ごとにチェック、共有、納品する事務所のためのものです。現在アーリーアクセス中で、課金は2027年1月に始まります。',
    film: 'ワークスペースの紹介を見る({s} 秒)',
    play: '動画を再生',
    inEnglish: '英語の動画',
    more: '詳しく見る',
    items: {
      cde: { title: 'ファイル: 小さな CDE', body: 'ZIP をドロップするとフォルダーに展開されます。ピン留め、メモ付きの割り当て、ダウンロードせずにプレビューできます。' },
      gate: { title: 'アップロードごとの品質ゲート', body: '新しい版はすべてチェックされ、スコアが付きます。基準を下回るとレビュー待ちになり、判断はすべて監査ログに残ります。' },
      workflows: { title: '顧客ごとのワークフロー', body: '顧客の IDS や Excel を追加すると、要件、ゲート、チェックリスト、手順ができ、次のプロジェクトで再利用できます。' },
      tender: { title: '入札要件の登録簿', body: '入札の各条項を出典と状態つきで管理し、チェック済みモデルの根拠を示し、適合マトリクスを書き出せます。' },
      brand: { title: '顧客ページと自社ブランド', body: 'ロゴと色を一度設定すれば、レポート、マトリクス、BCF、顧客と共有するページに反映されます。' },
      more: { title: 'シーンと OpenCDE', body: 'ファイル内の地理データから起伏のある地図上にシーンを作り、OpenCDE API で他の CDE と接続できます。' },
    },
  },
  zh: {
    label: '工作区(抢先体验)',
    title: '同一个项目每周都要再来一遍时',
    body: '查看器依旧免费,无需账户。工作区面向需要一版又一版地检查、共享和交付同一项目的设计事务所。目前处于抢先体验阶段,2027 年 1 月开始收费。',
    film: '观看工作区导览({s} 秒)',
    play: '播放视频',
    inEnglish: '英文视频',
    more: '了解更多',
    items: {
      cde: { title: '文件:一个小型 CDE', body: '拖入 ZIP 即自动解压为文件夹。可置顶、附备注分配,并在不下载的情况下预览文件。' },
      gate: { title: '每次上传都过质量关', body: '每个新版本都会被检查并打分。低于你的最低分时会等待审核人,每个决定都记入审计日志。' },
      workflows: { title: '按客户的工作流', body: '添加客户的 IDS 或 Excel 清单,即得到要求、质量关、检查清单和步骤,可在下一个项目中复用。' },
      tender: { title: '招标要求登记表', body: '每条招标条款都有来源和状态,附上已检查模型中的证据,并可导出符合性矩阵。' },
      brand: { title: '客户页面与你的品牌', body: '只需设置一次标志和颜色。报告、矩阵、BCF 文件以及与客户共享的页面都会使用它们。' },
      more: { title: '场景与 OpenCDE', body: '用“文件”中的地理数据在带地形的地图上搭建场景,并通过 OpenCDE API 连接其他 CDE。' },
    },
  },
  th: {
    label: 'พื้นที่ทำงาน ในช่วงทดลองใช้ก่อน',
    title: 'เมื่อโปรเจกต์เดิมกลับมาทุกสัปดาห์',
    body: 'ตัวดูยังฟรีและไม่ต้องมีบัญชี พื้นที่ทำงานมีไว้สำหรับสตูดิโอที่ตรวจ แชร์ และส่งมอบโปรเจกต์เดิมทีละรีวิชัน ตอนนี้อยู่ในช่วงทดลองใช้ก่อน และจะเริ่มเรียกเก็บเงินในเดือนมกราคม 2027',
    film: 'ดูทัวร์พื้นที่ทำงาน ({s} วินาที)',
    play: 'เล่นวิดีโอ',
    inEnglish: 'วิดีโอภาษาอังกฤษ',
    more: 'อ่านเพิ่มเติม',
    items: {
      cde: { title: 'ไฟล์ CDE ขนาดเล็ก', body: 'วาง ZIP แล้วระบบแตกไฟล์เป็นโฟลเดอร์ให้ ปักหมุด มอบหมายพร้อมโน้ต และดูตัวอย่างไฟล์โดยไม่ต้องดาวน์โหลด' },
      gate: { title: 'ด่านคุณภาพทุกครั้งที่อัปโหลด', body: 'ทุกเวอร์ชันใหม่ถูกตรวจและให้คะแนน ถ้าต่ำกว่าเกณฑ์จะรอผู้ตรวจอนุมัติ และทุกการตัดสินใจถูกบันทึกในบันทึกการตรวจสอบ' },
      workflows: { title: 'เวิร์กโฟลว์ตามลูกค้า', body: 'เพิ่ม IDS หรือรายการ Excel ของลูกค้า แล้วได้ข้อกำหนด ด่านคุณภาพ เช็กลิสต์ และขั้นตอนที่ใช้ซ้ำในโปรเจกต์ถัดไป' },
      tender: { title: 'ทะเบียนข้อกำหนดประมูล', body: 'ทุกข้อของเอกสารประมูลพร้อมแหล่งที่มาและสถานะ หลักฐานจากโมเดลที่ตรวจแล้ว และเมทริกซ์ความสอดคล้องสำหรับส่งออก' },
      brand: { title: 'หน้าสำหรับลูกค้าและแบรนด์ของคุณ', body: 'ตั้งโลโก้และสีครั้งเดียว รายงาน เมทริกซ์ ไฟล์ BCF และหน้าที่แชร์กับลูกค้าจะใช้ตามนั้น' },
      more: { title: 'ฉากและ OpenCDE', body: 'สร้างฉากบนแผนที่ที่มีภูมิประเทศจากไฟล์ข้อมูลภูมิศาสตร์ในไฟล์ และเชื่อมต่อ CDE อื่นผ่าน OpenCDE API' },
    },
  },
}

/** Film button text with its length filled in. */
export function filmLabel(l: HomeLang): string {
  const film = clipFor('launch', l)
  return WORKSPACE_COPY[l].film.replace('{s}', String(Math.round(film?.duration ?? 80)))
}
