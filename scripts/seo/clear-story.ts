// ─── One problem, from the first look to the client ──────────────────────────
// What the paid workspace does, for somebody who has never heard of IFC: real captures (public/screens/clear, scripts/seo/clear-captures/capture.mjs),
// one idea each, and two plain sentences. Used by the plan and sector pages.

import { localizedSrc } from '../../src/lib/blog-image-lang'
import { jpgSize, webpSize } from './jpg-size'
import { MORE_STEPS, MORE_STORY, type MoreStep } from './clear-story-more'

export type StoryLang = 'en' | 'es' | 'de' | 'fr' | 'pt' | 'it' | 'ca' | 'zh' | 'ja' | 'th'
export const STORY_STEPS = ['problems', 'clash', 'moved', 'work', 'client'] as const
export const ALL_STEPS = [...STORY_STEPS, ...MORE_STEPS] as const
export type StoryStep = (typeof ALL_STEPS)[number]
/** What it is called, what it does for you, and what is seen in the picture. */
export interface Step { h: string; p: string; alt: string }
/** `h`: one problem followed to the end. `look`: pictures that are not one story. */
interface Story { h: string; note: string; look: string; steps: Record<StoryStep, Step> }
type First = Omit<Story, 'look' | 'steps'> & { steps: Record<Exclude<StoryStep, MoreStep>, Step> }

