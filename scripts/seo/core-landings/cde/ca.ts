import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE lleuger per a estudis BIM petits — fitxers i rols",
  desc: "Els models, els plànols, les fotos d’obra i les tasques d’un estudi BIM petit, en un sol lloc. Tothom sap quin és el fitxer bo i qui el porta.",
  nav: "CDE lleuger per a estudis petits",
  kicker: "Models · Plànols · Fotos · Tasques · Un sol cercador",
  h1: ["CDE lleuger", "per a estudis BIM petits"],
  lead: "Els models, els plànols, les fotos de l’obra i les tasques, en un sol lloc. S’ha acabat buscar l’última versió al correu o preguntar qui té el plànol bo: escrius una paraula i apareix.",
  cta: "El vull per al meu estudi",
  cta2: "o obre el model d’exemple",
  note: "Va amb el pla Projecte: el posem en marxa amb tu, estudi a estudi. Deixa el teu correu i t’escrivim.",
  sections: [
    {
      kind: 'steps', label: "Com funciona", h2: "De carpetes soltes i correus a un projecte en ordre",
      steps: [
        ["Deixa anar el que tens", "Fitxers, carpetes senceres o un ZIP. Arriben a les seves carpetes, tal com estaven."],
        ["Digues quin és el bo", "Cada fitxer diu si és un esborrany, si està compartit o si és el definitiu, amb els estats de la ISO 19650. Fixa els que obres cada dia."],
        ["Passa’l", "Dones un fitxer a un company amb un comentari i una data. El veu a la seva pròpia llista, sense cap més correu."],
        ["Troba’l en segons", "Un sol cercador mira a l’edifici, als problemes i dins dels documents. Amb un clic obres el model al [visor](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Inclòs", h2: "Què porta l’espai de treball",
      ps: [
        "Fitxers que s’entenen sense obrir-los. La portada de cadascun surt del que porta dins: les primeres línies de l’acta, el plànol, el total de l’albarà. Consulta la [guia de fitxers](helpFiles).",
        "Cadascú veu el que necessita. Tu tries qui pot veure, editar o aprovar, i la pantalla ho diu amb paraules normals. Els clients i les subcontractes no ocupen cap plaça de pagament. Consulta la [guia d’equip](helpTeam).",
        "Porta el teu nom. El teu logotip i el teu color van als informes i al que obre el teu client. Consulta la [guia de marca](helpBrand) i la [guia de cerca](helpSearch).",
        "Ningú no necessita un curs. Cada part té un recorregut curt, i hi ha guies de [fluxos de treball](helpWorkflows), [llistes de control](helpChecklists), [entregues](helpDelivery) i [integracions](helpIntegrations).",
      ],
    },
    {
      kind: 'cols', label: "Què fa", h2: "Què fa, i què no",
      cols: [
        { h: "Fa", items: [
          "Desa els fitxers de cada projecte en carpetes que un equip petit entén sense formació.",
          "Dona rols en llenguatge clar: plantilles per a BIM manager, coordinador, modelador, revisor, client i subcontractista, o el teu propi rol fet amb interruptors de veure, editar i aprovar per àrea.",
          "Canvia el rol d'una persona només en un projecte, canvia o treu diverses persones alhora, i sempre manté un propietari.",
          "Compta les places que ocupa cada rol: revisors, clients i subcontractistes són places gratuïtes.",
        ] },
        { h: "No fa", items: [
          "Substituir un CDE empresarial gran amb transmittals i fluxos d'aprovació entre empreses. Està fet per als fitxers d'un estudi.",
          "Desar els fitxers en línia per a tot l’equip, encara: aquesta part està en camí. Avui cada persona desa els seus al seu navegador.",
          "Pujar res per llegir els teus fitxers: portades, vista ràpida i descompressió de ZIP s'executen al teu navegador.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preu", h2: "Quant costa",
      ps: [
        "L’espai de treball d’aquesta pàgina va amb el pla Projecte: un preu per a la teva empresa, amb tots els teus projectes. Comença amb un correu i el posem en marxa amb tu. Si treballes pel teu compte, Pro ja es compra en línia. Tots dos són a la [pàgina de preus](pricing).",
        "El visor, el validador i el [control de lliuraments](delivery) continuen sent gratuïts i funcionant al teu navegador.",
      ],
    },
  ],
  faq: [
    ["Què és un CDE lleuger?", "Un entorn comú de dades sense complicacions: un sol lloc per als fitxers d'un projecte, amb carpetes, estats, responsables i qui pot fer què, sense la configuració ni la formació d'una plataforma empresarial. Està pensat per a estudis i empreses petites que avui fan servir una unitat compartida."],
    ["Puc pujar un ZIP amb tot el projecte?", "Sí. Deixa anar el ZIP i es descomprimeix al navegador en una carpeta amb el mateix nom i les seves subcarpetes. Els ZIP niats es queden com a fitxers i es poden descomprimir des de la vista ràpida."],
    ["Com funcionen els rols?", "Cada persona té un rol. Un rol és un conjunt d'interruptors per àrea (projectes, fitxers, qualitat, lliuraments, equip, facturació) en tres nivells: veure, editar i aprovar. La pantalla diu amb paraules clares què podrà i què no podrà fer la persona, i si el rol ocupa una plaça de pagament."],
    ["Ja està disponible?", "Els plans de pagament ja són oberts. Pro i l’informe puntual es compren en línia. Aquest espai de treball va amb Projecte, que posem en marxa amb cada estudi: deixa el teu correu a la [pàgina de preus](pricing) i t’escrivim. Desar els fitxers en línia per a tot l’equip està en camí."],
    ["S'envien els meus fitxers enlloc?", "No. Els fitxers es desen en aquest navegador i les portades es dibuixen al teu ordinador. Quan es puguin desar en línia per a l’equip, seran en servidors de la UE."],
  ],
  bottom: ["Posa en ordre els fitxers del teu estudi", "Explica’ns com treballes avui i el posem en marxa amb tu."],
}
