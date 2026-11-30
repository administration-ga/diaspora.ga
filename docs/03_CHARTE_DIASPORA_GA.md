---
title: "DIASPORA.GA — Charte graphique « Sable de la diaspora »"
version: "5"
date: "2026-11-30"
statut: "Charte de référence de DIASPORA.GA avec la signature L’envol."
projet: "DIASPORA.GA"
jetons: "dépôt ANTSIA, packages/ui/src/themes/diaspora-ga.css (contrat) + packages/diaspora-ga-features/src/styles/extras.css (rôles propres) — [data-charte=\"diaspora-ga\"]"
---

# DIASPORA.GA — Charte « Sable de la diaspora »

> **La charte en vigueur.** La maquette « ANTSIA — sept thèmes, toutes les pages » (thème n° 7) est
> la charte de DIASPORA.GA depuis la version 4 (20/10/2026, adoptée le 2/11/2026). La signature
> L'envol s'y ajoute en version 5 (27/11/2026). Le 30/11/2026, le propriétaire a fait appliquer ses
> angles partout et réécrire ce document : il ne dit plus qu'une règle par sujet.
>
> En bref : des fonds neutres et chauds (papier, sable, nuit brune) ; une couleur par famille
> d'actions ; titres en Familjen Grotesk, texte en Inter, codes en DM Mono ; un angle par élément ;
> un contour seulement à couleur égale ; seul ce qui flotte porte une ombre.
>
> **Le code fait foi.** Les valeurs de ce document viennent du code. En cas d'écart, on corrige le
> document, ou l'on demande au propriétaire. Valeurs exactes : `packages/ui/src/themes/diaspora-ga.css`
> du dépôt ANTSIA (couleurs), `packages/diaspora-ga-features/src/styles/extras.css` (rôles propres),
> `packages/diaspora-ga-features/src/styles/tailwind-theme.css` (utilitaires, angles, mouvement).
> Vitrine vivante : la page `/charte`.

## Versions

Le texte des versions précédentes reste dans l'historique git du dépôt.

| Version | Date | Ce qui a changé |
|---|---|---|
| 1 | 14/10/2026 | Charte « Sable de la diaspora » : famille Consulaire / Sable (arbitrage A7), squelette de l'espace agent, étiquette pays, tampon « Officiel ». |
| 2 | 15/10/2026 | Épurée : aucun filet autour des cartes, élévation par la clarté, avis en cartes flottantes, plus aucune référence au drapeau. |
| 3 | 15/10/2026 | Palette confort : une seule teinte chaude par thème ; texte principal entre 12 et 16:1 ; papier adouci ; anneau de focus plein. |
| 3.1 | 15/10/2026 | Teintes de statut harmonisées, aplats sombres levés, avatars réglés au validateur de palette. |
| 3.2 | 15/10/2026 | Bleu Gabon foncé à teinte égale (`#0167A8`), fonds posés, sélection sans contour. |
| 3.3 | 17/10/2026 | En clair, le papier porte la page et les cartes prennent le sable. |
| — | 19/10/2026 | Thèmes au choix du membre : Sable par défaut, ou Gaboma (§ 13, écart 9). |
| 4 | 20/10/2026, adoptée le 2/11/2026 | Maquette « sept thèmes » : Familjen Grotesk, Inter et DM Mono à la place d'IBM Plex ; un angle par élément ; une couleur par famille d'actions. Décision et comparatif : `docs/recette/charte-v4-2026-11-02/`. |
| 4 | 3/11/2026 | Chaque bouton porte la couleur de sa famille ; un seul bouton plein par zone. Correspondances : `docs/recette/couleurs-par-famille-2026-11-03/`. |
| — | 20/11/2026 | DIASPORALE devient DIASPORA.GA ; la charte se pose sur `data-charte="diaspora-ga"`. |
| 5 | 27/11/2026 | Signature L'envol : DIASPORA dans les applications, DIASPORA.GA pour le partage. |
| 5 | 30/11/2026 | Décisions du propriétaire : les angles de la charte partout (carte 24, champ 14, page 12, média 16, badge 6 et petites étiquettes des cartes, puce 10, Créer 18, barre basse 28, tout bouton à libellé en pilule) ; mouvement lu dans les jetons (160 ms, 220 ms, cascade de 30 ms) ; ce document réécrit sur la charte en vigueur. |
| 5 | 30/11/2026 | Cas douteux tranchés en autonomie, révocables par le propriétaire (ADR du vault `diasporale/decisions/2026-11-30-cas-douteux-de-la-charte`) : un seul titre display par écran, `h2` en Inter ; interligne 1,5 ; codes en DM Mono 500 ; aucune animation sur une action au clavier ; ce qui flotte ou se choisit en tuile à 18 px ; ni ombre de Créer ni ombre de curseur ; étiquette cliquable de 11 px à 6 px ; contrôle segmenté, bouton d'icône et bouton dans un champ en pilule ou en rond ; Créer du rail et interrupteur à l'aplat d'identité. |
| 5 | 30/11/2026 | Balayage : aucun intertitre en display dans les écrans ni la console (titres de section, de carte et de feuille en Inter 700) ; codes en DM Mono 500 partout ; menu du compte, carte de l'avatar du rail et bulle d'information de Créer à 18 px. Rapport : `docs/recette/charte-finition-2026-11-30/RAPPORT.md`, section « Balayage ». |

## 1. Le sujet, et la seule tâche de l'identité

- **Sujet** : le lieu de rencontre des Gabonais de l'étranger. Une population mobile,
  majoritairement sur téléphone. Elle vit entre deux pays et passe souvent par les
  aéroports, les colis et les groupes de messagerie.
- **Tâche de l'identité** : rendre lisibles d'un coup d'œil, partout, les deux
  informations dont dépend la confiance :
  1. **où** l'on est : le pays, contexte permanent (cahier §5, invariant 7) ;
  2. **qui** parle : Officiel, Vérifié, Agent public ou Communauté, jamais confondus
     (invariant 8).
- **Registre** : institutionnel mais habité. « L'interface cesse d'être un guichet et
  devient un espace où l'on reste » : c'est la raison d'être de Sable, et celle de
  DIASPORA.GA.