const FIRST: Record<StoryLang, First> = {
  en: { h: 'One problem, from start to finish', note: 'Real screens of the workspace, with a sample building. It is part of the Project plan, which we set up with you.', steps: {
    problems: { h: 'You see what is wrong, and where', p: 'Open the model and the building shows its problems with numbers. Next to it, each one is explained in plain words.', alt: 'The sample building with numbers on its problems, and the list that explains them: a duct through a column, a beam in front of a window' },
    clash: { h: 'You find it before the site does', p: 'A duct goes through a column. You see it up close, you know by how much, and you decide: somebody fixes it, or it is fine as it is.', alt: 'A yellow duct going through a blue column, circled, with how far they overlap and the button to assign it' },
    moved: { h: 'You know what has changed', p: 'A new version of the model arrives. You are told what has moved, how far, and whether that part was already built.', alt: 'The structure of the building with one beam and two columns in blue, where they are now and where they were before' },
    work: { h: 'Everything has an owner and a date', p: 'Problems and tasks are in one list: what has to be done, who does it and by which day.', alt: 'List of problems and tasks, each with its picture, its day and the person who does it' },
    client: { h: 'Your client understands it', p: 'One page with the sentence you write, photos of the site and the changes marked in colour. Nothing to install.', alt: 'Page for the client with how the project is going, two photos of the site and the changes in the drawings in colour' },
  } },
  es: { h: 'Un problema, de principio a fin', note: 'Pantallas reales del espacio de trabajo, con un edificio de ejemplo. Va con el plan Proyecto, que ponemos en marcha contigo.', steps: {
    problems: { h: 'Ves qué falla y dónde', p: 'Abres el modelo y el edificio te señala sus problemas con números. Al lado, cada uno explicado con palabras normales.', alt: 'El edificio de ejemplo con números sobre sus problemas y la lista que los explica: un conducto que cruza un pilar, una viga delante de una ventana' },
    clash: { h: 'Lo descubres antes que la obra', p: 'Un conducto atraviesa un pilar. Lo ves de cerca, sabes cuánto se cruzan y decides: alguien lo arregla o está bien así.', alt: 'Un conducto amarillo que atraviesa un pilar azul, rodeado con un círculo, con cuánto se cruzan y el botón para asignarlo' },
    moved: { h: 'Sabes qué ha cambiado', p: 'Llega una versión nueva del modelo. Te dice qué se ha movido, cuánto y si esa parte ya estaba construida.', alt: 'La estructura del edificio con una viga y dos pilares en azul: dónde están ahora y dónde estaban antes' },
    work: { h: 'Cada cosa tiene responsable y fecha', p: 'Los problemas y las tareas van en una sola lista: qué hay que hacer, quién lo hace y para qué día.', alt: 'Lista de problemas y tareas, cada una con su imagen, su día y la persona que la hace' },
    client: { h: 'Tu cliente lo entiende', p: 'Una página con la frase que tú escribes, fotos de la obra y los cambios marcados en color. Sin instalar nada.', alt: 'Página para el cliente con cómo va el proyecto, dos fotos de la obra y los cambios en los planos en color' },
  } },
  de: { h: 'Ein Problem, von Anfang bis Ende', note: 'Echte Bildschirme des Arbeitsbereichs mit einem Beispielgebäude. Er gehört zum Projekt-Plan, den wir mit Ihnen einrichten.', steps: {
    problems: { h: 'Sie sehen, was nicht stimmt und wo', p: 'Sie öffnen das Modell und das Gebäude zeigt seine Probleme mit Nummern. Daneben steht jedes in einfachen Worten.', alt: 'Das Beispielgebäude mit Nummern an seinen Problemen und der Liste dazu: ein Lüftungskanal durch eine Stütze, ein Träger vor einem Fenster' },
    clash: { h: 'Sie finden es vor der Baustelle', p: 'Ein Kanal geht durch eine Stütze. Sie sehen es aus der Nähe, wissen, wie weit, und entscheiden: Jemand behebt es, oder es ist gut so.', alt: 'Ein gelber Kanal geht durch eine blaue Stütze, eingekreist, mit dem Maß der Überschneidung und der Schaltfläche zum Zuweisen' },
    moved: { h: 'Sie wissen, was sich geändert hat', p: 'Eine neue Version des Modells kommt. Sie erfahren, was sich verschoben hat, wie weit, und ob dieser Teil schon gebaut war.', alt: 'Das Tragwerk des Gebäudes mit einem Träger und zwei Stützen in Blau: wo sie jetzt sind und wo sie vorher waren' },
    work: { h: 'Alles hat eine zuständige Person und ein Datum', p: 'Probleme und Aufgaben stehen in einer Liste: was zu tun ist, wer es macht und bis wann.', alt: 'Liste mit Problemen und Aufgaben, jede mit Bild, Tag und zuständiger Person' },
    client: { h: 'Ihr Kunde versteht es', p: 'Eine Seite mit dem Satz, den Sie schreiben, Fotos der Baustelle und den Änderungen in Farbe. Ohne Installation.', alt: 'Seite für den Kunden mit dem Stand des Projekts, zwei Fotos der Baustelle und den Planänderungen in Farbe' },
  } },
  fr: { h: 'Un problème, du début à la fin', note: 'Écrans réels de l’espace de travail, avec un bâtiment d’exemple. Il fait partie de l’offre Projet, que nous mettons en place avec vous.', steps: {
    problems: { h: 'Vous voyez ce qui ne va pas, et où', p: 'Vous ouvrez la maquette et le bâtiment montre ses problèmes avec des numéros. À côté, chacun est expliqué avec des mots simples.', alt: 'Le bâtiment d’exemple avec des numéros sur ses problèmes et la liste qui les explique : une gaine à travers un poteau, une poutre devant une fenêtre' },
    clash: { h: 'Vous le trouvez avant le chantier', p: 'Une gaine traverse un poteau. Vous le voyez de près, vous savez de combien, et vous décidez : quelqu’un le corrige, ou c’est bien ainsi.', alt: 'Une gaine jaune qui traverse un poteau bleu, entourée d’un cercle, avec la mesure du croisement et le bouton pour l’attribuer' },
    moved: { h: 'Vous savez ce qui a changé', p: 'Une nouvelle version de la maquette arrive. Vous savez ce qui a bougé, de combien, et si cette partie était déjà construite.', alt: 'La structure du bâtiment avec une poutre et deux poteaux en bleu : où ils sont maintenant et où ils étaient avant' },
    work: { h: 'Chaque chose a un responsable et une date', p: 'Les problèmes et les tâches sont dans une seule liste : quoi faire, qui le fait et pour quel jour.', alt: 'Liste de problèmes et de tâches, chacun avec son image, son jour et la personne qui s’en charge' },
    client: { h: 'Votre client comprend', p: 'Une page avec la phrase que vous écrivez, des photos du chantier et les changements en couleur. Rien à installer.', alt: 'Page pour le client avec l’avancement du projet, deux photos du chantier et les changements des plans en couleur' },
  } },
  pt: { h: 'Um problema, do princípio ao fim', note: 'Ecrãs reais do espaço de trabalho, com um edifício de exemplo. Faz parte do plano Projeto, que pomos a funcionar consigo.', steps: {
    problems: { h: 'Vê o que está mal e onde', p: 'Abre o modelo e o edifício mostra os seus problemas com números. Ao lado, cada um explicado em palavras simples.', alt: 'O edifício de exemplo com números nos seus problemas e a lista que os explica: uma conduta que atravessa um pilar, uma viga à frente de uma janela' },
    clash: { h: 'Descobre-o antes da obra', p: 'Uma conduta atravessa um pilar. Vê de perto, sabe quanto se cruzam e decide: alguém corrige ou está bem assim.', alt: 'Uma conduta amarela que atravessa um pilar azul, assinalada com um círculo, com quanto se cruzam e o botão para atribuir' },
    moved: { h: 'Sabe o que mudou', p: 'Chega uma nova versão do modelo. Fica a saber o que se moveu, quanto, e se essa parte já estava construída.', alt: 'A estrutura do edifício com uma viga e dois pilares a azul: onde estão agora e onde estavam antes' },
    work: { h: 'Cada coisa tem responsável e data', p: 'Os problemas e as tarefas estão numa só lista: o que há a fazer, quem o faz e para que dia.', alt: 'Lista de problemas e tarefas, cada um com a sua imagem, o seu dia e a pessoa que o faz' },
    client: { h: 'O seu cliente percebe', p: 'Uma página com a frase que escreve, fotos da obra e as alterações marcadas a cor. Sem instalar nada.', alt: 'Página para o cliente com o estado do projeto, duas fotos da obra e as alterações nos desenhos a cor' },
  } },
  it: { h: 'Un problema, dall’inizio alla fine', note: 'Schermate reali dello spazio di lavoro, con un edificio di esempio. Fa parte del piano Progetto, che avviamo con te.', steps: {
    problems: { h: 'Vedi che cosa non va e dove', p: 'Apri il modello e l’edificio mostra i suoi problemi con dei numeri. Accanto, ognuno è spiegato con parole semplici.', alt: 'L’edificio di esempio con i numeri sui problemi e l’elenco che li spiega: un condotto attraverso un pilastro, una trave davanti a una finestra' },
    clash: { h: 'Lo scopri prima del cantiere', p: 'Un condotto attraversa un pilastro. Lo vedi da vicino, sai di quanto e decidi: qualcuno lo corregge o va bene così.', alt: 'Un condotto giallo che attraversa un pilastro blu, cerchiato, con la misura della sovrapposizione e il pulsante per assegnarlo' },
    moved: { h: 'Sai che cosa è cambiato', p: 'Arriva una nuova versione del modello. Sai che cosa si è spostato, di quanto, e se quella parte era già costruita.', alt: 'La struttura dell’edificio con una trave e due pilastri in blu: dove sono ora e dove erano prima' },
    work: { h: 'Ogni cosa ha un responsabile e una data', p: 'Problemi e attività sono in un solo elenco: che cosa fare, chi lo fa e per quale giorno.', alt: 'Elenco di problemi e attività, ognuno con la sua immagine, il giorno e la persona che se ne occupa' },
    client: { h: 'Il tuo cliente lo capisce', p: 'Una pagina con la frase che scrivi tu, le foto del cantiere e le modifiche segnate a colori. Niente da installare.', alt: 'Pagina per il cliente con l’andamento del progetto, due foto del cantiere e le modifiche ai disegni a colori' },
  } },
  ca: { h: 'Un problema, de principi a fi', note: 'Pantalles reals de l’espai de treball, amb un edifici d’exemple. Va amb el pla Projecte, que posem en marxa amb tu.', steps: {
    problems: { h: 'Veus què falla i on', p: 'Obres el model i l’edifici t’assenyala els problemes amb números. Al costat, cadascun explicat amb paraules normals.', alt: 'L’edifici d’exemple amb números sobre els problemes i la llista que els explica: un conducte que travessa un pilar, una biga davant d’una finestra' },
    clash: { h: 'Ho descobreixes abans que l’obra', p: 'Un conducte travessa un pilar. Ho veus de prop, saps quant es creuen i decideixes: algú ho arregla o ja està bé així.', alt: 'Un conducte groc que travessa un pilar blau, envoltat amb un cercle, amb quant es creuen i el botó per assignar-ho' },
    moved: { h: 'Saps què ha canviat', p: 'Arriba una versió nova del model. Et diu què s’ha mogut, quant i si aquella part ja estava construïda.', alt: 'L’estructura de l’edifici amb una biga i dos pilars en blau: on són ara i on eren abans' },
    work: { h: 'Cada cosa té responsable i data', p: 'Els problemes i les tasques van en una sola llista: què s’ha de fer, qui ho fa i per a quin dia.', alt: 'Llista de problemes i tasques, cadascuna amb la seva imatge, el dia i la persona que la fa' },
    client: { h: 'El teu client ho entén', p: 'Una pàgina amb la frase que tu escrius, fotos de l’obra i els canvis marcats en color. Sense instal·lar res.', alt: 'Pàgina per al client amb com va el projecte, dues fotos de l’obra i els canvis als plànols en color' },
  } },
  zh: { h: '一个问题，从发现到解决', note: '工作区的真实界面，使用示例建筑。它包含在项目方案中，由我们与您一起启用。', steps: {
    problems: { h: '看到哪里有问题', p: '打开模型，建筑上用数字标出问题，旁边用通俗的话逐条说明。', alt: '示例建筑上用数字标出问题，旁边的列表逐条说明：风管穿过柱子，梁挡在窗前' },
    clash: { h: '在施工之前发现', p: '风管穿过了柱子。您可以近看，知道重叠多少，然后决定：交给某人修改，或者保持原样。', alt: '黄色风管穿过蓝色柱子，用圆圈标出，显示重叠尺寸和指派按钮' },
    moved: { h: '知道改了什么', p: '收到模型的新版本后，您会知道什么移动了、移动了多少，以及那部分是否已经建好。', alt: '建筑结构中一根梁和两根柱子以蓝色显示：现在的位置和之前的位置' },
    work: { h: '每件事都有负责人和日期', p: '问题和任务在同一个列表里：要做什么、谁来做、哪天完成。', alt: '问题和任务列表，每项都有图片、日期和负责人' },
    client: { h: '客户看得懂', p: '一个页面，包含您写的一句话、现场照片和用颜色标出的变更。无需安装。', alt: '给客户的页面：项目进展、两张现场照片和用颜色标出的图纸变更' },
  } },
  ja: { h: '1つの問題を、発見から報告まで', note: 'サンプルの建物を使ったワークスペースの実際の画面です。プロジェクトプランに含まれ、一緒に立ち上げます。', steps: {
    problems: { h: '何が、どこで問題かが見える', p: 'モデルを開くと、建物の上に問題が番号で表示されます。横には、それぞれの説明がわかりやすい言葉で並びます。', alt: 'サンプルの建物の問題に番号が付き、横の一覧で説明している：柱を貫通するダクト、窓の前の梁' },
    clash: { h: '現場より先に見つかる', p: 'ダクトが柱を貫通しています。近くで見て、どれだけ重なっているかを知り、誰かが直すか、このままでよいかを決めます。', alt: '青い柱を貫通する黄色いダクトが丸で囲まれ、重なりの寸法と担当を決めるボタンがある' },
    moved: { h: '何が変わったかがわかる', p: 'モデルの新しいバージョンが届くと、何がどれだけ動いたか、その部分がすでに施工済みかがわかります。', alt: '建物の構造のうち、梁1本と柱2本が青で示されている：現在の位置と以前の位置' },
    work: { h: 'すべてに担当者と期日がある', p: '問題も作業も1つの一覧に。何を、誰が、いつまでに行うかがわかります。', alt: '問題と作業の一覧。それぞれに画像、日付、担当者がある' },
    client: { h: 'お客様にも伝わる', p: 'あなたが書いた一文、現場の写真、色で示した変更を1ページに。インストールは不要です。', alt: 'お客様向けのページ：プロジェクトの状況、現場の写真2枚、色で示した図面の変更' },
  } },
  th: { h: 'ปัญหาหนึ่งเรื่อง ตั้งแต่ต้นจนจบ', note: 'หน้าจอจริงของพื้นที่ทำงานกับอาคารตัวอย่าง รวมอยู่ในแผนโครงการ ซึ่งเราเริ่มใช้งานไปพร้อมกับคุณ', steps: {
    problems: { h: 'เห็นว่าอะไรผิดและอยู่ตรงไหน', p: 'เปิดโมเดลแล้วอาคารจะแสดงปัญหาเป็นตัวเลข ด้านข้างอธิบายแต่ละข้อด้วยคำง่าย ๆ', alt: 'อาคารตัวอย่างที่มีตัวเลขบนจุดที่มีปัญหา พร้อมรายการอธิบาย: ท่อลมทะลุเสา คานบังหน้าต่าง' },
    clash: { h: 'พบก่อนที่หน้างานจะพบ', p: 'ท่อลมทะลุเสา คุณเห็นใกล้ ๆ รู้ว่าซ้อนกันเท่าไร แล้วตัดสินใจว่าจะให้ใครแก้หรือปล่อยไว้แบบนี้', alt: 'ท่อลมสีเหลืองทะลุเสาสีน้ำเงิน มีวงกลมล้อมรอบ พร้อมระยะที่ซ้อนกันและปุ่มมอบหมาย' },
    moved: { h: 'รู้ว่าอะไรเปลี่ยนไป', p: 'เมื่อได้รับโมเดลเวอร์ชันใหม่ คุณจะรู้ว่าอะไรขยับ ขยับเท่าไร และส่วนนั้นสร้างไปแล้วหรือยัง', alt: 'โครงสร้างอาคารที่มีคานหนึ่งตัวและเสาสองต้นเป็นสีน้ำเงิน: ตำแหน่งตอนนี้และตำแหน่งเดิม' },
    work: { h: 'ทุกเรื่องมีผู้รับผิดชอบและวันกำหนด', p: 'ปัญหาและงานอยู่ในรายการเดียว: ต้องทำอะไร ใครทำ และภายในวันไหน', alt: 'รายการปัญหาและงาน แต่ละข้อมีภาพ วันที่ และผู้รับผิดชอบ' },
    client: { h: 'ลูกค้าของคุณเข้าใจ', p: 'หน้าเดียวที่มีประโยคที่คุณเขียน รูปหน้างาน และการเปลี่ยนแปลงที่ทำสีไว้ ไม่ต้องติดตั้งอะไร', alt: 'หน้าสำหรับลูกค้า แสดงความคืบหน้าของโครงการ รูปหน้างานสองรูป และการเปลี่ยนแปลงในแบบเป็นสี' },
  } },
}

