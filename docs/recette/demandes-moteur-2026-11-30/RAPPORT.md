# Recette — six demandes au moteur (30/11/2026)

Assemblage, sur `main`, des lots AS-10 (antsia#184), AS-09 (#179), élision (#187), IM-06 (#178), DS-09 (#177) et groupes
d'association (#182), côté moteur (antsia#228) et côté application (PR #167 à #170).

## Vérification

Vérification complète commune, sous le verrou, du couple moteur `dccc709e` + application `b278ffa` : « fin · code 0 »
le 30/11/2026 à 17 h 14 (codegen, typage, tests, lint, cliquets ; aucun écart des fichiers suivis). Après la vérification,
seuls ce rapport et `engine-compat.json` ont changé.

## Ce que prouvent les tests

- AS-10 : avis `page_role_changed` aux quatre portes, jamais à l'auteur du geste ; destination « Équipe ».
- AS-09 : avis sans acteur ni contenu ; deux annonces par semaine et par association ; diffusion par lots ; geste
  réservé aux responsables vivants.
- #187 : « de »/« d’ » devant un nom ; rôles sans genre supposé ; cliquet `i18n-french-names`.
- IM-06 : prise de contact fermée par défaut, une seule en cours par personne et par page, réponse en voix de page,
  export et effacement classés.
- DS-09 : création d'un groupe refusée à un membre déclaré de DIASPORA.GA, admise à un vérifié ; ANTSIA inchangé ;
  `/groupes` visible selon le module « Groupes et évènements ».
- #182 : relecture visible de l'auteur seul ; épingle soumise aux égards du mur ; désépinglage versionné.

## Reste à constater à l'écran

Recette à deux comptes (avis, annonce, prise de contact acceptée), `/groupes` une fois le module ouvert.
