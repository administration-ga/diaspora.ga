# Vague 1 — coque et navigation (29–30/11/2026)

Accord du propriétaire le 29/11/2026 (« Oui, vague 1 »), sur le rapport
`DOCUMENTATION/DIASPORA_GA/Analyse_et_propositions_2026-11-29/Analyse_et_propositions_DIASPORA_GA_2026-11-29.md`
(§ 10.2 et § 10.3, décisions D-1 et D-10). Branche `vague-1/coque-et-navigation`, un commit par lot, site seul :
le moteur ANTSIA n'est pas touché.

## Constats de départ (diaspora.ga en ligne, 29/11, 375 × 812)

- Premier contenu du fil à 330 px ; carte « Quoi de neuf ? » de 174 px ; ses quatre boutons répétaient le menu « + ».
- Onglet fixe consulat.ga de 44 px à droite : colonne du fil réduite à 315 px.
- Pied de carte « Réagir · 0 commentaire · Partager » sur deux lignes (105 px).
- Barre réduite à Fil · Membres · Messages alors que le hub du pays (associations, entreprises) était ouvert.
- Le hub ouvrait sur les mêmes publications que le fil « mon pays ».
- L'actu, offerte par le menu partagé et montrée par l'aperçu d'admin.diaspora.ga, manquait à « Créer ».

## Ce que livrent les lots

| Lot | Commit | Contenu |
|---|---|---|
| N-01 | `4b64b06` | « Communautés » dans la barre dès le module `pages` : table pure des volets du hub (`lib/hub-tabs`), `MEMBER_HUB_TAB_FEATURES` et `MEMBER_COMMUNITY_OFFERING_FEATURES` dans le menu partagé. L'annuaire des pages reste sous Membres (décision 5 du plan 02). |
| N-03 | `94e5888` | Carte « Quoi de neuf ? » sur une ligne (invite et live) ; « Créer » seule entrée des gestes de création, dans l'ordre du menu partagé (live, actu, puis inscriptions séparées) ; « + » de l'en-tête en teinte. |
| N-04, N-05 | `73a48d2` | Pied de carte sur une ligne, plus de « 0 commentaire » ; onglet consulat.ga au bureau seulement (passerelle au menu du compte au téléphone). L'étiquette pays et le badge restent (charte v4). |
| N-02 | `7dc1aec` | Hub : Associations, Entreprises, Évènements, Emploi, puis Actualités ; premier volet offert ouvert d'emblée ; titre en 24 px sous 420 px. |

Écartés de cette vague : N-08 (angles, arbitrage du propriétaire, D-13) ; allègement de l'en-tête des cartes
(D-12). Lots candidats C-01 à C-04 transmis par une autre session : à confirmer par le propriétaire.

## Vérification complète

Poste de travail local, sous le verrou commun des vérifications, du 29/11 23 h 40 au 30/11 0 h 03 :
moteur `c9874669` (main) et application `7dc1aec`, commande `bun run --cwd ../ANTSIA verify`, **code 0**.

| Étape | Résultat |
|---|---|
| Typecheck | 14 paquets |
| Tests | 14 paquets, tous verts : moteur 4 327, site diaspora.ga 2 323, admin.diaspora.ga 2 965, paquets partagés et application ANTSIA compris |
| Lint | 12 paquets, 0 erreur (46 avertissements, déjà présents) |
| Écart des fichiers suivis après la vérification | aucun |

Le journal complet reste sur le poste. Couple inscrit à `engine-compat.json`.

## Contrôle en ligne (30/11/2026, vers 0 h 10)

