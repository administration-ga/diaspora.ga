// Dupliqué de ANTSIA/apps/antsia_ga/src/lib/messages-route.ts @ f1eed7f — adaptations : accepte aussi le segment contextuel `mise-en-relation/<fil>` (CC-6 : DIASPORA.GA injecte sa source contextuelle dans `MessagesRoute`) ; en-tête de provenance ; Messages dans la coque (vague 1 bis, 30/11/2026) : `messagesRouteIsDetail`, et l'intention de la carte ancrée de C-04 (`anchoredIcomIntent`) retirée.
import { COMPOSE_GROUPE_LEAF, COMPOSE_LEAF, CONTEXTUAL_ROUTE_KIND, CONVERSATION_ROUTE_KINDS } from "@antsia/social-features/features/messagerie/messagerie-routes"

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
