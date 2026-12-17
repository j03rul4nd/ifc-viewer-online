// Words of the 3D scenes (src/lib/blog-scenes.ts) in this language.
import { registerSceneCopy } from '../blog-scenes'

registerSceneCopy('fr', {
  clips: {
    breaks: ["Ce qu’un mauvais export fait à une bonne maquette", "Un immeuble de bureaux séparé étage par étage : 36 meubles tombent à l’étage du dessous, 21 murs manquent, un étage entier devient IfcBuildingElementProxy et la maquette finit loin de sa parcelle."],
    storeys: ["Comment IFC organise un bâtiment en étages", "Les quatre étages s’écartent et montrent l’arbre contenu dans le fichier. Si les 36 meubles de l’étage 02 sont rattachés au 01, ils disparaissent d’un métré et gonflent l’autre."],
    classes: ["Chaque objet d’un fichier IFC a une classe", "Le même bâtiment trié par classe : 167 IfcWindow, 88 IfcWall, 144 IfcFurniture, 11 IfcSlab, 49 IfcDoor et 6 IfcStairFlight. C’est la classe qui permet de filtrer, compter et contrôler."],
    guid: ["Deux objets avec le même GlobalId", "Deux tables portent le même identifiant. Un commentaire BCF qui cite ce GlobalId vise les deux et peut s’ouvrir sur la mauvaise."],
    revisions: ["GlobalId stables et régénérés entre deux révisions", "Tant que les identifiants tiennent, chaque fenêtre de la révision 2 se retrouve dans la 3. Si l’export les régénère, tous les liens sont coupés et tout semble nouveau."],
    coords: ["Comment la conversion cartographique place une maquette IFC", "La maquette est exportée en 0, 0, 0 et se trouve hors de sa parcelle. IfcMapConversion l’amène au point topographique, ici E 292082,40, N 5630531,30."],
    severity: ["Beaucoup de petites alertes face à une erreur de structure", "Des fenêtres et des portes avec alertes laissent une maquette utilisable. Un seul étage qui perd sa place dans la structure rend le fichier impropre à l’envoi."],
    lighten: ["Un IFC plus léger : retirez ce que personne n’a demandé", "144 meubles et 49 portes quittent la maquette. La structure et l’enveloppe restent, et le destinataire ouvre un fichier plus léger."],
    wallpset: ["Ce qu’un fichier IFC sait d’un seul mur", "Un mur extérieur sort du bâtiment avec ses propriétés. IsExternal et LoadBearing viennent de son type ; FireRating n’y est pas."],
  },
  stills: {
    'ifc-export-missing-walls': ["Immeuble de bureaux aux étages séparés ; les murs de l’étage 01 ont disparu et une étiquette indique IfcWall", "Les 21 murs d’un étage n’ont pas survécu à l’export. Sans comptage par classe, on passe facilement à côté."],
    'ifc-model-far-from-plot': ["Immeuble de bureaux loin du contour vert qui marque sa parcelle", "La maquette est entière, mais elle a été écrite avec une mauvaise origine : elle se trouve loin de sa parcelle."],
    'ifc-storey-building-element-proxy': ["Dernier étage d’un immeuble de bureaux en gris uni avec l’étiquette IfcBuildingElementProxy", "La géométrie est là, pas la classe : en IfcBuildingElementProxy, cet étage sort des métrés et des règles."],
    'ifc-structural-error-storey': ["Un étage en rouge décalé hors d’un immeuble de bureaux, avec l’étiquette IfcRelAggregates", "Une relation IfcRelAggregates rompue laisse un étage entier hors du bâtiment. Cette seule erreur pèse plus que cent noms vides."],
    'ifc-duplicate-globalid-two-desks': ["Rez-de-chaussée avec deux tables soulevées sous le même GlobalId et un commentaire BCF orange relié aux deux", "Un GlobalId pour deux tables : le commentaire ne peut pas savoir laquelle il concerne."],
    'ifc-spatial-structure-four-storeys': ["Immeuble de bureaux séparé en quatre étages, étiquetés de Étage 00 à Étage 03", "La structure spatiale d’un fichier IFC : chaque élément appartient à un étage, et les étages dépendent du bâtiment."],
    'ifc-desks-in-wrong-storey': ["Meubles en rouge à l’étage 01 d’un immeuble de bureaux, l’étage 02 est vide", "Les 36 meubles ont été modélisés pour l’étage 02 mais sont rattachés au 01. Les métrés des deux étages sont faux."],
    'ifc-wall-property-set-fire-rating-missing': ["Mur extérieur devant un bâtiment avec une fiche : IsExternal TRUE, LoadBearing TRUE, FireRating manque", "Deux valeurs arrivent au mur par son type. La résistance au feu n’est ni dans le mur ni dans le type : le contrôle incendie n’a rien à lire."],
    'ifc-revisions-stable-globalids': ["Deux révisions d’un immeuble de bureaux reliées par des lignes vertes de fenêtre à fenêtre", "Avec des GlobalId stables, chaque fenêtre est reconnue dans la révision suivante : commentaires et comparaisons restent valables."],
    'ifc-revisions-changed-globalids': ["Deux révisions d’un immeuble de bureaux, les lignes entre fenêtres rouges et coupées", "Avec de nouveaux GlobalId, rien n’est reconnu : la comparaison annonce tout supprimé et tout ajouté."],
    'ifc-classes-sorted-office-building': ["Immeuble de bureaux séparé en six groupes : fenêtres, murs, meubles, dalles, portes et volées d’escalier, chacun avec son nombre", "537 éléments triés par classe IFC. C’est la structure que lisent un filtre, un métré ou un script."],
    'ifc-export-structure-only-lighter': ["Immeuble de bureaux séparé par étages, sans meubles ni portes, réduit à la structure et à l’enveloppe", "Ce qui reste après le retrait de 144 meubles et 49 portes : assez pour coordonner la structure, avec bien moins d’objets à charger."],
    'ifc-health-score-small-warnings': ["Immeuble de bureaux avec fenêtres et portes en ambre sur les quatre étages", "En ambre, les éléments avec de petites alertes, comme un nom vide. Ils baissent le score, mais la maquette reste utilisable."],
  },
  ads: {
    'ad-health': ["Health Score : quoi corriger d’abord", "Une note pour la santé de la maquette, et les règles derrière."],
    'ad-clash': ["Détection de clashs entre modèles", "Conflits entre disciplines, regroupés et prêts à être assignés."],
    'ad-bcf': ["Des clashs au BCF en un clic", "Problèmes en BCF, chacun avec la vue qui le montre."],
    'ad-ids': ["Contrôle IDS dans le navigateur", "Vérifiez la maquette selon l’IDS du client, dans le navigateur."],
    'ad-mep': ["Chaque gaine, chaque tuyau, dans le navigateur", "Maquettes fluides vérifiées : systèmes et types manquants."],
    'ad-bridge': ["Un pont de 31 km, dans le navigateur", "Maquettes d’infrastructure en IFC 4.3, vérifiées comme les bâtiments."],
    'ad-files': ["Déposez un ZIP, obtenez un CDE rangé", "Déposez un ZIP et obtenez dossiers, aperçus et attributions."],
    'ad-roles': ["Places gratuites pour les relecteurs", "Des rôles à partir de modèles, en mots simples."],
    'ad-tender': ["Clauses de l’appel d’offres, vérifiées sur le modèle", "Chaque exigence de l’appel d’offres avec sa source et sa preuve."],
    'ad-brand': ["Votre marque sur chaque rapport", "Votre logo et vos couleurs sur chaque rapport."],
  },
})