Publié sur OVH par `deployer.sh` (moteur `c9874669` inchangé, site `1422c58`, fusion de diaspora.ga#157).

- Versions servies : `diaspora-ga-1422c58d9926-antsia-c98746692cdf-demo` et
  `admin-diaspora-ga-1422c58d9926-antsia-c98746692cdf-demo` ; `release-check.mjs` vert pour les deux
  applications (sonde « ok », source « engine », moteur joint et visé).
- Mesures au navigateur, 375 × 812, valeurs stables sur 2 s :

| Mesure | Avant (29/11) | Après |
|---|---|---|
| Haut du premier contenu du fil | 330 px | 220 px |
| Carte « Quoi de neuf ? » | 174 px | 68 px |
| Largeur du fil | 315 px | 343 px |
| Pied de carte | 105 px (deux lignes) | 57 px (une ligne) |
| Onglet consulat.ga au téléphone | affiché | `display: none` |

- Barre : Fil · Membres · Communautés · Messages, au téléphone et au bureau.
- « Créer » : Poster, Live, Actu (`/actus/nouvelle`), séparateur, + Association, + Entreprise.
- « Communautés » ouvre `/communautes`, entrée courante de la barre ; volets Associations (ouvert),
  Entreprises, Actualités ; titre du hub sur deux lignes.

## N-08 — angles de la charte v4 (30/11/2026)

Décision du propriétaire du 30/11 (« 24 px, la charte », puis « Oui, toute la charte »). Commit `deac67c` sur la
branche `vague-1/n-08-angles-charte` : carte 24, champ 14 (Input, Textarea et 33 sélecteurs ou champs écrits à la
main), avatar de page 12, média dans une carte 16, badge 6, barre basse du téléphone 28 ; cliquet d'usage
`apps/diaspora_ga/src/ratchets/geometry-usage.test.ts`. Puce (10) et « Créer » (18) : élément visé ambigu, laissé
au propriétaire.

Vérification complète sous le verrou commun, du 30/11 0 h 10 à 0 h 32 (heure de Paris) : moteur `c9874669` et
application `deac67c`, **code 0** (typecheck 14 paquets, tests 14 paquets, lint 12 paquets, aucun écart des
fichiers suivis). Couple inscrit à `engine-compat.json`.

## Suite de la vague 1 — C-04 et N-07 (30/11/2026)

Lots confirmés par le propriétaire le 30/11 (« Oui, poursuis »). Commits `c3ac187` (C-04) et `0f8f3f5` (N-07) sur
la branche `vague-1/suite-coque`.

- **C-04** : au bureau, rail droit affiché (≥ 1 280 px), une adresse de messagerie ouvre la carte iCom ANCRÉE au rail
  puis rend le fil ; sans rail, comportement du moteur inchangé. Constat de départ (29/11, 1 440 px) : fenêtre
  détachée de 385 × 836 px par-dessus le rail.
- **N-07** : glossaire dans les surfaces du moteur (33 clés surchargées) — Messages, Discussions, Actus, Appels ;
  test du glossaire.
- N-10 abandonné (décision du propriétaire : déconnexion partout seulement) ; N-09 fait avec N-03 ; N-06 sans
  objet (alias assumés).

Vérification complète sous le verrou commun, fin le 30/11 à 7 h 25 (heure de Paris) : moteur `c9874669` et
application `0f8f3f5`, **code 0** (typecheck 14 paquets, tests 14 paquets, lint 12 paquets, aucun écart des
fichiers suivis). Couple inscrit à `engine-compat.json`.

## CH-832 lot 3, C-01 et angles puce et Créer (30/11/2026)

Choix du 24/11 confirmés par le propriétaire le 30/11 ; C-01 confirmé ; angles décidés le 30/11 (« Puce 10 px et
Créer 18 px, comme la charte »). Commits `58213ec` et `f52433f`.

- **Lot 3** : la modération en vue (titre, capacité et onglets en tête, la file dans un volet nommé) ; les listes
  de l'espace personnel en flux ; les surfaces du moteur en références ; « en attente » de 23 à 13.
- **C-01** : « Mon espace », page en grille de cartes ; le menu du compte passe à Profil, Réglages, Mon espace,
  Mes données ; l'aperçu d'admin.diaspora.ga montre le groupe et nomme l'endroit.
- **Angles** : « Créer » à 18 px (téléphone et rail), puces à 10 px ; petites étiquettes de 11 px des cartes
  laissées au propriétaire (badge ou puce).

Vérification complète sous le verrou commun, fin le 30/11 à 8 h 08 (heure de Paris) : moteur `c9874669` et
application `f52433f`, **code 0** (typecheck 14 paquets, tests 14 paquets, lint 12 paquets, aucun écart des
fichiers suivis). Couple inscrit à `engine-compat.json`.
