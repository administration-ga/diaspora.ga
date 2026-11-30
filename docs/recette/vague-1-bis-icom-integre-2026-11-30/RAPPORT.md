# Vague 1 bis — Messages dans la coque (30/11/2026)

Décision « Messages dans la coque » du 30/11/2026 (mémoire du projet, `decisions/2026-11-30-messages-dans-la-coque.md`),
instruite par l'agent `architecte` (vague 1 bis du rapport du 29/11). Consigne du propriétaire du 30/11/2026 : « finalise
la totalité des travaux de manière autonome sans mon intervention, et commit, push et déploie en ligne. Implémente
l'ensemble des travaux. » Deux lots, deux dépôts ; le lot 3 (IM-09, badges et pays du correspondant) suit à part.

## Ce que livrent les lots

| Lot | Dépôt · branche | Commit | Contenu |
|---|---|---|---|
| 1 — moteur | `administration-ga/antsia` · `claude/messages-presentation-workspace` | `82b84799` | Présentation `messagesPresentation="workspace"` du `NetworkProvider` (front seul, aucune fonction Convex) : dérivation pure `engineMessagesLayout` → vues, espace de travail, page hébergée ; la messagerie la lit au lieu de `navigation`. |
| 2 — application | `administration-ga/diaspora.ga` · `claude/icom-dans-la-coque` | `d657bb6` | Déclaration dans `icom.tsx` et frontière de liste ; option `immersiveOnPhone` de la vue (`app-shell.tsx`) et repère `data-mobile-nav` ; `MessagesScreen` dans la coque en vue ; `/messages` `reference` → `view` ; IM-13 ; `?brique=` gardé par la coquille mobile. |
| 2 — retrait C-04 | idem | `140ada4` | `anchoredIcomIntent` et son test retirés (commit distinct, retour arrière simple). |

## Pour l'utilisateur

- **Messages s'ouvre dans la coque** : la barre de DIASPORA.GA reste en place et « Messages » y est la seule entrée
  courante. La page se lit en vues — Discussions, et Appels quand les appels sont ouverts — avec les filtres Toutes ·
  Non lues · Groupes · Mises en relation ; ni barre iCom, ni « Retour au fil », ni « Mon profil », ni Statuts, ni
  Contacts. Appels fermés (position actuelle), une seule vue : aucune rangée d'onglets.
- **Au bureau** : liste et détail côte à côte dès 880 px de largeur utile. La carte iCom n'est pas rendue sous
  `/messages` (la page porte le seul hôte d'appel) ; ailleurs, elle part rétractée (la « pilule ») tant que la
  personne ne l'a pas dépliée.
- **Au téléphone** : la liste garde l'en-tête et la barre basse ; une conversation ou un composeur est immersif (en-tête,
  barre et réserve basse masqués en CSS sous 960 px).
- **C-04 retiré** : une adresse de messagerie ne renvoie plus au fil.
- **IM-13, un seul nom** : « Discussions » (« Chats ») dans les vues de la page, comme la carte et sa liste ; « Actu » au
  lieu de « Statut » dans « Mes données » et au guichet de modération.