### L’envol · identité visuelle

L’hirondelle s’élance vers la droite. Les deux ailes et la queue effilée évoquent le départ et la possibilité du retour au Gabon. Le dessin conserve sa silhouette et ses transitions de couleur en deux dimensions. Le bleu va du profond `#061B6B` au vif `#206FE4` en passant par `#0645AC`. Le vert et l’or des ailes accompagnent ce passage.

| Support | Signature et usage |
|---|---|
| iPhone, iPad et Android | **DIASPORA** sous l’icône système. Hirondelle seule dans l’icône et signature horizontale sur la carte de téléchargement et à l’ouverture de l’application. Android dispose des versions adaptative et monochrome. |
| Site, console et application de bureau installée | **DIASPORA** en horizontal dans la navigation, en vertical sur la porte d’entrée et en lettrage seul en pied de page. |
| Carte iProfil et passage depuis consulat.ga | Utiliser la signature horizontale **DIASPORA** fournie, en une seule image. Le badge latéral la tourne de 90° vers la gauche, hirondelle comprise. Le panneau ouvert la présente à l’horizontale. |
| Liens partagés | La carte Open Graph et X utilise l’image **DIASPORA.GA** de 1 200 × 630 px. Elle accompagne également les liens de publication. |

Laisser au moins la hauteur d’une capitale autour de la signature. Utiliser le dessin seul quand la largeur disponible ne permet plus de lire les lettres. Sur fond sombre, employer le lettrage clair. Le contraste des actions et des statuts relève de la palette d’interface ci-dessous.

La signature horizontale **DIASPORA** associe l’hirondelle à gauche au nom en bleu nuit `#082645` sur fond clair. Son tracé conserve les proportions de la référence. La signature **DIASPORA.GA** est réservée aux aperçus et aux messages de partage externe. Sur la porte d’entrée, la signature verticale **DIASPORA** utilise le tracé approuvé de L’envol dans les deux thèmes.

Le composant `BrandLogo` de `@diaspora-ga/features/brand/logo` propose les variantes `symbol`, `wordmark`, `horizontal` et `stacked`. Une marque à côté d’un libellé déjà annoncé utilise `decorative`. Le navigateur de composants à `/charte#logo` présente les signatures horizontale et verticale de DIASPORA, le mot seul et l’hirondelle.

[Kit de l’identité visuelle, SVG et PNG](./identite-visuelle/Kit_DIASPORA_Envol.zip)

## 2. Palette

Six couleurs nommées portent les surfaces et le texte. Une couleur par famille d'actions s'y
ajoute. Le reste dérive de rampes régulières.

### Surfaces et texte

| Nom | Valeur | Rôle |
|---|---|---|
| **Papier** | `#FDFDFB` | fond de page en clair (`--background`) |
| **Sable** | `#F1EFEB` | cartes, panneaux et feuilles en clair (`--card`) |
| **Encre** | `#25211E` | texte en clair (`--foreground`) ; fond du tampon « Officiel » |
| **Grès** | `#595550` | texte secondaire et discret, icônes au repos (`--muted-foreground`) |
| **Nuit** | `#151311` | fond de page en sombre, la couche la plus basse |
| **Bleu Gabon** | `#0167A8` | aplat d'identité (Publier, action principale, Créer, interrupteur allumé) et aplat d'Envoyer ; sa rampe donne la bannière et le ton d'information. Lien et anneau de focus prennent l'encre `#01609C` |

Les rôles de surface, en clair et en sombre :

| Rôle | Jeton | Clair | Sombre |
|---|---|---|---|
| Fond de page | `--background` | `#FDFDFB` | `#151311` |
| Carte, panneau, feuille | `--card` | `#F1EFEB` | `#24221F` |
| Ce qui flotte (menus, cartes flottantes) | `--popover` | `#FFFFFF` | `#302E2A` |
| Creux (bouton neutre, puce, piste, survol) | `--muted` | `#E7E4DE` | `#302E2A` |
| Filet de séparation | `--border` | `#DDDAD4` | `#3C3935` |
| Contour de champ | `--input` | `#84817B` | `#7C7872` |
| Texte | `--foreground` | `#25211E` | `#E7E4DE` |
| Texte secondaire et discret | `--muted-foreground` | `#595550` | `#B8B4AC` |
| Encre bleue : lien, anneau de focus | `--primary` | `#01609C` | `#7EC2FF` |

**Hiérarchie des surfaces.** En clair, le papier porte la page ; les cartes sable sont plus
sombres que lui ; ce qui flotte est blanc. En sombre, le fond nuit est la couche la plus basse ;
la carte, puis ce qui flotte, s'éclaircissent. Sans filet, chaque marche se lit par la clarté. Le
cliquet exige au moins 1,12:1 entre la carte et le fond en clair, 1,15:1 en sombre, et 1,12:1
entre ce qui flotte et la carte en sombre.

### Une couleur par famille d'actions

Chaque famille a trois couleurs : l'**aplat** (fond d'un bouton plein), le **texte** posé dessus,
et l'**encre** (la même couleur en texte ou en icône sur la carte).

| Famille | Gestes | Variante de `Button` | Clair : aplat · texte · encre | Sombre : aplat · texte · encre |
|---|---|---|---|---|
| Publier (identité) | publier, action principale, Créer, interrupteur allumé | `primary` | `#0167A8` · blanc · `#01609C` | `#5BA5E5` · `#151311` · `#7EC2FF` |
| Suivre | suivre, se relier | `social` | `#238090` · blanc · `#1B6874` | `#4FB3C2` · `#151311` · `#6CC6D3` |
| Écrire, Envoyer | écrire (tonal), envoyer un message (aplat) | `message`, `send` | `#0167A8` · blanc · `#01619E` ; tonal `#CDDBE1` | `#5BA5E5` · `#151311` · `#7EC2FF` ; tonal `#2C363D` |
| Réagir | réagir | `react` | `#D7AD63` · `#25211E` · `#A1782D` | `#D7AD63` · `#151311` · `#D7AD63` |
| Participer, acheter | participer, acheter, candidater | `commerce` | `#D7AD63` · `#25211E` · `#7A5A22` | `#D7AD63` · `#151311` · `#D7AD63` |
| Valider | valider, accepter | `success` | `#14743A` · blanc · `#0F5F2F` | `#6EBE85` · `#151311` · `#6EBE85` |
| Supprimer | supprimer | `destructive` | `#B3261E` · blanc · `#B3261E` | `#E18C85` · `#151311` · `#E18C85` |
| Annuler | le bouton neutre, gris, sans filet | `outline` | creux `#E7E4DE`, texte encre | creux `#302E2A`, texte `#E7E4DE` |

