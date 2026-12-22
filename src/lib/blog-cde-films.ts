// The CDE explainers as blog blocks: how the paid workspace works, in chapters,
// with music. Recorded by `npm run video -- --set cde` (scripts/video/cde.ts),
// scored by scripts/video/cde-music.mjs. The page plays its own language and
// fetches nothing until the reader presses play.

import type { ContentBlock } from './blog-posts'

export type CdeFilmId = 'cde-how-it-works' | 'cde-supplier-reception' | 'cde-client-updates'
export const CDE_FILM_IDS: readonly CdeFilmId[] = ['cde-how-it-works', 'cde-supplier-reception', 'cde-client-updates']
const LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'] as const

/** [title, what the reader sees] per film and language. */
const COPY: Record<string, Record<CdeFilmId, readonly [string, string]>> = {
  en: {
    'cde-how-it-works': ['How the CDE works, from upload to client', 'A ZIP becomes an ordered project with ISO 19650 names, nothing is published below your minimum score, tasks sit next to their file, and the client gets one page with your brand.'],
    'cde-supplier-reception': ['Supplier models that arrive already checked', 'Suppliers upload through a link without an account and see your requirements; a wrong name is caught before it reaches you, and each delivery is decided next to the one before.'],
    'cde-client-updates': ['Keep your client up to date without writing reports', 'Each project keeps its score over time, the client page shows the model first, and the weekly update is written from real data for you to approve.'],
  },
  es: {
    'cde-how-it-works': ['Cómo funciona el CDE, de la subida al cliente', 'Un ZIP se convierte en un proyecto ordenado con nombres ISO 19650, nada se publica por debajo de tu nota mínima, las tareas van junto a su archivo y el cliente recibe una página con tu marca.'],
    'cde-supplier-reception': ['Modelos de proveedores que llegan ya comprobados', 'Los proveedores suben por un enlace sin cuenta y ven tus requisitos; un nombre mal puesto se detecta antes de llegarte y cada entrega se decide junto a la anterior.'],
    'cde-client-updates': ['Tu cliente al día sin escribir informes', 'Cada proyecto guarda su nota en el tiempo, la página del cliente muestra primero el modelo y la novedad semanal se escribe con datos reales para que tú la apruebes.'],
  },
  de: {
    'cde-how-it-works': ['So funktioniert die CDE, vom Upload bis zum Kunden', 'Aus einem ZIP wird ein geordnetes Projekt mit ISO-19650-Namen, nichts wird unter Ihrem Mindestscore veröffentlicht, Aufgaben stehen bei ihrer Datei, und der Kunde bekommt eine Seite mit Ihrer Marke.'],
    'cde-supplier-reception': ['Modelle von Zulieferern, schon geprüft', 'Zulieferer laden ohne Konto über einen Link hoch und sehen Ihre Anforderungen; ein falscher Name wird erkannt, bevor er ankommt, und jede Lieferung wird neben der vorigen entschieden.'],
    'cde-client-updates': ['Ihr Kunde auf dem Laufenden, ohne Berichte zu schreiben', 'Jedes Projekt behält seinen Score im Zeitverlauf, die Kundenseite zeigt zuerst das Modell, und das Wochen-Update entsteht aus echten Daten zur Freigabe.'],
  },
  fr: {
    'cde-how-it-works': ['Comment fonctionne le CDE, du dépôt au client', 'Un ZIP devient un projet rangé avec des noms ISO 19650, rien n’est publié sous votre note minimale, les tâches sont à côté de leur fichier et le client reçoit une page à vos couleurs.'],
    'cde-supplier-reception': ['Des maquettes de sous-traitants déjà contrôlées', 'Les sous-traitants déposent par un lien sans compte et voient vos exigences ; un nom erroné est repéré avant de vous arriver et chaque livraison se décide à côté de la précédente.'],
    'cde-client-updates': ['Votre client informé sans rédiger de rapports', 'Chaque projet garde sa note dans le temps, la page client montre d’abord la maquette et la nouvelle hebdomadaire s’écrit à partir de données réelles, à valider par vous.'],
  },
  pt: {
    'cde-how-it-works': ['Como funciona o CDE, do envio ao cliente', 'Um ZIP vira um projeto organizado com nomes ISO 19650, nada é publicado abaixo da sua nota mínima, as tarefas ficam junto ao arquivo e o cliente recebe uma página com a sua marca.'],
    'cde-supplier-reception': ['Modelos de fornecedores que chegam já verificados', 'Os fornecedores enviam por um link sem conta e veem os seus requisitos; um nome errado é detectado antes de chegar e cada entrega é decidida ao lado da anterior.'],
    'cde-client-updates': ['O seu cliente em dia sem escrever relatórios', 'Cada projeto guarda a sua nota ao longo do tempo, a página do cliente mostra primeiro o modelo e a novidade semanal é escrita com dados reais para você aprovar.'],
  },
  it: {
    'cde-how-it-works': ['Come funziona il CDE, dal caricamento al cliente', 'Uno ZIP diventa un progetto ordinato con nomi ISO 19650, niente si pubblica sotto il tuo punteggio minimo, le attività stanno accanto al file e il cliente riceve una pagina con il tuo marchio.'],
    'cde-supplier-reception': ['Modelli dei fornitori che arrivano già controllati', 'I fornitori caricano da un link senza account e vedono i tuoi requisiti; un nome sbagliato viene trovato prima che ti arrivi e ogni consegna si decide accanto alla precedente.'],
    'cde-client-updates': ['Il tuo cliente aggiornato senza scrivere report', 'Ogni progetto conserva il punteggio nel tempo, la pagina cliente mostra prima il modello e l’aggiornamento settimanale si scrive da dati reali, da approvare.'],
  },
  ca: {
    'cde-how-it-works': ['Com funciona el CDE, de la pujada al client', 'Un ZIP es converteix en un projecte ordenat amb noms ISO 19650, res no es publica per sota de la teva nota mínima, les tasques van al costat del fitxer i el client rep una pàgina amb la teva marca.'],
    'cde-supplier-reception': ['Models de proveïdors que arriben ja comprovats', 'Els proveïdors pugen per un enllaç sense compte i veuen els teus requisits; un nom mal posat es detecta abans d’arribar-te i cada lliurament es decideix al costat de l’anterior.'],
    'cde-client-updates': ['El teu client al dia sense escriure informes', 'Cada projecte guarda la seva nota en el temps, la pàgina del client mostra primer el model i la novetat setmanal s’escriu amb dades reals perquè tu l’aprovis.'],
  },
  zh: {
    'cde-how-it-works': ['CDE 如何运作：从上传到交付客户', '一个 ZIP 变成按 ISO 19650 命名、井井有条的项目；低于最低分的模型不会发布；任务挂在对应文件旁；客户得到一个带你品牌的页面。'],
    'cde-supplier-reception': ['供应商模型送达时已经检查过', '供应商无需账号，通过链接上传并看到你的要求；命名错误在送达前就被发现，每次交付都与上一次并排决定。'],
    'cde-client-updates': ['不写报告，也让客户随时了解进展', '每个项目保留评分随时间的变化，客户页面先展示模型，每周动态基于真实数据生成，由你审批。'],
  },
  ja: {
    'cde-how-it-works': ['CDE のしくみ：アップロードから施主への共有まで', 'ZIP が ISO 19650 の名前で整理されたプロジェクトになり、最低点を下回るものは公開されず、タスクはファイルのそばに置かれ、施主にはあなたのブランドのページが届きます。'],
    'cde-supplier-reception': ['協力会社のモデルがチェック済みで届く', '協力会社はアカウントなしでリンクからアップロードし、要件を確認できます。名前の誤りは届く前に見つかり、納品ごとに前回と並べて判断します。'],
    'cde-client-updates': ['報告書を書かずに施主へ進捗を伝える', 'プロジェクトごとにスコアの推移が残り、施主ページはまずモデルを見せ、週次の近況は実データから作られ、あなたが承認します。'],
  },
  th: {
    'cde-how-it-works': ['CDE ทำงานอย่างไร ตั้งแต่อัปโหลดจนถึงลูกค้า', 'ไฟล์ ZIP กลายเป็นโครงการที่จัดเรียบร้อยด้วยชื่อ ISO 19650 ไม่มีอะไรเผยแพร่ถ้าคะแนนต่ำกว่าขั้นต่ำ งานอยู่ข้างไฟล์ของมัน และลูกค้าได้หน้าเดียวพร้อมแบรนด์ของคุณ'],
    'cde-supplier-reception': ['โมเดลจากผู้รับเหมาช่วงที่มาถึงแบบตรวจแล้ว', 'ผู้รับเหมาช่วงอัปโหลดผ่านลิงก์โดยไม่ต้องมีบัญชีและเห็นข้อกำหนดของคุณ ชื่อไฟล์ผิดถูกจับได้ก่อนถึงมือคุณ และงานส่งแต่ละครั้งตัดสินคู่กับครั้งก่อน'],
    'cde-client-updates': ['ให้ลูกค้ารู้ความคืบหน้าโดยไม่ต้องเขียนรายงาน', 'ทุกโครงการเก็บคะแนนตามเวลา หน้าลูกค้าแสดงโมเดลก่อน และอัปเดตประจำสัปดาห์เขียนจากข้อมูลจริงให้คุณอนุมัติ'],
  },
}

export const isCdeFilm = (id: string): id is CdeFilmId => (CDE_FILM_IDS as readonly string[]).includes(id)

export function cdeFilm(id: CdeFilmId, lang: string): ContentBlock {
  const [title, line] = (COPY[lang] ?? COPY.en)[id]
  return { type: 'video', src: `media/launch/en/${id}.mp4`, poster: `media/launch/en/${id}.jpg`, title, description: line, caption: line, width: 1920, height: 1080, localized: LANGS, preload: 'none' }
}
