// @vitest-environment jsdom
/**
 * AS-09 (administration-ga/antsia#179) : « Annoncer aux adhérents ». Le geste n'apparaît qu'au
 * responsable que le fournisseur admet ; l'annonce part avec sa clé, l'écran dit si les adhérents
 * sont prévenus ou si la relecture la retient, et dit un refus (plafond hebdomadaire compris).
 */
import type { ActionResult, AssociationAnnouncementResult, AssociationAnnouncementsCapability, AssociationGroupView, Loadable } from "@diaspora-ga/features/data"
import { getFixedT } from "@diaspora-ga/features/i18n"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AssociationAnnouncement } from "./association-announcement"

const mocks = vi.hoisted(() => ({ success: vi.fn() }))
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: vi.fn() } }))

const t = getFixedT("fr")
const GROUP: AssociationGroupView = {
  groupId: "groupe-1", pageId: "page-1", name: "Amicale des Gabonais de Lyon", state: "active", closedAt: null, canReopen: false,
  role: "owner", isMember: true, canJoin: false, canManage: true, canPublish: true,
}

function capability(standing: Loadable<{ readonly canAnnounce: boolean }>, outcome: ActionResult<AssociationAnnouncementResult>) {
  const announce = vi.fn<AssociationAnnouncementsCapability["announce"]>(async () => outcome)
  return { announce, announcements: { useStanding: () => standing, announce } satisfies AssociationAnnouncementsCapability }
}

function mount(announcements: AssociationAnnouncementsCapability) {
  return render(<I18nProvider locale="fr"><AssociationAnnouncement group={GROUP} announcements={announcements} /></I18nProvider>)
}

async function send(text: string) {
  fireEvent.change(screen.getByLabelText(t("associationActivities.announce.body")), { target: { value: text } })
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: t("associationActivities.announce.submit") })) })
}

afterEach(() => { cleanup(); mocks.success.mockReset() })

describe("AS-09 — Annoncer aux adhérents", () => {
  it("absent pour qui ne peut pas annoncer, et pendant la lecture", () => {
    mount(capability({ status: "ready", data: { canAnnounce: false } }, { ok: false, code: "not_found" }).announcements)
    expect(screen.queryByRole("heading", { name: t("associationActivities.announce.title") })).toBeNull()
    cleanup()
    mount(capability({ status: "loading" }, { ok: false, code: "not_found" }).announcements)
    expect(screen.queryByRole("heading", { name: t("associationActivities.announce.title") })).toBeNull()
  })

  it("le responsable annonce : le texte part avec une clé, l'écran dit que les adhérents sont prévenus", async () => {
    const { announce, announcements } = capability({ status: "ready", data: { canAnnounce: true } }, { ok: true, value: { postId: "post-1", created: true, moderation: "published", announced: true } })
    mount(announcements)
    expect(screen.getByRole("heading", { name: t("associationActivities.announce.title") })).toBeInTheDocument()
    await send("  Assemblée générale samedi à 15 h.  ")
    expect(announce).toHaveBeenCalledWith({ groupId: "groupe-1", body: "Assemblée générale samedi à 15 h.", idempotencyKey: expect.any(String) })
    expect(mocks.success).toHaveBeenCalledWith(t("associationActivities.announce.sent"))
    expect(screen.getByLabelText(t("associationActivities.announce.body"))).toHaveValue("")
  })

  it("retenue par la relecture : l'écran dit que personne n'est prévenu", async () => {
    mount(capability({ status: "ready", data: { canAnnounce: true } }, { ok: true, value: { postId: "post-1", created: true, moderation: "pending_review", announced: false } }).announcements)
    await send("Réunion du bureau jeudi.")
    expect(mocks.success).toHaveBeenCalledWith(t("associationActivities.announce.pending"))
  })

  it("un texte vide ne part pas ; un refus (plafond de la semaine) se dit et garde le texte", async () => {
    const { announce, announcements } = capability({ status: "ready", data: { canAnnounce: true } }, { ok: false, code: "association_announcement_limit" })
    mount(announcements)
    await send("   ")
    expect(announce).not.toHaveBeenCalled()
    expect(screen.getByText(t("errors.post_empty"))).toBeInTheDocument()
    await send("Troisième annonce de la semaine.")
    // Espaces insécables comprises : le texte rendu est celui du refus, au blanc près.
    const spaced = (text: string | null | undefined) => (text ?? "").replace(/\s+/gu, " ").trim()
    expect(spaced(screen.getByRole("alert").textContent)).toBe(spaced(t("errors.association_announcement_limit")))
    expect(screen.getByLabelText(t("associationActivities.announce.body"))).toHaveValue("Troisième annonce de la semaine.")
  })
})
