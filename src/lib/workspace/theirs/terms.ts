// ─── Our twenty words ────────────────────────────────────────────────────────
// How this product calls its things in each language: one, several and gender; the
// first is the one shown. A word is only theirs where the English sentence means
// that thing: "problème" is both an issue and any problem.

export type Gender = 'm' | 'f' | 'n' | ''
/** `el`: a feminine that takes the article of the masculine (el acta). */
export type Noun = readonly [one: string, more: string, g: Gender, el?: 'el']
export interface Term { id: string; /** In English, one or several. */ key: RegExp; said: Record<string, readonly Noun[]> }

const t = (id: string, key: string, rows: string): Term => ({
  id, key: new RegExp(`\\b(${key})\\b`, 'gi'),
  said: Object.fromEntries(rows.trim().split('\n').map((l) => { const [lang, ...forms] = l.trim().split(/\s*:\s*|\s*;\s*/); return [lang, forms.map((f) => { const [one, more, g = '', el] = f.split('/'); return (el ? [one, more, g, el] : [one, more, g]) as unknown as Noun })] })),
})

export const TERMS: readonly Term[] = [
  t('issue', 'issues?|^problem$|add a problem|open problems?|problems? closed|problems it fixes|lists of problems|its problems could', `en:issue/issues
    es:incidencia/incidencias/f
    ca:incidència/incidències/f
    fr:problème/problèmes/m; point à traiter/points à traiter/m
    de:Issue/Issues/n; Problem/Probleme/n; Punkt/Punkte/m; Mangel/Mängel/m
    it:problema/problemi/m
    pt:ocorrência/ocorrências/f; problema/problemas/m
    ja:課題/課題; 指摘事項/指摘事項; 指摘/指摘
    zh:问题单/问题单; 待办问题/待办问题; 问题/问题
    th:ประเด็น/ประเด็น; ปัญหา/ปัญหา`),
  t('task', 'tasks?', `en:task/tasks
    es:tarea/tareas/f
    ca:tasca/tasques/f
    fr:tâche/tâches/f
    de:Aufgabe/Aufgaben/f; Vorgang/Vorgänge/m
    it:attività/attività/f
    pt:tarefa/tarefas/f
    ja:タスク/タスク; 作業/作業
    zh:任务/任务
    th:งาน/งาน`),
  t('project', 'projects?', `en:project/projects
    es:proyecto/proyectos/m
    ca:projecte/projectes/m
    fr:projet/projets/m
    de:Projekt/Projekte/n
    it:progetto/progetti/m
    pt:projeto/projetos/m
    ja:プロジェクト/プロジェクト
    zh:项目/项目
    th:โปรเจกต์/โปรเจกต์; โครงการ/โครงการ`),
  t('version', 'versions?', `en:version/versions
    es:versión/versiones/f
    ca:versió/versions/f
    fr:version/versions/f
    de:Version/Versionen/f
    it:versione/versioni/f
    pt:versão/versões/f
    ja:バージョン/バージョン; 版/版
    zh:版本/版本
    th:เวอร์ชัน/เวอร์ชัน; ฉบับ/ฉบับ`),
  t('delivery', '^accepted first time|delivery|deliveries', `en:delivery/deliveries
    es:entrega/entregas/f
    ca:lliurament/lliuraments/m; entrega/entregues/f
    fr:livraison/livraisons/f
    de:Lieferung/Lieferungen/f
    it:consegna/consegne/f
    pt:entrega/entregas/f
    ja:提出物/提出物; 納品/納品; 提出/提出
    zh:交付/交付
    th:การส่งมอบ/การส่งมอบ; การส่งงาน/การส่งงาน`),
  t('model', '^nothing is stopped by the house rules$|models?', `en:model/models
    es:modelo/modelos/m
    ca:model/models/m
    fr:maquette/maquettes/f; modèle/modèles/m
    de:Modell/Modelle/n
    it:modello/modelli/m
    pt:modelo/modelos/m
    ja:モデル/モデル
    zh:模型/模型
    th:โมเดล/โมเดล`),
  t('photo', 'photos?|pictures?', `en:photo/photos
    es:foto/fotos/f
    ca:foto/fotos/f
    fr:photo/photos/f
    de:Foto/Fotos/n
    it:foto/foto/f
    pt:foto/fotos/f
    ja:写真/写真
    zh:照片/照片
    th:ภาพถ่าย/ภาพถ่าย; รูปถ่าย/รูปถ่าย`),
  t('drawing', 'drawings?|plans?|sheets?', `en:drawing/drawings
    es:plano/planos/m
    ca:plànol/plànols/m
    fr:plan/plans/m
    de:Plan/Pläne/m; Zeichnung/Zeichnungen/f
    it:pianta/piante/f; planimetria/planimetrie/f; disegno/disegni/m
    pt:planta/plantas/f; desenho/desenhos/m
    ja:図面/図面
    zh:图纸/图纸
    th:แบบแปลน/แบบแปลน`),
  t('level', 'levels?|floors?|storeys?', `en:level/levels
    es:nivel/niveles/m; planta/plantas/f
    ca:nivell/nivells/m; planta/plantes/f
    fr:niveau/niveaux/m; étage/étages/m
    de:Ebene/Ebenen/f; Geschoss/Geschosse/n
    it:livello/livelli/m
    pt:nível/níveis/m; piso/pisos/m
    ja:階/階
    zh:楼层/楼层
    th:ชั้น/ชั้น`),
  t('element', 'elements?|pieces?', `en:element/elements
    es:elemento/elementos/m; pieza/piezas/f
    ca:element/elements/m; peça/peces/f
    fr:élément/éléments/m; pièce/pièces/f
    de:Bauteil/Bauteile/n; Element/Elemente/n
    it:elemento/elementi/m; pezzo/pezzi/m
    pt:elemento/elementos/m; peça/peças/f
    ja:部材/部材; 要素/要素
    zh:构件/构件
    th:ชิ้นส่วน/ชิ้นส่วน; องค์ประกอบ/องค์ประกอบ`),
  t('discipline', 'disciplines?', `en:discipline/disciplines
    es:disciplina/disciplinas/f
    ca:disciplina/disciplines/f
    fr:discipline/disciplines/f
    de:Gewerk/Gewerke/n; Fachbereich/Fachbereiche/m; Disziplin/Disziplinen/f
    it:disciplina/discipline/f
    pt:disciplina/disciplinas/f; especialidade/especialidades/f
    ja:分野/分野
    zh:专业/专业
    th:สาขางาน/สาขางาน; สาขา/สาขา`),
  t('clash', 'clash(?:es)?', `en:clash/clashes
    es:choque/choques/m; colisión/colisiones/f
    ca:xoc/xocs/m; col·lisió/col·lisions/f
    fr:conflit/conflits/m
    de:Kollision/Kollisionen/f
    it:interferenza/interferenze/f; conflitto/conflitti/m
    pt:conflito/conflitos/m; colisão/colisões/f
    ja:干渉/干渉
    zh:碰撞/碰撞
    th:การชนกัน/การชนกัน; จุดชน/จุดชน`),
  t('rule', 'rules?', `en:rule/rules
    es:regla/reglas/f
    ca:regla/regles/f
    fr:règle/règles/f
    de:Regel/Regeln/f
    it:regola/regole/f
    pt:regra/regras/f
    ja:ルール/ルール
    zh:规则/规则
    th:กฎ/กฎ`),
  t('visit', '(?:site )?visits?', `en:visit/visits
    es:visita/visitas/f
    ca:visita/visites/f
    fr:visite/visites/f
    de:Begehung/Begehungen/f; Besuch/Besuche/m
    it:sopralluogo/sopralluoghi/m; visita/visite/f
    pt:visita/visitas/f
    ja:現場訪問/現場訪問; 訪問/訪問
    zh:现场走访/现场走访; 走访/走访
    th:การเยี่ยมหน้างาน/การเยี่ยมหน้างาน`),
  t('minutes', '(?:the |of |your )?minutes(?! ago)', `en:minutes/minutes
    es:acta/actas/f/el
    ca:acta/actes/f
    fr:compte rendu/comptes rendus/m; compte-rendu/comptes-rendus/m
    de:Protokoll/Protokolle/n
    it:verbale/verbali/m
    pt:ata/atas/f
    ja:議事録/議事録
    zh:会议纪要/会议纪要
    th:รายงานการประชุม/รายงานการประชุม`),
  t('report', 'reports?', `en:report/reports
    es:informe/informes/m; parte/partes/m
    ca:informe/informes/m
    fr:rapport/rapports/m
    de:Bericht/Berichte/m
    it:rapporto/rapporti/m; report/report/m
    pt:relatório/relatórios/m
    ja:報告書/報告書; レポート/レポート
    zh:报告/报告
    th:รายงาน/รายงาน`),
  t('client', 'clients?|^what you need from them$', `en:client/clients
    es:cliente/clientes/m
    ca:client/clients/m
    fr:client/clients/m
    de:Kunde/Kunden/m; Auftraggeber/Auftraggeber/m
    it:cliente/clienti/m
    pt:cliente/clientes/m
    ja:発注者/発注者; クライアント/クライアント
    zh:客户/客户
    th:ลูกค้า/ลูกค้า`),
  t('option', 'options?', `en:option/options
    es:opción/opciones/f
    ca:opció/opcions/f
    fr:option/options/f
    de:Option/Optionen/f
    it:opzione/opzioni/f
    pt:opção/opções/f
    ja:案/案
    zh:方案/方案
    th:ทางเลือก/ทางเลือก`),
  t('document', 'documents?|papers?', `en:document/documents
    es:documento/documentos/m
    ca:document/documents/m
    fr:document/documents/m
    de:Dokument/Dokumente/n
    it:documento/documenti/m
    pt:documento/documentos/m
    ja:文書/文書; 書類/書類; ドキュメント/ドキュメント
    zh:文档/文档; 文件/文件
    th:เอกสาร/เอกสาร`),
  t('meeting', 'meetings?', `en:meeting/meetings
    es:reunión/reuniones/f
    ca:reunió/reunions/f
    fr:réunion/réunions/f
    de:Besprechung/Besprechungen/f
    it:riunione/riunioni/f
    pt:reunião/reuniões/f
    ja:会議/会議; ミーティング/ミーティング
    zh:会议/会议
    th:การประชุม/การประชุม`),
]
export const TERM_IDS: readonly string[] = TERMS.map((x) => x.id)
/** What they say: one, several and its gender where the language has one. */
export interface Word { one: string; more: string; g: Gender }
/** By term and by language. */
export type Words = Record<string, Record<string, Word>>
export const GENDERS: Record<string, readonly Gender[]> = { es: ['m', 'f'], ca: ['m', 'f'], fr: ['m', 'f'], it: ['m', 'f'], pt: ['m', 'f'], de: ['m', 'f', 'n'] }
/** Languages with one form for one and for several. */
export const ONE_FORM: ReadonlySet<string> = new Set(['ja', 'zh', 'th'])
