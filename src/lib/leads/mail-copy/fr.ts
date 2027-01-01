import type { LangPack } from './types'

// Français. Écrit pour un lecteur français, pas traduit mot à mot.
const fr: LangPack = {
  frame: {
    reply: 'Répondez simplement. Ça arrive chez moi, et je réponds.',
    sign: 'Joel',
    place: 'Écrit la nuit, comme presque tout ce produit.',
    why: 'Vous recevez ce message parce que vous avez laissé votre e-mail sur ifcvieweronline.eu. Pas de newsletter : je réécris seulement quand ce que vous avez demandé est prêt.',
    whyAccount: 'Vous recevez ce message parce que vous avez un compte sur ifcvieweronline.eu. J’écris rarement, et seulement sur ce que vous utilisez.',
    unsub: 'Se désabonner',
  },
  copy: {
    delivery_control: {
      subject: 'Le modèle qui arrive faux le vendredi',
      pre: 'Un lien qui l’évite, gratuit, dès aujourd’hui.',
      open: [
        'Vous connaissez ce moment.',
        'Vendredi après-midi, la maquette du sous-traitant arrive, et la première chose que vous ouvrez ne va pas : mauvais nom de fichier, pas de classification, la moitié des propriétés vides.',
        'Maintenant, c’est votre problème, et la semaine est perdue.',
        'J’ai construit le contrôle des livraisons exactement pour ça. Et la partie qui règle le problème est déjà gratuite.',
      ],
      stepsTitle: 'Ce que je ferais aujourd’hui :',
      steps: [
        { lead: 'Écrivez le paquet une fois.', text: 'Votre IDS si vous en avez un, un Health Score minimum et le nom de fichier ISO 19650.', link: { label: 'Le préparer', path: '/delivery' } },
        { lead: 'Envoyez un seul lien.', text: 'Copiez le lien sous-traitant et joignez-le à leur prochaine livraison. Un seul, pour essayer.' },
        { lead: 'Qu’ils vérifient d’abord.', text: 'Ils testent leur IFC dans leur propre navigateur et vous envoient le rapport avant que la maquette n’arrive.' },
      ],
      image: { file: 'delivery-control-report-verified.jpg', alt: 'Rapport de livraison vérifié contre un paquet d’exigences', caption: 'Ce que le sous-traitant vous renvoie. Capture réelle, pas une maquette.' },
      close: [
        'La vérification se fait sur leur ordinateur et n’envoie pas la maquette, donc pas de discussion avec le service informatique.',
        'Ce qui n’existe pas encore, c’est la partie hébergée : un lien de réception pour toutes les livraisons, un historique par projet, une alerte à chaque nouvelle version. C’est en accès anticipé et pas en vente. Je vous écrirai une fois à l’ouverture.',
      ],
      ps: 'P.-S. Quelles livraisons arrivent encore fausses, et de qui ? Je décide de la suite avec vos réponses.',
    },
    clash: {
      subject: 'Commencez par l’étage qui fait mal',
      pre: 'Comment je lis un rapport de collisions, et le test gratuit.',
      open: [
        'La première fois que j’ai lancé une détection de collisions sur une vraie maquette d’hôtel, il y en avait des centaines.',
        'Des centaines, ça sonne comme une catastrophe. Ça l’est rarement.',
        'La plupart sont la même erreur, répétée sur un étage entre les deux mêmes disciplines. Corrigée une fois, tout un bloc disparaît.',
        'Vous avez demandé des nouvelles de la détection de collisions. Elle tourne déjà dans votre navigateur, sur vos propres maquettes.',
      ],
      stepsTitle: 'Essayez comme ça :',
      steps: [
        { lead: 'Chargez deux disciplines.', text: 'Structure et CVC-plomberie, le duo classique.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Restez simple.', text: 'Ouvrez Collisions, gardez Dure avec la tolérance par défaut, groupez par étage.' },
        { lead: 'Allez où ça fait mal.', text: 'Commencez par l’étage le plus touché et, dedans, par le duo de disciplines qui se répète.' },
      ],
      image: { file: 'clash-groups-by-storey.jpg', alt: 'Collisions groupées par étage', caption: 'Collisions groupées par étage sur une maquette d’hôtel. C’est la vue d’où je pars.' },
      close: [
        'La version gratuite montre 20 collisions en détail et le total réel du reste : vous connaissez la taille du problème avant de tout voir. Rien n’est envoyé.',
        'La liste complète, les analyses enregistrées et l’export BCF sont dans Pro. Pro est maintenant en vente : {{price.pro.monthly}} par mois.',
      ],
      ps: 'P.-S. Qu’est-ce que vous fédérez, et de quels logiciels viennent les maquettes ? Revit et Tekla se comportent très différemment ici.',
    },
    streaming: {
      subject: 'Votre maquette était trop lourde. Ma faute.',
      pre: 'Trois choses qui l’ouvrent aujourd’hui, et une autre pour les plus lourds.',
      open: [
        'Votre fichier ne s’est pas ouvert, et c’est ma faute, pas la vôtre.',
        'Un onglet de navigateur a une mémoire limitée. Un IFC de 400 Mo en demande plus que beaucoup de portables ne donnent.',
        'Pour ces fichiers, il y a une autre voie : nous convertissons le fichier et il vous arrive par morceaux. Avant cela, voici ce qui ouvre aujourd’hui la plupart des maquettes lourdes.',
      ],
      stepsTitle: 'Trois réglages, deux minutes :',
      steps: [
        { lead: 'Performance, pas Qualité.', text: 'L’occlusion ambiante et les arêtes consomment la mémoire dont la maquette a besoin.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Masquez l’inutile.', text: 'Espaces, mobilier, annotations. Ou exportez découpé par discipline ou par étage.' },
        { lead: 'Passez la 3D.', text: 'Si ce sont les données qui comptent, « Valider sans 3D » donne le Health Score et tous les problèmes sans charger la géométrie.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Valider un IFC dans le navigateur sans l’envoyer', caption: 'Tout tourne sur votre machine. C’est la raison, et la limite.' },
      close: [
        'La plupart des chargements ratés que nous voyons sont des fichiers de plus de 300 Mo. Pour ceux-là, fermez les autres onglets et utilisez un navigateur de bureau.',
        'Le streaming convertit la maquette une fois et l’envoie par morceaux. Vous pouvez l’essayer gratuitement avec un compte, pour des fichiers jusqu’à 150 Mo ; avec Pro, jusqu’à 600 Mo. Dans ce cas, le fichier est bien envoyé.',
      ],
      ps: 'P.-S. Quelle taille fait le fichier, et quel logiciel l’exporte ? Dites-le-moi et je teste ce cas en premier.',
    },
    report_19: {
      subject: 'Un score n’est pas une note',
      pre: 'Lire le Health Score, et les trois corrections à faire d’abord.',
      open: [
        'On ouvre son premier rapport, on voit 62 sur 100, et on se sent jugé.',
        'Ne le soyez pas. Le chiffre est un résumé. L’utile est dessous : quelles règles échouent, et sur combien d’éléments.',
        'Vous avez demandé le rapport de conformité. Ce qui aide le plus est déjà gratuit.',
      ],
      stepsTitle: 'Faites-le une fois, aujourd’hui :',
      steps: [
        { lead: 'Lancez-le.', text: 'Ouvrez votre IFC et laissez le validateur finir.', link: { label: 'Valider une maquette', path: '/' } },
        { lead: 'Triez par éléments touchés.', text: 'Pas par gravité. La règle qui touche 800 éléments compte plus que celle qui en touche 3.' },
        { lead: 'Corrigez les trois premières.', text: 'Dans le logiciel d’origine, chaque règle explique comment. Les noms vides ou en double se corrigent d’un coup avec « Corriger ». Exportez et relancez.' },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score avec un problème mis en évidence sur la maquette', caption: 'Cliquez sur un problème, il s’allume sur la maquette. Capture réelle.' },
      close: [
        'Le score vient de 45 règles qui tournent dans votre navigateur. La vérification n’envoie pas le fichier.',
        'Le rapport payant applique les corrections automatiques et donne à votre client un lien pour consulter les résultats pendant 12 mois. Il coûte {{price.report.single}} par maquette, sans abonnement.',
      ],
      ps: 'P.-S. Pour qui vérifiez-vous des maquettes : un client, une convention BIM, votre propre contrôle qualité ? Ça change les règles qui comptent.',
    },
    project_plan: {
      subject: 'Une livraison, du début à la fin',
      pre: 'Trois étapes à essayer aujourd’hui, et les chiffres de l’offre.',
      open: [
        'Vous avez demandé l’offre Projet, alors je saute le discours et je vous montre le flux.',
        'Trois étapes. Toutes marchent aujourd’hui, gratuitement. Jugez avant l’ouverture.',
      ],
      stepsTitle: 'Le flux :',
      steps: [
        { lead: 'Un paquet par livraison.', text: 'IDS, Health Score minimum et règle de nom de fichier.', link: { label: 'Ouvrir la démo', path: '/delivery' } },
        { lead: 'Un lien par sous-traitant.', text: 'Ils vérifient leur IFC dans leur navigateur avant de l’envoyer.' },
        { lead: 'Vous décidez.', text: 'Le rapport arrive avec la maquette, et pour chaque problème vous acceptez, renvoyez ou dérogez.' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tableau de synthèse de quatre fichiers IFC avec leur Health Score, leurs résultats IDS et nom de fichier, et les boutons accepter ou refuser', caption: 'Quatre envois face à un même paquet : un conforme, deux en échec sur l’IDS, un en échec sur le nom de fichier.' },
      close: [
        'L’offre ajoute le projet hébergé : un lien partagé, l’historique des versions et 5 postes, à {{price.project.monthly}} par mois ({{price.project.perMonthYearly}} par mois en annuel).[[founder: {{founder}}]]',
        'C’est en accès anticipé et pas en vente. Je vous écrirai une fois à l’ouverture[[founder:, avec ces conditions]].',
      ],
      ps: 'P.-S. Combien de sous-traitants vous envoient des maquettes sur un projet type ? Ce chiffre dit si ça vaut le coup pour vous.',
    },
    pro: {
      subject: 'Avant de me payer quoi que ce soit',
      pre: 'Ce qui marche déjà gratuitement, et ce que Pro ajoute.',
      open: [
        'Vous avez demandé Pro. Vous pouvez l’acheter dès maintenant, mais rien ne presse.',
        'J’aime mieux que vous utilisiez la partie gratuite jusqu’à ce qu’un manque vous agace. Là, Pro a du sens.',
      ],
      stepsTitle: 'Ce que vous pouvez faire aujourd’hui, gratuitement :',
      steps: [
        { lead: 'Ouvrez et fédérez.', text: 'Mesurez, coupez et chargez plusieurs maquettes à la fois.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Vérifiez.', text: 'Health Score et vos propres règles IDS.' },
        { lead: 'Transmettez.', text: 'Exportez le rapport de livraison, ou les problèmes en BCF pour votre outil de coordination.', link: { label: 'Voir les offres', path: '@pricing' } },
      ],
      image: { file: 'clash-detection-coordination-report.jpg', alt: 'Rapport de coordination exporté depuis la visionneuse', caption: 'Un rapport de coordination, exporté en un clic.' },
      close: [
        'Tout tourne dans votre navigateur. Vos fichiers ne sont pas envoyés, sauf si vous le choisissez.',
        'Pro coûte {{price.pro.monthly}} par mois, ou {{price.pro.perMonthYearly}} par mois en annuel. Vous résiliez quand vous voulez.[[founder: {{founder}}]]',
      ],
      ps: 'P.-S. Qu’est-ce qui vous ferait payer pour ça demain ? Une phrase suffit.',
    },
    welcome: {
      subject: 'Vous y êtes. Voici ce qu’il retient.',
      pre: 'Ce que fait votre compte aujourd’hui, honnêtement, et par où commencer.',
      open: [
        'Merci de vous être connecté et de vous être inscrit sur la liste de Pro. Vous êtes parmi les premiers, au sens propre.',
        'Je vais être direct sur ce que fait le compte aujourd’hui, parce que la plupart des e-mails de ce genre ne le sont pas.',
        'Il garde ce que vous choisissez de garder : profils de règles et certificats. Et chaque projet a maintenant son historique de Health Score dans votre compte, qui vous suit sur tous vos appareils. L’historique garde seulement les scores ; vos fichiers ne sont pas envoyés, sauf si vous le choisissez.',
      ],
      photo: { file: 'joel-kibune.jpg', caption: 'Kibune, Kyoto, janvier 2025. Certaines montées se font mieux lentement.' },
      stepsTitle: 'Par où je commencerais :',
      steps: [
        { lead: 'Prenez votre point de départ.', text: 'Ouvrez une maquette, laissez le validateur finir et notez le Health Score.', link: { label: 'Valider une maquette', path: '/' } },
        { lead: 'Écrivez vos règles une fois.', text: 'Un paquet (IDS, score minimum, nom de fichier) pour votre prochaine livraison.', link: { label: 'Définir le paquet', path: '/delivery' } },
        { lead: 'Ou dites-le-nous par e-mail.', text: 'Ce que vous livrez et ce qui vous freine. Écrivez dans votre langue.', link: { label: 'Nous écrire', path: '/call' } },
      ],
      image: { file: 'ifc-model-checker-open-ifc-file-health-score.jpg', alt: 'Un IFC ouvert dans la visionneuse avec son Health Score', caption: 'Votre premier score n’est ni bon ni mauvais. C’est la ligne d’où vous progressez.' },
      close: [
        'Tout cela tourne dans votre navigateur. Vos fichiers ne sont pas envoyés, sauf si vous le choisissez.',
        'Pro est maintenant en vente à {{price.pro.monthly}} par mois. Si vous n’en avez pas besoin, ce qui est gratuit le reste.',
      ],
      ps: 'P.-S. Pourquoi vérifiez-vous des maquettes ? Répondez en une ligne et je vous dis ce que je configurerais en premier.',
    },
    other: {
      subject: 'Bien reçu. Une chose à essayer.',
      pre: 'En attendant que ce que vous avez demandé soit prêt.',
      open: [
        'Bien reçu, merci d’avoir laissé votre e-mail.',
        'Ce que vous avez demandé n’est pas encore prêt. Plutôt que de vous faire attendre les mains vides, voici ce qui marche déjà, gratuitement.',
      ],
      stepsTitle: 'Deux minutes :',
      steps: [
        { lead: 'Ouvrez votre IFC.', text: 'Fichiers jusqu’à 1,5 Go.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Lisez la liste, pas le chiffre.', text: 'Quelles règles échouent, et sur combien d’éléments.' },
        { lead: 'Emportez-le.', text: 'Exportez le rapport, ou les problèmes en BCF.' },
      ],
      image: { file: 'ifc-validation-errors-list-fix-guide.jpg', alt: 'Liste des problèmes d’un IFC avec la correction de chacun', caption: 'Chaque problème vient avec sa correction dans votre logiciel.' },
      close: [
        'Tout tourne dans votre navigateur. Vos fichiers ne sont pas envoyés, sauf si vous le choisissez.',
        'Je vous écrirai une fois quand ce que vous avez demandé sera prêt.',
      ],
      ps: 'P.-S. Que vouliez-vous faire avec votre maquette ? Une réponse franche m’aide plus que vous ne le pensez.',
    },
    signin_welcome: {
      subject: 'Votre compte, et ce qu’il garde',
      pre: 'Ce qui est enregistré aujourd’hui, honnêtement, et trois premiers pas.',
      open: [
        'Merci de vous être connecté. Je suis Joel, celui qui construit ce produit.',
        'Je vais être direct sur ce que fait le compte aujourd’hui.',
        'Il garde l’historique du Health Score de chaque projet, et cet historique vous suit sur tous vos appareils. Les profils de règles et les certificats aussi.',
        'L’historique garde seulement les scores ; vos fichiers ne sont pas envoyés, sauf si vous le choisissez. Les maquettes s’ouvrent toujours dans votre navigateur.',
      ],
      stepsTitle: 'Par où je commencerais :',
      steps: [
        { lead: 'Prenez votre point de départ.', text: 'Ouvrez une maquette, laissez le validateur finir et notez le Health Score.', link: { label: 'Valider une maquette', path: '/' } },
        { lead: 'Enregistrez un profil de règles.', text: 'Gardez les règles qui comptent pour votre client : la prochaine vérification part de là.' },
        { lead: 'Vérifiez une livraison avant qu’elle arrive.', text: 'Un paquet (IDS, score minimum, nom de fichier) pour votre prochaine livraison.', link: { label: 'Définir le paquet', path: '/delivery' } },
      ],
      image: { file: 'screens/proof/certificate-crop.jpg', alt: 'Rapport de qualité vérifiable d’une maquette IFC', caption: 'Le certificat d’une vérification. Une des choses que votre compte garde.' },
      close: [
        'Tout cela est gratuit et tourne dans votre navigateur.',
        'Ouvrez le même projet sur un autre ordinateur : vos scores précédents y sont. Rien à configurer.',
      ],
      ps: 'P.-S. Qu’est-ce qui vous a fait vous connecter aujourd’hui ? Une ligne suffit, et elle me dit quoi construire ensuite.',
    },
    first_upload: {
      subject: 'Votre premier score, et la suite',
      pre: 'Lire le Health Score en deux minutes, et les trois corrections à faire d’abord.',
      open: [
        'Vous venez de valider votre première maquette ici. Merci de l’avoir essayé sur un vrai fichier.',
        'Le chiffre en haut est un résumé, pas une note. Il vient de 45 règles qui ont tourné sur votre maquette, dans votre navigateur.',
        'L’utile est dessous : quelles règles échouent, et sur combien d’éléments.',
      ],
      stepsTitle: 'Deux minutes, aujourd’hui :',
      steps: [
        { lead: 'Triez par éléments touchés.', text: 'Pas par gravité. La règle qui touche 800 éléments compte plus que celle qui en touche 3.' },
        { lead: 'Cliquez sur un problème.', text: 'Il s’allume sur la maquette, et vous voyez où il se trouve.' },
        { lead: 'Corrigez les trois premières.', text: 'Dans le logiciel d’origine ; chaque règle explique comment. Puis exportez et relancez.', link: { label: 'Valider à nouveau', path: '/' } },
      ],
      image: { file: 'ifc-model-checker-health-score-issue-in-3d.jpg', alt: 'Health Score avec un problème mis en évidence sur la maquette', caption: 'Cliquez sur un problème, il s’allume sur la maquette. Capture réelle.' },
      close: [
        'Relancez après les corrections et comparez les deux scores. Cet écart, c’est ce que vous pouvez montrer à un client.',
        'La vérification n’envoie pas le fichier, et le second passage ne le fera pas non plus.',
      ],
      ps: 'P.-S. Quelle règle a échoué sur le plus d’éléments ? Dites-le-moi et je vous explique comment je la corrigerais dans votre logiciel.',
    },
    performance_tips: {
      subject: 'Maquette lourde ? Trois réglages utiles',
      pre: 'Ce qui ouvre aujourd’hui la plupart des gros IFC dans le navigateur.',
      open: [
        'Votre maquette semblait peiner. C’est le navigateur à court de mémoire, pas une erreur de votre part.',
        'Un onglet a une mémoire limitée, et un gros IFC en demande beaucoup.',
        'Voici ce qui ouvre aujourd’hui la plupart des maquettes lourdes.',
      ],
      stepsTitle: 'Trois réglages, deux minutes :',
      steps: [
        { lead: 'Performance, pas Qualité.', text: 'L’occlusion ambiante et les arêtes consomment la mémoire dont la maquette a besoin.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Masquez des catégories entières.', text: 'Espaces, mobilier, annotations. Ce qui est masqué ne coûte plus rien.' },
        { lead: 'Passez la 3D.', text: 'Si ce sont les données qui comptent, « Valider sans 3D » donne le Health Score et tous les problèmes sans charger la géométrie.' },
      ],
      image: { file: 'ifc-model-checker-missing-material-selected.jpg', alt: 'Valider un IFC dans le navigateur sans l’envoyer', caption: 'Tout tourne sur votre machine. C’est la raison, et la limite.' },
      close: [
        'La plupart des chargements ratés que nous voyons sont des fichiers de plus de 300 Mo. Pour ceux-là, fermez les autres onglets, utilisez un navigateur de bureau ou exportez la maquette découpée par discipline ou par étage.',
        'Si un fichier ne s’ouvre toujours pas, nous pouvons le convertir et vous l’envoyer par morceaux. Essai gratuit avec un compte, jusqu’à 150 Mo. Dans ce cas, le fichier est bien envoyé.',
      ],
      ps: 'P.-S. Quelle taille faisait le fichier, et quel logiciel l’a exporté ? Je teste d’abord les vrais cas.',
    },
    error_tips: {
      subject: 'Beaucoup d’erreurs ? Partez de la pire',
      pre: 'Triez par éléments touchés, suivez le guide de votre logiciel, corrigez les noms d’un coup.',
      open: [
        'Votre dernière vérification a montré une longue liste de problèmes. C’est moins grave que ça en a l’air.',
        'Une longue liste, c’est souvent une poignée de règles répétées sur beaucoup d’éléments. Corrigez la règle une fois dans le logiciel d’origine et des centaines de lignes disparaissent.',
      ],
      stepsTitle: 'Dans cet ordre :',
      steps: [
        { lead: 'Triez par éléments touchés.', text: 'Les trois premières règles, c’est là que votre temps rapporte.', link: { label: 'Ouvrir le validateur', path: '/' } },
        { lead: 'Suivez le guide de votre logiciel.', text: 'Chaque règle explique la correction pour le logiciel d’où vient la maquette : Revit, Archicad, Tekla et d’autres.' },
        { lead: '« Corriger » pour les noms.', text: 'Les noms vides ou en double se corrigent d’un clic, sans toucher la maquette d’origine.' },
      ],
      image: { file: 'ifc-validation-errors-how-to-fix-per-tool.jpg', alt: 'Problème de validation IFC avec la correction pour chaque logiciel', caption: 'La correction, écrite pour le logiciel d’où vient la maquette.' },
      close: [
        'Ensuite, exportez à nouveau et relancez la vérification pour voir ce qui a bougé.',
        'Tout tourne dans votre navigateur. La vérification n’envoie pas le fichier.',
      ],
      ps: 'P.-S. Quelle règle touchait le plus d’éléments ? Répondez avec son nom et votre logiciel, et je regarde.',
    },
    checkout_abandoned: {
      subject: 'Arrêté au paiement ? Aucun souci.',
      pre: 'Sans pression. Ce que vous auriez, et une ligne ouverte pour vos doutes.',
      open: [
        'Vous avez commencé à payer et vous vous êtes arrêté. Ici, pas de compte à rebours ni de remise piège.',
        'Je préfère savoir pourquoi. Le prix, un doute sur ce qui est inclus, ou simplement pas aujourd’hui. Toutes ces réponses me vont.',
      ],
      stepsTitle: 'Si ça peut aider à décider :',
      steps: [
        { lead: 'Regardez ce qui est inclus.', text: 'La page des tarifs dit ce qui est prêt et ce qui est encore marqué à venir.', link: { label: 'Voir les offres', path: '@pricing' } },
        { lead: 'Gardez le gratuit.', text: 'Visionneuse, Health Score, IDS et BCF restent gratuits, avec ou sans offre.' },
        { lead: 'Demandez-moi.', text: 'Répondez avec votre doute. C’est moi qui réponds.' },
      ],
      image: { file: 'delivery-control-report-html.jpg', alt: 'Rapport de livraison généré dans la visionneuse', caption: 'Un rapport de livraison de la version qui fonctionne. Les offres payantes partent de là.' },
      close: [
        'Rien n’a été débité.',
        'C’est le seul e-mail à ce sujet. Je ne vais pas vous relancer.',
      ],
      ps: 'P.-S. Qu’est-ce qui vous a arrêté ? Un mot suffit : prix, doute ou moment.',
    },
    purchase_receipt: {
      subject: 'Merci. Voici ce qui est débloqué.',
      pre: 'Ce que votre offre ajoute, comment obtenir une facture, et comment me joindre.',
      open: [
        'Merci. Vous payez pour un outil construit par une seule personne, surtout la nuit, et je ne le prends pas à la légère.',
        'Voici ce qui change dès aujourd’hui, et comment obtenir les papiers.',
      ],
      stepsTitle: 'Trois choses à savoir :',
      steps: [
        { lead: 'Ce qui est débloqué.', text: 'Votre offre apparaît dans votre compte. Ce qui est marqué accès anticipé est actif ; ce qui est marqué à venir arrive au fil de la construction.', link: { label: 'Ouvrir la visionneuse', path: '/' } },
        { lead: 'Votre facture.', text: 'Répondez avec le nom de votre société, l’adresse et le numéro de TVA, et je vous l’envoie.' },
        { lead: 'Si quelque chose ne marche pas.', text: 'Répondez et dites-le-moi. Ce que vous avez payé est corrigé en premier.' },
      ],
      image: { file: 'ifc-validation-report-export-formats.jpg', alt: 'Formats d’export des rapports dans la visionneuse', caption: 'Des rapports que vous pouvez remettre. Capture réelle.' },
      close: [
        'Le gratuit reste gratuit. Votre offre s’ajoute ; elle n’enlève rien.',
        'Si un jour vous voulez résilier, répondez à cet e-mail. Pas de formulaire.',
      ],
      ps: 'P.-S. Qu’est-ce qui vous a décidé à payer ? Votre réponse oriente ce que je construis ensuite.',
    },
    payments_open: {
      subject: 'Les offres payantes sont ouvertes',
      pre: 'Les prix,[[founder: les conditions fondateur,]] et rien à faire de votre côté.',
      open: [
        'Il y a quelque temps, vous m’avez demandé de vous écrire à l’ouverture des offres payantes. Elles sont ouvertes.',
        'C’est le seul e-mail promis. Aucune série ne suit.',
      ],
      stepsTitle: 'Ce qui est proposé :',
      steps: [
        { lead: 'Pro, {{price.pro.monthly}} par mois.', text: 'Pour une personne. Ou {{price.pro.yearly}} par an, soit {{price.pro.perMonthYearly}} par mois.' },
        { lead: 'Projet, {{price.project.monthly}} par mois.', text: 'Pour toute votre entreprise : tous les projets et 5 postes inclus, sous-traitants gratuits. {{price.project.perMonthYearly}} par mois en annuel.', link: { label: 'Voir les offres', path: '@pricing' } },
        { founder: true, lead: 'Conditions fondateur.', text: '{{founder}}' },
      ],
      image: { file: 'delivery-control-receiver-summary.jpg', alt: 'Tableau de synthèse de quatre fichiers IFC avec leur Health Score, leurs résultats IDS et nom de fichier, et les boutons accepter ou refuser', caption: 'Quatre envois face à un même paquet : un conforme, deux en échec sur l’IDS, un en échec sur le nom de fichier.' },
      close: [
        'La visionneuse, le Health Score, IDS et BCF restent gratuits. Rien ne passe derrière un paywall.',
        'Si rien de tout cela ne vous convient, ignorez cet e-mail. Je ne vous en reparlerai pas.',
      ],
      ps: 'P.-S. Si vous hésitez, quelle est la seule chose qui manque ? Répondez-moi.',
    },
  },
}

export default fr
