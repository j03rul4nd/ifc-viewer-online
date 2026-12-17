// Filler of a question in the languages the app speaks: articles, pronouns,
// "how do I", "I want to", "please". Verbs that name an action (open, fix, hide)
// are NOT here: they tell commands apart. Folded (no accents).
const WORDS = `
a an the of to in on at for from with and or is are be my me i it its this that these those how do does can could would want need like please where what which when there some any into about by as you your make get
el la los las lo un una unos unas de del al en con por para y o u es son ser mi mis me yo que como donde cual cuando hay hacer hago hace puedo puede quiero necesito quisiera favor este esta esto estos estas ese esa eso se su sus le les si
els les uns unes dels als amb per i és son meu meva que com on quin quan hi ha fer faig puc vull necessito aquest aquesta aixo aquests aquestes es sa si
der die das den dem des ein eine einen einem einer und oder ist sind mein meine meinen ich mir mich wie wo was welche wann kann mochte will muss bitte zu zum zur im in am an auf mit von fur es man
le la les un une des du de et ou est sont mon ma mes je moi comment ou quel quelle quand puis peux veux voudrais faire fais svp sur avec dans pour par ce cette ces il y c d l j qu
il lo gli i un uno una dei delle degli di da in su con per e o sono mio mia miei io mi come dove quale quando c posso voglio vorrei fare faccio questo questa questi queste si
o os as um uma uns umas do da dos das no na nos nas em com por para e ou eh sao meu minha meus eu me como onde qual quando posso quero preciso fazer faco isto este esta esse essa isso
`
export const STOPWORDS: ReadonlySet<string> = new Set(WORDS.split(/\s+/).filter(Boolean))
