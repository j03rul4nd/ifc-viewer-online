import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE léger pour petites agences BIM — fichiers et rôles",
  desc: "Maquettes, plans, photos de chantier et tâches d’un petit bureau BIM au même endroit. Chacun sait quel fichier est le bon, qui s’en charge et pour quand.",
  nav: "CDE léger pour petites agences",
  kicker: "Maquettes · Plans · Photos · Tâches · Une seule recherche",
  h1: ["CDE léger", "pour petites agences BIM"],
  lead: "Les maquettes, les plans, les photos du chantier et les tâches au même endroit. Fini de chercher la dernière version dans les e-mails ou de demander qui a le bon plan : vous tapez un mot et il apparaît.",
  cta: "Je le veux pour mon bureau",
  cta2: "ou ouvrir le modèle d’exemple",
  note: "Inclus dans l’offre Projet : nous la mettons en place avec vous, bureau par bureau. Laissez votre e-mail et nous vous écrivons.",
  sections: [
    {
      kind: 'steps', label: "Comment ça marche", h2: "Des dossiers épars et des e-mails à un projet en ordre",
      steps: [
        ["Déposez ce que vous avez", "Des fichiers, des dossiers entiers ou un ZIP. Ils arrivent dans leurs dossiers, tels qu’ils étaient."],
        ["Dites lequel est le bon", "Chaque fichier indique s’il est un brouillon, partagé ou définitif, avec les statuts de l’ISO 19650. Épinglez ceux que vous ouvrez chaque jour."],
        ["Transmettez-le", "Vous confiez un fichier à un collègue avec un commentaire et une date. Il le voit dans sa propre liste, sans un e-mail de plus."],
        ["Retrouvez-le en quelques secondes", "Une seule recherche regarde dans le bâtiment, dans les problèmes et dans les documents. Un clic ouvre la maquette dans la [visionneuse](viewer)."],
      ],
    },
    {
      kind: 'text', label: "Inclus", h2: "Ce que comprend l’espace de travail",
      ps: [
        "Des fichiers que l’on comprend sans les ouvrir. La couverture de chacun vient de son contenu : les premières lignes du compte rendu, le plan, le total du bon de livraison. Voir le [guide des fichiers](helpFiles).",
        "Chacun voit ce dont il a besoin. Vous choisissez qui peut voir, modifier ou approuver, et l’écran le dit avec des mots simples. Les clients et les sous-traitants n’occupent pas de place payante. Voir le [guide de l’équipe](helpTeam).",
        "Il porte votre nom. Votre logo et votre couleur figurent sur les rapports et sur ce que votre client ouvre. Voir le [guide de la marque](helpBrand) et le [guide de la recherche](helpSearch).",
        "Personne n’a besoin de formation. Chaque partie a une courte visite, et il existe des guides pour les [workflows](helpWorkflows), les [checklists](helpChecklists), les [livraisons](helpDelivery) et les [intégrations](helpIntegrations).",
      ],
    },
    {
      kind: 'cols', label: "Ce qu’il fait", h2: "Ce qu’il fait, et ce qu’il ne fait pas",
      cols: [
        { h: "Il fait", items: [
          "Garde les fichiers de chaque projet dans des dossiers qu’une petite équipe suit sans formation.",
          "Propose des rôles en langage clair : modèles pour BIM manager, coordinateur, modeleur, relecteur, client et sous-traitant, ou votre propre rôle construit avec des interrupteurs voir, modifier et approuver par domaine.",
          "Change le rôle d’une personne sur un seul projet, modifie ou retire plusieurs personnes à la fois, et garde toujours un propriétaire.",
          "Compte les sièges qu’occupe un rôle : relecteurs, clients et sous-traitants sont des sièges gratuits.",
        ] },
        { h: "Il ne fait pas", items: [
          "Remplacer un grand CDE d’entreprise avec transmittals et circuits d’approbation entre sociétés. Il est fait pour les fichiers d’une agence.",
          "Conserver déjà les fichiers en ligne pour toute l’équipe : cette partie arrive. Aujourd’hui, chacun garde les siens dans son navigateur.",
          "Envoyer quoi que ce soit pour lire vos fichiers : vignettes, aperçu rapide et décompression des ZIP se font dans votre navigateur.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prix", h2: "Ce que ça coûte",
      ps: [
        "L’espace de travail de cette page fait partie de l’offre Projet : un prix pour votre entreprise, avec tous vos projets. Tout commence par un e-mail, et nous le mettons en place avec vous. Si vous travaillez seul, Pro s’achète en ligne dès aujourd’hui. Les deux sont sur la [page des tarifs](pricing).",
        "La visionneuse, le validateur et le [contrôle des livraisons](delivery) restent gratuits et tournent toujours dans votre navigateur.",
      ],
    },
  ],
  faq: [
    ["Qu’est-ce qu’un CDE léger ?", "Un environnement commun de données gardé simple : un seul endroit pour les fichiers d’un projet, avec dossiers, statuts, responsables et droits de chacun, sans le paramétrage ni la formation d’une plateforme d’entreprise. Il s’adresse aux agences et petites structures qui utilisent aujourd’hui un disque partagé."],
    ["Puis-je déposer un ZIP avec tout le projet ?", "Oui. Déposez le ZIP et il est décompressé dans le navigateur, dans un dossier du même nom avec ses sous-dossiers. Les ZIP imbriqués restent des fichiers et peuvent être décompressés depuis l’aperçu rapide."],
    ["Comment fonctionnent les rôles ?", "Chaque personne reçoit un rôle. Un rôle est un ensemble d’interrupteurs par domaine (projets, fichiers, qualité, livraison, équipe, facturation) à trois niveaux : voir, modifier et approuver. L’écran dit en mots simples ce que la personne pourra et ne pourra pas faire, et si le rôle occupe un siège payant."],
    ["Est-ce disponible maintenant ?", "Les offres payantes sont ouvertes. Pro et le rapport ponctuel s’achètent en ligne. Cet espace de travail fait partie de Projet, que nous mettons en place avec chaque bureau : laissez votre e-mail sur la [page des tarifs](pricing) et nous vous écrivons. La conservation des fichiers en ligne pour toute l’équipe arrive."],
    ["Mes fichiers sont-ils envoyés quelque part ?", "Non. Les fichiers restent dans ce navigateur et les couvertures sont dessinées sur votre ordinateur. Quand ils pourront être conservés en ligne pour l’équipe, ils seront sur des serveurs dans l’UE."],
  ],
  bottom: ["Rangez les fichiers de votre agence", "Dites-nous comment vous travaillez aujourd’hui et nous le mettons en place avec vous."],
}
