import type { PageCopy } from '../types'

export const workflows: PageCopy = {
  title: "Workflows et modèles BIM par client — depuis IDS ou EIR",
  desc: "Chaque client en modèle : exigences, règles IDS, quality gate, checklist et workflow, proposés depuis son IDS, son EIR PDF ou sa liste Excel.",
  nav: "Workflows et modèles BIM par client",
  kicker: "IDS · EIR PDF · Excel · Quality gate · Checklists · Accès anticipé",
  h1: ["Workflows BIM par client", "et modèles réutilisables"],
  lead: "Chaque client demande les mêmes choses à sa façon. Apportez une fois son IDS, son EIR en PDF ou sa liste Excel, et obtenez un modèle avec les exigences, les contrôles du quality gate, une checklist et le workflow, proposés pour que vous les relisiez. Le projet suivant pour ce client part de là, et un workflow guidé montre l’étape suivante sous forme d’un seul bouton.",
  cta: "Rejoindre l’accès anticipé",
  cta2: '',
  note: "Inclus dans les offres payantes, en accès anticipé. La facturation ouvre en janvier 2027 ; d’ici là, modèles et workflows restent dans votre navigateur et rien n’est facturé.",
  shots: [
    { alt: "Modèles client dans l’espace de travail : comparaison du modèle Hospitals: EIR rev C avec Schools: BIM requirements 2026, partie par partie — exigences, quality gate, checklist et étapes du workflow —, montrant trois exigences présentes seulement dans le modèle hôpital, et collage en ajoutant ce qui manque", cap: "Deux modèles client comparés partie par partie. Choisissez ce qui est repris, et s’il faut ajouter ce qui manque ou remplacer." },
    { alt: "Un workflow guidé en cours : Prepare a tender requirement register, 2 étapes sur 4, les deux premières cochées toutes seules, et l’étape suivante, Use the register in the quality gate, avec un bouton pour l’ouvrir", cap: "Un workflow en cours. Les étapes se cochent seules quand le travail est fait dans les outils de livraison, et l’action suivante est à un bouton." },
  ],
  sections: [
    {
      kind: 'steps', label: "Comment ça marche", h2: "Des documents du client à un projet qui avance tout seul, en quatre étapes",
      steps: [
        ["Apportez ce que le client vous a remis", "Son IDS, l’EIR en PDF, une liste d’exigences Excel ou CSV, ou un modèle précédent. Ils sont lus dans votre navigateur : les phrases qui imposent une obligation deviennent des exigences proposées, avec leur clause et leur page, et les règles IDS arrivent comme contrôles."],
        ["Relisez le modèle", "Le registre, les contrôles du quality gate, une checklist et les étapes du workflow sont affichés avant tout enregistrement. Gardez, modifiez ou écartez chaque partie."],
        ["Lancez un projet à partir de lui", "Le registre est chargé dans le [contrôle des livraisons](delivery), ses contrôles sont prêts à devenir les règles du lot, le workflow démarre et la checklist du projet est créée."],
        ["Réutilisez-le", "Dupliquez un modèle pour un client similaire, copiez-le en texte et collez-le dans un autre navigateur, ou comparez deux modèles partie par partie et ne collez que ce dont vous avez besoin."],
      ],
    },
    {
      kind: 'cols', label: "Ce qu’il fait", h2: "Ce qu’il fait, et ce qu’il ne fait pas",
      cols: [
        { h: "Il fait", items: [
          "Fournit quatre workflows pour les tâches courantes : recevoir une livraison d’un sous-traitant, préparer un registre d’exigences d’appel d’offres, remettre une maquette au client et la réunion de coordination hebdomadaire.",
          "Coche les étapes tout seul d’après ce que les outils de livraison gratuits enregistrent dans ce navigateur, comme un registre enregistré ou une livraison tranchée.",
          "Enregistre tout workflow que vous avez suivi comme votre propre modèle.",
          "Tient des checklists pour vous, l’équipe ou un projet, avec responsable et échéance, et des objectifs avec cible et progression.",
          "Permet à un réviseur de voir et d’approuver sans modifier, grâce à un rôle décrit en mots simples, et Ctrl+K mène à n’importe quelle section, projet ou fichier.",
        ] },
        { h: "Il ne fait pas", items: [
          "Lire les documents du client avec de l’IA. Les propositions viennent de règles sur les phrases et de l’IDS lui-même, et une personne les relit.",
          "Envoyer les documents. Tout est lu dans votre navigateur.",
          "Partager automatiquement les modèles avec l’équipe pour l’instant. Aujourd’hui, vous les copiez-collez ; les modèles partagés arrivent avec le serveur payant.",
          "Facturer quoi que ce soit avant janvier 2027.",
        ] },
      ],
    },
    {
      kind: 'text', label: "Prix", h2: "Ce que ça coûte",
      ps: [
        "Workflows, modèles client, checklists et objectifs font partie des offres payantes. La facturation ouvre en janvier 2027 et les prix sont sur la [page des tarifs](pricing). Rejoignez-y l’accès anticipé et nous vous écrirons à l’ouverture.",
        "Le registre d’appel d’offres, le quality gate et le [contrôle des livraisons](delivery) que pilotent ces workflows restent gratuits.",
      ],
    },
  ],
  faq: [
    ["Qu’est-ce qu’un modèle client ?", "Ce que vous avez convenu avec un client, réuni au même endroit : le registre d’exigences avec ses règles IDS, les contrôles du quality gate, une checklist et le workflow. Le projet suivant pour ce client part de là plutôt que d’une page blanche."],
    ["Peut-il construire le modèle à partir de l’EIR du client ?", "Il en propose un. Les phrases avec une obligation (doit, est tenu de, shall, must…) dans l’EIR PDF deviennent des exigences avec leur clause et leur page, une liste Excel ou CSV est lue ligne par ligne et un IDS arrive sous forme de règles. Vous relisez tout avant d’enregistrer. Aucune IA n’est utilisée."],
    ["Puis-je copier un modèle d’un client à un autre ?", "Oui. Dupliquez-le, copiez-le en texte et collez-le ailleurs, ou comparez deux modèles partie par partie (exigences, gate, checklist, étapes) et collez en ajoutant ce qui manque ou en remplaçant."],
    ["Comment un workflow sait-il qu’une étape est faite ?", "Certaines étapes se cochent seules d’après ce que les outils de livraison laissent dans ce navigateur : un registre enregistré ou relu, une politique de gate enregistrée, une décision de livraison consignée. Les autres, vous les cochez vous-même."],
    ["Est-ce disponible maintenant ?", "C’est en accès anticipé, dans l’aperçu de l’espace de travail, avec tout conservé dans votre navigateur. La facturation ouvre en janvier 2027."],
  ],
  bottom: ["Lancez le prochain projet de chaque client à partir d’un modèle", "Offre payante en accès anticipé. La facturation ouvre en janvier 2027."],
}