export const CLEAR_STORY = Object.fromEntries((Object.keys(FIRST) as StoryLang[]).map((l) => [l, { ...FIRST[l], look: MORE_STORY[l].look, steps: { ...FIRST[l].steps, ...MORE_STORY[l].steps } }])) as Record<StoryLang, Story>

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const storySrc = (step: StoryStep, lang: StoryLang): string => localizedSrc(`/screens/clear/${step}.jpg`, true, lang)
/** The same screen as it is on a phone, where the words of the wide one would be too small. */
export const phoneSrc = (step: StoryStep, lang: StoryLang): string => storySrc(step, lang).replace(new RegExp(`/${step}(-[a-z]{2})?\\.jpg$`), `/${step}-m$1.webp`)
/** Asks for the picture at the top before the page is read: the one of the screen it is on. */
export const storyPreload = (step: StoryStep, lang: StoryLang): string => `<link rel="preload" as="image" type="image/webp" href="${storySrc(step, lang).replace(/\.jpg$/, '.webp')}" media="(min-width: 641px)" fetchpriority="high" />
  <link rel="preload" as="image" type="image/webp" href="${phoneSrc(step, lang)}" media="(max-width: 640px)" fetchpriority="high" />`
export function storyPicture(step: StoryStep, lang: StoryLang, eager = false): string {
  const src = storySrc(step, lang), { w, h } = jpgSize(src), m = phoneSrc(step, lang), ms = webpSize(m)
  return `<picture><source media="(max-width: 640px)" srcset="${m}" width="${ms.w}" height="${ms.h}" type="image/webp" /><source srcset="${src.replace(/\.jpg$/, '.webp')}" type="image/webp" /><img src="${src}" width="${w}" height="${h}" alt="${esc(CLEAR_STORY[lang].steps[step].alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async" /></picture>`
}
/** The section: each step is its words and its picture, side by side, and one above the other on a phone. */
export function storySection(lang: StoryLang, steps: readonly StoryStep[] = STORY_STEPS): string {
  const s = CLEAR_STORY[lang], one = steps.every((x) => (STORY_STEPS as readonly string[]).includes(x))
  return `<section class="cst" aria-labelledby="cst-h">
      <h2 id="cst-h">${esc(one && steps.length > 1 ? s.h : s.look)}</h2>
      <p class="cst-note">${esc(s.note)}</p>${steps.map((id) => `
      <div class="cst-step cst-${id}">
        <div><h3>${esc(s.steps[id].h)}</h3><p>${esc(s.steps[id].p)}</p></div>
        <figure>${storyPicture(id, lang)}</figure>
      </div>`).join('')}
    </section>`
}
/** `line` and `dim`: the page's own names for its border and its second text colour. */
export const storyCss = (line: string, dim: string): string => `.cst{padding:80px 0 72px}.cst-note{margin-top:8px;color:var(${dim});font-size:14px}.cst-step{display:grid;gap:16px;margin-top:40px;grid-template-columns:minmax(0,1fr)}.cst-step h3{font-size:22px;line-height:1.25;margin:0;text-wrap:balance}.cst-step p{margin:10px 0 0;color:var(${dim});max-width:44ch}.cst-step figure{margin:0;border:1px solid var(${line});border-radius:12px;overflow:hidden}.cst-step img{display:block;width:100%;height:auto}@media (min-width:900px){.cst-step{grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:48px;align-items:center;margin-top:56px}}`
