// How each act is written in each language, to begin its sentence for somebody:
// what the Tab key puts in the search box. `{x}` is the thing and `|` where the
// rest goes. What they write is read by ./read: say-it.test.ts goes round.

export type Begun = 'finish' | 'reopen' | 'give' | 'day' | 'comment' | 'label' | 'urgent' | 'delete'
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
// en ; es ; ca ; fr ; de ; it ; pt ; ja ; zh ; th
const row = (s: string): Record<string, string> => Object.fromEntries(s.split(';').map((x, i) => [LANGS[i], x]))
const SAY: Record<Begun | 'task' | 'issue', Record<string, string>> = {
  task: row('task {n};tarea {n};tasca {n};tâche {n};Aufgabe {n};attività {n};tarefa {n};タスク{n};任务{n};งาน {n}'),
  issue: row('issue {n};incidencia {n};incidència {n};problème {n};Problem {n};problema {n};ocorrência {n};課題{n};问题{n};ปัญหา {n}'),
  finish: row('finish {x};termina la {x};acaba la {x};termine {x};{x} erledigen;chiudi {x};conclui {x};{x}を完了;完成{x};ปิด {x}'),
  reopen: row('reopen {x};reabre la {x};reobre la {x};rouvre {x};{x} wieder öffnen;riapri {x};reabre {x};{x}を再開;重新打开{x};เปิดใหม่ {x}'),
  give: row('give {x} to |;da la {x} a |;dona la {x} a |;donne {x} à |;gib {x} an |;assegna {x} a |;passa {x} para |;{x}を|に渡す;把{x}交给|;มอบ {x} ให้ |'),
  day: row('move {x} to |;mueve la {x} al |;mou la {x} a |;déplace {x} à |;verschiebe {x} auf |;sposta {x} a |;move {x} para |;{x}を|に変更;把{x}移到|;เลื่อน {x} เป็น |'),
  comment: row('comment on {x}: |;comenta en la {x}: |;comenta a la {x}: |;commente {x} : |;kommentiere {x}: |;commenta {x}: |;comenta {x}: |;{x}にコメント：|;在{x}留言：|;คอมเมนต์ {x}: |'),
  label: row('label {x} as |;etiqueta la {x} como |;etiqueta la {x} com |;étiquette {x} comme |;kennzeichne {x} als |;etichetta {x} come |;etiqueta {x} como |;{x}に|のラベルを付ける;给{x}加上|标签;ติดป้าย {x} ว่า |'),
  urgent: row('mark {x} as urgent;marca la {x} como urgente;marca la {x} com a urgent;marque {x} comme urgent;markiere {x} als dringend;segna {x} come urgente;marca {x} como urgente;{x}を至急にする;把{x}标为紧急;ตั้ง {x} เป็นด่วน'),
  delete: row('delete {x};borra la {x};esborra la {x};supprime {x};lösche {x};elimina {x};apaga {x};{x}を削除;删除{x};ลบ {x}'),
}
export interface Fill { text: string; /** Where the hand goes on. */ at: number }
export function begin(what: Begun, thing: { n: number; issue: boolean }, lang: string, rest = ''): Fill {
  const l = LANGS.includes(lang.slice(0, 2)) ? lang.slice(0, 2) : 'en', x = SAY[thing.issue ? 'issue' : 'task'][l].replace('{n}', String(thing.n)), s = SAY[what][l].replace('{x}', x), i = s.indexOf('|')
  return i < 0 ? { text: s, at: s.length } : { text: s.slice(0, i) + rest + s.slice(i + 1), at: i + rest.length }
}
