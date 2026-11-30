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

## Balayage (30/11/2026)

Lot qui résorbe les trois dettes laissées ci-dessus (D1, D4, D8). Branche `claude/charte-balayage`, tirée de
`claude/charte-finition-d1-d16` (b32518f) : elle s'empile sur cette branche et se fusionne après elle.

### Ce qui change à l'écran

| Cas | Changement | Combien |
|---|---|---|
| D1 | `font-display` retiré de tout intertitre : les 79 `h2` et `h3` relevés (49 fichiers : 57 dans l'application, 21 dans la console, 1 dans le paquet de surfaces), plus le titre du panneau de la primitive `Sheet` et celui du menu de la console, le titre de rubrique du lecteur des textes, le nom du pays de la carte « Mon hub » du rail du fil, et le titre de « Mes données » quand il n'est qu'une section (`h2` ; il reste display quand il est la page, `h1`). Ils passent en Inter 700 par la règle `h2` à `h6` de `tailwind-theme.css`, ou par la police du corps. Les 65 titres d'écran (`h1`) gardent Familjen Grotesk. | 84 retraits, 53 fichiers |
| D4 | `font-semibold` devient `font-medium` sur tout code en DM Mono : dates des cartes d'évènement (paquet et hub), prix des annonces, compteurs ronds des messages non lus d'un groupe et des nouveautés en attente de la découverte, numéros et sommaire des textes, code de démonstration, libellé « Mon hub », libellés de Réglages, chiffres du tableau de bord et de la cohorte de la console. | 13 codes, 10 fichiers |
| D8 | `rounded-float` (18 px) au lieu de `rounded-xl` (12) : menu du compte, carte de l'avatar du rail qui l'ouvre, bulle d'information de Créer (raison du refus). Seuls ces trois éléments de `app-shell.tsx` changent. | 3 éléments |

Chaque intertitre a été relu à la main avant le retrait : aucun `h2` ni `h3` n'est le titre de son écran (chaque écran
a son `h1`). Le retrait s'est fait sur une liste fermée de lignes relues, une occurrence par ligne, jamais par
remplacement global.

### Exceptions laissées, et pourquoi

Le cliquet les liste avec leur motif ; aucune n'est un titre de section, de carte ou de feuille.

- **Lien d'accueil de la porte d'entrée** (`entry-door.tsx`) : il ne porte que le logo de la marque, aucun texte ;
  retirer la classe toucherait la ligne de base du logo sans rien changer à la typographie.
- **Nom du réseau dans l'en-tête de la console** (`admin-shell.tsx`) : la marque, à côté du symbole, pas un titre.
- **Chiffre « +N » posé sur un média** (`post-media.tsx`) : décoratif, caché aux lecteurs d'écran.
- **Vitrine** (`charte-screen.tsx`) : l'échantillon display de l'échelle et la légende du monument, qui reproduit le
  titre du hub.

### Dette qui reste (hors du périmètre donné)

Cinq surfaces flottantes sont encore à 12 px : les avis passagers sonner de l'application et de la console
(`providers.tsx`), le menu « … » d'un objet (`object-menu.tsx`), le menu « … » d'une publication (`post-menu.tsx`) et
la barre des réactions (`post-card.tsx`). Le cliquet les liste : la liste ne peut que décroître, et une surface
flottante nouvelle (`bg-popover` et `shadow-float`) doit lire `rounded-float`.

### Ce que prouvent les cliquets étendus

- `typography-usage.test.ts` : `font-display` hors d'un `h1` est refusé dans l'application, la console et le paquet
  de surfaces (balise porteuse retrouvée, titre à niveau variable accepté sur sa seule branche `h1`, exceptions
  motivées, une exception qui ne sert plus fait échouer) ; au moins 50 titres d'écran trouvés, pour que la règle ne
  passe pas à vide ; le titre de la primitive `Sheet` n'est plus display ; `font-mono` avec `font-semibold` ou
  `font-bold` refusé partout, sur la ligne et sur la chaîne de classes (au moins 30 codes relus).
- `geometry-usage.test.ts` : la carte de l'avatar et le menu du compte (`AccountMenu`) et la bulle de `PublishAction`
  lisent `rounded-float`, sans `rounded-xl` ; toute surface `bg-popover` et `shadow-float` lit `rounded-float`, sauf la
  dette listée (au moins quatre surfaces à 18 px trouvées).
- Contre-épreuve : un `font-display` remis sur un `h2`, un code remis en `font-semibold` et la bulle remise à
  `rounded-xl` font échouer les quatre tests nouveaux ; le code restauré, ils repassent.

### Vérifié en cours de lot

- Cliquets de l'application : 12 fichiers, 78 tests, verts.
- Typage : application, console et paquet de surfaces, `tsc --noEmit` sans erreur.
- Tests liés aux fichiers touchés (`vitest related`) : application 71 fichiers, 1 443 tests ; paquet de surfaces
  25 fichiers, 351 tests ; console, suite entière, 34 fichiers, 280 tests. Tous verts.
- Lint des cliquets et des composants les plus touchés : sans erreur.

### Non vérifié

- **Rendu à l'écran non constaté** (ni serveur ni navigateur dans ce lot) : largeur des intertitres en Inter, plus
  large que Familjen Grotesk, dans les colonnes étroites (320 px) ; menus et bulle à 18 px. Recette à l'écran laissée
  à la session principale.
- Un code en mono sans graisse propre, posé dans un parent en gras, hérite encore du 700 : le cliquet ne lit que les
  classes posées sur le code.

## Vérification de l'assemblage (30/11/2026)

Après la fusion de `main` (diaspora.ga#164) dans la branche : vérification complète verte du couple moteur `e25a00f0` + application `b32518f` (journal `s17-charte-assemblage-verify.log`, fin 15 h 47, code 0).

## Vérification du balayage (30/11/2026)

Vérification complète verte du couple moteur `6b938bf1` + application `9f7dc43` (journal `s18-balayage-verify.log`, fin 16 h 02, code 0).