Trois autres variantes : `secondary` (action d'identité secondaire, tonale), `ghost`
(transparente, le creux au survol) et `link` (lien souligné, encre bleue).

- **Un seul bouton plein par zone** : la couleur va au geste principal. Les tests des écrans du
  profil et de la page le vérifient. Cas laissés sans famille :
  `docs/recette/couleurs-par-famille-2026-11-03/`.
- **L'encre n'est pas l'aplat.** `--primary` est l'encre bleue (texte, lien, anneau de focus),
  plus foncée que l'aplat en clair. Un bouton plein prend l'aplat de sa famille
  (`bg-primary-fill`, `bg-social-fill`…) et son texte (`text-primary-on`…). Le bouton Créer du
  rail et l'interrupteur allumé aussi (`bg-primary-fill`) : le cliquet `geometry-usage.test.ts`
  refuse l'encre `bg-primary` à leur place, et le cliquet de contraste tient le texte sur l'aplat
  et sur son survol à 4,5:1, le curseur de l'interrupteur sur l'aplat à 3:1.
- **Survol** : l'aplat se rapproche de l'encre du texte (mélange à 88 %). Publier a son propre
  survol : `#015D97` en clair, `#6FB0E8` en sombre.
- **Teintes douces** (boutons tonals, badges) : l'aplat mêlé à la carte, à 15 % pour Publier et
  Suivre, 18 % pour Réagir et Participer, 14 % pour Valider, 12 % pour Supprimer. Écrire a sa
  teinte propre (`#CDDBE1`, en sombre `#2C363D`).

### Rampes

- **Bleu Gabon** (`--esp-blue-*`) : `50 #EEF7FF · 100 #D7ECFF · 200 #B4DBFF · 300 #7EC2FF ·
  400 #5BA5E5 · 500 #0167A8 · 600 #005791 · 700 #004C7D · 800 #003458 · 900 #17293F · 950 #001D35`.
  La bannière est un dégradé de 700 à 800 en clair, de 800 à 950 en sombre.
- **Encre d'identité** (`--primary-*`), clair : `50 #D4DEE2 (sélection) · 100 #C1D2DB · 200 #A4C1D2 ·
  300 #3983B2 · 400 #1A70A6 · 500 #01609C (encre, lien, focus) · 600 #015489 · 700 #014977 ·
  800 #013C61`. Sombre : `50 #384550 · 100 #3F5262 · 200 #486279 · 300 #6A9FCE · 400 #75B2E9 ·
  500 #7EC2FF · 600 #95CDFF · 700 #AAD7FF · 800 #BFE1FF`.
- **Neutres chauds** (`--esp-neutral-*`) : `0 #FDFDFB · 50 #F9F8F5 · 100 #F1EFEB · 150 #ECEAE5 ·
  200 #E7E4DE · filet #DDDAD4 · 300 #CDCAC4 · champ #84817B · 400 #8B8882 · 500 #6B6761 ·
  600 #595550 · 700 #3F3B37 · 800 #312D29 · 900 #25211E`.
- **Nuit** (`--esp-night-*`) : `fond #151311 · carte #24221F · section #2B2926 · puce #302E2A ·
  survol #3B3834 · filet #3C3935 · champ #7C7872 · discret #9C9790 · secondaire #B8B4AC`.

### Statuts

Quatre accents sont réservés aux statuts (`--esp-tone-*`). Chaque statut a une paire texte et
teinte. Le cliquet tient chaque paire à 4,5:1 au moins, dans les deux modes. En sombre, les teintes
se lèvent au-dessus de la carte.

| Statut | Clair : texte · teinte | Sombre : texte · teinte | Sens |
|---|---|---|---|
| succès | `#0F5F2F` · `#E3F7E7` | `#6EBE85` · `#1A3321` | publié, inscrit, validé |
| alerte / en attente | `#8A5E00` · `#FBF0DB` | `#D7AD63` · `#382A10` | en relecture, en attente de parrainage |
| danger / refus | `#B3261E` · `#FFEAE7` | `#E18C85` · `#402321` | refusé, signalé, erreur |
| information | `#004C7D` · `#E1F4FF` | `#7EC2FF` · `#182F42` | consignes, aides |

Le point d'alerte (`--warning-500`) vaut `#A16E00` en clair.

### Avatars

Six teintes, dans cet ordre : `#2971D5 · #01793D · #9A5600 · #804DAE · #C94050 · #238090`, avec
des initiales blanches (le cliquet tient 4,5:1 au moins sur chacune). Elles sont les mêmes dans
Sable et Gaboma : une personne garde sa couleur d'un thème à l'autre. L'identité ne repose jamais
sur la seule couleur : initiales et nom l'accompagnent toujours.

### Le drapeau

Le drapeau n'est pas une couleur d'interface. Aucun filet tricolore ; aucun jeton ni aucun rôle ne
porte son nom (cliquet des rôles propres). Ses couleurs ne reviennent que par le geste du membre,
dans le thème Gaboma (§ 13, écart 9).

## 3. Typographie

| Rôle | Police | Jeton | Usage |
|---|---|---|---|
| **Titre de l'écran** | Familjen Grotesk, 700 | `--font-display`, `font-display` | `h1` : **un seul titre display par écran** |
| **Texte, intertitres et interface** | Inter | `--font-sans` | tout le reste ; `h2` à `h6` en Inter 700 |
| **Codes** | DM Mono, 500 | `--font-mono`, `font-mono` | codes pays ISO, monument du hub, tampon « Officiel », compteurs |

- **Un seul titre display par écran** : le titre de l'écran (`h1`). Les intertitres, `h2`
  compris, sont en Inter 700, comme les titres de section, de carte et de feuille. L'écart est
  posé dans la couche de DIASPORA.GA (`tailwind-theme.css`, borné à `[data-charte]`) ; la base
  du moteur, que lisent les autres réseaux, garde `h1` et `h2` en display. Aucun intertitre ne
  demande `font-display` (balayage du 30/11/2026). Hors d'un `h1`, la police display ne sert
  qu'à la marque (le lien d'accueil de la porte d'entrée, le nom du réseau dans l'en-tête de la
  console), au chiffre « +N » posé sur un média et aux échantillons de la vitrine.
