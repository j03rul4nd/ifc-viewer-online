import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "Registre de requisits de licitació BIM — de l’EIR a la prova",
  desc: "Converteix el plec o l’EIR en un registre de requisits amb la seva clàusula i com es verifica, omplert pels models IFC que comproves. Gratuït, al navegador.",
  nav: "Registre de requisits de licitació",
  kicker: "EIR · Plecs · IDS · ISO 19650 · Gratuït, al navegador",
  h1: ["Registre de requisits de licitació", "amb l’evidència dels models"],
  lead: "Cada clàusula que va escriure el client es converteix en una línia: d’on surt, qui en respon, quan venç i com es verifica. Comprova un IFC i les línies que cobreix s’omplen amb el resultat. En qualsevol moment saps què es compleix, què no, i ho pots demostrar.",
  cta: "Obre el registre",
  cta2: '',
  note: "Sense compte. El registre es desa al teu navegador i s’exporta com a fitxer; ni els plecs ni els models es pugen.",
  shots: [
    { alt: "Registre de requisits d’un EIR d’hospital: vuit clàusules amb el número d’apartat, com es verifica cadascuna (regla IDS, nom de fitxer, signatura manual, document) i l’estat: complert, no complert, obert o no aplicable", cap: "Un registre creat a partir d’un EIR. Cada línia guarda la clàusula, com es verifica i un estat que surt de l’evidència, no d’una casella." },
    { alt: "Un requisit obert: la cita de la pàgina 12 de l’EIR, la regla IDS IfcWall Pset_WallCommon FireRating i l’evidència de l’IFC comprovat: fallit, 9 de 57 murs", cap: "El requisit no complert, obert: la frase del document, la regla IDS que el comprova i el resultat a l’últim model comprovat, amb els murs que fallen." },
  ],
  sections: [
    {
      kind: 'steps', label: "Com funciona", h2: "Del plec a la prova, en quatre passos",
      steps: [
        ["Porta els requisits", "Llegeix el PDF del plec: les frases que obliguen (haurà de, caldrà, shall, must…) es proposen com a requisits, amb la clàusula i la pàgina. O importa l’Excel o CSV del client, o un IDS. Res no compta fins que una persona ho accepta."],
        ["Digues com es verifica cadascun", "Una regla IDS sobre el model, el nom de fitxer ISO 19650, una comprovació de la porta de qualitat, una signatura manual o un document lliurat. Les tres primeres es comproven soles."],
        ["Comprova els models", "Fes servir el registre com a requisits d’un [control de lliuraments](delivery): cada IFC comprovat afegeix evidència a les línies que cobreix, amb el fitxer, la data i els elements que fallen."],
        ["Informa", "Exporta la matriu de compliment a Excel o imprimeix-la, i envia una incidència BCF per cada requisit no complert, amb els elements que fallen seleccionats, a l’eina BIM de l’autor."],
      ],
    },
    {
      kind: 'cols', label: "Què fa", h2: "Què fa el registre, i què no",
      cols: [
        { h: "Fa", items: [
          "Guarda l’origen de cada requisit: document, pàgina, clàusula i la frase citada.",
          "Dedueix l’estat de l’evidència: complert, no complert, obert. Una persona pot dispensar un requisit o marcar-lo com a no aplicable, sempre amb motiu i nom.",
          "Dona prioritat a les revisions noves del mateix model sobre les antigues, perquè una fallada vella no amagui una correcció.",
          "Exporta el registre com a fitxer per compartir-lo, importar-lo i desar-lo amb el projecte.",
          "Posa el teu logo, nom i color a la matriu de compliment, al pla Projecte.",
        ] },
        { h: "No fa", items: [
          "Llegir el plec amb IA. Les propostes surten de regles sobre les frases i cadascuna espera que una persona l’accepti.",
          "Pujar el plec ni els models. Tot funciona al navegador; el registre viu en aquest navegador fins que l’exportes.",
          "Decidir què és acceptable per a tu: els requisits i l’evidència són teus, i una dispensa queda com a decisió, no com a aprovat.",
          "Compartir el registre amb un equip en temps real. Està previst per als plans de pagament.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Preu", h2: "El que costa",
      ps: [
        "Res. El registre, la matriu, l’exportació BCF i el control de lliuraments funcionen al teu navegador, de manera que no ens costen res i continuen sent gratuïts. Els plans de pagament que afegeixen un servidor compartit són a la [pàgina de preus](pricing).",
      ],
    },
  ],
  faq: [
    ["Què és un registre de requisits de licitació?", "Una llista de cada requisit del plec o de l’EIR, amb l’origen, el responsable, la data límit, com es verifica i l’evidència que es compleix. És el que ensenyes al client quan pregunta si el lliurament compleix."],
    ["Pot llegir els requisits del PDF del plec?", "Els proposa: les frases amb una obligació (haurà de, shall, must, deberá, muss…) en deu idiomes es converteixen en requisits proposats amb la clàusula i la pàgina. Cada proposta l’ha d’acceptar una persona abans de comptar. No s’usa IA i el PDF no es puja."],
    ["Com es marca un requisit com a complert?", "Amb evidència. Un requisit verificat per una regla IDS, un nom de fitxer o una comprovació de la porta es compleix quan l’últim model comprovat el passa. Els manuals els signa una persona amb el seu nom. Ningú no marca cap casella."],
    ["Puc enviar els requisits no complerts a l’autor del model?", "Sí. L’exportació BCF escriu una incidència per requisit no complert, amb la clàusula, el responsable, la data límit i els elements que fallen seleccionats, i s’obre a Revit, Archicad o qualsevol altra eina BCF."],
    ["On es desa el registre?", "Al teu navegador. Exporta’l com a fitxer per desar-lo amb el projecte o enviar-lo, i importa’l en un altre ordinador."],
  ],
  bottom: ["Converteix el plec en un registre", "Gratuït, al navegador, sense pujar res."],
}
