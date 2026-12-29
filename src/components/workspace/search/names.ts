// What the places of the workspace are called in the ten languages: whoever
// learnt a word in another language finds the place with it. Only the search
// reads it, and nobody sees it.

import type { SectionId } from '../registry'

const NAMES: ReadonlyArray<readonly [SectionId, string]> = [
  ['overview', 'today hoy avui aujourd’hui heute oggi hoje 今日 今天 วันนี้'],
  ['projects', 'projects proyectos projectes projets projekte progetti projetos プロジェクト 项目 โครงการ'],
  ['work', 'work tasks trabajo tareas feina tasques travail tâches arbeit aufgaben lavoro attività trabalho tarefas 仕事 タスク 工作 任务 งาน'],
  ['rules', 'rules reglas regles règles regeln regole regras ルール 规则 กฎ'],
  ['team', 'team equipo equip équipe mannschaft squadra equipa equipe チーム 团队 ทีม'],
  ['tools', 'tools herramientas eines outils werkzeuge strumenti ferramentas ツール 工具 เครื่องมือ'],
  ['settings', 'settings ajustes configuració réglages einstellungen impostazioni definições 設定 设置 การตั้งค่า'],
  ['files', 'files archivos fitxers fichiers dateien file ficheiros ファイル 文件 ไฟล์'],
  ['support', 'help ayuda ajuda aide hilfe aiuto ヘルプ 帮助 ช่วยเหลือ'],
]
export const NAMES_OF: ReadonlyMap<SectionId, string[]> = new Map(NAMES.map(([id, l]) => [id, l.split(' ')]))