- **Corps** : 15 px (`--body-font-size`), interligne 1,5 (celui de la base), pour un public qui
  lit sur téléphone.
- **L'échelle est celle de la vitrine** (`/charte`), sans niveaux : display 40 (Familjen
  Grotesk 700) · titre 20 et sous-titre 17 (Inter 700) · corps 15/22,5 · légende 13/19,5 ·
  code 11 (DM Mono 500, capitales, interlettrage +0,06 em).
- **Les codes sont en DM Mono 500**, la plus forte graisse embarquée : un `font-semibold` sur un
  code ferait fabriquer le gras au navigateur. Les dates des cartes d'évènement, les prix, les
  numéros des textes, le code de démonstration, les compteurs et les chiffres de la console y
  sont passés le 30/11/2026 (`font-medium`) : aucun `font-mono` ne demande plus de 500.
- Les titres `h1` à `h3` sont équilibrés sur leurs lignes (`text-wrap: balance`).
- Les polices sont embarquées par le moteur (`@antsia/ui/styles.css`) : aucune requête externe à
  l'exécution. DM Mono est embarquée en 400 et 500.
- Le cliquet `typography-usage.test.ts` tient la règle des intertitres, l'interligne, la graisse
  des codes et le titre display unique, dans l'application, la console et le paquet de surfaces :
  `font-display` hors d'un `h1` est refusé, sauf les exceptions motivées qu'il liste ; `font-mono`
  avec `font-semibold` ou `font-bold` est refusé partout.

## 4. Géométrie et relief

### Un angle par élément

Les mêmes dans les deux thèmes et les deux modes. Le cliquet `engine-theme-contrast.test.ts` tient
les jetons ; le cliquet `geometry-usage.test.ts` tient leur usage dans les primitives.

| Élément | Angle | Utilitaire | Jeton |
|---|---|---|---|
| Bouton à libellé, onglet, filtre, sélecteur | pilule | `rounded-pill` | `--ui2-button-radius` ; pistes, onglets et filtres : `--esp-r-chrome` (999 px) |
| Badge, petite étiquette de 11 px, cliquable ou non | 6 px | `rounded-badge` | `--ui2-badge-radius` |
| Puce | 10 px | `rounded-chip` | `--esp-chip-radius` |
| Page en avatar (une personne reste ronde) | 12 px | `rounded-page` | `--esp-avatar-page-radius` |
| Champ (`Input`, `Textarea`) | 14 px | `rounded-field` | `--esp-field-radius` |
| Média dans une carte | 16 px | `rounded-media` | `--esp-media-radius` |
| Bouton Créer (« + » du téléphone, bouton du rail) | 18 px | `rounded-fab` | `--esp-fab-radius` |
| Ce qui flotte ou se choisit en tuile : carte flottante (`FloatingNotice`), menu Créer, menu du compte et carte de l'avatar du rail qui l'ouvre, bulle d'information de Créer, option en tuile (`RadioCard`) | 18 px | `rounded-float` | `--esp-fab-radius` |
| Carte | 24 px | `rounded-card` | `--ui2-card-radius`, `--rp-surface-radius` |
| Barre d'onglets du téléphone | 28 px | `rounded-dock` | `--esp-mobilebar-radius` |

- **Tout bouton à libellé est une pilule**, de préférence par la primitive `Button` ; un bouton
  fait à la main suit la même règle (décision du 30/11/2026). Créer reste à 18 px.
- **Les petites étiquettes de 11 px** prennent l'angle des badges, qu'elles soient cliquables
  ou non (décisions du 30/11/2026) : le geste n'en change pas la forme ; le repère « Démo » de
  l'en-tête en est une. L'étiquette pays garde sa forme propre (§ 5). Un compteur (« 3 »,
  « 99+ ») reste une pastille ronde.
- **Les boutons limites suivent la pilule** (décision du 30/11/2026) : un contrôle segmenté a
  sa piste et son curseur en pilule ; un bouton posé dans un champ est une pilule ; un bouton
  d'icône est rond ; un bouton du moteur monté dans la page lit le jeton du thème
  (`--ui2-button-radius`, une pilule). Seul le symbole de la marque, lien d'accueil, garde son
  angle : ce n'est pas un bouton d'icône.
- **Ce qui flotte reste à reprendre en partie** : les avis passagers (sonner, application et
  console), les menus « … » d'un objet et d'une publication et la barre des réactions sont
  encore à 12 px. Le cliquet `geometry-usage.test.ts` les liste comme dette : elle ne peut que
  décroître, et toute nouvelle surface flottante lit `rounded-float`.
- **Un contenu posé dans une carte** prend un angle plus petit qu'elle : un média à 16 px dans une
  carte à 24.
- **Aucun angle à la main** sur un contrôle de formulaire : un champ lit `rounded-field` (cliquet).
- Le code fixe aussi : la feuille à 16 px (en haut au téléphone, aux quatre coins au bureau),
  la case à cocher à 4 px, l'interrupteur en pilule.
- L'échelle générique reste pour ce que le tableau ne nomme pas : `rounded-xs` 4 · `sm` 10 ·
  `md` 12 · `lg` 12 · `xl` 12 · `2xl` 16 · `3xl` 16 · `4xl` 16.

### Relief

- **Aucun contour ni aucune ombre autour d'une carte** (`--esp-surface-border` et
  `--esp-shadow-card` transparents). Une carte se détache par la clarté (§ 2).
