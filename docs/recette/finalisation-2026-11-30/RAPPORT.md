# Diaspora · Planche Temps 1 et suivi du 30 novembre

À 18 h 44 (Paris), les sondes publiques de diaspora.ga et admin.diaspora.ga indiquaient un moteur joignable et le couple application `d42bcf4611f7`, moteur `df10ba89579e`. Les six demandes réunies par les PR diaspora.ga#171 et antsia#228 sont comprises dans cette version.

La branche locale `integration/diaspora-suite-20261130` reprend cet état dans chaque dépôt. Elle réunit les travaux sur les badges, la recherche, les suites des annonces et des contacts, les groupes, les fondateurs et la charte. Le moteur `674fe7bc` ajoute le contrôle de l’index après migration.

| Parcours | Comportement à contrôler sur la prochaine démonstration |
|---|---|
| Explorer | Rechercher avec deux comptes. Vérifier les rubriques selon les modules, la pagination des publications, les offres de services et d’emploi, puis l’effacement de l’historique à la déconnexion. Les termes saisis restent hors de l’adresse de recherche. |
| Publication → mot-dièse | Ouvrir un mot ancien après la reprise des données. Contrôler la portée du réseau, les retraits et la pagination. |
| Communautés → pays → Groupes | Comparer deux pays et retrouver les groupes communs. Vérifier que Créer → Groupe ouvre le formulaire avec une adhésion vérifiée et que le serveur refuse une création non autorisée. |
| Messages | Rendre le pays visible puis le masquer. Avec le second compte, observer les deux changements dans la liste et l’en-tête. Les badges sont calculés à la lecture. |
| Association et page | Contrôler les annonces mises en sourdine, l’avis en cas de changement de rôle et le traitement d’une prise de contact. |
| Prise de contact sur iOS et Android | Ouvrir le lien d’un avis depuis l’extérieur de l’application. L’équipe doit arriver sur l’onglet des contacts. Le demandeur doit retrouver la page après acceptation ou refus. Vérifier le retour aux notifications si l’avis est inaccessible. |
| Console opérateur → Équipes → Membres fondateurs | Retrouver un membre par son identifiant public, l’admettre avec motif, vérifier le journal, puis retirer l’admission avec motif. Le bloc est réservé aux réseaux Diaspora actifs. |
| Charte | Contrôler les notifications, les menus d’objet et de publication et la barre de réactions à 18 px, sur téléphone et bureau, en clair et sombre. |

## Vérifications locales

Les tests ciblés couvrent les parcours ci-dessus et les gardes d’accès des deux consoles. La génération Convex en local exige l’ouverture d’un port. Elle doit encore être suivie de la vérification complète du couple avant fusion. Le fichier de compatibilité conserve le dernier couple intégralement vérifié.

## Ordre de livraison de la démonstration

1. Vérifier le couple, puis fusionner les deux branches dans leurs dépôts respectifs.
2. Publier le moteur de démonstration après comparaison des fonctions et essai de déploiement.
3. Exécuter `migrations:backfillPostTags` via `migrations:run` sur le même déploiement. La reprise traite 32 publications par lot et peut être rejouée. Après son succès, lancer la requête interne `migrations:checkPostTagSample`. Elle compare les publications et les lignes d’index les plus anciennes et les plus récentes. Poursuivre lorsque le nombre d’écarts vaut zéro. Une incohérence sur l’échantillon suspend la livraison des interfaces.
4. Publier sur OVH le site et la console avec les deux commits vérifiés. Contrôler leurs versions et le moteur, puis jouer les parcours du tableau en session authentifiée.

Cette planche assure le suivi dans le dépôt. La synchronisation avec le canevas Design privé et la recette sur appareils réels restent à confirmer.

[Registre des lots](../../etudes/2026-11-10-finalisation/EXECUTION.md)
