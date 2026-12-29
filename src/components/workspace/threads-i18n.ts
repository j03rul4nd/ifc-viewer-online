// Rows: en|es|ca|fr|de|it|pt|ja|zh|th.
import { own } from '../../lib/workspace/theirs/words'
import { useTranslation } from 'react-i18next'

const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
export const THREAD_WORDS = {
  first: 'Write a comment|Escribe un comentario|Escriu un comentari|Écrire un commentaire|Kommentar schreiben|Scrivi un commento|Escreva um comentário|コメントを書く|写评论|เขียนความคิดเห็น',
  new: 'Start another conversation|Empezar otra conversación|Començar una altra conversa|Lancer une autre discussion|Neues Gespräch beginnen|Inizia un’altra conversazione|Iniciar outra conversa|別の話題を始める|开始另一个话题|เริ่มการสนทนาใหม่',
  send: 'Send|Enviar|Enviar|Envoyer|Senden|Invia|Enviar|送信|发送|ส่ง',
  answer: 'Answer|Responder|Respondre|Répondre|Antworten|Rispondi|Responder|返信|回复|ตอบ',
  close: 'Close|Cerrar|Tancar|Clore|Abschließen|Chiudi|Encerrar|解決にする|标记为已解决|ปิดเรื่อง',
  reopen: 'Open again|Volver a abrir|Tornar a obrir|Rouvrir|Wieder öffnen|Riapri|Reabrir|再開する|重新打开|เปิดอีกครั้ง',
  closed: 'Closed ({n})|Cerradas ({n})|Tancades ({n})|Closes ({n})|Abgeschlossen ({n})|Chiuse ({n})|Encerradas ({n})|解決済み（{n}）|已解决（{n}）|ปิดแล้ว ({n})',
  closedBy: 'Closed by {name}, {when}|La cerró {name}, {when}|La va tancar {name}, {when}|Close par {name}, {when}|Abgeschlossen von {name}, {when}|Chiusa da {name}, {when}|Encerrada por {name}, {when}|{name} が解決（{when}）|由 {name} 解决，{when}|ปิดโดย {name} {when}',
  edit: 'Edit|Editar|Editar|Modifier|Bearbeiten|Modifica|Editar|編集|编辑|แก้ไข',
  edited: 'edited|editado|editat|modifié|bearbeitet|modificato|editado|編集済み|已编辑|แก้ไขแล้ว',
  save: 'Save|Guardar|Desar|Enregistrer|Speichern|Salva|Salvar|保存|保存|บันทึก',
  cancel: 'Cancel|Cancelar|Cancel·lar|Annuler|Abbrechen|Annulla|Cancelar|キャンセル|取消|ยกเลิก',
  withdraw: 'Delete|Borrar|Esborrar|Supprimer|Löschen|Elimina|Apagar|削除|删除|ลบ',
  undo: 'Undo|Deshacer|Desfés|Annuler|Rückgängig|Annulla|Desfazer|元に戻す|撤销|เลิกทำ',
  withdrawn: 'Message deleted|Mensaje borrado|Missatge esborrat|Message supprimé|Nachricht gelöscht|Messaggio eliminato|Mensagem apagada|削除されたメッセージ|消息已删除|ข้อความถูกลบแล้ว',
  lost: 'Deleted by you ({n}), kept 30 days|Borrados por ti ({n}), se guardan 30 días|Esborrats per tu ({n}), es guarden 30 dies|Supprimés par vous ({n}), gardés 30 jours|Von Ihnen gelöscht ({n}), 30 Tage aufbewahrt|Eliminati da te ({n}), conservati 30 giorni|Apagadas por você ({n}), guardadas 30 dias|自分が削除したもの（{n}）、30日間保管|您删除的（{n}），保留 30 天|ที่คุณลบ ({n}) เก็บไว้ 30 วัน',
  back: 'Put back|Recuperar|Recupera|Remettre|Zurückholen|Recupera|Repor|元に戻す|恢复|นำกลับมา',
  nobody: 'No name|Sin nombre|Sense nom|Sans nom|Ohne Namen|Senza nome|Sem nome|名前なし|无名|ไม่มีชื่อ',
  told: 'You name: {names}|Nombras a: {names}|Anomenes: {names}|Vous citez : {names}|Sie erwähnen: {names}|Menzioni: {names}|Você cita: {names}|宛先：{names}|提到：{names}|กล่าวถึง: {names}',
} as const
export function useThreadWords(): (k: keyof typeof THREAD_WORDS, v?: Record<string, string | number>) => string {
  const { i18n } = useTranslation(), i = Math.max(0, LANGS.indexOf((i18n?.language ?? 'en').slice(0, 2)))
  return (k, v = {}) => own(LANGS[i]!, THREAD_WORDS[k].split('|')[0]!, THREAD_WORDS[k].split('|')[i]).replace(/\{(\w+)\}/g, (m, x: string) => (x in v ? String(v[x]) : m))
}
