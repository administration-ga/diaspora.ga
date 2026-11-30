/**
 * Prise de contact avec une page de DIASPORA.GA (IM-06 du plan 04, AS-07 du plan 07 ;
 * nature `diasporaPageContact` du contrat CONVERSATION-CONTEXTUELLE-V1 du moteur, § 10.5).
 *
 * Règles PURES. Un membre écrit à une page (association, entreprise, média, communauté,
 * institution) sans coordonnée : il choisit un motif dans une liste FERMÉE et écrit un
 * premier message en texte seul. L'équipe de la page accepte ou décline ; acceptée, la
 * prise de contact ouvre une conversation où la page répond d'une seule voix (aucun
 * signataire nommé au demandeur). Une seule prise de contact en cours par personne et par
 * page. La page choisit d'accepter les prises de contact (fermé par défaut), et seule une
 * page vérifiée ou officielle peut l'ouvrir (décision 3 du plan 04).
 *
 * Le domaine rend des CODES fermés, jamais une phrase ; la tranche du moteur
 * (`convex/modules/diaspora/pageContacts.ts`) les lève en refus d'application.
 */
import { refuse, ok, type Result } from "./result"
import { hash64, normalizeServiceText, serviceTextRefusal } from "./service-requests"

/** Les états : demandée, acceptée (conversation ouverte), déclinée, close. */
export const PAGE_CONTACT_STATUSES = ["requested", "accepted", "declined", "closed"] as const
export type PageContactStatus = (typeof PAGE_CONTACT_STATUSES)[number]

/** Les états « en cours » : une seule prise de contact en cours par personne et par page. */
export const PAGE_CONTACT_OPEN_STATUSES = ["requested", "accepted"] as const satisfies readonly PageContactStatus[]

/** Le motif, choisi dans une liste FERMÉE (jamais une chaîne libre). */
export const PAGE_CONTACT_REASONS = ["question", "membership", "volunteering", "partnership", "press", "other"] as const
export type PageContactReason = (typeof PAGE_CONTACT_REASONS)[number]

/** Le motif d'un refus de l'équipe, dans une liste FERMÉE : il se dit au demandeur, sans nom. */
export const PAGE_CONTACT_DECLINE_REASONS = ["out_of_scope", "not_available", "other"] as const
export type PageContactDeclineReason = (typeof PAGE_CONTACT_DECLINE_REASONS)[number]

/** Qui a clos : le demandeur, ou la page (jamais une personne nommée). */
export const PAGE_CONTACT_CLOSERS = ["requester", "page"] as const
export type PageContactCloser = (typeof PAGE_CONTACT_CLOSERS)[number]

/** Les gestes : l'équipe accepte ou décline ; le demandeur retire ; chacun clôt une prise acceptée. */
export const PAGE_CONTACT_ACTIONS = ["accept", "decline", "withdraw", "close"] as const
export type PageContactAction = (typeof PAGE_CONTACT_ACTIONS)[number]

export const PAGE_CONTACT_ACTORS = ["requester", "page"] as const
export type PageContactActor = (typeof PAGE_CONTACT_ACTORS)[number]

/** Le premier message : texte seul, mille caractères au plus. */
export const PAGE_CONTACT_MESSAGE_MAX = 1000

/** Les refus fermés de la prise de contact, traduits par l'application (`errors.<code>`). */
export const PAGE_CONTACT_REFUSALS = [
  "page_contact_closed",
  "page_contact_own_page",
  "page_contact_already_open",
  "page_contact_idempotency_conflict",
  "page_contact_consent_required",
  "page_contact_reason_invalid",
  "page_contact_message_empty",
  "page_contact_message_too_long",
  "page_contact_contact_forbidden",
  "page_contact_address_forbidden",
  "page_contact_decline_reason_invalid",
  "page_contact_not_pending",
  "page_contact_trust_required",
] as const
export type PageContactRefusal = (typeof PAGE_CONTACT_REFUSALS)[number]

export function isPageContactStatus(value: unknown): value is PageContactStatus {
  return typeof value === "string" && (PAGE_CONTACT_STATUSES as readonly string[]).includes(value)
}

