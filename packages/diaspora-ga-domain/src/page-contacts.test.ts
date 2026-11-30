import { describe, expect, it } from "bun:test"

import {
  availablePageContactActions,
  checkPageContactTransition,
  isPageContactDeclineReason,
  isPageContactIdempotencyKey,
  isPageContactOpen,
  isPageContactReason,
  isPageContactStatus,
  normalizePageContactDraft,
  PAGE_CONTACT_ACTIONS,
  PAGE_CONTACT_ACTORS,
  PAGE_CONTACT_DECLINE_REASONS,
  PAGE_CONTACT_MESSAGE_MAX,
  PAGE_CONTACT_OPEN_STATUSES,
  PAGE_CONTACT_REASONS,
  PAGE_CONTACT_REFUSALS,
  PAGE_CONTACT_STATUSES,
  pageContactFingerprint,
  pageContactsAllowedForTrust,
  parsePageContactDeclineReason,
} from "./page-contacts"

/** IM-06 — la prise de contact avec une page : listes fermées, brouillon, gestes, empreinte. */
describe("prise de contact — listes fermées", () => {
  it("états, motifs, gestes et refus sont des listes fermées au format des règles de la tranche", () => {
    expect(PAGE_CONTACT_STATUSES).toEqual(["requested", "accepted", "declined", "closed"])
    expect(PAGE_CONTACT_OPEN_STATUSES).toEqual(["requested", "accepted"])
    expect(PAGE_CONTACT_ACTIONS).toEqual(["accept", "decline", "withdraw", "close"])
    expect(PAGE_CONTACT_ACTORS).toEqual(["requester", "page"])
    for (const code of PAGE_CONTACT_REFUSALS) expect(code).toMatch(/^[a-z][a-z0-9_]{1,63}$/)
    expect(new Set(PAGE_CONTACT_REFUSALS).size).toBe(PAGE_CONTACT_REFUSALS.length)
  })

  it("reconnaît les valeurs admises et refuse toute autre chaîne", () => {
    for (const status of PAGE_CONTACT_STATUSES) expect(isPageContactStatus(status)).toBe(true)
    for (const reason of PAGE_CONTACT_REASONS) expect(isPageContactReason(reason)).toBe(true)
    for (const reason of PAGE_CONTACT_DECLINE_REASONS) expect(isPageContactDeclineReason(reason)).toBe(true)
    expect(isPageContactStatus("pending")).toBe(false)
    expect(isPageContactReason("autre chose")).toBe(false)
    expect(isPageContactDeclineReason(42)).toBe(false)
  })

  it("en cours : demandée ou acceptée", () => {
    expect(PAGE_CONTACT_STATUSES.filter(isPageContactOpen)).toEqual(["requested", "accepted"])
  })

  it("seule une page vérifiée ou officielle ouvre les prises de contact (décision 3 du plan 04)", () => {
    expect(pageContactsAllowedForTrust("official")).toBe(true)
    expect(pageContactsAllowedForTrust("verified")).toBe(true)
    expect(pageContactsAllowedForTrust("community")).toBe(false)
  })
})

describe("prise de contact — brouillon", () => {
  it("normalise le premier message et garde le motif", () => {
    expect(normalizePageContactDraft({ reason: "membership", message: "  Bonjour,\r\n\r\n\r\nje voudrais adhérer.  " })).toEqual({ ok: true, value: { reason: "membership", message: "Bonjour,\n\nje voudrais adhérer." } })
  })

  it("refuse un motif hors liste, un message vide ou trop long", () => {
    expect(normalizePageContactDraft({ reason: "spam", message: "Bonjour" })).toEqual({ ok: false, code: "page_contact_reason_invalid" })
    expect(normalizePageContactDraft({ reason: "question", message: "   " })).toEqual({ ok: false, code: "page_contact_message_empty" })
    expect(normalizePageContactDraft({ reason: "question", message: "a".repeat(PAGE_CONTACT_MESSAGE_MAX) }).ok).toBe(true)
    expect(normalizePageContactDraft({ reason: "question", message: "a".repeat(PAGE_CONTACT_MESSAGE_MAX + 1) })).toEqual({ ok: false, code: "page_contact_message_too_long" })
  })

  it("refuse une coordonnée ou une adresse exacte : le contact passe par la conversation", () => {
    expect(normalizePageContactDraft({ reason: "question", message: "Écrivez-moi à awa@example.org" })).toEqual({ ok: false, code: "page_contact_contact_forbidden" })
    expect(normalizePageContactDraft({ reason: "question", message: "Appelez le 06 12 34 56 78" })).toEqual({ ok: false, code: "page_contact_contact_forbidden" })
    expect(normalizePageContactDraft({ reason: "question", message: "Je passe au 12 rue de la Paix" })).toEqual({ ok: false, code: "page_contact_address_forbidden" })
  })
})

