// The words that say nothing of what is asked: "how do I", "my", "is there". A
// match of only these is no match. The common ones of all the languages are in
// command-search/stopwords; here, the ones that a question about the work has.

import { STOPWORDS } from '../../command-search/stopwords'
import { fold } from '../../command-search/fold'

const MORE: Record<string, string> = {
  en: 'off who whose whom am was were been has have had having did done doing will shall should may might not no yes all every each one ones thing things somebody someone something anybody anything here now just also too very more much many us our he she they him her his am im ive id lets way possible able know tell show see look find need want its it\'s whats last really please can could would go goes went gone bathroom kitchen bedroom room hall',
  es: 'ha han he has habia hemos estan esta esto estoy estamos estaba tengo tiene tienen tenemos tener soy eres somos fue hoy ya muy mas menos algo alguien nada todo toda todos todas cosa aqui ahi alli ahora tambien solo cuanto cuanta cuantos cuantas cual cuales quien quienes sobre entre hasta desde sin no ni pero porque cuando mia mio mios mias tu tus nos nuestro nuestra va voy van ver veo saber se sabe decir quiere hacerlo haga hagan hago podemos podria debo tengo sitio baño cocina salon dormitorio pasillo encuentro puedes',
  ca: 'ha han he has hem esta estan estic tinc te tenen tenir soc som avui ja molt mes menys alguna algu algun res tot tota tots totes cosa aqui alla ara tambe nomes quant quanta quants quantes quina quins quines qui sobre entre fins des sense no ni pero perque meus meves teu teva seu seva ho hi li va vaig vull veure veig saber dir fer-ho faci bany cuina sala dormitori passadis trobo pots',
  fr: 'au aux du des un une le la les de a ai as ont avons avez suis es sommes etait pas ne plus moins tout toute tous toutes quelque quelqu quelque chose ici la maintenant aussi seulement combien quels quelles qui sans jusque entre mais parce leur leurs notre nos votre vos vous nous on il elle ils elles ca cela me te se s y voir vois savoir dire fait faut doit dois aller vais va t n m bain cuisine salon chambre couloir trouve trouver peux veux faire',
  de: 'im am zum zur ins vom hat habe haben hatte war waren wird werden wurde bin bist nicht kein keine keinen mehr weniger alles alle etwas jemand jemandem hier da dort jetzt auch nur viel viele wieviel wieviele welcher welches wer wem wen ob ohne bis zwischen aber weil unser unsere ihr ihre sie du dir dich uns sich noch schon mal gibt gib geht gehe sehe sehen wissen sagen macht mache machen tun soll sollen konnen konnte dies diese dieser dieses um vom beim als wenn dann so bad kuche wohnzimmer schlafzimmer flur finde finden kann will mochte zeigen',
  it: 'ai al allo gli del dello dei degli delle ha hanno ho hai abbiamo sta stanno era non piu meno tutto tutta tutti tutte qualcosa qualcuno cosa cose che qui li la ora anche solo quanto quanta quanti quante quali chi senza fino tra fra ma perche nostro nostra loro lui lei ci ce ne vi va vado vedere vedo sapere dire fa fatto devo deve al allo alla ai agli alle dal dalla nel nella nei nelle sul sulla dell all un\' l bagno cucina salotto camera corridoio trovo trovare fare puoi voglio',
  pt: 'ha tem tenho temos estar estao esta estou era foi nao mais menos tudo toda todo todos todas algo alguem coisa coisas aqui ali agora tambem so quanto quanta quantos quantas quais quem sem ate entre mas porque nosso nossa ele ela eles elas voce voces lhe vai vou ver vejo saber dizer feito devo deve ao aos num numa pelo pela pelos pelas ficam fica ter banheiro cozinha quarto sala corredor encontro encontrar fazer pode quero',
}
const BY = new Map<string, ReadonlySet<string>>()
/** Words that say nothing in this language, without accents. */
export function fillerOf(lang: string): ReadonlySet<string> {
  const l = lang.slice(0, 2), had = BY.get(l); if (had) return had
  const all = new Set([...STOPWORDS, ...fold(MORE[l] ?? MORE.en).split(/[\s']+/)]); BY.set(l, all)
  return all
}

/** Japanese, Chinese and Thai: their words are not set apart. */
export const DENSE = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/
/** The same in those, longest first where one is inside another. */
export const DENSE_FILLER = /どうやって|どのように|どうすれば|方法|とは|何ですか|ですか|ください|できますか|ありますか|いますか|しましたか|ましたか|ますか|ました|します|です|どこに|どこ|いくつ|したい|たい|には|する|怎么样|怎么|如何|怎样|什么是|是什么|有什么|什么|哪里|我要|我想|我的|一个|可以|吗|呢|请|我|了|的|อย่างไร|ยังไง|วิธี|คืออะไร|อะไร|ที่ไหน|ฉันจะ|ฉัน|ผม|อยาก|ต้องการ|ไหม|ครับ|ค่ะ/g
/** Hiragana is grammar almost always: what is said is in the rest. */
export const KANA = /[\u3041-\u309f]/

const BROKEN = /\b(does (it|this|that) work|is (it|this) working|no me (deja|carga|abre|funciona)|no (puedo|consigo)|no em (deixa|carrega)|no (puc|aconsegueixo)|je n.?arrive pas|je ne (peux|parviens) pas|impossible de|kann .*nicht|klappt nicht|lasst sich .*nicht|non (riesco|posso|mi lascia)|nao (consigo|posso|me deixa|deixa)|(it )?(won.?t|can.?t|cannot) (let|be)|i (can.?t|cannot|can not) (open|upload|save|load|see|send|print|log|sign|get in)|not working|doesn.?t work|no se (abre|ve|carga|guarda|mueve|puede)|no (abre|funciona|carga|va bien|arranca|me deja)|se ha (colgado|quedado)|(won|does|do|is|can|could)(n.?t| ?not) (open|work|load|start|save|show)|stuck|crash\w*|no s.?(obre|carrega|desa)|no (funciona|obre|carrega)|ne (s.?ouvre|marche|fonctionne|charge) pas|(ouvre|marche|fonctionne|charge) pas|(offnet|ladt|funktioniert|geht|startet|speichert) (sich )?nicht|absturz|non (si apre|funziona|carica|parte|va)|nao (abre|funciona|carrega|arranca|salva|guarda))\b|開かない|開けない|動かない|動きません|開きません|読み込めない|固まっ|打不开|不能用|不工作|卡住|加载不|无法|没反应|上传不了|不能上传|できない|できません|เปิดไม่ได้|เปิดไม่ขึ้น|ใช้ไม่ได้|ไม่ได้$|ไม่ทำงาน|ค้าง$/
/** "It does not open": how to open one is not the answer. */
export const saysBroken = (q: string): boolean => BROKEN.test(fold(q).replace(/[’']/g, "'"))

// What it costs can be two things here, and neither is said by a number of ours: the app, or a change of the model.
const COST = /\b(cuesta|cuestan|vale|precio|precios|tarifa|tarifas|coste|costo|costa|costen|preu|preus|cout|coute|coutent|prix|tarif|tarifs|kostet|kosten|preis|preise|prezzo|prezzi|costano|custa|custam|preco|precos|cost|costs|price|prices|pricing|gratis|gratuit|gratuito|kostenlos|for free|is it free)\b|多少钱|价格|收费|费用|免费|いくら|料金|値段|無料|ราคา|เท่าไร|เท่าไหร่|ฟรี/
/** The hour of the clock is not the hours of anybody. */
export const asksTime = (q: string): boolean => /\b(what time|que horas? (es|son|sao|e)|quina hora|quelle heure|wie spat|wieviel uhr|wie viel uhr|che ore|che ora)\b|何時ですか|几点|กี่โมง/.test(fold(q))
/** "Cuánto cuesta esto". */
export const asksCost = (q: string): boolean => COST.test(fold(q))
