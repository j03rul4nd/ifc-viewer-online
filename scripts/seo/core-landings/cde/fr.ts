import type { PageCopy } from '../types'

export const cde: PageCopy = {
  title: "CDE léger pour petites agences BIM — fichiers et rôles",
  desc: "Fichiers, dossiers, épingles et attributions pour une petite équipe BIM, rôles en langage clair et recherche Ctrl+K. Offre payante en accès anticipé.",
  nav: "CDE léger pour petites agences",
  kicker: "Fichiers · ZIP · Statut ISO 19650 · Rôles · Recherche Ctrl+K · Accès anticipé",
  h1: ["CDE léger", "pour petites agences BIM"],
  lead: "Un seul endroit pour les fichiers de projet d’une petite agence : déposez un ZIP et il se décompresse en dossiers, épinglez ce qui compte, signalez ce qui est urgent et confiez un fichier à un collègue avec un commentaire et une échéance. Les rôles disent en mots simples qui peut voir, modifier ou approuver, et Ctrl+K retrouve n’importe quel fichier, personne ou écran.",
  cta: "Rejoindre l’accès anticipé",
  cta2: '',
  note: "Inclus dans les offres payantes, en accès anticipé. La facturation ouvre en janvier 2027 ; d’ici là, l’aperçu garde vos fichiers sur cet appareil et rien n’est facturé.",
  shots: [
    { alt: "Section Fichiers de l’espace de travail : le dossier 02 Shared d’un projet d’hôpital, une maquette IFC signalée comme importante et attribuée à Marta Soler avec le commentaire « Clashes with structure on level 2 — please review before Friday » et une échéance, et un tableur, tous deux au statut ISO 19650 Shared", cap: "Un dossier partagé d’un projet : la maquette CVC est signalée, attribuée avec un commentaire et une échéance, et les deux fichiers portent leur statut ISO 19650." },
    { alt: "Fenêtre Créer un rôle : domaines Projets, Fichiers, Qualité, Livraison, Équipe et Facturation avec des interrupteurs voir, modifier et approuver, un résumé de ce que la personne pourra et ne pourra pas faire, le siège payant occupé et un avertissement sur la suppression", cap: "Un rôle construit avec des interrupteurs. Le résumé dit en mots simples ce que la personne peut et ne peut pas faire, et quel siège il occupe." },
  ],
  sections: [
    {
      kind: 'steps', label: "Comment ça marche", h2: "D’un ZIP à un projet rangé, en quatre étapes",
      steps: [
        ["Déposez les fichiers", "Des fichiers, des dossiers entiers ou des archives ZIP. Un ZIP devient un dossier avec son arborescence, décompressé dans le navigateur ; les fichiers système parasites et les chemins qui tentent de sortir du dossier sont ignorés."],
        ["Rangez-les", "Des dossiers avec une couleur et une icône, des fichiers avec un statut ISO 19650 (en cours, partagé, publié, archivé), des épingles pour ce que vous ouvrez chaque jour et un marqueur important. Glissez pour déplacer, sélectionnez-en plusieurs pour agir sur tous."],
        ["Confiez-les", "Attribuez un fichier à un collègue avec un commentaire et une échéance. Chaque personne a une vue « Attribués à moi » avec ce qui l’attend."],
        ["Trouvez et ouvrez", "Chaque fichier a une vignette tirée de son propre contenu et un aperçu rapide : pages d’un PDF, lignes d’un tableur, contenu d’un ZIP ou informations clés d’un IFC. Ouvrir envoie l’IFC vers la [visionneuse](viewer). Ctrl+K (Cmd+K sur Mac) cherche fichiers, projets, personnes et écrans, avec favoris et éléments récents."],
      ],
    },
    {
      kind: 'text', label: "Inclus", h2: "Ce que comprend l’espace de travail",
      ps: [
        "Fichiers : archives ZIP décompressées dans le navigateur, dossiers avec une couleur et une icône, épingles, marque « important », fichier attribué avec un commentaire et une échéance, et un aperçu rapide qui marche aussi sur téléphone. Voir le [guide des fichiers](helpFiles).",
        "Équipe : des rôles en mots simples, un éditeur de rôles avec des interrupteurs voir, modifier et approuver par domaine, et un rôle différent pour une personne sur un seul projet. Voir le [guide de l’équipe](helpTeam).",
        "Recherche et marque : Ctrl+K (Cmd+K sur Mac) trouve fichiers, projets, personnes, écrans et guides, avec favoris et éléments récents. Avec le plan Projet, votre logo, votre nom et votre couleur figurent sur les rapports, le certificat, le rapport de jalon, la matrice de conformité, les tickets BCF et les liens partagés du visualiseur. Voir le [guide de la recherche](helpSearch) et le [guide de la marque](helpBrand).",
        "Chaque section a une courte visite guidée, et le centre d’aide propose des guides sur les [workflows](helpWorkflows), les [checklists](helpChecklists), les [livraisons](helpDelivery) et les [intégrations](helpIntegrations), avec le journal d’audit, son export CSV et des webhooks signés en HMAC-SHA256. En accès anticipé, tout reste dans ce navigateur.",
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
          "Partager les fichiers avec l’équipe pour l’instant. En accès anticipé, tout reste sur cet appareil ; le stockage partagé arrive avec le serveur payant.",
          "Envoyer quoi que ce soit pour lire vos fichiers : vignettes, aperçu rapide et décompression des ZIP se font dans votre navigateur.",
          "Facturer quoi que ce soit avant janvier 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prix", h2: "Ce que ça coûte",
      ps: [
        "Fichiers et recherche font partie des offres payantes ; les rôles d’équipe font partie de l’offre Projet. La facturation ouvre en janvier 2027 et les prix sont sur la [page des tarifs](pricing). Rejoignez-y l’accès anticipé et nous vous écrirons à l’ouverture.",
        "La visionneuse, le validateur et le [contrôle des livraisons](delivery) restent gratuits et tournent toujours dans votre navigateur.",
      ],
    },
  ],
  faq: [
    ["Qu’est-ce qu’un CDE léger ?", "Un environnement commun de données gardé simple : un seul endroit pour les fichiers d’un projet, avec dossiers, statuts, responsables et droits de chacun, sans le paramétrage ni la formation d’une plateforme d’entreprise. Il s’adresse aux agences et petites structures qui utilisent aujourd’hui un disque partagé."],
    ["Puis-je déposer un ZIP avec tout le projet ?", "Oui. Déposez le ZIP et il est décompressé dans le navigateur, dans un dossier du même nom avec ses sous-dossiers. Les ZIP imbriqués restent des fichiers et peuvent être décompressés depuis l’aperçu rapide."],
    ["Comment fonctionnent les rôles ?", "Chaque personne reçoit un rôle. Un rôle est un ensemble d’interrupteurs par domaine (projets, fichiers, qualité, livraison, équipe, facturation) à trois niveaux : voir, modifier et approuver. L’écran dit en mots simples ce que la personne pourra et ne pourra pas faire, et si le rôle occupe un siège payant."],
    ["Est-ce disponible maintenant ?", "C’est en accès anticipé : vous pouvez l’essayer dans l’aperçu de l’espace de travail, où les fichiers restent sur cet appareil. La facturation ouvre en janvier 2027, et le partage avec votre équipe arrive avec le serveur payant."],
    ["Mes fichiers sont-ils envoyés quelque part ?", "Pas en accès anticipé. Les fichiers sont conservés dans le stockage de ce navigateur et les vignettes sont générées localement. Quand le stockage partagé ouvrira, les offres payantes garderont les projets sur des serveurs dans l’UE."],
  ],
  bottom: ["Rangez les fichiers de votre agence", "Offre payante en accès anticipé. La facturation ouvre en janvier 2027."],
}