- **Un contour seulement à couleur égale.** Les traits fonctionnels restent : le contour des
  champs, des cases et des choix radio (`--input`, 3:1 au moins sur la carte et le fond) et les
  filets de séparation (`--border`).
- **Seul ce qui flotte porte une ombre** : cartes flottantes et menus (`shadow-float`), feuilles
  (`shadow-sheet`), barre basse du téléphone (`--esp-mobilebar-shadow`). Créer, posé dans
  l'en-tête ou le rail, ne flotte pas : il n'a pas d'ombre ; le curseur d'un sélecteur non plus
  (décisions du 30/11/2026). L'application ne déclare donc ni `shadow-fab` ni `shadow-thumb` ; le
  jeton `--esp-fab-shadow` reste au contrat du moteur, inemployé ici. Une seule valeur, en clair
  `0 14px 30px -12px rgb(0 0 0 / 0.25), 0 2px 6px rgb(0 0 0 / 0.06)`, en sombre
  `0 14px 30px -10px rgb(0 0 0 / 0.8), 0 2px 6px rgb(0 0 0 / 0.45)`.
- **Voile sous une feuille** : l'encre à 42 % en clair, à 72 % en sombre (`bg-scrim`). Sur une
  photo ou une vidéo (tuile « +N », commandes), un voile d'encre à 65 % porte un texte papier,
  identique dans les deux modes.

### Sélection : jamais par un contour

- **Filtre choisi** : la pilule prend l'aplat d'identité et son texte (`bg-chosen`,
  `text-chosen-foreground`), libellé en gras, état `aria-pressed`.
- **Curseur d'un sélecteur** (onglets chemise) : la carte posée sur le creux de sa piste, encre
  bleue `--primary-700`. Le cliquet exige au moins 1,05:1 entre le curseur et la piste.
- **Option, pays ou ligne non lue choisis** : la teinte de sélection `--primary-50` (`#D4DEE2` en
  clair, `#384550` en sombre). En sombre, elle se lève au-dessus de la carte (1,2:1 au moins).
- **Navigation active** (rail, barre basse) : la teinte de sélection et l'encre `--esp-accent-deep`,
  ou l'encre seule en gras ; `aria-current="page"`.
- L'état se lit toujours aussi sans la couleur : `aria-pressed` ou `aria-current`, pastille radio
  remplie, coche, graisse du libellé.

### Couches

Barres (en-tête, barre basse) 40 < feuilles (voile et panneau) 50 < pile des avis 55 < menus et
bulles 60. Un avis passager reste lisible au-dessus d'une feuille. Une carte flottante persistante
s'écarte tant qu'une feuille est ouverte. Un menu ouvert passe devant les cartes flottantes : sonner
se posait sinon à 999999999 et masquait le dernier élément d'un menu. Le cliquet `layers.test.ts`
tient l'échelle : tout contenu de menu ou de bulle porte `z-60`.

## 5. La signature : l'étiquette pays

Le pays est le contexte permanent du réseau. DIASPORA.GA lui donne une forme qu'aucune
autre application du programme n'a : **l'étiquette**, celle qu'on accroche à une
valise.

```text
  ◖• FR  Lyon ▏        étiquette compacte : œillet, code ISO en mono, ville
  ◖• ⊕  Toute la diaspora ▏   portée diaspora (icône globe, jamais un drapeau)
```

- **Forme** : bord gauche taillé en pointe douce, angles droits à 10 px, œillet de 6 px percé dans
  la couleur du fond et cerclé du contour de champ, code ISO en DM Mono, capitales, 11 px, ville en
  Inter 500. Fond : le creux ; ville en texte secondaire ; code en encre. La portée diaspora
  prend la teinte et l'encre d'Écrire.
- **Partout où un contenu a un pays** (spec P2 : carte, page, évènement, annonce) :
  `CountryTag` pour un pays, `ScopeTag` pour la portée diaspora, pastille d'origine pour
  un contenu diaspora venu d'un autre pays (EXF-DG-16).
- **En grand, une fois par écran, dans l'en-tête du hub** : le code ISO devient
  monumental (« FR », DM Mono : 48 px sur un téléphone étroit, 64 px dès 420 px de large,
  96 px dès 768 px), à côté du titre « La communauté de France » en Familjen Grotesk. C'est **le risque esthétique
  assumé** de la charte.
  - *Pourquoi le code plutôt que le drapeau ou le nom* : le code est ce que le système
    stocke ; il se lit pareil en français et en anglais ; et une diaspora qui vit entre
    deux aéroports le reconnaît avant le nom, comme sur une carte d'embarquement.
  - *Ce qu'on refuse* : un drapeau emoji géant, une carte du monde en fond, un dégradé.
- Le nom du pays n'est jamais écrit en dur : il est calculé par `Intl.DisplayNames` dans
  la langue de la personne. Le code est décoratif (`aria-hidden`) ; le nom est annoncé.

## 6. La confiance, toujours visible (P1)

Les badges sont en angle de badge (6 px), 11 px de texte (12 px en taille `md`), avec une icône
et un libellé.

| Badge | Traitement | Icône (lucide) | Règle |
|---|---|---|---|
| **Officiel** | **tampon d'encre** : fond encre, texte de la couleur du fond de page, DM Mono en capitales, interlettrage +0,08 em | `Landmark` | s'inverse avec le mode (fond clair, texte nuit en sombre) ; jamais imitable par une teinte de statut |
| **Vérifié** | teinte de Suivre (sarcelle mêlée à la carte), encre de Suivre | `BadgeCheck` | calculé côté serveur (IDN `loa ≥ 2` ou attestation) |
| **Agent public** | teinte d'Écrire, encre d'Écrire | `IdCard` | lien `administration` vivant |
| **Communauté** | creux, texte secondaire | `Users` | l'absence des autres, jamais un rang |
| **Sponsorisé** (D4) | creux, texte principal, libellé toujours présent | `Megaphone` | un seul emplacement par écran ; jamais dans la messagerie |

**Écart assumé à la spec P1.** La spec donne à « Officiel » une puce grise (S2). La charte
en fait un **tampon d'encre inversé**, pour tenir la règle de la spec elle-même : un
contenu institutionnel ne doit jamais pouvoir être confondu avec un contenu
communautaire. Le gris S2 est trop proche de la puce « Communauté ».

