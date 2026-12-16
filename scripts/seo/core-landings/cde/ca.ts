import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE lleuger per a estudis BIM petits — fitxers i rols",
  desc: "Fitxers, carpetes, fixats i assignacions per a un equip BIM petit, amb rols en llenguatge clar i cerca Ctrl+K. Pla de pagament en accés anticipat.",
  nav: "CDE lleuger per a estudis petits",
  kicker: "Fitxers · ZIP · Estat ISO 19650 · Rols · Cerca Ctrl+K · Accés anticipat",
  h1: ["CDE lleuger", "per a estudis BIM petits"],
  lead: "Un sol lloc per als fitxers de projecte d'un estudi petit: deixa anar un ZIP i es descomprimeix en carpetes, fixa el que importa, marca el que és urgent i passa un fitxer a un company amb un comentari i una data. Els rols diuen amb paraules clares qui pot veure, editar o aprovar, i Ctrl+K troba qualsevol fitxer, persona o pantalla.",
  cta: "Uneix-te a l'accés anticipat",
  cta2: '',
  note: "Forma part dels plans de pagament, en accés anticipat. El cobrament comença el gener de 2027; fins aleshores la previsualització desa els teus fitxers en aquest dispositiu i no es cobra res.",
  shots: [
    { alt: "Secció Fitxers de l'espai de treball: la carpeta 02 Shared d'un projecte d'hospital, un model IFC marcat com a important i assignat a Marta Soler amb el comentari “Clashes with structure on level 2 — please review before Friday” i una data límit, i un full de càlcul, tots dos amb estat ISO 19650 Compartit", cap: "Una carpeta compartida d'un projecte: el model MEP està marcat, assignat amb un comentari i una data límit, i els dos fitxers porten el seu estat ISO 19650." },
    { alt: "Diàleg per crear un rol: àrees Projectes, Fitxers, Qualitat, Lliuraments, Equip i Facturació amb interruptors de veure, editar i aprovar, un resum del que la persona podrà i no podrà fer, la plaça de pagament que ocupa i un avís sobre l'eliminació", cap: "Un rol fet amb interruptors. El resum diu amb paraules clares què pot i què no pot fer la persona, i quina plaça ocupa." },
  ],
  sections: [
    {
      kind: 'steps', label: "Com funciona", h2: "D'un ZIP a un projecte ordenat, en quatre passos",
      steps: [
        ["Deixa anar els fitxers", "Fitxers, carpetes senceres o ZIP. Un ZIP es converteix en una carpeta amb el seu arbre a dins, descomprimit al navegador; els fitxers de sistema i els camins que intenten sortir de la carpeta s'ometen."],
        ["Posa'ls en ordre", "Carpetes amb color i icona, fitxers amb estat ISO 19650 (en curs, compartit, publicat, arxivat), fixats per al que obres cada dia i una marca d'important. Arrossega per moure i selecciona'n diversos per actuar sobre tots."],
        ["Passa'ls", "Assigna un fitxer a un company amb un comentari i una data límit. Cada persona té una vista «Assignat a mi» amb el que l'espera."],
        ["Troba i obre", "Cada fitxer té una portada treta del seu propi contingut i una vista ràpida: pàgines de PDF, files de full de càlcul, el contingut d'un ZIP o les dades clau d'un IFC. Obrir porta l'IFC al [visor](viewer). Ctrl+K (Cmd+K en un Mac) cerca fitxers, projectes, persones i pantalles, amb preferits i recents."],
      ],
    },
    {
      kind: 'text', label: "Inclòs", h2: "Què porta l’espai de treball",
      ps: [
        "Fitxers: ZIP descomprimits al navegador, carpetes amb color i icona, fixats, marca d’important, un fitxer assignat amb un comentari i una data límit, i una vista ràpida que també funciona al mòbil. Consulta la [guia de fitxers](helpFiles).",
        "Equip: rols amb paraules clares, un creador de rols amb interruptors de veure, editar i aprovar per àrea, i un rol diferent per a una persona en un sol projecte. Consulta la [guia d’equip](helpTeam).",
        "Cerca i marca: Ctrl+K (Cmd+K al Mac) troba fitxers, projectes, persones, pantalles i guies, amb preferits i recents. Al pla Projecte, el teu logo, nom i color surten als informes, al certificat, a l’informe de la porta de qualitat, a la matriu de compliment, a les incidències BCF i als enllaços compartits del visor. Consulta la [guia de cerca](helpSearch) i la [guia de marca](helpBrand).",
        "Cada secció té un recorregut guiat curt, i el centre d’ajuda té guies de [fluxos de treball](helpWorkflows), [llistes de control](helpChecklists), [lliuraments](helpDelivery) i [integracions](helpIntegrations), amb el registre d’auditoria, la seva exportació a CSV i webhooks signats amb HMAC-SHA256. A l’accés anticipat tot es queda en aquest navegador.",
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
          "Compartir fitxers amb l'equip encara. En l'accés anticipat tot es queda en aquest dispositiu; l'emmagatzematge compartit arriba amb el servidor de pagament.",
          "Pujar res per llegir els teus fitxers: portades, vista ràpida i descompressió de ZIP s'executen al teu navegador.",
          "Cobrar res abans del gener de 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preu", h2: "Quant costa",
      ps: [
        "Fitxers i cerca formen part dels plans de pagament; els rols per a un equip formen part del pla Projecte. El cobrament comença el gener de 2027 i els preus són a la [pàgina de preus](pricing). Uneix-t'hi a l'accés anticipat i t'escriurem quan obri.",
        "El visor, el validador i el [control de lliuraments](delivery) continuen sent gratuïts i funcionant al teu navegador.",
      ],
    },
  ],
  faq: [
    ["Què és un CDE lleuger?", "Un entorn comú de dades sense complicacions: un sol lloc per als fitxers d'un projecte, amb carpetes, estats, responsables i qui pot fer què, sense la configuració ni la formació d'una plataforma empresarial. Està pensat per a estudis i empreses petites que avui fan servir una unitat compartida."],
    ["Puc pujar un ZIP amb tot el projecte?", "Sí. Deixa anar el ZIP i es descomprimeix al navegador en una carpeta amb el mateix nom i les seves subcarpetes. Els ZIP niats es queden com a fitxers i es poden descomprimir des de la vista ràpida."],
    ["Com funcionen els rols?", "Cada persona té un rol. Un rol és un conjunt d'interruptors per àrea (projectes, fitxers, qualitat, lliuraments, equip, facturació) en tres nivells: veure, editar i aprovar. La pantalla diu amb paraules clares què podrà i què no podrà fer la persona, i si el rol ocupa una plaça de pagament."],
    ["Ja està disponible?", "És en accés anticipat: el pots provar a la previsualització de l'espai de treball, on els fitxers es queden en aquest dispositiu. El cobrament comença el gener de 2027 i compartir amb el teu equip arriba amb el servidor de pagament."],
    ["S'envien els meus fitxers enlloc?", "No en l'accés anticipat. Els fitxers es desen a l'emmagatzematge d'aquest navegador i les portades es dibuixen en local. Quan obri l'emmagatzematge compartit, els plans de pagament desen els projectes en servidors de la UE."],
  ],
  bottom: ["Posa en ordre els fitxers del teu estudi", "Pla de pagament en accés anticipat. El cobrament comença el gener de 2027."],
}
