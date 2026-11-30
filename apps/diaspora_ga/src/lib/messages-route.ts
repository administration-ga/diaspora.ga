// Dupliqué de ANTSIA/apps/antsia_ga/src/lib/messages-route.ts @ f1eed7f — adaptations : accepte aussi le segment contextuel `mise-en-relation/<fil>` (CC-6 : DIASPORA.GA injecte sa source contextuelle dans `MessagesRoute`) ; en-tête de provenance.
import { ICOM_BRIQUE_PARAM } from "@antsia/social-features/features/messagerie/icom-mobile-tabs"
import { COMPOSE_GROUPE_LEAF, COMPOSE_LEAF, CONTEXTUAL_ROUTE_KIND, CONVERSATION_ROUTE_KINDS, INFOS_PARAM } from "@antsia/social-features/features/messagerie/messagerie-routes"
import { INVITATION_GROUPE_PARAM } from "@antsia/social-features/features/messagerie/groupe-invitation-link"

/** Ce que l'aiguillage de la messagerie (`MessagesRoute`) reçoit d'une adresse. */
export type MessagesRouteTarget = { kind?: string; id?: string; compose?: "personne" | "groupe" }

/**
 * Les segments d'une adresse de messagerie → l'aiguillage de `MessagesRoute`
 * (liste, composeurs, conversation `<genre>/<identifiant>`), `null` pour toute
 * autre forme (la page répond « introuvable »). Module PUR : la page serveur le
 * lit avant de rendre l'écran client.
 */
export function parseMessagesSegments(segments: readonly string[]): MessagesRouteTarget | null {
  if (segments.length === 0) return {}
  const [first, second, ...rest] = segments
  if (rest.length > 0 || first === undefined) return null
  if (second === undefined) {
    if (first === COMPOSE_LEAF) return { compose: "personne" }
    if (first === COMPOSE_GROUPE_LEAF) return { compose: "groupe" }
    return null
  }
  const kind = decodeURIComponent(first)
  // CC-6 : une conversation de mise en relation, servie parce que l'écran injecte sa source contextuelle.
  if (kind !== CONTEXTUAL_ROUTE_KIND && !(CONVERSATION_ROUTE_KINDS as readonly string[]).includes(kind)) return null
  return { kind, id: decodeURIComponent(second) }
}

/**
 * Messages dans la coque (30/11/2026) : l'adresse montre-t-elle un DÉTAIL — une conversation
 * (`<genre>/<identifiant>`) ou un composeur (`nouveau`, `nouveau-groupe`) — plutôt que la liste ?
 * Au téléphone, un détail est immersif : la coque masque son en-tête et sa barre basse.
 */
export function messagesRouteIsDetail(route: MessagesRouteTarget): boolean {
  return route.compose !== undefined || (route.kind !== undefined && route.id !== undefined)
}

/**
 * C-04 (vague 1, 30/11/2026) — l'intention qu'une adresse de messagerie porte au bureau, quand le rail
 * droit est affiché (≥ 1 280 px) : la carte iCom s'ouvre ANCRÉE dans le rail, sur la conversation ou le
 * composeur demandé, au lieu de la fenêtre détachée du moteur qui recouvrait le rail (constaté le 29/11 à
 * 1 440 px). `null` : l'adresse garde l'aiguillage du moteur (mise en relation ou commerce en page,
 * paramètres de brique, de fiche ou d'invitation, que seul le moteur sait servir).
 */
export type AnchoredIcomIntent =
  | { readonly op: "list" }
  | { readonly op: "compose" }
  | { readonly op: "composeGroup" }
  | { readonly op: "chat"; readonly id: string }
  | { readonly op: "group"; readonly id: string }
  | { readonly op: "draft"; readonly handle: string }

/** Les paramètres que seul l'aiguillage du moteur sait servir (`brique`, `infos`, `invitation-groupe`). */
export const ENGINE_ONLY_ICOM_PARAMS = [ICOM_BRIQUE_PARAM, INFOS_PARAM, INVITATION_GROUPE_PARAM] as const

export function anchoredIcomIntent(route: MessagesRouteTarget, search: URLSearchParams): AnchoredIcomIntent | null {
  if (ENGINE_ONLY_ICOM_PARAMS.some((param) => search.has(param))) return null
  if (route.compose === "personne") return { op: "compose" }
  if (route.compose === "groupe") return { op: "composeGroup" }
  if (route.kind === undefined || route.id === undefined) return route.kind === undefined && route.id === undefined ? { op: "list" } : null
  if (route.id.length === 0) return null
  switch (route.kind) {
    case "chat":
      return { op: "chat", id: route.id }
    case "groupe":
      return { op: "group", id: route.id }
    case "a":
      return { op: "draft", handle: route.id }
    default:
      return null
  }
}
