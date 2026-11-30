/**
 * Familles de clés DYNAMIQUES de la prise de contact avec une page (IM-06), énumérées depuis
 * les constantes du domaine qui les pilotent. PROPRIÉTAIRE : ce lot.
 */
import { PAGE_CONTACT_DECLINE_REASONS, PAGE_CONTACT_REASONS, PAGE_CONTACT_STATUSES } from "@diaspora-ga/domain"

export const FAMILIES: readonly string[] = [
  ...PAGE_CONTACT_REASONS.map((reason) => `pageContacts.reason.${reason}`),
  ...PAGE_CONTACT_DECLINE_REASONS.map((reason) => `pageContacts.declineReason.${reason}`),
  ...PAGE_CONTACT_STATUSES.map((status) => `pageContacts.entry.state.${status}`),
]
