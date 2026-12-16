import type { PageCopy } from '../types'

export const tender: PageCopy = {
  title: "Registre des exigences BIM d’appel d’offres — EIR et preuves",
  desc: "Transformez le DCE ou l’EIR en registre d’exigences, avec article et vérification, rempli par les maquettes IFC contrôlées. Gratuit, dans le navigateur.",
  nav: "Registre des exigences d’appel d’offres",
  kicker: "EIR · DCE · IDS · ISO 19650 · Gratuit, dans le navigateur",
  h1: ["Registre des exigences d’appel d’offres", "avec la preuve tirée des maquettes"],
  lead: "Chaque article écrit par le maître d’ouvrage devient une ligne : sa source, son responsable, son échéance et sa vérification. Contrôlez un IFC et les lignes qu’il couvre se remplissent avec le résultat. À tout moment vous savez ce qui est satisfait, ce qui ne l’est pas, et vous pouvez le montrer.",
  cta: "Ouvrir le registre",
  cta2: '',
  note: "Sans compte. Le registre reste dans votre navigateur et s’exporte en fichier ; ni le DCE ni les maquettes ne sont envoyés.",
  shots: [
    { alt: "Registre des exigences d’un EIR d’hôpital : huit articles avec leur numéro, leur mode de vérification (règle IDS, nom de fichier, validation manuelle, document) et leur état : satisfaite, non satisfaite, ouverte ou sans objet", cap: "Un registre créé à partir d’un EIR. Chaque ligne garde son article, sa vérification et un état qui vient de la preuve, pas d’une case cochée." },
    { alt: "Une exigence ouverte : la citation de la page 12 de l’EIR, la règle IDS IfcWall Pset_WallCommon FireRating et la preuve issue de l’IFC contrôlé : échec, 9 murs sur 57", cap: "L’exigence non satisfaite, ouverte : la phrase du document, la règle IDS qui la vérifie et le résultat sur la dernière maquette contrôlée, avec les murs en échec." },
  ],
  sections: [
    {
      kind: 'steps', label: "Comment ça marche", h2: "Du DCE à la preuve, en quatre étapes",
      steps: [
        ["Importer les exigences", "Lisez le PDF du DCE : les phrases qui obligent (doit, devra, shall, must…) sont proposées comme exigences, avec leur article et leur page. Ou importez la liste Excel ou CSV du client, ou un IDS. Rien ne compte tant qu’une personne ne l’a pas accepté."],
        ["Dire comment chacune est vérifiée", "Une règle IDS sur la maquette, le nom de fichier ISO 19650, un contrôle du portail qualité, une validation manuelle ou un document remis. Les trois premiers sont vérifiés automatiquement."],
        ["Contrôler les maquettes", "Utilisez le registre comme exigences d’un [contrôle des livrables](delivery) : chaque IFC contrôlé ajoute une preuve aux lignes qu’il couvre, avec le fichier, la date et les éléments en échec."],
        ["Rendre compte", "Exportez la matrice de conformité vers Excel ou imprimez-la, et envoyez un sujet BCF par exigence non satisfaite, éléments en échec sélectionnés, à l’outil BIM de l’auteur."],
      ],
    },
    {
      kind: 'cols', label: "Ce qu’il fait", h2: "Ce que fait le registre, et ce qu’il ne fait pas",
      cols: [
        { h: "Il fait", items: [
          "Garde la source de chaque exigence : document, page, article et phrase citée.",
          "Déduit l’état de la preuve : satisfaite, non satisfaite, ouverte. Une personne peut accorder une dérogation ou déclarer une exigence sans objet, toujours avec un motif et un nom.",
          "Privilégie les révisions récentes d’une même maquette, pour qu’un ancien échec ne masque pas une correction.",
          "Exporte le registre en fichier à partager, importer et conserver avec le projet.",
          "Met votre logo, votre nom et votre couleur sur la matrice de conformité, avec le plan Projet.",
        ] },
        { h: "Il ne fait pas", items: [
          "Lire le DCE avec de l’IA. Les propositions viennent de règles sur les phrases et chacune attend qu’une personne l’accepte.",
          "Envoyer le DCE ou les maquettes. Tout fonctionne dans le navigateur ; le registre reste dans ce navigateur jusqu’à son export.",
          "Décider de ce qui est acceptable pour vous : les exigences et les preuves sont les vôtres, et une dérogation est enregistrée comme décision, pas comme réussite.",
          "Partager le registre avec une équipe en temps réel. C’est prévu pour les offres payantes.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prix", h2: "Ce que ça coûte",
      ps: [
        "Rien. Le registre, la matrice, l’export BCF et le contrôle des livrables fonctionnent dans votre navigateur ; ils ne nous coûtent rien et restent gratuits. Les offres payantes avec un serveur partagé sont sur la [page des tarifs](pricing).",
      ],
    },
  ],
  faq: [
    ["Qu’est-ce qu’un registre des exigences d’appel d’offres ?", "La liste de toutes les exigences du DCE ou de l’EIR, chacune avec sa source, son responsable, son échéance, sa vérification et la preuve qu’elle est satisfaite. C’est ce que vous montrez au maître d’ouvrage quand il demande si le livrable est conforme."],
    ["Peut-il lire les exigences dans le PDF du DCE ?", "Il les propose : les phrases avec une obligation (doit, shall, must, deberá, muss…) dans dix langues deviennent des exigences proposées avec leur article et leur page. Chaque proposition doit être acceptée par une personne avant de compter. Aucune IA n’est utilisée et le PDF n’est pas envoyé."],
    ["Comment une exigence passe-t-elle à satisfaite ?", "Par la preuve. Une exigence vérifiée par une règle IDS, un nom de fichier ou un contrôle du portail est satisfaite quand la dernière maquette contrôlée la passe. Les exigences manuelles sont validées par une personne, avec son nom. Personne ne coche de case."],
    ["Puis-je envoyer les exigences non satisfaites à l’auteur de la maquette ?", "Oui. L’export BCF écrit un sujet par exigence non satisfaite, avec l’article, le responsable, l’échéance et les éléments en échec sélectionnés ; il s’ouvre dans Revit, Archicad ou tout autre outil BCF."],
    ["Où le registre est-il stocké ?", "Dans votre navigateur. Exportez-le en fichier pour le garder avec le projet ou l’envoyer, et importez-le sur un autre ordinateur."],
  ],
  bottom: ["Transformez le DCE en registre", "Gratuit, dans le navigateur, sans rien envoyer."],
}
