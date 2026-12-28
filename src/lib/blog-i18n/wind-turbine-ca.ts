import { buildWindTurbinePost, type WindTurbineText } from '../blog-wind-turbine-en'

const CA: WindTurbineText = {
  lang: 'ca',
  category: 'Eines i comparatives',
  post: {
    title: 'Aerogenerador en IFC: 40 torres antigues i una de nova',
    seoTitle: 'Model IFC d’un aerogenerador per obrir i tallar',
    seoDescription: 'Un aerogenerador IFC en una serra real, vora els dels anys 90. Mira quines classes IFC cal usar, talla’l per veure l’interior i compara les mides.',
    excerpt: 'En una serra de Navarra hi ha 40 aerogeneradors dels anys 90. Al costat n’hem posat un de la mida d’avui, en un fitxer IFC que pots obrir, tallar i veure per dins.',
    heroAlt: 'Un gran aerogenerador modern en una serra amb la llum càlida del vespre i, al darrere, una filera d’altres de molt més petits dels anys 90',
    keywords: ['aerogenerador IFC', 'aerogenerador BIM', 'model 3D aerogenerador', 'parc eòlic BIM', 'mida d’un aerogenerador', 'impacte visual parc eòlic', 'fonament d’aerogenerador', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Quina classe IFC té un aerogenerador?', a: 'IFC 4.3 no en té cap de pròpia. Fem servir un IfcFacility per al conjunt i classes generals per a les parts, i cada part diu al seu tipus què és.' },
      { q: 'Quant fa un aerogenerador modern comparat amb un dels anys 90?', a: 'En aquest exemple, 199,5 metres fins a la punta de la pala, contra 59,5 metres.' },
      { q: 'Hi ha previst un aerogenerador nou a la serra del Perdó?', a: 'No coneixem cap projecte així. El model és inventat i només hi és per comparar mides.' },
      { q: 'Puc fer servir aquestes imatges per tramitar un permís?', a: 'No. Per a això calen fotomuntatges verificats, fets amb el mètode que demani l’administració.' },
    ],
    refNotes: ['La pàgina de l’empresa propietària sobre el parc: 40 aerogeneradors de 500 kW amb la boixa a 40 metres, els sis primers des del desembre de 1994.', 'Una pregunta de 2022 sobre quines classes cal usar per a un aerogenerador, amb opinions diferents.', 'La classe per a una màquina que converteix energia mecànica en electricitat.', 'Els aerogeneradors antics, la carretera i els camins, obra dels seus col·laboradors (ODbL).'],
    intro: [
      'Costa de saber com és de gran un aerogenerador. En un plànol és un número, i dalt d’una serra no hi ha res al costat per comparar-lo.',
      'Aquí sí. La serra del Perdó, a prop de Pamplona, té 40 aerogeneradors des dels anys 90. Al costat n’hem posat un de la mida d’avui, en un fitxer IFC.',
    ],
    open: ['Pots ', 'obrir la serra amb l’aerogenerador', ' al teu navegador, sense compte. Els antics venen del mapa. El nou és inventat i ningú no el planeja allà.'],
    takeaways: [
      'IFC 4.3 no té cap classe per a aerogeneradors. Es construeix amb classes generals i es diu què és cada part.',
      'Tres aerogeneradors de la mida d’avui tenen tanta potència nominal com els 40 antics.',
      'A 3,4 quilòmetres, el nou es veu igual d’alt que un d’antic a 1 quilòmetre.',
      'Gairebé tot el que l’aguanta és sota l’herba: una sabata de 24 metres d’ample.',
    ],
    parts: [
      {
        h: 'Dues mides, amb trenta anys de diferència',
        p: [['Els sis primers aerogeneradors d’aquesta serra es van posar en marxa el desembre de 1994. ', 'L’empresa propietària els descriu', ' com els més grans del món en aquell moment. Al costat d’un d’avui semblen maquetes.']],
        table: {
          headers: ['', 'Els de la serra', 'El nou'],
          rows: [
            ['Alçada de la boixa', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Punta de la pala', '59,5 m', '199,5 m'],
            ['Potència nominal', '500 kW', '6.800 kW'],
          ],
        },
        after: 'El rotor dels antics és una suposició nostra, segons la mida habitual d’aquesta classe. Quaranta per 500 quilowatts són 20 megawatts. Tres per 6,8 són 20,4.',
      },
      {
        h: 'IFC no té cap classe per a aerogeneradors',
        p: [
          ['Els ponts, les carreteres i els ferrocarrils tenen classes pròpies a IFC 4.3. Els aerogeneradors no. ', 'Algú ho va preguntar al fòrum de l’estàndard', ' el 2022, i no hi va haver acord sobre una única resposta.'],
          ['Per això aquesta és una manera raonable de fer-ho, no l’única. No classifiquis l’aerogenerador sencer com a generador: ', 'aquesta classe és per a la màquina', ' que produeix l’electricitat, i aquesta màquina va a dins.'],
        ],
        table: {
          headers: ['Part', 'Classe', 'Tipus'],
          rows: [
            ['L’aerogenerador sencer', 'IfcFacility', 'Aerogenerador'],
            ['Sabata', 'IfcFooting', 'PAD_FOOTING'],
            ['128 perns d’ancoratge', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Torre de cinc trams', 'IfcElementAssembly', 'MAST'],
            ['Rotor i les seves tres pales', 'IfcElementAssembly, IfcMember', 'Noms posats per nosaltres'],
            ['Generador', 'IfcElectricGenerator', 'Nom posat per nosaltres'],
            ['Transformador', 'IfcTransformer', 'VOLTAGE'],
            ['Ascensor', 'IfcTransportElement', 'ELEVATOR'],
            ['Llums vermells', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'Els números del conjunt, com l’alçada de la boixa i l’àrea escombrada, són en un grup de propietats nostre. Un altre programa el pot llegir, però no el reconeixerà pel nom.',
      },
      {
        h: 'La sala de màquines, oberta',
        p: ['A 118 metres d’alçada hi ha una sala tan llarga com un autobús. El recorregut en treu un costat i veus com el vent es converteix en electricitat, d’esquerra a dreta:'],
        steps: [
          { title: 'Rotor i eix principal', body: 'Les tres pales giren a poc a poc i amb molta força.' },
          { title: 'Multiplicadora', body: 'Converteix el gir lent en ràpid, com les marxes d’una bicicleta.' },
          { title: 'Generador', body: 'Produeix l’electricitat, a 690 volts.' },
          { title: 'Transformador', body: 'La puja a 30.000 volts, perquè pugui viatjar per cables més prims.' },
        ],
      },
      {
        h: 'Torre avall i sota l’herba',
        p: [
          'La torre és un tub d’acer de 4,3 metres d’ample al peu. A dins hi ha una escala que puja fins als 113 metres, un ascensor per a dues persones i els cables que baixen.',
          'El que ningú no veu quan passeja és la sabata. En aquest model és una peça rodona de formigó de 24 metres d’ample i 582 metres cúbics. A sobre s’hi torna a posar la terra, i l’herba creix una altra vegada.',
          'No l’hem calculada. Una sabata real depèn del terreny, i abans algú hi ha de fer sondejos.',
        ],
      },
      {
        h: 'Com es veu de gran des de lluny?',
        p: ['Depèn de l’angle, i aquest angle es pot calcular. La lluna plena fa més o menys mig grau d’ample. Compara:'],
        table: {
          headers: ['Des de', 'Un d’antic', 'El nou'],
          rows: [['1 km', '3,4°', '11,3°'], ['5 km', '0,7°', '2,3°'], ['15 km', '0,2°', '0,8°']],
        },
        after: 'Són alçades en terreny pla, del peu a la punta. Les muntanyes en tapen una part, i la calitja en tapa més. La imatge ho mostra a 5 quilòmetres, amb una part ampliada.',
      },
      {
        h: 'El llum vermell de la nit',
        p: ['Al sostre hi ha dos llums vermells que avisen els avions. Al fitxer són objectes com els altres, i la vista nocturna del visor els encén.'],
      },
      {
        h: 'Fes-ho amb el teu aerogenerador',
        p: ['Funciona igual amb el model d’un fabricant o amb el teu:'],
        steps: [
          { title: 'Exporta’l a IFC', body: 'IFC 4.3 és la millor opció si vols incloure infraestructures i moviments de terres. Les versions anteriors també s’obren.' },
          { title: 'Dona-li el seu lloc', body: 'Si el fitxer porta coordenades, cau a la seva serra, a l’alçada del terreny.' },
          { title: 'Mira’l des d’on viu la gent', body: 'Ves al poble més proper al mapa i gira’t.' },
        ],
        after: ['Si cau en un lloc equivocat, ', 'comprova primer les coordenades', '.'],
      },
    ],
    shots: [
      { alt: 'La mateixa serra amb un aerogenerador nou, molt més alt que la filera d’antics que hi ha al darrere', caption: 'Arrossega la vora: la serra avui i amb un aerogenerador de la mida actual.', before: { alt: 'La serra del Perdó amb la seva filera d’aerogeneradors antics', labels: ['Avui', 'Amb un de nou'] } },
      { alt: 'Vista frontal d’un aerogenerador nou molt alt al costat d’un d’antic i petit, amb un detall ampliat d’una persona al peu', caption: 'El nou i l’antic, l’un al costat de l’altre. Al requadre, ampliada: una persona al peu de la torre.' },
      { alt: 'Sala de màquines de l’aerogenerador oberta per un costat, amb eix, multiplicadora, generador i transformador', caption: 'La sala de màquines, oberta. Les mides i la disposició són suposades.' },
      { alt: 'Peu de la torre obert, amb armaris elèctrics, la cabina groga de l’ascensor, una escala i cables', caption: 'L’entrada: armaris, ascensor i escala.' },
      { alt: 'El terreny tallat sota la torre, amb la sabata ampla i rodona en marró fosc', caption: 'El que queda sota l’herba. El tall del formigó està dibuixat en marró fosc.' },
      { alt: 'Una persona amb jaqueta groga al costat de l’escala d’entrada i la torre blanca', caption: 'Una persona d’1,75 metres a la porta.' },
      { alt: 'Paisatge vist a cinc quilòmetres, amb la serra ampliada en un requadre on l’aerogenerador nou sobresurt entre els antics', caption: 'A 5 quilòmetres. El requadre amplia tres vegades el centre de la imatge.' },
      { alt: 'La part de dalt de l’aerogenerador de nit, amb dos llums vermells encesos i els antics al darrere', caption: 'Els llums vermells de nit.' },
    ],
    honest: { title: 'Inventat i sense calcular', text: 'L’aerogenerador nou no és un projecte i no copia cap fabricant. No hem comprovat vent, càrregues, sòl ni xarxa elèctrica. El mapa dibuixa els antics que són a prop del model, no els 40, i amb una mida estimada, perquè OpenStreetMap només en dona la potència.' },
    limitsH: 'El que no fa',
    limits: [
      'Les pales estan quietes. Un fitxer IFC no guarda moviment, i l’escena no té dades de vent.',
      'No diu res sobre el soroll ni sobre el parpelleig de les ombres.',
      'No és un fotomuntatge verificat. L’administració te’n demanarà un.',
    ],
    toolWhy: 'Obre l’IFC del teu aerogenerador o del teu edifici i posa’l a la seva muntanya. Gratis, i no es puja res.',
  },
}

export const WIND_TURBINE_POST_CA = buildWindTurbinePost(CA)