describe("prise de contact — idempotence", () => {
  it("une clé de 16 à 128 signes sûrs", () => {
    expect(isPageContactIdempotencyKey("a".repeat(16))).toBe(true)
    expect(isPageContactIdempotencyKey("a".repeat(15))).toBe(false)
    expect(isPageContactIdempotencyKey("a b".repeat(8))).toBe(false)
  })

  it("même corps, même empreinte ; un autre motif, une autre page ou un autre message changent l'empreinte", () => {
    const base = { pageId: "page-1", reason: "question" as const, message: "Bonjour" }
    expect(pageContactFingerprint(base)).toBe(pageContactFingerprint({ ...base }))
    expect(pageContactFingerprint(base)).toMatch(/^v1:[0-9a-f]{16}$/)
    expect(pageContactFingerprint({ ...base, reason: "press" })).not.toBe(pageContactFingerprint(base))
    expect(pageContactFingerprint({ ...base, pageId: "page-2" })).not.toBe(pageContactFingerprint(base))
    expect(pageContactFingerprint({ ...base, message: "Bonsoir" })).not.toBe(pageContactFingerprint(base))
  })
})

describe("prise de contact — gestes", () => {
  it("demandée : l'équipe accepte ou décline, le demandeur retire", () => {
    expect(availablePageContactActions("requested", "page")).toEqual(["accept", "decline"])
    expect(availablePageContactActions("requested", "requester")).toEqual(["withdraw"])
  })

  it("acceptée : chacun clôt ; déclinée ou close : plus rien", () => {
    expect(availablePageContactActions("accepted", "page")).toEqual(["close"])
    expect(availablePageContactActions("accepted", "requester")).toEqual(["close"])
    expect(availablePageContactActions("declined", "page")).toEqual([])
    expect(availablePageContactActions("closed", "requester")).toEqual([])
  })

  it("rend l'état suivant d'un geste admis, un refus fermé sinon", () => {
    expect(checkPageContactTransition({ action: "accept", actor: "page", status: "requested" })).toEqual({ ok: true, value: "accepted" })
    expect(checkPageContactTransition({ action: "decline", actor: "page", status: "requested" })).toEqual({ ok: true, value: "declined" })
    expect(checkPageContactTransition({ action: "withdraw", actor: "requester", status: "requested" })).toEqual({ ok: true, value: "closed" })
    expect(checkPageContactTransition({ action: "close", actor: "page", status: "accepted" })).toEqual({ ok: true, value: "closed" })
    expect(checkPageContactTransition({ action: "accept", actor: "requester", status: "requested" })).toEqual({ ok: false, code: "page_contact_not_pending" })
    expect(checkPageContactTransition({ action: "accept", actor: "page", status: "declined" })).toEqual({ ok: false, code: "page_contact_not_pending" })
  })

  it("le motif d'un refus est facultatif, mais pris dans la liste fermée", () => {
    expect(parsePageContactDeclineReason(undefined)).toEqual({ ok: true, value: null })
    expect(parsePageContactDeclineReason("out_of_scope")).toEqual({ ok: true, value: "out_of_scope" })
    expect(parsePageContactDeclineReason("parce que")).toEqual({ ok: false, code: "page_contact_decline_reason_invalid" })
  })
})
