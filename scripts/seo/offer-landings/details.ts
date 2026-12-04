// Short labels the offer pages use for their working-sheet layout: the numbered
// callouts on each step capture, the keys of the trust spec table, the ROI
// "share saved" row and the sample-model line. Kept apart from copy-<lang>.ts
// so the long copy stays readable; every language has the same shape.

import type { Lang, Offer } from './types'

export interface DetailCopy {
  /** Two callouts per step capture, in the order of CALLOUTS (pages.ts). */
  callouts: Record<Offer, [string, string][]>
  /** Key column of the trust table. */
  trust: { processing: string; hosting: string; dpa: string; account: string; standards: string; storage: string; licence: string }
  /** ROI row for the share of checking time removed. */
  saved: string
  /** "Sample model" before the file name, size and schema. */
  sample: string
  /** Short note next to example inputs. */
  example: string
  /** Short note next to the saved-share assumption. */
  assumption: string
  /** Price row of the ROI sheet. */
  plan: string
}

export const DETAILS: Record<Lang, DetailCopy> = {
  en: {
    callouts: {
      delivery: [['IDS file loaded', '5 requirements (specs)'], ['Score 65 / 100', '1 requirement fails'], ['Failing rule: 0 of 57 walls pass', 'Element, GUID and missing Pset_WallCommon.FireRating'], ['HTML report', 'BCF for BIMcollab / Solibri']],
      report: [['Validate', 'Opened locally: 2.3 MB'], ['Score 79 · 168 issues', 'Top rule: missing type, 119 elements'], ['Rule: duplicate name, 4 elements', 'Fixable in the browser'], ['Certificate', 'Delivery report (HTML)']],
    },
    trust: { processing: 'Processing', hosting: 'Hosting', dpa: 'Contract', account: 'Account', standards: 'Standards', storage: 'Storage', licence: 'Licence' },
    saved: 'Share of checking time removed', sample: 'Sample model', example: 'example', assumption: 'our assumption', plan: 'Project plan',
  },
  es: {
    callouts: {
      delivery: [['Archivo IDS cargado', '5 requisitos (specs)'], ['Puntuación 65 / 100', '1 requisito falla'], ['Regla que falla: 0 de 57 muros', 'Elemento, GUID y Pset_WallCommon.FireRating que falta'], ['Informe HTML', 'BCF para BIMcollab / Solibri']],
      report: [['Validar', 'Abierto en local: 2,3 MB'], ['Puntuación 79 · 168 incidencias', 'Regla principal: falta el tipo, 119 elementos'], ['Regla: nombre duplicado, 4 elementos', 'Se corrige en el navegador'], ['Certificado', 'Informe de entrega (HTML)']],
    },
    trust: { processing: 'Procesado', hosting: 'Alojamiento', dpa: 'Contrato', account: 'Cuenta', standards: 'Estándares', storage: 'Almacenamiento', licence: 'Licencia' },
    saved: 'Parte del tiempo de revisión que se elimina', sample: 'Modelo de ejemplo', example: 'ejemplo', assumption: 'nuestra hipótesis', plan: 'Plan Proyecto',
  },
  de: {
    callouts: {
      delivery: [['IDS-Datei geladen', '5 Anforderungen (Specs)'], ['Score 65 / 100', '1 Anforderung nicht erfüllt'], ['Fehlende Regel: 0 von 57 Wänden', 'Element, GUID und fehlendes Pset_WallCommon.FireRating'], ['HTML-Bericht', 'BCF für BIMcollab / Solibri']],
      report: [['Prüfen', 'Lokal geöffnet: 2,3 MB'], ['Score 79 · 168 Befunde', 'Häufigste Regel: Typ fehlt, 119 Elemente'], ['Regel: doppelter Name, 4 Elemente', 'Im Browser behebbar'], ['Zertifikat', 'Lieferbericht (HTML)']],
    },
    trust: { processing: 'Verarbeitung', hosting: 'Hosting', dpa: 'Vertrag', account: 'Konto', standards: 'Standards', storage: 'Speicherung', licence: 'Lizenz' },
    saved: 'Anteil der eingesparten Prüfzeit', sample: 'Beispielmodell', example: 'Beispiel', assumption: 'unsere Annahme', plan: 'Projekt-Tarif',
  },
  fr: {
    callouts: {
      delivery: [['Fichier IDS chargé', '5 exigences (specs)'], ['Score 65 / 100', '1 exigence échoue'], ['Règle en échec : 0 mur sur 57', 'Élément, GUID et Pset_WallCommon.FireRating manquant'], ['Rapport HTML', 'BCF pour BIMcollab / Solibri']],
      report: [['Valider', 'Ouvert en local : 2,3 Mo'], ['Score 79 · 168 problèmes', 'Règle principale : type manquant, 119 éléments'], ['Règle : nom en double, 4 éléments', 'Corrigeable dans le navigateur'], ['Certificat', 'Rapport de livraison (HTML)']],
    },
    trust: { processing: 'Traitement', hosting: 'Hébergement', dpa: 'Contrat', account: 'Compte', standards: 'Normes', storage: 'Stockage', licence: 'Licence' },
    saved: 'Part du temps de contrôle supprimée', sample: 'Modèle d\'exemple', example: 'exemple', assumption: 'notre hypothèse', plan: 'Offre Projet',
  },
  pt: {
    callouts: {
      delivery: [['Ficheiro IDS carregado', '5 requisitos (specs)'], ['Pontuação 65 / 100', '1 requisito falha'], ['Regra que falha: 0 de 57 paredes', 'Elemento, GUID e Pset_WallCommon.FireRating em falta'], ['Relatório HTML', 'BCF para BIMcollab / Solibri']],
      report: [['Validar', 'Aberto localmente: 2,3 MB'], ['Pontuação 79 · 168 problemas', 'Regra principal: tipo em falta, 119 elementos'], ['Regra: nome duplicado, 4 elementos', 'Corrigível no navegador'], ['Certificado', 'Relatório de entrega (HTML)']],
    },
    trust: { processing: 'Processamento', hosting: 'Alojamento', dpa: 'Contrato', account: 'Conta', standards: 'Normas', storage: 'Armazenamento', licence: 'Licença' },
    saved: 'Parte do tempo de verificação eliminada', sample: 'Modelo de exemplo', example: 'exemplo', assumption: 'a nossa hipótese', plan: 'Plano Projeto',
  },
  it: {
    callouts: {
      delivery: [['File IDS caricato', '5 requisiti (specs)'], ['Punteggio 65 / 100', '1 requisito non soddisfatto'], ['Regola non superata: 0 muri su 57', 'Elemento, GUID e Pset_WallCommon.FireRating mancante'], ['Report HTML', 'BCF per BIMcollab / Solibri']],
      report: [['Valida', 'Aperto in locale: 2,3 MB'], ['Punteggio 79 · 168 problemi', 'Regola principale: tipo mancante, 119 elementi'], ['Regola: nome duplicato, 4 elementi', 'Correggibile nel browser'], ['Certificato', 'Report di consegna (HTML)']],
    },
    trust: { processing: 'Elaborazione', hosting: 'Hosting', dpa: 'Contratto', account: 'Account', standards: 'Standard', storage: 'Conservazione', licence: 'Licenza' },
    saved: 'Quota di tempo di verifica eliminata', sample: 'Modello di esempio', example: 'esempio', assumption: 'nostra ipotesi', plan: 'Piano Progetto',
  },
  ca: {
    callouts: {
      delivery: [['Fitxer IDS carregat', '5 requisits (specs)'], ['Puntuació 65 / 100', '1 requisit falla'], ['Regla que falla: 0 de 57 murs', 'Element, GUID i Pset_WallCommon.FireRating que falta'], ['Informe HTML', 'BCF per a BIMcollab / Solibri']],
      report: [['Validar', 'Obert en local: 2,3 MB'], ['Puntuació 79 · 168 incidències', 'Regla principal: falta el tipus, 119 elements'], ['Regla: nom duplicat, 4 elements', 'Es corregeix al navegador'], ['Certificat', 'Informe de lliurament (HTML)']],
    },
    trust: { processing: 'Processament', hosting: 'Allotjament', dpa: 'Contracte', account: 'Compte', standards: 'Estàndards', storage: 'Emmagatzematge', licence: 'Llicència' },
    saved: 'Part del temps de revisió que s\'elimina', sample: 'Model d\'exemple', example: 'exemple', assumption: 'la nostra hipòtesi', plan: 'Pla Projecte',
  },
  zh: {
    callouts: {
      delivery: [['已加载 IDS 文件', '5 项要求（specs）'], ['评分 65 / 100', '1 项要求未通过'], ['未通过的规则：57 面墙 0 面通过', '构件、GUID 及缺失的 Pset_WallCommon.FireRating'], ['HTML 报告', '用于 BIMcollab / Solibri 的 BCF']],
      report: [['验证', '本地打开：2.3 MB'], ['评分 79 · 168 个问题', '首要规则：缺少类型，119 个构件'], ['规则：名称重复，4 个构件', '可在浏览器中修复'], ['证书', '交付报告（HTML）']],
    },
    trust: { processing: '处理', hosting: '托管', dpa: '合同', account: '账户', standards: '标准', storage: '存储', licence: '许可证' },
    saved: '减少的检查时间比例', sample: '示例模型', example: '示例', assumption: '我们的假设', plan: '项目方案',
  },
  ja: {
    callouts: {
      delivery: [['IDS ファイル読み込み済み', '要件 5 件（specs）'], ['スコア 65 / 100', '要件 1 件が不合格'], ['不合格のルール：壁 57 枚中 0 枚', '要素、GUID、不足している Pset_WallCommon.FireRating'], ['HTML レポート', 'BIMcollab / Solibri 用 BCF']],
      report: [['検証', 'ローカルで開いたファイル：2.3 MB'], ['スコア 79 · 問題 168 件', '最多ルール：タイプ未設定、119 要素'], ['ルール：名前の重複、4 要素', 'ブラウザで修正可能'], ['証明書', '納品レポート（HTML）']],
    },
    trust: { processing: '処理', hosting: 'ホスティング', dpa: '契約', account: 'アカウント', standards: '標準', storage: '保存', licence: 'ライセンス' },
    saved: '削減されるチェック時間の割合', sample: 'サンプルモデル', example: '例', assumption: '当社の仮定', plan: 'プロジェクトプラン',
  },
  th: {
    callouts: {
      delivery: [['โหลดไฟล์ IDS แล้ว', 'ข้อกำหนด 5 ข้อ (specs)'], ['คะแนน 65 / 100', 'ข้อกำหนด 1 ข้อไม่ผ่าน'], ['กฎที่ไม่ผ่าน: ผนังผ่าน 0 จาก 57', 'องค์ประกอบ, GUID และ Pset_WallCommon.FireRating ที่ขาด'], ['รายงาน HTML', 'BCF สำหรับ BIMcollab / Solibri']],
      report: [['ตรวจสอบ', 'เปิดในเครื่อง: 2.3 MB'], ['คะแนน 79 · 168 ปัญหา', 'กฎหลัก: ไม่มีประเภท, 119 องค์ประกอบ'], ['กฎ: ชื่อซ้ำ, 4 องค์ประกอบ', 'แก้ไขได้ในเบราว์เซอร์'], ['ใบรับรอง', 'รายงานการส่งมอบ (HTML)']],
    },
    trust: { processing: 'การประมวลผล', hosting: 'โฮสติ้ง', dpa: 'สัญญา', account: 'บัญชี', standards: 'มาตรฐาน', storage: 'การจัดเก็บ', licence: 'สัญญาอนุญาต' },
    saved: 'สัดส่วนเวลาตรวจสอบที่ลดลง', sample: 'โมเดลตัวอย่าง', example: 'ตัวอย่าง', assumption: 'สมมติฐานของเรา', plan: 'แผน Project',
  },
}