- **Application mobile** : un lien `/messages?brique=iappel` (notification d'appel manqué) garde sa vue à l'ouverture.

## Ce que prouvent les tests

Moteur (lot 1) — aucun cas existant modifié ; la simulation de `IcomMessagesPage.responsive.test.tsx` lit trois
valeurs de plus (présentation, appels, adresse), aux mêmes valeurs par défaut :

| Fichier | Cas | Ce qui est prouvé |
|---|---|---|
| `packages/api/src/network-messages-presentation.test.ts` (neuf) | 13 | « bricks » par défaut, « workspace » sur déclaration ; table de la dérivation ; contexte du fournisseur, navigation inchangée |
| `features/messagerie/MessagesRoute.workspace.test.tsx` (neuf) | 10 | Page en vues sous les volets, téléphone et bureau, composeurs et mise en relation ; parcours historique sans déclaration ; mémoire de la liste |
| `features/messagerie/MessagerieDock.workspace.test.tsx` (neuf) | 7 | Aucune carte ni hôte d'appel sous `/messages` ; carte rétractée au départ ; état mémorisé gardé ; carte historique sans déclaration |
| `IcomMessagesPage.responsive.test.tsx` | +7 | Ni barre ni liens de sortie, Discussions et Appels ; une seule vue sans onglets ; `?brique=icontact` et `actus` ; détail au téléphone ; hôte d'appel unique au bureau |
| `icom-views.test.ts` | +5 | Vues servies et repli des briques sur une page hébergée |
| `IcomDockTabBar.test.tsx`, `IcomMobileTabBar.test.tsx` | +3, +2 | Onglets de la carte (Conversations, Appels) ; aucune barre iCom au téléphone |
| `messagerie-dock.test.ts`, `dock-store.test.ts` | +3, +5 | État de départ rétracté, jamais imposé à un état mémorisé ni à un geste antérieur |

Avant ajout, 93 fichiers et 1 037 tests de la messagerie et de la coque du moteur verts avec le code modifié ; après
ajout, 1 074.

Application (lot 2) :

| Fichier | Cas | Ce qui est prouvé |
|---|---|---|
| `screens/icom-screens.test.tsx` | 2 cas C-04 → 11 | Coque en vue à toute largeur, sans détour par le fil ni la carte ; immersif sur les six formes de détail ; cadre de la vue ; iCom fermé inchangé ; attente |
| `components/app-shell.test.tsx` | +7 | « Messages » seule entrée courante ; en-tête, barre et réserve masqués sous 960 px ; liste non immersive ; `data-mobile-nav` unique ; option refusée en flux et en page large (typage) |
| `components/engine-network.test.tsx` | +2 | « workspace » déclaré et frontière de liste montée à côté de la communication, pas quand iCom est fermé |
| `lib/messages-route.test.ts` | +7 | Liste non immersive ; conversation et composeurs immersifs |
| `lib/route-views.test.ts`, `components/gate.test.tsx` | mis à jour | `/messages` est une vue (squelette « view ») ; `/actus` reste une référence |
| `i18n/engine-overrides.test.ts` | +6 | Un seul nom (Discussions, Chats) ; aucune « conversation » dans les vues ; aucune actu nommée « statut » |
| `apps/diaspora_ga_mobile/navigation.test.ts` | +1 | `?brique=` gardé, traceurs et valeurs inconnues retirés |
| `lib/messages-route-anchored.test.ts` | retiré | Avec `anchoredIcomIntent` (C-04) |

## Non vérifié — recette à l'écran (session principale)

- Rendu réel à 390, 834, 1 024 et 1 440 px, en clair et en sombre : hauteur de la page dans le cadre de la vue (et
  sous 600 px de haut, où la vue redevient un document) ; seuils 960 px (coque) et 880 px (liste et détail) autour de
  1 024 px.
- Clavier et hauteur dans la WebView de l'application mobile ; `?brique=` depuis une vraie notification.
- Un appel réel à deux identités : un seul hôte d'appel, en passant de `/messages` au fil et retour.
- La carte rétractée et sa mémoire d'onglet ; les surfaces flottantes calées sur `data-mobile-nav`.
- `engine-compat.json` n'est pas écrit ici : la session principale l'inscrit à la fusion.

## Vérification complète

Sous le verrou commun du Mac (une seule vérification lourde à la fois), `bun run --cwd ../ANTSIA verify` avec les deux
branches en place (journal `s16-icom-coque-verify.log` du poste s16) :

- **Première vérification**, sur l'ancienne base de l'application (`2764059`) : couple moteur `82b84799` + application
  `ddb28f2`, fin le 30/11 à 13 h 13 (heure de Paris), **code 0** (typecheck 14 paquets, tests 14 paquets, lint 12 paquets,
  aucun écart des fichiers suivis).
- Entre-temps, diaspora.ga#163 a été fusionnée (`main` = `2a6dbc3`) : la branche de l'application a été rebasée
  dessus (un seul conflit, la table `route-views.ts`, où `/aide` et `/messages` sont tous deux des vues) ; tests ciblés
  verts après le rebase (17 fichiers, 398 cas, dont les cliquets de l'application ; glossaire, 41 cas).
- **Seconde vérification**, sur l'assemblage `main` + lot : couple moteur `82b84799` + application `b3aaa7b` (`2a6dbc3`
  + lot 2 rebasé), journal `s16-icom-coque-verify-2.log`, fin le 30/11 à 14 h 16 (heure de Paris), **code 0** (typecheck
  14 paquets, tests 14 paquets, lint 12 paquets, 0 erreur ; aucun écart des fichiers suivis). Ce couple est celui à
  inscrire dans `engine-compat.json` à la fusion (session principale).

## Écarts avec la décision

- La dérivation pure vit dans `packages/api/src/messages-presentation.ts`, réexportée par `network.tsx` : les surfaces
  la lisent par `@antsia/api/messages-presentation`, que les simulations existantes de `@antsia/api/network` ne
  masquent pas. Deux crochets la servent (`useMessagesLayout`, `useMessagesPageLayout`) ; un crochet, et non l'appel
  direct, garde les mémorisations du compilateur React dans la page.
- La carte hébergée retire aussi « Relations » (en plus des Statuts) : mêmes vues que la page, qui n'a pas de Contacts.
- Une règle de hauteur s'ajoute à la feuille de l'espace de travail (`data-hosted`) : la page prend la hauteur de la
  coque, sans la réserve de 96 px de la barre iCom.
- Le pendant anglais des deux « Statut » était déjà « Story » (comme `navigation.json`) : inchangé.
