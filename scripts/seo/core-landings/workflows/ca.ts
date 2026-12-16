import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Fluxos i plantilles BIM per client — des d'IDS o EIR",
  desc: "Desa el que demana cada client com a plantilla: requisits, regles IDS, porta de qualitat, checklist i flux, proposats des del seu IDS, EIR en PDF o Excel.",
  nav: "Fluxos i plantilles BIM per client",
  kicker: "IDS · EIR en PDF · Excel · Porta de qualitat · Checklists · Accés anticipat",
  h1: ["Fluxos BIM per client", "i plantilles que reutilitzes"],
  lead: "Cada client demana el mateix a la seva manera. Porta un cop el seu IDS, el seu EIR en PDF o la seva llista en Excel i obtén una plantilla amb els requisits, les comprovacions de la porta de qualitat, un checklist i el flux, proposats perquè els revisis. El següent projecte d'aquest client en parteix, i un flux guiat mostra el pas següent com un botó.",
  cta: "Uneix-te a l'accés anticipat",
  cta2: '',
  note: "Forma part dels plans de pagament, en accés anticipat. El cobrament comença el gener de 2027; fins aleshores les plantilles i els fluxos es desen al teu navegador i no es cobra res.",
  shots: [
    { alt: "Plantilles de client a l'espai de treball: comparació de la plantilla Hospitals: EIR rev C amb Schools: BIM requirements 2026, part per part —requisits, porta de qualitat, checklist i passos del flux—, amb tres requisits que només són a la plantilla de l'hospital, i enganxar afegint el que falta", cap: "Dues plantilles de client comparades part per part. Tria què portar i si afegir el que falta o reemplaçar." },
    { alt: "Un flux guiat en curs: preparar un registre de requisits de licitació, 2 de 4 passos, els dos primers marcats sols, i el pas següent, fer servir el registre a la porta de qualitat, amb un botó per obrir-lo", cap: "Un flux en curs. Els passos es marquen sols quan la feina es fa a les eines de lliurament, i la següent acció és a un botó." },
  ],
  sections: [
    {
      kind: 'steps', label: "Com funciona", h2: "Dels documents del client a un projecte que avança sol, en quatre passos",
      steps: [
        ["Porta el que et va donar el client", "El seu IDS, l'EIR en PDF, una llista de requisits en Excel o CSV, o una plantilla anterior. Es llegeixen al teu navegador: les frases que obliguen es converteixen en requisits proposats, amb la seva clàusula i pàgina, i les regles IDS entren com a comprovacions."],
        ["Revisa la plantilla", "El registre, les comprovacions de la porta de qualitat, un checklist i els passos del flux es mostren abans de desar res. Conserva, edita o descarta cada part."],
        ["Comença un projecte amb ella", "El registre es carrega al [control de lliuraments](delivery), les seves comprovacions queden a punt per ser les regles del paquet, el flux arrenca i es crea el checklist del projecte."],
        ["Reutilitza-la", "Duplica una plantilla per a un client semblant, copia-la com a text i enganxa-la en un altre navegador, o compara dues plantilles part per part i enganxa només el que necessitis."],
      ],
    },
    {
      kind: 'cols', label: "Què fa", h2: "Què fa, i què no",
      cols: [
        { h: "Fa", items: [
          "Inclou quatre fluxos per a les feines habituals: rebre un lliurament d'un subcontractista, preparar un registre de requisits de licitació, emetre un model al client i la ronda setmanal de coordinació.",
          "Marca passos sol a partir del que les eines de lliurament gratuïtes registren en aquest navegador, com un registre desat o un lliurament decidit.",
          "Desa qualsevol flux que hagis executat com a plantilla pròpia.",
          "Porta checklists per a tu, l'equip o un projecte, amb responsable i data límit, i objectius amb meta i progrés.",
          "Permet que un revisor vegi i aprovi sense editar, amb un rol explicat amb paraules clares, i Ctrl+K salta a qualsevol secció, projecte o fitxer.",
        ] },
        { h: "No fa", items: [
          "Llegir els documents del client amb IA. Les propostes surten de regles sobre les frases i del mateix IDS, i una persona les revisa.",
          "Pujar els documents. Tot es llegeix al teu navegador.",
          "Compartir plantilles amb l'equip automàticament encara. Avui es copien i s'enganxen; les plantilles compartides arriben amb el servidor de pagament.",
          "Cobrar res abans del gener de 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preu", h2: "Quant costa",
      ps: [
        "Fluxos, plantilles de client, checklists i objectius formen part dels plans de pagament. El cobrament comença el gener de 2027 i els preus són a la [pàgina de preus](pricing). Uneix-t'hi a l'accés anticipat i t'escriurem quan obri.",
        "El registre de licitació, la porta de qualitat i el [control de lliuraments](delivery) que mouen aquests fluxos continuen sent gratuïts.",
      ],
    },
  ],
  faq: [
    ["Què és una plantilla de client?", "El que vas acordar amb un client, tot junt: el registre de requisits amb les seves regles IDS, les comprovacions de la porta de qualitat, un checklist i el flux. El següent projecte d'aquest client en parteix en lloc d'una pàgina en blanc."],
    ["Pot crear la plantilla a partir de l'EIR del client?", "En proposa una. Les frases amb una obligació (haurà de, shall, must, is required to…) de l'EIR en PDF es converteixen en requisits amb la seva clàusula i pàgina, una llista en Excel o CSV es llegeix fila a fila i un IDS entra com a regles. Ho revises tot abans de desar. No es fa servir IA."],
    ["Puc copiar una plantilla d'un client a un altre?", "Sí. Duplica-la, copia-la com a text i enganxa-la en un altre lloc, o compara dues plantilles part per part (requisits, porta, checklist, passos) i enganxa afegint el que falta o reemplaçant."],
    ["Com sap un flux que un pas està fet?", "Alguns passos es marquen sols a partir del que les eines de lliurament deixen en aquest navegador: un registre desat o revisat, una política de porta desada, una decisió de lliurament registrada. La resta els marques tu."],
    ["Ja està disponible?", "És en accés anticipat, a la previsualització de l'espai de treball, amb tot desat al teu navegador. El cobrament comença el gener de 2027."],
  ],
  bottom: ["Comença el proper projecte de cada client des d'una plantilla", "Pla de pagament en accés anticipat. El cobrament comença el gener de 2027."],
}