## 7. États de modération (P4) et états vides (P5)

- **Cartes flottantes** — la forme unique des avis (`FloatingNotice`) : une carte posée
  devant la page, à 18 px, sur la surface de ce qui flotte, sans contour ni liseré, avec l'ombre
  des éléments flottants. Le ton est porté par la seule pastille d'icône : alerte, succès, danger,
  information (teinte de sélection) ou démonstration. Le titre est en encre ; une **croix**
  (cible de 44 px) l'écarte. Les avis de page (démonstration, statut d'adhésion) passent dans
  la pile flottante de l'application (sonner : en bas à droite au bureau, pleine largeur
  au-dessus de la barre basse au téléphone). Une carte écartée le reste (stockage du navigateur :
  la session pour la démonstration, durablement pour un statut, jusqu'au prochain changement).
  Seuls un marqueur bloquant (« TODO JURISTE ») et un code à recopier n'ont pas de croix.
- **Avis de modération** pour l'auteur seulement, en carte flottante en tête de la carte :
  - *En relecture* : ton d'alerte (ambre), `Clock` ;
  - *Publié* : teinte de Valider (vert), `CircleCheck` ;
  - *Refusé* : teinte de Supprimer (rouge), `CircleAlert`, avec le motif.

  Les autres membres ne voient jamais un contenu non publié.
- **États vides génératifs** : une phrase qui dit ce qui manque, puis l'action qui le
  comble (« Aucun évènement en Belgique pour l'instant. Proposez le premier. »). Jamais
  un écran muet, jamais un compteur à zéro en vitrine : un hub sans contenu dit
  « bientôt » (`hubs.ts`).
- **Mode démonstration** : tant que le fournisseur factice est actif, une carte flottante
  l'explique (« Démonstration : toutes les données sont fictives »), et un **repère
  permanent « Démo »** reste dans l'en-tête, même la carte écartée (un clic la rouvre). Aucune
  capture ne peut faire passer une donnée de démonstration pour réelle.

## 8. Le squelette, hérité de l'espace agent

Le squelette se duplique avec le code (cahier §15). Seuls les jetons changent. Coque :
`apps/diaspora_ga/src/components/app-shell.tsx`.

- **Bureau (≥ 960 px)** : rail de navigation à gauche (pays de résidence, destinations, bouton
  Créer, puis la carte de l'avatar qui ouvre le menu du compte : flèches, Échap, focus rendu au
  déclencheur) ; colonne du fil de 792 px au plus ; rail droit de 312 px dès 1 280 px, dont la
  première place revient à la carte iCom. Entre 960 et 1 279 px, le rail droit est retiré et la
  carte iCom s'ouvre détachée.
- **Une page, une vue** : dans une fenêtre d'au moins 600 px de haut, la coque tient l'écran et
  l'écran prend la hauteur qui reste. Plus bas (téléphone couché, zoom à 200 %), la page
  redevient un document qui défile.
- **Onglets chemise** : les volets et les portées du fil sont des onglets sur une piste en
  pilule, posée sur le creux. L'onglet actif est la carte posée sur la piste (§ 4).
- **Composeur en feuille** : la création s'ouvre en feuille (bas d'écran au téléphone,
  centrée au bureau). La portée (étiquette pays ou diaspora) et la case « Publier aussi
  sur ANTSIA » y sont visibles avant l'envoi.
- **Téléphone (< 960 px)** :
  - en-tête collant sur la carte (mot-symbole, bouton « + » de création de 44 px à l'angle de
    Créer, cloche, avatar qui ouvre la feuille du compte) ;
  - barre basse flottante à l'angle de 28 px : la carte translucide à 88 %, floutée, dans les
    deux modes, avec l'ombre des éléments flottants ;
  - les mêmes destinations qu'au bureau.
- **Destinations de la barre** : cinq au plus, dans cet ordre : Fil · Membres · Services ·
  Communautés · Messages. Fil et Membres toujours ; Services avec son module ; Communautés dès
  qu'un module y a de quoi montrer ; Messages avec iCom.
- **Menu du compte**, sous l'avatar : Profil, Réglages, Mon espace, puis les entrées
  personnelles quand elles ont un contenu ou que leur module est ouvert (Mes demandes, Mon
  activité, Mes associations, Mes candidatures, Mon mentorat, Relations, Enregistrements,
  Parrainer ; Modération pour les responsables), Mes données, « Informations » et « Se
  déconnecter partout ».
- **Publier n'est pas un bouton flottant** : au-dessus de la barre basse se tient la pile des
  cartes flottantes.
- **Mot-symbole** : les signatures de navigation et de téléchargement utilisent les tracés
  vectoriels de L’envol (§ 1).

## 9. Mouvement

Le mouvement est sobre et sert la compréhension. Il lit les jetons de `extras.css` ; seuls les
fichiers de jetons écrivent des durées (cliquet `motion-tokens.test.ts`).

| Jeton | Valeur | Utilitaires | Usage |
|---|---|---|---|
| `--dg-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | `ease-charte` | toutes les entrées et transitions de la charte |
| `--dg-duration-fast` | 160 ms | `duration-fast`, `animate-rise` | entrées (une carte monte de 4 px et apparaît) et contrôles (boutons, champs, cases, interrupteur) |
| `--dg-duration-base` | 220 ms | `duration-base`, `animate-fade`, `animate-sheet` | feuilles (le panneau monte, le voile apparaît en fondu) et curseur des onglets chemise |
| `--dg-stagger-step` | 30 ms | `stagger-rise` | cascade d'entrée des cartes dans les listes du hub, huit cartes au plus |
| `--dg-duration-peek` | 4 s | — | coup d'œil de l'onglet consulat.ga, lent et rare |

- Le panneau d'une feuille entre comme une carte (`animate-rise`) ; son voile en fondu.
- Dans une liste `stagger-rise`, la huitième carte et les suivantes partent ensemble.
- **Aucune animation sur une action au clavier** (règle du domaine design, rétablie le
  30/11/2026) : l'anneau de focus apparaît d'un coup ; aucune transition ne porte l'ombre
  (`box-shadow`), seules les couleurs transitent. Le cliquet `motion-tokens.test.ts` le tient.
- **Mouvement réduit** (`prefers-reduced-motion`) : les trois jetons passent à 0 ms, et toute
  animation ou transition est ramenée à 0,01 ms.

## 10. Accessibilité

Les contrastes ne se recopient pas : la page `/charte` les **mesure en direct** dans le thème
affiché. Le cliquet `engine-theme-contrast.test.ts` (paquet `@diaspora-ga/features`) les
recalcule à travers la cascade réelle (base du moteur, thème, rôles propres), pour Sable et
Gaboma, en clair et en sombre. Il exige :

- **texte ≥ 4,5:1** : texte sur le fond, la carte et ce qui flotte ; texte secondaire sur ces
  trois surfaces et sur le creux ; encre bleue sur la carte, le fond et le creux ; texte de chaque
  aplat de famille ; encre des familles sur la carte (Réagir : icône, 3:1) ; boutons tonals ;
  badges, étiquette pays, cartes flottantes, avis de modération,
  sélection, navigation active, statuts, avatars ; titre de la bannière sur les deux arrêts de
  son dégradé ;
- **contours ≥ 3:1** : contour de champ et anneau de focus sur la carte et le fond, icône de
  réaction sur la carte ;
- **texte principal de Sable entre 12 et 16:1** : fort, sans le noir sur blanc pur ni le halo du
  blanc sur noir ;
- les marches de surface (§ 2) et la sélection levée en sombre (§ 4).

Règles non chromatiques :
- focus toujours visible : un liseré de la couleur du fond de 2 px, puis un anneau de 2 px à
  l'encre bleue (`--shadow-focus`), jamais le contour du navigateur ; il apparaît d'un coup (§ 9) ;
- cibles de 44 px : tailles `md` et `icon` du `Button`, croix des cartes flottantes et des
  feuilles ; les tailles `sm` et `icon-sm` (36 px) sont réservées aux actions secondaires en
  ligne, espacées d'au moins 8 px ;
- une information n'est jamais portée par la seule couleur : chaque badge a son icône et
  son libellé ;
- le corps ne descend jamais sous 13 px ; aucune information n'est portée par une taille
  inférieure à 11 px ;
- les titres se suivent sans saut de niveau ;
- tout tient sans défilement horizontal à 320 px.

## 11. Mise en œuvre (sur le moteur ANTSIA)

La charte vit en trois couches, importées dans cet ordre par
`apps/diaspora_ga/src/app/globals.css`, après `@import "tailwindcss"` :

1. **Charte de base du moteur** — `@antsia/ui/styles.css` : polices embarquées, relais Tailwind,
   puis la charte de base, qui déclare TOUS les jetons du contrat sur `[data-charte]`.
2. **Thèmes de DIASPORA.GA** — `packages/ui/src/themes/diaspora-ga.css` (Sable) puis
   `diaspora-ga-gaboma.css` (Gaboma), dans le dépôt ANTSIA, écrits par la session DIASPORA.GA.
   Chacun a trois blocs : clair, sombre, puis un bloc commun aux deux modes. Ils ne déclarent QUE
   des jetons du contrat (cliquet `theme-contract` du moteur). C'est le SEUL endroit où naissent
   les couleurs de DIASPORA.GA.
3. **Rôles propres** — `packages/diaspora-ga-features/src/styles/extras.css` : teintes douces et
   survols des familles, étiquette pays, badges, tons des cartes flottantes, sélection, voiles,
   mouvement. Chaque rôle RENVOIE à un jeton du contrat ou en mêle deux (`color-mix`) ; aucune
   couleur n'y est littérale. Puis `tailwind-theme.css` : les utilitaires des familles, des angles
   et des rôles (`bg-social-fill`, `rounded-card`, `text-official-foreground`…), les reliefs nommés,
   le mouvement, et des écarts de base bornés au nœud DIASPORA.GA : un lien d'interface hérite sa
   couleur et ne se souligne pas au survol ; `h3` à `h6` en Inter 700 ; anneau de focus de la
   charte ; mouvement réduit.

- **Pose** : `data-charte="diaspora-ga"` sur `<html>` (Sable par défaut), où le fournisseur
  d'apparence du moteur pose aussi la classe `dark` (et, avant l'affichage, son script
  d'amorçage). Les portails (feuilles, menus, avis) héritent donc de la charte.
- **Cascade sombre** : base et thème ont la même spécificité ; l'ordre d'import tranche. Le bloc
  sombre de la base passe avant le bloc clair du thème : le thème redéclare donc en sombre CHAQUE
  rôle du bloc sombre de la base, sinon le bleu du moteur reparaîtrait (cliquet).
- **Application installée** : ses couleurs (barre du système, icônes, page hors ligne) ne
  s'écrivent nulle part ; elles sont lues dans les jetons de la charte
  (`apps/diaspora_ga/src/lib/install-palette.ts`).
- **Cartes flottantes** : la primitive `FloatingNotice` (`@diaspora-ga/features`) ; la pile
  flottante et la mémoire des cartes écartées dans `apps/diaspora_ga/src/components/floating-cards.tsx`
  (sonner, `useFloatingCard`, `useDismissal`).
- **Cliquets** :
  - `packages/diaspora-ga-features/src/styles/engine-theme-contrast.test.ts` : contrastes des deux
    thèmes, marches de surface, angles (`GEOMETRY`), aucun contour ni ombre de carte, Familjen
    Grotesk et Inter, parité de structure entre Sable et Gaboma, rôles propres sans couleur
    littérale ni nom de drapeau ;
  - `packages/diaspora-ga-features/src/styles/layers.test.ts` : les couches ;
  - `apps/diaspora_ga/src/ratchets/geometry-usage.test.ts` : les angles dans les primitives et
    les composants (ce qui flotte à 18 px, étiquettes de 11 px, boutons faits à la main, contrôles
    segmentés, boutons d'icône), ni ombre de Créer ni ombre de curseur, l'aplat d'identité de
    Créer et de l'interrupteur ; la dette des surfaces flottantes encore à 12 px y est listée et
    ne peut que décroître ;
  - `apps/diaspora_ga/src/ratchets/motion-tokens.test.ts` : les durées lues dans les jetons, et
    aucune transition sur l'anneau de focus ;
  - `apps/diaspora_ga/src/ratchets/typography-usage.test.ts` : un seul titre display (`h1`),
    intertitres en Inter, interligne, codes en DM Mono 500, dans tout le produit ;
  - `apps/diaspora_ga/src/ratchets/no-hardcoded-colors.test.ts` : aucune couleur littérale dans
    le produit ;
  - côté moteur : `theme-contract`, `no-hardcoded-colors` et l'isolation des thèmes.

## 12. Interdits

| Interdit | À la place |
|---|---|
| Une couleur littérale hors des fichiers de jetons (hex, `rgb()`, classe Tailwind brute `bg-blue-500`, `text-white`) | un rôle (`bg-card`, `text-muted-foreground`, `var(--dg-tag-bg)`) |
| Un jeton ou un rôle « drapeau », un filet tricolore | rien : le drapeau n'est pas une couleur d'interface |
| Un contour ou une ombre autour d'une carte, un liseré coloré | la clarté de la carte ; l'ombre pour ce qui flotte |
| Une sélection marquée par un contour | l'aplat, la teinte de sélection ou le curseur (§ 4) |
| Un angle repris à la main sur une carte, un champ, un badge ou un bouton à libellé | l'utilitaire de l'élément (§ 4) |
| Une durée ou un délai écrits en dur (`duration-300`, `200ms`) | `duration-fast`, `duration-base`, `stagger-rise` |
| Une animation sur une action au clavier (anneau de focus qui transite) | l'anneau qui apparaît d'un coup |
| Un deuxième titre display à l'écran | un intertitre en Inter 700 |
| Un code en mono en gras fabriqué (`font-semibold`) | DM Mono 500 (`font-medium`) |
| Un bandeau à plat pour un avis | une carte flottante, avec sa croix |
| Noir pur ou blanc pur pour le fond ou le texte courant en sombre, dans Sable | nuit `#151311` et texte `#E7E4DE` |
| Blanc sur l'aplat d'une famille en sombre, dans Sable | l'encre nuit `#151311` (sur `#5BA5E5` pour Publier) |
| Un drapeau emoji comme seul indicateur de pays | l'étiquette : code ISO + nom calculé |
| Un chiffre en vitrine qui n'est pas un compteur matérialisé | « bientôt », ou rien |
| Une coordonnée (e-mail, téléphone) sur une surface | le bouton « Écrire » (messagerie) |

## 13. Écarts assumés

1. **Variante Sable plutôt que Consulaire blanc.** Le réseau est un lieu où l'on reste, pas
   un guichet.
2. **Typographie de la maquette « sept thèmes »** (Familjen Grotesk, Inter, DM Mono) plutôt
   qu'IBM Plex (versions 1 à 3.3) ou qu'Inter et Plus Jakarta Sans (variante Consulaire du
   cahier §15).
3. **Tampon « Officiel » inversé** plutôt que la puce S2 de la spec P1 (voir §6).
4. **Ambre de texte `#8A5E00`** plutôt que `#A16E00` : le cliquet le tient à 4,5:1 au moins sur
   la teinte d'alerte et sur la carte.
5. **Bleu Gabon `#0167A8`** : le bleu de la famille Consulaire du cahier (`#0072B9`, §15), foncé à
   teinte égale en v3.2 sur décision du propriétaire.
6. **Teintes d'avatar assombries et réglées au validateur de palette** (daltonisme compris, toutes
   paires, puisque deux avatars quelconques peuvent se suivre dans un fil). L'ordre des six teintes
   est conservé. L'identité ne repose jamais sur la seule couleur.
