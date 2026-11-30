// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import type { PageContactsCapability } from "../data/page-contacts-port"
import { createDemoDataSource } from "./source"
import { createDemoSeed } from "./state"
import { DEMO_STORAGE_KEY, DemoStore } from "./store"

/**
 * IM-06 — la prise de contact avec une page, en démonstration, avec les règles du moteur :
 * accueil fermé par défaut et ouvert par un administrateur d'une page vérifiée ; une seule
 * prise de contact en cours ; pas à sa propre page ; idempotence ; refus motivé sans nom.
 */
const NOW = Date.UTC(2026, 10, 30, 12)
/** Le collectif lyonnais du jeu fictif : vérifié, administré par Steeve. */
const LYON = "page-asso-lyon"
const KEY = "demo-contact-key-0001"
const OTHER_KEY = "demo-contact-key-0002"

function setup() {
  const stored = new Map([[DEMO_STORAGE_KEY, JSON.stringify(createDemoSeed(NOW))]])
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => { stored.set(key, value) },
    removeItem: (key: string) => { stored.delete(key) },
  }
  const store = new DemoStore(storage, () => NOW, 0)
  const capability = createDemoDataSource(store).pageContacts as PageContactsCapability
  const as = async (personId: string) => act(async () => { await store.switchTo(personId) })
  return { store, capability, as }
}

const send = (capability: PageContactsCapability, overrides: Partial<Parameters<PageContactsCapability["send"]>[0]> = {}) =>
  capability.send({ pageId: LYON, reason: "membership", message: "Bonjour, je voudrais rejoindre le collectif.", shareIdentityWithPage: true, idempotencyKey: KEY, ...overrides })

afterEach(cleanup)

describe("démonstration — prise de contact avec une page (IM-06)", () => {
  it("fermée par défaut ; un administrateur l'ouvre ; l'équipe ne s'écrit pas à elle-même", async () => {
    const demo = setup()
    await demo.as("p-rodrigue")
    expect(await send(demo.capability)).toEqual({ ok: false, code: "page_contact_closed" })
    expect(await demo.capability.setAccepts(LYON, true)).toEqual({ ok: false, code: "not_found" })
    await demo.as("p-steeve")
    expect(await demo.capability.setAccepts(LYON, true)).toEqual({ ok: true, value: null })
    expect(await send(demo.capability)).toEqual({ ok: false, code: "page_contact_own_page" })
    const { result } = renderHook(() => demo.capability.useSettings(LYON))
    expect(result.current).toEqual({ status: "ready", data: { acceptsContacts: true, trustAllows: true, canManage: true } })
  })

  it("envoi idempotent, une seule en cours ; l'équipe accepte puis le demandeur clôt", async () => {
    const demo = setup()
    await demo.as("p-steeve")
    await demo.capability.setAccepts(LYON, true)
    await demo.as("p-rodrigue")
    expect(await send(demo.capability, { shareIdentityWithPage: false })).toEqual({ ok: false, code: "page_contact_consent_required" })
    expect(await send(demo.capability, { message: "Mon numéro : 06 12 34 56 78" })).toEqual({ ok: false, code: "page_contact_contact_forbidden" })
    const first = await send(demo.capability)
    expect(first).toMatchObject({ ok: true, value: { created: true } })
    const contactId = first.ok ? first.value.contactId : ""
    expect(await send(demo.capability)).toEqual({ ok: true, value: { contactId, created: false } })
    expect(await send(demo.capability, { message: "Autre texte" })).toEqual({ ok: false, code: "page_contact_idempotency_conflict" })
    expect(await send(demo.capability, { idempotencyKey: OTHER_KEY })).toEqual({ ok: false, code: "page_contact_already_open" })
    // Le demandeur n'accepte pas sa propre prise de contact.
    expect(await demo.capability.accept(contactId)).toEqual({ ok: false, code: "page_contact_not_pending" })
    await demo.as("p-steeve")
    const team = renderHook(() => demo.capability.useTeamContacts({ pageId: LYON, cursor: null }))
    expect(team.result.current).toMatchObject({ status: "ready", data: { items: [{ id: contactId, status: "requested", actions: ["accept", "decline"] }] } })
    expect(await demo.capability.accept(contactId)).toEqual({ ok: true, value: { threadId: null } })
    await demo.as("p-rodrigue")
    const entry = renderHook(() => demo.capability.useEntry(LYON))
    expect(entry.result.current).toMatchObject({ status: "ready", data: { accepts: true, ownTeam: false, contact: { status: "accepted", requester: null, actions: ["close"] } } })
    expect(await demo.capability.close(contactId)).toEqual({ ok: true, value: null })
  })

  it("déclinée par un motif fermé, lisible du demandeur ; puis une nouvelle prise de contact est admise", async () => {
    const demo = setup()
    await demo.as("p-steeve")
    await demo.capability.setAccepts(LYON, true)
    await demo.as("p-rodrigue")
    const first = await send(demo.capability)
    const contactId = first.ok ? first.value.contactId : ""
    await demo.as("p-steeve")
    expect(await demo.capability.decline(contactId, "out_of_scope")).toEqual({ ok: true, value: null })
    await demo.as("p-rodrigue")
    const entry = renderHook(() => demo.capability.useEntry(LYON))
    expect(entry.result.current).toMatchObject({ status: "ready", data: { contact: { status: "declined", declineReason: "out_of_scope", actions: [] } } })
    expect(await send(demo.capability, { idempotencyKey: OTHER_KEY })).toMatchObject({ ok: true, value: { created: true } })
  })
})
