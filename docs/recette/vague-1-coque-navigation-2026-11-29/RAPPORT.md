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

## Contrôle en ligne

À faire après publication sur OVH : version servie, barre à quatre entrées, carte « Quoi de neuf ? » et pied de
carte mesurés à 375 et 1 280 px, « Créer » avec l'actu, hub ouvert sur les associations.
