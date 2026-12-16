import type { HelpCopy } from './types'

export const fr: HelpCopy = {
  ui: {
    hub: 'Aide : l’espace de travail payant',
    hubIntro: 'Guides courts pour l’espace de travail payant : recevoir des livraisons, les fichiers, les parcours guidés, l’équipe, la recherche, votre marque, le contrôle des livrables et les intégrations.',
    preview: 'Aperçu : ces fonctions ne sont pas encore ouvertes à l’inscription. Les guides décrivent leur fonctionnement actuel.',
    local: 'Tant que le backend payant n’est pas en service, ce que vous créez avec ces outils reste dans ce navigateur : rien n’est envoyé à nos serveurs, et un autre navigateur ou appareil ne le verra pas.',
    all: 'Tous les guides',
    home: 'IFC Viewer Online',
    pricing: 'Offres',
  },
  topics: {
    setup: {
      title: 'Configurer un projet',
      desc: 'D’un espace de travail vide à la première livraison contrôlée, en cinq étapes.',
      sections: [
        ['1. Créer le projet', 'Un projet correspond à un chantier ou à un contrat. Donnez-lui un nom, un code court (2 à 6 lettres majuscules, placé au début de chaque nom de fichier) et le score minimum qu’une livraison doit atteindre. Tout reste modifiable plus tard.'],
        ['2. Définir les exigences', 'Choisissez un modèle (un profil EIR) ou importez votre propre IDS. Les fournisseurs sont contrôlés selon celui-ci avant l’envoi, puis à nouveau sur le serveur à l’arrivée du fichier.'],
        ['3. Inviter les fournisseurs', 'Chaque fournisseur reçoit son propre lien de dépôt ; aucun compte n’est nécessaire. Le lien n’est affiché qu’une fois : copiez le message prêt à l’emploi et envoyez-le depuis votre propre messagerie.'],
        ['4. Connecter un dossier ou un webhook', 'Les livraisons peuvent aussi arriver d’un dossier SharePoint ou Drive surveillé, et chaque verdict peut être envoyé à vos outils par webhook. Les deux sont facultatifs.'],
        ['5. Envoyer une livraison de test', 'La liste de démarrage fait passer un petit IFC public par les mêmes contrôles que le fichier d’un fournisseur, pour que vous voyiez un verdict dans la boîte de réception avant toute livraison.'],
      ],
    },
    suppliers: {
      title: 'Préparer vos fournisseurs',
      desc: 'Ce que voit un fournisseur, ce qu’il doit respecter et ce que signifie chaque erreur.',
      sections: [
        ['Leur lien', 'Le lien ouvre une page avec les exigences du projet, la règle de nommage des fichiers et la prochaine échéance. Toute personne disposant du lien peut livrer au nom de ce fournisseur : il ne doit donc pas être partagé. En cas de fuite, créez-en un nouveau depuis la fiche du fournisseur : l’ancien cesse aussitôt de fonctionner.'],
        ['Le contrôle gratuit', 'Quand un fournisseur choisit un fichier, celui-ci est contrôlé dans son propre navigateur : s’il s’agit d’un IFC complet, la règle de nommage et le score. Il voit ce qu’il faut corriger, avec un guide gratuit pour chaque règle, avant tout envoi.'],
        ['Le nom du fichier', 'Les noms suivent ISO 19650 : code du projet, code propre au fournisseur, volume, niveau, type, rôle, numéro, statut (S0 à S4) et révision, par exemple `TNO-ESTRUC-ZZ-02-M3-S-0001-S2-P01.ifc`. Un nom qui ne respecte pas la règle est aussi refusé par le serveur.'],
        ['En cas d’échec', 'Trop volumineux : exportez sans les éléments inutilisés ou divisez la maquette. Pas un IFC : exportez à nouveau en IFC, un fichier natif renommé ne fonctionne pas. Endommagé : le fichier a été tronqué pendant l’export ou le téléchargement, exportez-le à nouveau. Trop de tentatives : attendez une minute ; rien n’est perdu.'],
      ],
    },
    verdict: {
      title: 'Lire un verdict',
      desc: 'L’état du fichier, le verdict automatique et votre revue sont trois choses distinctes.',
      sections: [
        ['Le fichier', 'Chaque livraison reçoit d’abord un état de fichier : ok, endommagé (tronqué ou non fermé, jamais noté), pas un IFC, ou pas le fichier déclaré (son SHA-256 diffère).'],
        ['Le verdict automatique', 'Un fichier qui s’ouvre est noté de 0 à 100 selon vos exigences. Au niveau du minimum du projet ou au-dessus, il est accepté automatiquement ; en dessous, il est rejeté avec le motif. Ce verdict est celui du serveur, et il est conservé.'],
        ['Votre revue', 'Une personne peut accepter ou renvoyer toute livraison avec un motif, et cette décision est scellée dans le registre avec l’empreinte du fichier. Une livraison ne peut pas être acceptée avant d’avoir été validée ; la renvoyer plus tôt reste possible.'],
        ['Le registre', 'Chaque réception et chaque décision sont conservées dans l’ordre, avec leur auteur et leur date. Exportez-le à tout moment depuis l’onglet du projet, en ZIP (JSON et CSV) ou en JSON.'],
      ],
    },
    api: {
      title: 'API et webhooks',
      desc: 'Livraisons, verdicts et événements pour vos propres outils.',
      sections: [
        ['Livraisons', 'La liste des livraisons renvoie, pour chacune, l’état du fichier, le verdict automatique (`auto`) et la revue d’une personne (`review`) dans des champs séparés. `verdict` reste la valeur effective pour les intégrations plus anciennes. Le contrat complet est décrit en OpenAPI.'],
        ['Webhooks', 'Choisissez les événements (reçue, validée, acceptée, renvoyée) et une adresse https. Chaque appel est signé avec HMAC-SHA256 sur l’horodatage et le corps ; le secret n’est affiché qu’une fois. Les adresses de réseaux privés sont refusées.'],
        ['Dossiers surveillés', 'Un dossier SharePoint ou Drive peut livrer au nom d’un fournisseur. Plusieurs fichiers sont traités en même temps, et le rapport est écrit à côté de chaque maquette. Un fichier en échec à cause du réseau est retenté au contrôle suivant.'],
        ['Limites', 'Les pages publiques autorisent 60 requêtes par minute et par adresse, et l’API authentifiée 600 par minute et par utilisateur. Au-delà, la réponse est un 429 avec `Retry-After: 60`.'],
      ],
    },
    security: {
      title: 'Sécurité et vos données',
      desc: 'Comment les données de chaque entreprise sont cloisonnées, et comment tout récupérer.',
      sections: [
        ['Chaque entreprise à part', 'Chaque requête est filtrée par entreprise, et la base de données l’impose aussi elle-même (sécurité au niveau des lignes) : une entreprise ne lit ni ne modifie jamais les données d’une autre, même en demandant un identifiant connu.'],
        ['Rôles', 'Les propriétaires et administrateurs gèrent les personnes, les liens des fournisseurs, les webhooks et la suppression des projets. Les éditeurs examinent les livraisons, les relecteurs commentent et les lecteurs consultent. Un fournisseur ne voit jamais que ses propres livraisons.'],
        ['Journal d’audit', 'L’invitation ou la révocation d’un fournisseur, les décisions, les liens clients, les webhooks, les automatisations, les rôles, le logo, les exports et les suppressions laissent chacun une ligne indiquant qui et quand.'],
        ['Tout récupérer', 'Depuis l’onglet du projet, exportez tout (livraisons avec les deux verdicts, le registre et les problèmes) ou supprimez le projet. La suppression exige de saisir le nom du projet, efface aussi les fichiers et ne laisse qu’une ligne dans le journal d’audit.'],
      ],
    },
    files: {
      title: 'Fichiers : les fichiers du projet au même endroit',
      desc: 'Importez fichiers, dossiers et archives ZIP, rangez-les en dossiers, épinglez l’essentiel et confiez un fichier à un collègue.',
      sections: [
        ['Ajouter des fichiers', 'Ouvrez Fichiers et utilisez Importer des fichiers, Importer un dossier, ou déposez des fichiers, des dossiers ou un ZIP sur la liste. Un ZIP est décompressé dans un dossier du même nom, sur cet appareil. Un ZIP endommagé ou protégé par mot de passe ne peut pas être décompressé ; les autres fichiers sont ajoutés quand même. Un ZIP déjà présent dans la liste s’ouvre et se décompresse avec Décompresser ici.'],
        ['Dossiers', 'Nouveau dossier en crée un là où vous êtes ; le chemin au-dessus de la liste vous ramène vers le haut. Faites glisser des éléments sur un dossier ou sur une partie du chemin pour les déplacer, ou sélectionnez-les et utilisez Déplacer. Couleur et icône donne à un dossier une couleur et une icône pour le repérer d’un coup d’œil.'],
        ['Épingles, drapeaux et statut', 'Épingler en haut garde un fichier ou un dossier au-dessus des autres. Marquer comme important signale un fichier, et le filtre Important n’affiche que ceux-là. Sélectionnez des fichiers et utilisez Changer le statut pour les passer en WIP, Partagé, Publié ou Archivé, comme dans l’ISO 19650. La recherche, les filtres par type et par responsable et Trier par aident à retrouver un fichier dans une longue liste.'],
        ['Confier un fichier', 'Attribuer ouvre un court formulaire : la personne, un commentaire sur ce qu’elle doit faire et une échéance facultative. Elle le voit dans Attribués à moi, avec votre commentaire, et le clôt avec Marquer comme fait. Sélectionnez plusieurs fichiers pour les attribuer en une fois.'],
      ],
    },
    workflows: {
      title: 'Parcours guidés et modèles client',
      desc: 'Les tâches courantes pas à pas, et un modèle par client construit à partir de son IDS, de son cahier des charges BIM en PDF ou de sa liste Excel.',
      sections: [
        ['Lancer un parcours', 'Ouvrez Parcours guidés. Sous Lancer un parcours, choisissez une tâche courante, comme recevoir la livraison d’un sous-traitant ou préparer un registre des exigences d’un marché, et cliquez sur Démarrer. La barre indique combien d’étapes sont faites, et Suivant ouvre le bon outil pour l’étape suivante.'],
        ['Des étapes qui se cochent seules', 'Les étapes marquées Se coche automatiquement sont cochées quand vous faites le travail dans les outils gratuits de ce navigateur, par exemple en enregistrant un contrôle qualité ou en consignant une décision. Toute étape peut aussi être cochée à la main. Enregistrer comme mon modèle garde les mêmes étapes sous votre nom ; Arrêter ce parcours le supprime.'],
        ['Un modèle par client', 'Dans l’onglet Modèles client, choisissez Nouveau modèle client, saisissez le client et un nom, et ajoutez ce que le client vous a fourni : un IDS, un cahier des charges BIM en PDF, ou une liste d’exigences Excel ou CSV. Vous pouvez aussi partir d’un modèle précédent. Proposer lit les fichiers dans ce navigateur et suggère les exigences, les vérifications du contrôle qualité, une liste et les étapes du parcours ; vérifiez-les et cliquez sur Enregistrer le modèle.'],
        ['Démarrer un projet avec', 'Démarrer un projet charge les exigences et les vérifications dans le registre de /delivery/, lance le parcours et crée la liste du projet. Si un registre existe déjà dans ce navigateur, il est remplacé : exportez-le d’abord si vous en avez besoin.'],
        ['Copier entre clients', 'Dupliquer pour un autre client copie tout sous un nouveau nom de client. Copier place le modèle dans le presse-papiers sous forme de texte ; dans un autre navigateur ou espace de travail, Coller un modèle l’ajoute. Comparer et coller montre ce qui n’existe que dans un modèle ou diffère, et permet d’ajouter ce qui manque ou de remplacer des parties entières.'],
      ],
    },
    checklists: {
      title: 'Listes et objectifs',
      desc: 'Des listes de tâches et des cibles mesurables, pour vous, l’équipe ou un projet.',
      sections: [
        ['Créer une liste', 'Ouvrez Parcours guidés, puis l’onglet Listes et objectifs, et choisissez Nouvelle liste. Donnez-lui un nom et choisissez avec qui elle est partagée : Moi seul, L’équipe ou Un projet. Ajoutez des éléments avec un responsable et une échéance, et cochez-les une fois faits.'],
        ['Fixer un objectif', 'Nouvel objectif demande un nom, une valeur cible, une unité (par exemple maquettes ou exigences), avec qui il est partagé et une échéance facultative. Mettez à jour la valeur actuelle au fil de l’avancement ; la barre montre où vous en êtes par rapport à la cible.'],
        ['Votre liste sur la vue d’ensemble', 'Ma liste, sur la vue d’ensemble, réunit les éléments ouverts qui vous concernent : vos listes personnelles et les éléments partagés qui vous sont attribués. Les éléments en retard viennent en premier, et vous pouvez les cocher sur place.'],
        ['Filtrer', 'Afficher limite l’onglet à une seule liste, pour qu’une liste de projet ne se perde pas parmi les listes personnelles.'],
      ],
    },
    team: {
      title: 'Rôles et droits de l’équipe',
      desc: 'Qui est dans l’espace de travail, ce que chaque rôle peut faire, et des exceptions pour un projet.',
      sections: [
        ['Inviter des personnes', 'Ouvrez Team et cliquez sur Inviter des personnes. Collez une ou plusieurs adresses e-mail, séparées par des virgules ou des retours à la ligne, et choisissez un rôle. Un rôle n’occupe une place payante que s’il importe, publie, modifie le standard ou gère des personnes ; vérificateurs, clients et sous-traitants sont gratuits.'],
        ['Des rôles en mots simples', 'L’onglet Rôles liste des modèles prêts : propriétaire, BIM manager, coordinateur BIM, modeleur, vérificateur, client et sous-traitant, chacun avec une phrase sur son usage. Les modèles ne changent pas ; utilisez Dupliquer pour en modifier un, ou Créer un rôle en partant d’un modèle. Pour chaque domaine (projets, fichiers, qualité, livraison, équipe, facturation), choisissez si le rôle peut voir, modifier ou approuver, et lisez le résumé de ce que la personne pourra et ne pourra pas faire.'],
        ['Exceptions pour un projet', 'Dans l’onglet Personnes, la colonne Projets ouvre les projets de la personne. Donnez-lui un autre rôle dans un projet, ou masquez-lui un projet. Qui peut faire quoi montre, pour un projet, le rôle de chacun avec les exceptions appliquées.'],
        ['Modifications groupées', 'Sélectionnez plusieurs personnes pour changer leur rôle en une fois, ou pour les retirer. L’espace de travail garde toujours au moins un propriétaire, et une modification qui demande plus de places payantes que vous n’en avez est refusée.'],
      ],
    },
    search: {
      title: 'Recherche, favoris et récents',
      desc: 'Trouvez n’importe quelle section, projet, fichier ou personne avec un raccourci, et gardez sous la main ce que vous utilisez.',
      sections: [
        ['Ouvrir la recherche', 'Appuyez sur `Ctrl+K` (ou `Cmd+K` sur Mac) n’importe où dans l’espace de travail, ou utilisez le bouton de recherche de l’en-tête. Tapez une partie d’un nom : sections, projets, fichiers, personnes, fonctions et visites guidées sont cherchés ensemble.'],
        ['Au clavier', 'Les flèches haut et bas parcourent les résultats, Entrée ouvre celui qui est en surbrillance et Échap ferme la boîte. Sans saisie, la boîte affiche vos favoris et vos pages récentes.'],
        ['Favoris', 'Cliquez sur l’étoile d’une section, d’un projet ou d’un fichier pour l’épingler. Les favoris apparaissent dans la barre latérale sur ordinateur et sur la vue d’ensemble ; un nouveau clic sur l’étoile le retire.'],
        ['Récents et les plus utilisés', 'Les pages que vous ouvrez sont listées dans Récents, et ce que vous ouvrez le plus apparaît dans Les plus utilisés après un certain temps d’usage. Les deux sont conservés dans ce navigateur.'],
      ],
    },
    brand: {
      title: 'Votre marque sur les rapports',
      desc: 'Votre logo, nom d’entreprise, couleur et pied de page sur les rapports et liens que vous partagez.',
      sections: [
        ['Où la régler', 'Ouvrez Paramètres et trouvez Votre marque sur le visualiseur et le rapport. Saisissez le nom de l’entreprise, importez un logo (PNG, SVG ou JPG, jusqu’à 512 Ko), choisissez une couleur d’accent et écrivez une ligne de pied de page, comme votre adresse ou une mention. L’aperçu à côté montre le résultat ; cliquez sur Enregistrer.'],
        ['Où elle apparaît', 'Réglée une fois : le rapport de validation et le certificat, le rapport du contrôle qualité, la matrice de conformité, les sujets BCF et les liens de visualisation partagés la portent. Les liens partagés affichent une barre "Partagé par" avec votre nom et votre couleur.'],
        ['Couleurs lisibles', 'Si un texte sur votre couleur serait difficile à lire, l’écran le signale ; choisissez-en une plus foncée ou plus claire. Sans couleur revient à la valeur par défaut.'],
        ['Offres', 'La marque fait partie de l’offre Projet. Avec les autres offres, les rapports sont imprimés sans marque. Retirer la marque l’enlève partout.'],
      ],
    },
    delivery: {
      title: 'Livrables et QA et le registre des exigences du marché',
      desc: 'Vérifiez les maquettes avant qu’elles ne vous arrivent, et gardez chaque exigence du marché avec sa source et sa preuve.',
      sections: [
        ['La vue d’ensemble', 'Livrables et QA, dans l’espace de travail, montre pour ce navigateur combien d’exigences contient le registre, combien sont satisfaites ou non, combien de propositions attendent une revue et combien de politiques de contrôle sont enregistrées. De là, ouvrez le contrôle des livraisons, le registre, la démo du contrôle qualité ou la comparaison de révisions.'],
        ['Créer le registre', 'Dans /delivery/, sous Registre des exigences, choisissez Créer un registre. Ajoutez des exigences à la main, ou importez-les : Lire le PDF du marché transforme les phrases qui obligent (doit, devra) en exigences proposées avec page et citation ; Importer Excel/CSV lit la colonne intitulée Exigence ou Description ; Importer un IDS fait de chaque spécification une exigence vérifiée par cette règle. Tout est lu dans ce navigateur.'],
        ['Revoir les propositions', 'Les exigences importées arrivent comme propositions. Acceptez, modifiez ou écartez chacune, ou cliquez sur Tout accepter. Seules les exigences acceptées comptent. Chacune garde son document source, sa page, sa clause, son responsable, son échéance et sa méthode de vérification.'],
        ['L’utiliser et rendre compte', 'Utiliser dans le lot transforme les exigences vérifiables en IDS, score minimal et contrôle qualité du lot. Les statuts ne viennent que des preuves : les vérifications exécutées sur les fichiers nommés. Exportez la matrice de conformité vers Excel ou imprimez-la en PDF, et envoyez au fournisseur un sujet BCF par exigence non satisfaite. Exporter le registre enregistre tout le registre dans un fichier.'],
      ],
    },
    integrations: {
      title: 'Journal d’audit et webhooks',
      desc: 'Qui a fait quoi et quand, et des événements envoyés à votre messagerie ou à vos automatisations.',
      sections: [
        ['Le journal d’audit', 'Ouvrez Contrôle qualité et descendez jusqu’à Journal d’audit. Chaque ligne indique ce qui s’est passé, qui l’a fait et quand. Filtrez par événement, et utilisez Exporter en CSV pour l’ouvrir dans un tableur.'],
        ['Ajouter un webhook', 'Ouvrez Intégrations et trouvez Ajouter un webhook. Collez l’adresse d’un webhook entrant Slack ou Teams pour recevoir des messages, ou toute autre adresse https (par exemple n8n, Zapier, Make ou Power Automate) pour recevoir du JSON signé. Cochez les événements et cliquez sur Ajouter le webhook. Seules les adresses https publiques sont acceptées.'],
        ['Les événements', 'Vous pouvez choisir `delivery.received`, `delivery.accepted`, `delivery.rejected`, `validation.completed`, `score.dropped`, `issue.created`, `issue.closed`, `link.opened` et `automation.fired`. La liste Événements webhook indique quand chacun est envoyé.'],
        ['Vérifier la signature', 'Le secret de signature n’est affiché qu’une fois, à l’ajout du webhook : conservez-le avec le récepteur. Chaque requête est signée en HMAC-SHA256 dans l’en-tête `X-Signature`, et un appel échoué est retenté pendant environ deux jours. Retirer arrête un webhook immédiatement.'],
      ],
    },
  },
}
