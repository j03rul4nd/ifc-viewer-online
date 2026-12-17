// Texts that only the Worker's public report page (/r?d=…) uses, in every language.
// The rest (labels, buttons, "how to fix", rule names) comes from the app's own
// translations: see build-report-texts.ts. Row order = LANGS.
export const REPORT_PAGE_LANGS = ["en", "es", "de", "fr", "pt", "it", "ca", "zh", "ja", "th"] as const

export const REPORT_PAGE_TEXTS = {
  "title": [
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score : {{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}",
    "IFC Health Score：{{score}}/100 — {{file}}",
    "IFC Health Score：{{score}}/100 — {{file}}",
    "IFC Health Score: {{score}}/100 — {{file}}"
  ],
  "descIssues": [
    "{{file}} scored {{score}}/100 ({{label}}) on the IFC Health Check: {{e}} errors, {{w}} warnings, {{i}} info.",
    "{{file}} obtuvo {{score}}/100 ({{label}}) en la validación IFC. Errores: {{e}}. Advertencias: {{w}}. Avisos informativos: {{i}}.",
    "{{file}} erreichte {{score}}/100 ({{label}}) in der IFC-Prüfung. Fehler: {{e}}. Warnungen: {{w}}. Hinweise: {{i}}.",
    "{{file}} obtient {{score}}/100 ({{label}}) à la validation IFC. Erreurs : {{e}}. Avertissements : {{w}}. Infos : {{i}}.",
    "{{file}} obteve {{score}}/100 ({{label}}) na validação IFC. Erros: {{e}}. Avisos: {{w}}. Informativos: {{i}}.",
    "{{file}} ha ottenuto {{score}}/100 ({{label}}) nella validazione IFC. Errori: {{e}}. Avvisi: {{w}}. Informativi: {{i}}.",
    "{{file}} ha obtingut {{score}}/100 ({{label}}) a la validació IFC. Errors: {{e}}. Advertències: {{w}}. Informatius: {{i}}.",
    "{{file}} 的 IFC 检查得分为 {{score}}/100（{{label}}）：{{e}} 个错误、{{w}} 个警告、{{i}} 条信息。",
    "{{file}} の IFC 検証スコアは {{score}}/100（{{label}}）：エラー {{e}} 件、警告 {{w}} 件、情報 {{i}} 件。",
    "{{file}} ได้คะแนนตรวจสอบ IFC {{score}}/100 ({{label}}): ข้อผิดพลาด {{e}} คำเตือน {{w}} ข้อมูล {{i}}"
  ],
  "descPartial": [
    "{{file}} scored {{score}}/100 ({{label}}) on the IFC Health Check, with no issues found in what could be checked.",
    "{{file}} obtuvo {{score}}/100 ({{label}}) en la validación IFC, sin incidencias en lo que se pudo comprobar.",
    "{{file}} erreichte {{score}}/100 ({{label}}) in der IFC-Prüfung, ohne Probleme im prüfbaren Teil.",
    "{{file}} obtient {{score}}/100 ({{label}}) à la validation IFC, sans problème dans la partie vérifiable.",
    "{{file}} obteve {{score}}/100 ({{label}}) na validação IFC, sem problemas no que foi possível verificar.",
    "{{file}} ha ottenuto {{score}}/100 ({{label}}) nella validazione IFC, senza problemi nella parte verificabile.",
    "{{file}} ha obtingut {{score}}/100 ({{label}}) a la validació IFC, sense incidències en el que s’ha pogut comprovar.",
    "{{file}} 的 IFC 检查得分为 {{score}}/100（{{label}}），可检查的部分未发现问题。",
    "{{file}} の IFC 検証スコアは {{score}}/100（{{label}}）。確認できた範囲に問題はありません。",
    "{{file}} ได้คะแนนตรวจสอบ IFC {{score}}/100 ({{label}}) ไม่พบปัญหาในส่วนที่ตรวจสอบได้"
  ],
  "descClean": [
    "{{file}} scored {{score}}/100 ({{label}}) on the IFC Health Check, with no issues found across {{rules}} validation rules.",
    "{{file}} obtuvo {{score}}/100 ({{label}}) en la validación IFC, sin incidencias en {{rules}} reglas de validación.",
    "{{file}} erreichte {{score}}/100 ({{label}}) in der IFC-Prüfung, ohne Probleme bei {{rules}} Prüfregeln.",
    "{{file}} obtient {{score}}/100 ({{label}}) à la validation IFC, sans problème sur {{rules}} règles de validation.",
    "{{file}} obteve {{score}}/100 ({{label}}) na validação IFC, sem problemas em {{rules}} regras de validação.",
    "{{file}} ha ottenuto {{score}}/100 ({{label}}) nella validazione IFC, senza problemi su {{rules}} regole di validazione.",
    "{{file}} ha obtingut {{score}}/100 ({{label}}) a la validació IFC, sense incidències en {{rules}} regles de validació.",
    "{{file}} 的 IFC 检查得分为 {{score}}/100（{{label}}），{{rules}} 条验证规则均未发现问题。",
    "{{file}} の IFC 検証スコアは {{score}}/100（{{label}}）。{{rules}} の検証ルールで問題は見つかりませんでした。",
    "{{file}} ได้คะแนนตรวจสอบ IFC {{score}}/100 ({{label}}) ไม่พบปัญหาจากกฎตรวจสอบ {{rules}} ข้อ"
  ],
  "descFree": [
    "Validated free in the browser, with no upload.",
    "Validado gratis en el navegador, sin subir el archivo.",
    "Kostenlos im Browser geprüft, ohne Upload.",
    "Validé gratuitement dans le navigateur, sans envoi.",
    "Validado grátis no navegador, sem enviar o ficheiro.",
    "Validato gratis nel browser, senza caricare il file.",
    "Validat gratis al navegador, sense pujar el fitxer.",
    "在浏览器中免费验证，无需上传。",
    "ブラウザー上で無料検証、アップロード不要。",
    "ตรวจสอบฟรีในเบราว์เซอร์ ไม่ต้องอัปโหลด"
  ],
  "entityOne": [
    "1 entity could not be read and was not checked",
    "1 entidad no se pudo leer ni comprobar",
    "1 Entität konnte nicht gelesen und daher nicht geprüft werden",
    "1 entité n’a pas pu être lue ni vérifiée",
    "1 entidade não pôde ser lida nem verificada",
    "1 entità non è stata letta né verificata",
    "1 entitat no s’ha pogut llegir ni comprovar",
    "有 1 个实体无法读取，未检查",
    "1 件の要素を読み取れず、確認していません",
    "อ่านเอนทิตีไม่ได้ 1 รายการ จึงไม่ได้ตรวจสอบ"
  ],
  "entityMany": [
    "{{n}} entities could not be read and were not checked",
    "{{n}} entidades no se pudieron leer ni comprobar",
    "{{n}} Entitäten konnten nicht gelesen und daher nicht geprüft werden",
    "{{n}} entités n’ont pas pu être lues ni vérifiées",
    "{{n}} entidades não puderam ser lidas nem verificadas",
    "{{n}} entità non sono state lette né verificate",
    "{{n}} entitats no s’han pogut llegir ni comprovar",
    "有 {{n}} 个实体无法读取，未检查",
    "{{n}} 件の要素を読み取れず、確認していません",
    "อ่านเอนทิตีไม่ได้ {{n}} รายการ จึงไม่ได้ตรวจสอบ"
  ],
  "checkOne": [
    "1 check did not run",
    "1 comprobación no se ejecutó",
    "1 Prüfung wurde nicht ausgeführt",
    "1 contrôle n’a pas été exécuté",
    "1 verificação não foi executada",
    "1 controllo non è stato eseguito",
    "1 comprovació no s’ha executat",
    "有 1 项检查未运行",
    "1 件のチェックが実行されませんでした",
    "มีการตรวจสอบ 1 รายการที่ไม่ได้ทำงาน"
  ],
  "checkMany": [
    "{{n}} checks did not run",
    "{{n}} comprobaciones no se ejecutaron",
    "{{n}} Prüfungen wurden nicht ausgeführt",
    "{{n}} contrôles n’ont pas été exécutés",
    "{{n}} verificações não foram executadas",
    "{{n}} controlli non sono stati eseguiti",
    "{{n}} comprovacions no s’han executat",
    "有 {{n}} 项检查未运行",
    "{{n}} 件のチェックが実行されませんでした",
    "มีการตรวจสอบ {{n}} รายการที่ไม่ได้ทำงาน"
  ],
  "caveatRest": [
    "The score covers the rest of the model.",
    "La puntuación cubre el resto del modelo.",
    "Die Bewertung gilt für den Rest des Modells.",
    "Le score porte sur le reste de la maquette.",
    "A pontuação cobre o resto do modelo.",
    "Il punteggio copre il resto del modello.",
    "La puntuació cobreix la resta del model.",
    "该得分只涵盖模型的其余部分。",
    "スコアはモデルの残りの部分が対象です。",
    "คะแนนครอบคลุมเฉพาะส่วนที่เหลือของโมเดล"
  ],
  "validatedOn": [
    "Validated {{date}}",
    "Validado el {{date}}",
    "Geprüft am {{date}}",
    "Validé le {{date}}",
    "Validado em {{date}}",
    "Validato il {{date}}",
    "Validat el {{date}}",
    "验证于 {{date}}",
    "検証日 {{date}}",
    "ตรวจสอบเมื่อ {{date}}"
  ],
  "passedAll": [
    "This model passed all {{rules}} validation rules.",
    "Este modelo cumple las {{rules}} reglas de validación.",
    "Dieses Modell erfüllt alle {{rules}} Prüfregeln.",
    "Cette maquette respecte les {{rules}} règles de validation.",
    "Este modelo cumpre as {{rules}} regras de validação.",
    "Questo modello rispetta tutte le {{rules}} regole di validazione.",
    "Aquest model compleix les {{rules}} regles de validació.",
    "该模型通过了全部 {{rules}} 条验证规则。",
    "このモデルは {{rules}} の検証ルールすべてに合格しました。",
    "โมเดลนี้ผ่านกฎตรวจสอบทั้ง {{rules}} ข้อ"
  ],
  "passedPart": [
    "Nothing failed in the parts of this model that could be checked. That is not the same as passing all {{rules}} validation rules: see the note above.",
    "No falló nada en la parte del modelo que se pudo comprobar. No equivale a cumplir las {{rules}} reglas de validación: lee la nota de arriba.",
    "Im prüfbaren Teil des Modells ist nichts fehlgeschlagen. Das bedeutet nicht, dass alle {{rules}} Prüfregeln erfüllt sind: siehe Hinweis oben.",
    "Aucun échec dans la partie vérifiable de la maquette. Cela ne revient pas à respecter les {{rules}} règles de validation : voir la note ci-dessus.",
    "Nada falhou na parte do modelo que foi possível verificar. Não equivale a cumprir as {{rules}} regras de validação: veja a nota acima.",
    "Nessun errore nella parte verificabile del modello. Non equivale a rispettare tutte le {{rules}} regole di validazione: vedi la nota sopra.",
    "No ha fallat res a la part del model que s’ha pogut comprovar. No equival a complir les {{rules}} regles de validació: llegeix la nota de dalt.",
    "模型中可检查的部分没有失败项，但这不等于通过全部 {{rules}} 条验证规则，请看上方说明。",
    "確認できた範囲に不合格はありません。{{rules}} の検証ルールすべてに合格したという意味ではありません。上の注記をご覧ください。",
    "ส่วนที่ตรวจสอบได้ไม่พบข้อผิดพลาด แต่ไม่ได้หมายความว่าผ่านกฎตรวจสอบทั้ง {{rules}} ข้อ โปรดดูหมายเหตุด้านบน"
  ],
  "expiredTitle": [
    "This shared IFC report has expired",
    "Este informe IFC compartido ha caducado",
    "Dieser geteilte IFC-Bericht ist abgelaufen",
    "Ce rapport IFC partagé a expiré",
    "Este relatório IFC partilhado expirou",
    "Questo report IFC condiviso è scaduto",
    "Aquest informe IFC compartit ha caducat",
    "此分享的 IFC 报告已过期",
    "この共有 IFC レポートは期限切れです",
    "รายงาน IFC ที่แชร์นี้หมดอายุแล้ว"
  ],
  "expiredText": [
    "Shared reports expire after {{days}} days. Validate your model again: free, in the browser, no upload.",
    "Los informes compartidos caducan a los {{days}} días. Vuelve a validar tu modelo: gratis, en el navegador y sin subir archivos.",
    "Geteilte Berichte laufen nach {{days}} Tagen ab. Prüfen Sie Ihr Modell erneut: kostenlos, im Browser, ohne Upload.",
    "Les rapports partagés expirent après {{days}} jours. Validez à nouveau votre maquette : gratuit, dans le navigateur, sans envoi.",
    "Os relatórios partilhados expiram ao fim de {{days}} dias. Valide de novo o seu modelo: grátis, no navegador, sem envio.",
    "I report condivisi scadono dopo {{days}} giorni. Valida di nuovo il modello: gratis, nel browser, senza caricamento.",
    "Els informes compartits caduquen al cap de {{days}} dies. Torna a validar el model: gratis, al navegador i sense pujar fitxers.",
    "分享的报告在 {{days}} 天后过期。请重新验证模型：免费，在浏览器中进行，无需上传。",
    "共有レポートは {{days}} 日で期限切れになります。モデルをもう一度検証してください。無料、ブラウザー上、アップロード不要です。",
    "รายงานที่แชร์จะหมดอายุหลัง {{days}} วัน ตรวจสอบโมเดลอีกครั้งได้ฟรีในเบราว์เซอร์ ไม่ต้องอัปโหลด"
  ],
  "unreadTitle": [
    "This shared report link could not be read",
    "No se pudo leer este enlace al informe",
    "Dieser Berichtslink konnte nicht gelesen werden",
    "Ce lien de rapport n’a pas pu être lu",
    "Não foi possível ler esta ligação para o relatório",
    "Impossibile leggere questo link al report",
    "No s’ha pogut llegir aquest enllaç a l’informe",
    "无法读取此报告链接",
    "この共有レポートのリンクを読み取れませんでした",
    "อ่านลิงก์รายงานนี้ไม่ได้"
  ],
  "unreadText": [
    "The link looks incomplete or was cut off. You can validate your own IFC model: free, in the browser, no upload.",
    "El enlace parece incompleto o cortado. Puedes validar tu propio modelo IFC: gratis, en el navegador y sin subir archivos.",
    "Der Link ist offenbar unvollständig oder abgeschnitten. Sie können Ihr eigenes IFC-Modell prüfen: kostenlos, im Browser, ohne Upload.",
    "Le lien semble incomplet ou tronqué. Vous pouvez valider votre propre maquette IFC : gratuit, dans le navigateur, sans envoi.",
    "A ligação parece incompleta ou cortada. Pode validar o seu próprio modelo IFC: grátis, no navegador, sem envio.",
    "Il link sembra incompleto o troncato. Puoi validare il tuo modello IFC: gratis, nel browser, senza caricamento.",
    "L’enllaç sembla incomplet o tallat. Pots validar el teu propi model IFC: gratis, al navegador i sense pujar fitxers.",
    "链接似乎不完整或被截断。您可以验证自己的 IFC 模型：免费，在浏览器中进行，无需上传。",
    "リンクが不完全か、途中で切れているようです。自分の IFC モデルを検証できます。無料、ブラウザー上、アップロード不要です。",
    "ลิงก์ดูเหมือนไม่ครบหรือถูกตัด คุณตรวจสอบโมเดล IFC ของคุณเองได้ฟรีในเบราว์เซอร์ ไม่ต้องอัปโหลด"
  ]
} as const satisfies Record<string, readonly string[]>
