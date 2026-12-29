// The words of ours in a cover and at the end of a paper, in the language of the
// paper. en|es|ca|fr|de|it|pt|ja|zh|th. dress.test.ts looks at every row.

import { own } from '../workspace/theirs/words'

const LANGS = ['es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const SHEET = `
Project|Proyecto|Projecte|Projet|Projekt|Progetto|Projeto|プロジェクト|项目|โครงการ
Client|Cliente|Client|Client|Auftraggeber|Cliente|Cliente|発注者|客户|ลูกค้า
Version|Versión|Versió|Version|Version|Versione|Versão|バージョン|版本|เวอร์ชัน
Date|Fecha|Data|Date|Datum|Data|Data|日付|日期|วันที่
Prepared by|Hecho por|Fet per|Établi par|Erstellt von|Redatto da|Elaborado por|作成者|编制人|จัดทำโดย
Document|Documento|Document|Document|Dokument|Documento|Documento|文書|文件|เอกสาร
Conditions|Condiciones|Condicions|Conditions|Bedingungen|Condizioni|Condições|条件|条款|เงื่อนไข
Confidentiality|Confidencialidad|Confidencialitat|Confidentialité|Vertraulichkeit|Riservatezza|Confidencialidade|機密保持|保密|การรักษาความลับ
Legal notice|Aviso legal|Avís legal|Mentions légales|Rechtlicher Hinweis|Note legali|Aviso legal|法的事項|法律声明|ข้อความทางกฎหมาย
Made with IFC Viewer Online|Hecho con IFC Viewer Online|Fet amb IFC Viewer Online|Réalisé avec IFC Viewer Online|Erstellt mit IFC Viewer Online|Realizzato con IFC Viewer Online|Feito com IFC Viewer Online|IFC Viewer Online で作成|由 IFC Viewer Online 制作|จัดทำด้วย IFC Viewer Online
Minutes|Acta|Acta|Compte rendu|Protokoll|Verbale|Ata|議事録|会议纪要|รายงานการประชุม
Issues|Incidencias|Incidències|Problèmes|Mängel|Problemi|Problemas|指摘事項|问题|ประเด็น
Check of the model|Comprobación del modelo|Comprovació del model|Contrôle du modèle|Prüfung des Modells|Controllo del modello|Verificação do modelo|モデルのチェック|模型检查|การตรวจสอบโมเดล
Report|Informe|Informe|Rapport|Bericht|Rapporto|Relatório|報告書|报告|รายงาน
Visit report|Informe de visita|Informe de visita|Rapport de visite|Baustellenbericht|Rapporto di sopralluogo|Relatório de visita|現場報告書|现场报告|รายงานการตรวจหน้างาน
`
export const PAPER_ROWS: Record<string, string[]> = Object.fromEntries(SHEET.trim().split('\n').map((l) => { const [en, ...rest] = l.split('|'); return [en, rest] }))
export const paperWords = (lang: string) => (en: string): string => { const i = LANGS.indexOf(lang.slice(0, 2)); return own(lang, en, (i >= 0 && PAPER_ROWS[en]?.[i]) || en) }