export function isPageContactReason(value: unknown): value is PageContactReason {
  return typeof value === "string" && (PAGE_CONTACT_REASONS as readonly string[]).includes(value)
}

export function isPageContactDeclineReason(value: unknown): value is PageContactDeclineReason {
  return typeof value === "string" && (PAGE_CONTACT_DECLINE_REASONS as readonly string[]).includes(value)
}

/** Une prise de contact en cours (demandée ou acceptée) ? */
export function isPageContactOpen(status: PageContactStatus): boolean {
  return (PAGE_CONTACT_OPEN_STATUSES as readonly PageContactStatus[]).includes(status)
}

/**
 * Décision 3 du plan 04 : seule une page vérifiée ou officielle ouvre les prises de contact.
 * Une page de communauté ne les ouvre qu'après vérification (revendication tranchée).
 */
export function pageContactsAllowedForTrust(trust: string): boolean {
  return trust === "verified" || trust === "official"
}

export interface PageContactDraft {
  readonly reason: PageContactReason
  readonly message: string
}

/**
 * Le brouillon d'une prise de contact : un motif de la liste fermée, un premier message
 * normalisé, non vide, borné, sans coordonnée ni adresse exacte (le contact passe par la
 * conversation, jamais par un numéro ou une adresse laissés à une équipe).
 */
export function normalizePageContactDraft(input: { readonly reason: string; readonly message: string }): Result<PageContactDraft, PageContactRefusal> {
  if (!isPageContactReason(input.reason)) return refuse("page_contact_reason_invalid")
  const message = normalizeServiceText(input.message)
  if (message.length === 0) return refuse("page_contact_message_empty")
  if (message.length > PAGE_CONTACT_MESSAGE_MAX) return refuse("page_contact_message_too_long")
  const text = serviceTextRefusal(message)
  if (text === "request_contact_forbidden") return refuse("page_contact_contact_forbidden")
  if (text === "request_address_forbidden") return refuse("page_contact_address_forbidden")
  return ok({ reason: input.reason, message })
}

/** Une clé d'idempotence fournie par le client : 16 à 128 signes sûrs (un UUID convient). */
export function isPageContactIdempotencyKey(value: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(value)
}

/** L'empreinte du corps NORMALISÉ : même clé et même empreinte = même prise de contact. */
export function pageContactFingerprint(body: PageContactDraft & { readonly pageId: string }): string {
  return `v1:${hash64(JSON.stringify(["page-contact.v1", body.pageId, body.reason, body.message]))}`
}

/** Les gestes ouverts à un acteur dans un état donné (l'écran ne montre que ceux-là). */
export function availablePageContactActions(status: PageContactStatus, actor: PageContactActor): PageContactAction[] {
  if (status === "requested") return actor === "page" ? ["accept", "decline"] : ["withdraw"]
  if (status === "accepted") return ["close"]
  return []
}

/** L'état qui suit un geste admis : accepter, décliner, retirer ou clore. */
const NEXT_STATUS: Readonly<Record<PageContactAction, PageContactStatus>> = {
  accept: "accepted",
  decline: "declined",
  withdraw: "closed",
  close: "closed",
}

/** Un geste sur une prise de contact : admis dans son état et pour cet acteur, sinon refus fermé. */
export function checkPageContactTransition(input: { readonly action: PageContactAction; readonly actor: PageContactActor; readonly status: PageContactStatus }): Result<PageContactStatus, PageContactRefusal> {
  return availablePageContactActions(input.status, input.actor).includes(input.action) ? ok(NEXT_STATUS[input.action]) : refuse("page_contact_not_pending")
}

/** Le motif d'un refus de l'équipe : facultatif, mais pris dans la liste fermée s'il est donné. */
export function parsePageContactDeclineReason(value: string | undefined): Result<PageContactDeclineReason | null, PageContactRefusal> {
  if (value === undefined) return ok(null)
  return isPageContactDeclineReason(value) ? ok(value) : refuse("page_contact_decline_reason_invalid")
}
