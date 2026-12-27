import type { BlogPost } from '../blog-posts'
import { buildBuiltModelPosts, type BuiltModelsText } from '../blog-built-models-en'

const CA: BuiltModelsText = {
  lang: 'ca',
  category: 'Eines i comparatives',
  posts: [
    {
      title: 'Model BIM d’un pont: una passera a Kyoto per obrir i desmuntar',
      seoTitle: 'Model BIM d’un pont en IFC per descarregar',
      seoDescription: 'Una passera completa en IFC 4.3: pilons, recolzaments, bigues, tauler i baranes. Obre-la sobre el riu Kamo al navegador, desmunta-la i descarrega-la.',
      excerpt: 'Kyoto va anunciar una passera aquí i després va dir que no. En vam dibuixar una altra, inventada, per veure dues coses: com s’ordena un pont en IFC i què li fa un pont a una vista.',
      heroAlt: 'Model IFC d’una passera d’acer sobre el riu Kamo a Kyoto, amb els turons al darrere i teulades al davant',
      keywords: ['model bim pont', 'ponts bim', 'pont ifc', 'ifc 4.3 pont', 'fitxer ifc d’exemple', 'IfcBridge', 'IfcBridgePart', 'passera 3d', 'bim infraestructures'],
      faqs: [
        { q: 'Quina versió d’IFC necessito per a un pont?', a: 'IFC 4.3. Té IfcBridge i les seves parts. Els fitxers en IFC2x3 o IFC4 solen guardar un pont com a edifici o com a objectes genèrics.' },
        { q: 'En què es diferencien IfcBridge i IfcBridgePart?', a: 'IfcBridge és l’obra sencera. IfcBridgePart la divideix: fonaments, estreps, piles, superestructura i tauler. Les bigues, lloses i baranes pertanyen a una part.' },
        { q: 'On descarrego un pont IFC d’exemple?', a: 'Aquí: obre l’escena i descarrega el fitxer, d’uns 4 MB. buildingSMART també publica ponts d’exemple a GitHub.' },
        { q: 'És el pont que Kyoto volia fer als anys noranta?', a: 'No. És un pont inventat en un lloc públic, i no copia aquell disseny.' },
      ],
      refNotes: ['Com la ciutat va anunciar aquí una passera el 1996 i la va retirar el 1998.', 'Els noms que pot tenir una part d’un pont: estrep, tauler, fonament, pila, superestructura i altres.', 'Riu, camins, carrers i edificis, dels seus col·laboradors (ODbL).'],
      intro: [
        'Un model de pont en IFC és un IfcBridge dividit en parts: fonaments, estreps, piles, superestructura i tauler. Cada part conté les seves bigues, recolzaments, lloses i baranes.',
        'Aquí en tens un de complet, sobre el riu Kamo a Kyoto. És inventat. El riu, els carrers i les cases del voltant surten del mapa.',
      ],
      open: ['Pots ', 'obrir la passera sobre el riu', ' al navegador, sense compte, i descarregar el fitxer.'],
      takeaways: [
        'Un pont no té plantes. El seu arbre va per parts, dels fonaments al tauler.',
        'Més de la meitat del formigó és als fonaments, on ningú no el veurà.',
        'El fitxer respon a les preguntes de quantitat. El mapa, a les del lloc.',
        'El que ningú no ha calculat també és escrit al fitxer.',
      ],
      parts: [
        {
          h: 'El pont al qual Kyoto va dir que no',
          p: [
            ['El 1996 l’alcalde de Kyoto va anunciar una passera en aquest lloc, inspirada en el Pont des Arts de París. Molta gent s’hi va oposar: a la còpia, a perdre la vista dels turons, a omplir més els carrerons. El pla ', 'es va retirar el 1998', '.'],
            'No prenem partit, i el nostre pont no és aquell disseny. Però la pregunta és bona. Què li faria un pont a aquesta vista? Un plànol en paper blanc no pot respondre-hi. Un model posat al seu lloc almenys l’ensenya, i per a això hi ha la imatge de dalt: mou la vora.',
          ],
        },
        {
          h: 'Com s’ordena un pont en IFC',
          p: [['Un edifici va per plantes. Un pont va per parts, i IFC 4.3 ', 'té una llista de noms per a elles', '. El nostre en fa servir cinc tipus en set parts:']],
          table: {
            headers: ['Part', 'Què conté', 'Elements'],
            rows: [
              ['Fonaments', '20 pilons perforats, 4 enceps i les seves armadures', '64'],
              ['Dos estreps', 'Murs de pedra, escales, rampes plegades, baranes i 2 recolzaments cadascun', '44'],
              ['Dues piles', 'Fust, capçal i 2 recolzaments cadascuna', '8'],
              ['Superestructura', 'Dues bigues d’acer per trams, travessers, mènsules i unions cargolades', '157'],
              ['Tauler', 'Taulons, baranes, llums, bancs i juntes de dilatació', '150'],
            ],
          },
          after: 'Són 423 elements. Fes clic en qualsevol i l’arbre s’obre per la seva part, així sempre saps on ets.',
        },
        {
          h: 'Del piló al passamà',
          p: [
            'Segueix el pes d’una persona cap avall. Taulons, un travesser d’acer, una biga, un recolzament de goma, la pila, l’encep, els pilons, el terreny. Cada pas és un objecte amb la seva pròpia classe, i pots fer clic en tots.',
            'Fixa’t en dues coses. La biga guanya cantell sobre les piles, de 0,65 a 1,15 metres, perquè és allà on més treballa. I mai no toca la pedra: descansa en vuit recolzaments, quatre fileres de dos, perquè l’acer pugui créixer a l’estiu.',
          ],
        },
        {
          h: 'Què expliquen les quantitats',
          p: ['El fitxer porta les seves pròpies quantitats, així que ningú no ha de mesurar el model a mà:'],
          table: {
            headers: ['Pregunta', 'Resposta al fitxer'],
            rows: [
              ['Longitud i com es reparteix', '68 m: 18 + 32 + 18'],
              ['Acer de l’estructura', '61,3 tones'],
              ['Formigó', '582,5 m³'],
              ['Pilons, tots junts', '252 m'],
              ['Superfície del tauler', '265 m²'],
              ['Pendent del tauler i de les rampes', '1:20 i 1:12'],
            ],
          },
          after: 'Mira el formigó. En un pont que sembla tan lleuger, 332 d’aquests metres cúbics són pilons i enceps, sota terra, on cap imatge de projecte no els ensenya.',
        },
        {
          h: 'Què només t’explica el mapa',
          p: ['Res d’això no és al fitxer IFC. Apareix quan el pont és al seu lloc:'],
          list: [
            'L’extrem oest arriba a un parc petit, a uns passos de Pontochō. Aquell carreró és estret, i hi passaria més gent.',
            'L’extrem est arriba al costat d’un carrer amb un tren i un canal a sota. El mapa sap per on passen, no a quina fondària. Els nostres pilons es queden al costat del riu.',
            'El camí del riu continua per sota del pont, així que algú el mirarà des de baix. La part inferior també és una façana.',
          ],
        },
        {
          h: 'Revisa el fitxer del teu pont',
          p: [['Si el teu pont ve d’un altre programa, mira primer aquestes sis coses. El que va canviar a l’estàndard és a la ', 'nostra guia d’IFC 4.3', '.']],
          steps: [
            { title: 'La versió', body: 'IFC4X3 a la capçalera. En versions anteriors no existeix IfcBridge.' },
            { title: 'Les parts', body: 'IfcBridgePart amb el seu tipus: PIER, DECK i la resta. Una sola part anomenada «Pont» amb tot a dins no ajuda ningú.' },
            { title: 'Classes de debò', body: 'Els recolzaments com a IfcBearing i els pilons com a IfcPile. Si tot és IfcBuildingElementProxy, no es pot demanar cap quantitat per classe.' },
            { title: 'Quantitats', body: 'Longituds, volums i pesos al fitxer, no només en un full a part.' },
            { title: 'El lloc', body: 'Una conversió cartogràfica amb el codi correcte. Per a Kyoto és EPSG:6674. Obre el fitxer al mapa i mira els dos extrems.' },
            { title: 'El que falta', body: 'Digues què no s’ha calculat ni aixecat. El nostre té un conjunt de propietats només per a això.' },
          ],
        },
      ],
      shots: [
        { alt: 'El riu Kamo amb la passera d’acer inventada de riba a riba', caption: 'Arrossega la vora: el riu com és avui i amb el nostre pont inventat.', before: { alt: 'El riu Kamo entre Sanjō i Shijō, sense pont', labels: ['Avui', 'Amb el pont'] } },
        { alt: 'Passera IFC amb un color per part: pilons en marró, estreps en groc, piles en verd, bigues en vermell i tauler en blau, sobre un bloc de terreny', caption: 'El mateix fitxer, amb un color per a cada tipus de part. En marró, els fonaments, sota terra.' },
        { alt: 'Secció del terreny en una pila de la passera: pilons, encep, fust, recolzament, biga, tauler i barana', caption: 'Secció a la pila oest. Les cotes del terreny surten del relleu; la longitud dels pilons és suposada.' },
        { alt: 'La passera IFC sola, de perfil, amb els seus pilons, piles, estreps i fanals', caption: 'El pont sencer de perfil, sense res al voltant.' },
        { alt: 'La passera des del camí al costat del riu Kamo, a l’alçada dels ulls, amb arbres a la riba', caption: 'Des del camí del riu, a l’alçada d’una persona. Aquesta és la vista per la qual es va discutir.' },
      ],
      honest: { title: 'Un model per mirar, no un projecte', text: 'Ningú no va calcular càrregues, vibracions, crescudes ni soscavació, i no hi va haver estudi del terreny. Tampoc no vam revisar les normes japoneses. El fitxer ho diu al seu propi conjunt de propietats. No hi construeixis res.' },
      limitsH: 'El que no fa',
      limits: [
        'No té alineació. El nostre visor llista IfcAlignment però no el dibuixa, així que les formes són sòlids normals.',
        'No diu si el pont seria una bona idea. Només ensenya què es veuria.',
        'La fondària del tren i del canal no és al mapa, així que el model no pot comprovar-ne la distància.',
      ],
      toolWhy: 'Obre el teu propi pont, en IFC 4.3 o anterior. Gratis i sense pujar res.',
    },
  ],
}

export const BUILT_MODEL_POSTS_CA: BlogPost[] = buildBuiltModelPosts(CA)