7. **Démonstration fermable** : la carte de démonstration a une croix ; l'invariant est tenu par
   le repère « Démo » permanent de l'en-tête.
8. **Géométrie propre face à antsia.ga.** DIASPORA.GA garde sa carte à 24 px, son média à 16,
   son Créer à 18, sa barre à 28 et son corps à 15 px, même quand antsia.ga resserre les siens
   (ADR-0037 du moteur, 22/10/2026). Le cliquet le tient.
9. **Thèmes au choix du membre (19/10/2026, demande du propriétaire)** : cette charte est le
   thème **« Sable »**, celui par défaut. Le membre peut lui préférer **« Gaboma »**, le thème du
   réseau ANTSIA (vert, safran et bleu, blanc franc et noir absolu), dans Réglages > Langue et
   apparence. Le choix s'applique tout de suite et se pose avant le premier affichage (script
   d'amorçage du moteur, sous le préfixe `antsia:diaspora-ga:`). En session, le compte fait foi
   (identifiants `sable` et `gaboma`, communs avec antsia.ga) ; hors session, l'appareil. Gaboma
   vit dans `packages/ui/src/themes/diaspora-ga-gaboma.css` du dépôt ANTSIA
   (`data-charte="diaspora-ga-gaboma"`) : la structure de Sable jeton pour jeton — mêmes rôles,
   mêmes angles, mêmes polices, mêmes avatars — avec les couleurs d'`antsia.css`. Les rôles propres
   (`extras.css`) et les écarts de base (`tailwind-theme.css`) couvrent les deux chartes. C'est le
   seul endroit où les couleurs du drapeau reviennent, et seulement par le geste du membre. Le
   cliquet compare les deux structures et rejoue tous les contrastes des deux thèmes. Toute
   modification d'un rôle dans `diaspora-ga.css` se reporte dans `diaspora-ga-gaboma.css`. Aperçu
   (`--esp-theme-swatch-1` à 3) : sarcelle `#238090`, sable doré `#D7AD63`, bleu Gabon `#0167A8`
   pour Sable ; vert `#007E4D`, safran `#F4BB44`, bleu `#2F67B5` pour Gaboma. Inversement,
   antsia.ga propose Sable en septième thème (`antsia-sable.css`, mêmes trois couleurs, sur la
   géométrie et les polices du réseau).

*Fin de la charte DIASPORA.GA — version 5, réécrite le 30 novembre 2026.*
