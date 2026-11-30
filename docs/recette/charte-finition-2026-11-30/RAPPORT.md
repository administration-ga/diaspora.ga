# Finition de la charte : les seize cas douteux tranchés (30/11/2026)

Décision : ADR du vault `10-PROJETS/diasporale/decisions/2026-11-30-cas-douteux-de-la-charte.md` (cas tranchés en
autonomie à la demande du propriétaire, « finaliser la totalité des travaux de manière autonome », chacun révocable).
Liste des cas et remarques sur le code : `DOCUMENTATION/DIASPORA_GA/Analyse_et_propositions_2026-11-29/Charte_cas_douteux_2026-11-30.md`
(hors du dépôt). Branche `claude/charte-finition-d1-d16`, commits `6efc4e7` (code, tests, textes) et `27ce9b7` (`docs/03`).

## Ce qui change à l'écran

| Cas | Changement | Où |
|---|---|---|
| D1 | Un seul titre display par écran : `h2` passe en Inter 700, comme `h3` à `h6`, dans la couche de DIASPORA.GA ; la base du moteur ne change pas | `tailwind-theme.css` ; intertitres de `/charte` |
| D2 | Interligne 1,5 : l'échantillon de corps de `/charte` quitte 1,55 ; fiches « 15/22,5 » et « 13/19,5 » | `charte-screen.tsx`, locales |
| D4 | Codes en DM Mono 500 (au lieu d'un gras fabriqué par le navigateur) : code pays de l'étiquette et du choix du pays, monument du hub, tampon « Officiel », compteurs, échantillons de `/charte` | `country-tag.tsx`, `country-switch.tsx`, `trust-badge.tsx`, `stat-counter.tsx`, `charte-screen.tsx` |
| D6 | Aucune animation sur une action au clavier : l'anneau de focus apparaît d'un coup (bouton, champ, onglets chemise, option en tuile, choix du pays) ; les couleurs transitent toujours | primitives, `country-switch.tsx` |
| D8 | 18 px (`rounded-float`) pour la carte flottante, le menu Créer et l'option en tuile (12 px avant) | `floating-notice.tsx`, `app-shell.tsx`, `radio-group.tsx` |
| D9, D10 | Utilitaires `shadow-fab` et `shadow-thumb` et rôle `--dg-shadow-thumb` retirés (inemployés) ; `--esp-fab-shadow` reste au contrat du moteur | `tailwind-theme.css`, `extras.css` |
| D13 | Le repère « Démo » de l'en-tête (cliquable) et l'étiquette de statut des comptes de démonstration, étiquettes de 11 px, passent de la pilule à 6 px | `demo-banner.tsx`, `demo-accounts-panel.tsx` |
| D14 | Rien à changer : pistes et segments des contrôles segmentés déjà en pilule, boutons d'icône déjà ronds, aucun bouton posé dans un champ ; cliquets ajoutés | `geometry-usage.test.ts` |
| Remarque 4 | Créer du rail et interrupteur allumé : l'aplat d'identité (`#0167A8` en clair) au lieu de l'encre (`#01609C`) ; la ligne « Bouton principal » de `/charte` mesure l'aplat | `app-shell.tsx`, `switch.tsx`, `charte-screen.tsx` |
| Remarques 1 à 3, 5 à 8 | Commentaires et textes de `/charte` (fr, en) alignés sur le code : anneau de focus, badges, filtre choisi, rôle du Bleu Gabon, intertitres en Inter 700, version 5 du 30/11 ; ligne « 18 px » des cartes flottantes ajoutée à la géométrie | composants, locales |

D3, D5, D7, D11, D12, D15, D16 : rien à coder (D11 fait dans #163) ; `docs/03` ne dit rien d'autre.

## Contraste de l'aplat d'identité (remarque 4), calculé

Formule WCAG 2.x sur les valeurs des thèmes du moteur `c9874669`.

| Thème | Texte sur l'aplat | Texte sur le survol | Curseur (carte) sur l'aplat | Aplat sur le fond |
|---|---|---|---|---|
| Sable clair (`#FFFFFF` sur `#0167A8`, survol `#015D97`) | 5,99:1 | 6,97:1 | 5,21:1 | 5,88:1 |
| Sable sombre (`#151311` sur `#5BA5E5`, survol `#6FB0E8`) | 7,02:1 | 7,99:1 | 6,01:1 | 7,02:1 |
| Gaboma clair (`#FFFFFF` sur `#2F67B5`, survol `#2A5DA3`) | 5,63:1 | 6,58:1 | 5,26:1 | 5,63:1 |
| Gaboma sombre (`#06142E` sur `#6FA2F0`, survol `#80ADF2`) | 7,06:1 | 8,00:1 | 7,11:1 | 8,10:1 |

Seuils tenus : 4,5:1 pour le texte, 3:1 pour le curseur et l'aplat. Le cliquet `engine-theme-contrast.test.ts` rejoue ces
paires à travers la cascade complète (texte sur le survol ; curseur sur l'aplat ; aplat sur le fond).

## Ce que prouvent les tests

- `apps/diaspora_ga/src/ratchets/geometry-usage.test.ts` : Créer du rail et interrupteur à l'aplat, jamais `bg-primary` ;
  `rounded-float` sur les trois surfaces et plus de `rounded-xl` dans le menu Créer ; aucun `shadow-fab`, `shadow-thumb`
  ni `--dg-shadow-thumb` dans le produit ; aucune étiquette de 11 px en pilule (les compteurs ronds exceptés) ; pistes et
  segments des contrôles segmentés en pilule (trois au moins de chaque, pour que la règle ne passe pas à vide) ; tout
  bouton d'icône fait à la main rond (le symbole de la marque, lien d'accueil, excepté).
- `apps/diaspora_ga/src/ratchets/motion-tokens.test.ts` : aucune transition sur `box-shadow` ni `transition-all` dans
  l'application, la console et le paquet de surfaces.
- `apps/diaspora_ga/src/ratchets/typography-usage.test.ts` (nouveau) : la règle `h2` à `h6` en Inter 700 bornée au nœud
  de la charte ; un seul titre display dans `/charte` ; aucun interligne 1,55 ; aucun code en mono en `font-semibold`
  dans l'étiquette pays, le badge, le choix du pays, le compteur et la vitrine.
- `packages/diaspora-ga-features/src/styles/engine-theme-contrast.test.ts` : trois paires ajoutées (ci-dessus), dans les
  deux thèmes et les deux modes.

## Non vérifié, restes

- **Rendu à l'écran non constaté** dans cette branche (ni serveur ni navigateur) : la recette à l'écran (deux thèmes,
  clair et sombre, 390 et 1 280 px ; `/charte`, menu Créer, avis, Réglages) est laissée à la session principale.
- **D1, dette** : 79 intertitres (`h2` à `h6`) demandent encore `font-display` explicitement, dans 49 fichiers hors de la
  charte ; ils restent en display tant qu'on ne les retire pas. Lot de balayage à prévoir.
- **D4, dette** : 13 codes en mono restent en `font-semibold` dans 10 fichiers hors de la charte (dates des cartes
  d'évènement, prix, numéros des textes, code de démonstration, console).
- **D8** : le menu du compte, la bulle d'information et la carte de l'avatar du rail restent à 12 px (hors du périmètre
  donné dans la coque).

## Vérification complète

Vérification complète sous le verrou commun, du 30/11 14 h 16 à 14 h 35 (heure de Paris), après 53 min d'attente
dans la file : moteur `c9874669` et application `27ce9b7`, **code 0** (typecheck 14 paquets, tests 14 paquets, lint 12
paquets sans erreur, aucun écart des fichiers suivis). Application : 223 fichiers, 3 039 tests ; paquet de surfaces :
87 fichiers, 1 522 tests. Couple inscrit à `engine-compat.json`.

## Vérification de l'assemblage (30/11/2026)

Après la fusion de `main` (diaspora.ga#164) dans la branche : vérification complète verte du couple moteur `e25a00f0` + application `b32518f` (journal `s17-charte-assemblage-verify.log`, fin 15 h 47, code 0).
