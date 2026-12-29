// Rows: en|es|ca|fr|de|it|pt|ja|zh|th.
import { own } from '../../lib/workspace/theirs/words'
import { useTranslation } from 'react-i18next'

const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
export const SUGGEST_WORDS = {
  dataSet: 'Your model has the data that “{name}” asks for: {what}|Tu modelo tiene los datos que pide «{name}»: {what}|El teu model té les dades que demana «{name}»: {what}|Votre maquette a les données que demande « {name} » : {what}|Ihr Modell hat die Daten, die „{name}“ verlangt: {what}|Il tuo modello ha i dati che chiede «{name}»: {what}|O seu modelo tem os dados que “{name}” pede: {what}|モデルに「{name}」が求めるデータがあります：{what}|您的模型含有“{name}”要求的数据：{what}|โมเดลของคุณมีข้อมูลที่ “{name}” ขอ: {what}',
  dataSource: 'Your model has data that {who} asks for: {what}|Tu modelo tiene datos que pide {who}: {what}|El teu model té dades que demana {who}: {what}|Votre maquette a des données que demande {who} : {what}|Ihr Modell hat Daten, die {who} verlangt: {what}|Il tuo modello ha dati che chiede {who}: {what}|O seu modelo tem dados que {who} pede: {what}|モデルに{who}が求めるデータがあります：{what}|您的模型含有 {who} 要求的数据：{what}|โมเดลของคุณมีข้อมูลที่ {who} ขอ: {what}',
  client: '“{project}”, also for {client}, is checked with “{name}”|«{project}», también de {client}, se comprueba con «{name}»|«{project}», també de {client}, es comprova amb «{name}»|« {project} », aussi pour {client}, est contrôlé avec « {name} »|„{project}“, auch für {client}, wird mit „{name}“ geprüft|«{project}», anch’esso per {client}, si controlla con «{name}»|“{project}”, também de {client}, é verificado com “{name}”|同じ{client}の「{project}」は「{name}」で確認しています|同为 {client} 的“{project}”用“{name}”检查|“{project}” ของ {client} เช่นกัน ตรวจด้วย “{name}”',
  one: 'If it is for {country}, {who} publishes what it asks for|Si es para {country}, {who} publica lo que pide|Si és per a {country}, {who} publica el que demana|Si c’est pour ce pays ({country}), {who} publie ce qui est demandé|Falls es für {country} ist: {who} veröffentlicht, was verlangt wird|Se è per {country}, {who} pubblica ciò che chiede|Se é para {country}, {who} publica o que pede|{country}の案件なら、{who}が要求内容を公開しています|如果项目位于{country}，{who} 公布了其要求|หากเป็นงานใน{country} {who} เผยแพร่สิ่งที่ขอไว้',
  browse: 'What clients ask for in {country} is published: {n} documents. Is yours there?|Está publicado lo que piden en {country}: {n} documentos. ¿Está el tuyo?|Està publicat el que demanen a {country}: {n} documents. Hi ha el teu?|Ce qui est demandé dans ce pays ({country}) est publié : {n} documents. Le vôtre y est-il ?|Was in {country} verlangt wird, ist veröffentlicht: {n} Dokumente. Ist Ihres dabei?|È pubblicato ciò che chiedono in {country}: {n} documenti. C’è il tuo?|Está publicado o que pedem em {country}: {n} documentos. O seu está lá?|{country}で求められる内容が公開されています：{n}件。該当するものはありますか？|{country} 的要求已公布：{n} 份文件。有您的吗？|สิ่งที่ขอใน{country}มีเผยแพร่แล้ว: {n} ฉบับ มีของคุณไหม',
  use: 'Check with them|Comprobar con ellas|Comprovar-ho amb elles|Contrôler avec elles|Damit prüfen|Controlla con queste|Verificar com elas|これで確認する|用它检查|ตรวจด้วยชุดนี้',
  see: 'See them|Verlas|Veure-les|Les voir|Ansehen|Vedile|Ver|見る|查看|ดู',
  no: 'Not for this project|No para este proyecto|No per a aquest projecte|Pas pour ce projet|Nicht für dieses Projekt|Non per questo progetto|Não para este projeto|このプロジェクトには使わない|不适用于此项目|ไม่ใช่สำหรับโครงการนี้',
  done: 'From now on it is checked with “{name}”|Desde ahora se comprueba con «{name}»|Des d’ara es comprova amb «{name}»|Il est désormais contrôlé avec « {name} »|Ab jetzt wird mit „{name}“ geprüft|D’ora in poi si controlla con «{name}»|A partir de agora é verificado com “{name}”|今後は「{name}」で確認します|从现在起用“{name}”检查|จากนี้จะตรวจด้วย “{name}”',
  undo: 'Undo|Deshacer|Desfer|Annuler|Rückgängig|Annulla|Desfazer|元に戻す|撤销|เลิกทำ',
  fits: 'It also fits|También encaja en|També encaixa a|Convient aussi à|Passt auch zu|Va bene anche per|Também serve para|次のプロジェクトにも合います|也适合|เหมาะกับ',
  fitData: 'has {what}|tiene {what}|té {what}|a {what}|hat {what}|ha {what}|tem {what}|{what}がある|含有 {what}|มี {what}',
  fitClient: 'the same client, {client}|mismo cliente, {client}|mateix client, {client}|même client, {client}|gleicher Auftraggeber, {client}|stesso cliente, {client}|mesmo cliente, {client}|同じ発注者：{client}|同一客户：{client}|ลูกค้าเดียวกัน {client}',
} as const
export function useSuggestWords(): (k: keyof typeof SUGGEST_WORDS, v?: Record<string, string | number>) => string {
  const { i18n } = useTranslation(), i = Math.max(0, LANGS.indexOf((i18n.language ?? 'en').slice(0, 2)))
  return (k, v = {}) => own(LANGS[i]!, SUGGEST_WORDS[k].split('|')[0]!, SUGGEST_WORDS[k].split('|')[i]).replace(/\{(\w+)\}/g, (m, x: string) => (x in v ? String(v[x]) : m))
}
