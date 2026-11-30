/**
 * Capacité « prise de contact avec une page » du port (IM-06 du plan 04, AS-07 du plan 07 ;
 * nature `diasporaPageContact` du moteur, ADR-0046). PROPRIÉTAIRE : ce lot.
 *
 * Un membre écrit à une page sans coordonnée : motif fermé, premier message en texte seul,
 * consentement à montrer son nom publié à l'équipe. L'équipe accepte (la conversation de mise en
 * relation s'ouvre, la page y répond d'une seule voix) ou décline par un motif fermé, dit sans nom
 * de signataire. Une seule prise de contact en cours par personne et par page. La page choisit
 * d'accueillir les prises de contact ; seule une page vérifiée ou officielle peut l'ouvrir.
 *
 * Le moteur relit tout à chaque lecture et à chaque geste (`diaspora/pageContacts`) : demandeur,
 * signataire vivant, page lisible, réglage, état. Ce que je ne peux pas lire se lit `null`.
 */
import { PAGE_CONTACT_REFUSALS, type PageContactAction, type PageContactCloser, type PageContactDeclineReason, type PageContactReason, type PageContactStatus } from "@diaspora-ga/domain"

import type { ActionResult } from "./port"
import type { Loadable } from "./types"

/** Les refus fermés de la prise de contact, traduits par `errors.<code>`. */
export const PAGE_CONTACT_ERROR_CODES = PAGE_CONTACT_REFUSALS

/** Une prise de contact, vue par le demandeur ou par l'équipe de la page. */
export interface PageContactView {
  readonly id: string
  readonly pageId: string
  readonly status: PageContactStatus
  readonly reason: PageContactReason
  readonly message: string
  /** Pour l'équipe seulement (consentement du demandeur) ; `null` dans la vue du demandeur. */
  readonly requester: { readonly displayName: string | null; readonly handle: string | null } | null
  /** Le motif fermé d'un refus ; jamais le nom de qui a décliné. */
  readonly declineReason: PageContactDeclineReason | null
  readonly closedBy: PageContactCloser | null
  /** Les gestes ouverts à ce lecteur maintenant (calculés par le serveur). */
  readonly actions: readonly PageContactAction[]
  readonly acceptedAt: number | null
  readonly createdAt: number
  readonly updatedAt: number
}

/** L'entrée « Écrire » de la fiche : la page accueille-t-elle, suis-je de son équipe, ma dernière prise de contact. */
export interface PageContactEntryView {
  readonly accepts: boolean
  readonly ownTeam: boolean
  readonly contact: PageContactView | null
}

/** Le réglage d'accueil de la page, pour son équipe vivante. */
export interface PageContactSettingsView {
  readonly acceptsContacts: boolean
  /** La page est vérifiée ou officielle : elle peut ouvrir l'accueil (décision 3 du plan 04). */
  readonly trustAllows: boolean
  /** Administrateur vivant : il règle l'accueil. */
  readonly canManage: boolean
}

export interface PageContactsWindow {
  readonly items: readonly PageContactView[]
  readonly continueCursor: string | null
  readonly isDone: boolean
}

export interface PageContactSendInput {
  readonly pageId: string
  readonly reason: PageContactReason
  readonly message: string
  readonly shareIdentityWithPage: boolean
  readonly idempotencyKey: string
}

/** Les prises de contact relues par fenêtre de vingt pour l'équipe. */
export const PAGE_CONTACTS_WINDOW = 20

export interface PageContactsCapability {
  /** L'entrée de la fiche ; `null` : la page ne se lit pas d'ici. */
  useEntry(pageId: string): Loadable<PageContactEntryView | null>
  /** Les prises de contact reçues ; `null` : je ne signe pas, ou plus, pour cette page. */
  useTeamContacts(args: { readonly pageId: string; readonly cursor: string | null }): Loadable<PageContactsWindow | null>
  /** Le réglage d'accueil ; `null` : je ne signe pas, ou plus, pour cette page. */
  useSettings(pageId: string): Loadable<PageContactSettingsView | null>
  send(input: PageContactSendInput): Promise<ActionResult<{ readonly contactId: string; readonly created: boolean }>>
  /** L'équipe accepte : rend le fil ouvert, ou `null` tant que le réseau n'ouvre pas ces conversations. */
  accept(contactId: string): Promise<ActionResult<{ readonly threadId: string | null }>>
  decline(contactId: string, reason: PageContactDeclineReason | null): Promise<ActionResult>
  withdraw(contactId: string): Promise<ActionResult>
  close(contactId: string): Promise<ActionResult>
  setAccepts(pageId: string, acceptsContacts: boolean): Promise<ActionResult>
}
