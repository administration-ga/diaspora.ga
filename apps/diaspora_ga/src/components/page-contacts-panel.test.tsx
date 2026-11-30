// @vitest-environment jsdom
/**
 * IM-06 suite — l'onglet « Prises de contact » de l'équipe : chaque premier message reçu se signale
 * par le circuit de modération du réseau (nature `diasporaPageContact`) et se masque pour qui l'a
 * signalé ; le geste vit à côté d'accepter et de décliner.
 */
import type { ContentReportTarget, PageContactsCapability, PageContactView } from "@diaspora-ga/features/data"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { PageContactsPanel } from "./page-contacts-panel"

const mocks = vi.hoisted(() => ({ capability: null as PageContactsCapability | null }))
vi.mock("@diaspora-ga/features/data", async (original) => ({
  ...await original<typeof import("@diaspora-ga/features/data")>(),
  usePageContacts: () => mocks.capability,
}))
// Le signalement a ses propres tests : ici, on lit la cible que l'onglet lui confie.
vi.mock("@/components/report-content-sheet", () => ({
  ReportContentAction: (props: { readonly target: ContentReportTarget }) => <button type="button" data-target={`${props.target.kind}:${props.target.id}`}>signaler</button>,
  ReportedContent: (props: { readonly target: ContentReportTarget; readonly children: ReactNode }) => <div data-testid="masque" data-target={`${props.target.kind}:${props.target.id}`}>{props.children}</div>,
}))
vi.mock("@/components/contextual-conversations", () => ({ ObjectConversationEntry: () => null }))

const CONTACT: PageContactView = {
  id: "contact-1", pageId: "page-1", status: "requested", reason: "membership", message: "Bonjour, je voudrais adhérer.",
  requester: { displayName: "Awa MOUSSAVOU", handle: "awa" }, declineReason: null, closedBy: null, actions: ["accept", "decline"],
  acceptedAt: null, createdAt: 1, updatedAt: 1,
}

afterEach(cleanup)

describe("IM-06 suite — signaler le premier message d'une prise de contact", () => {
  it("chaque prise de contact reçue porte « Signaler » et son masque, visant la prise de contact elle-même", () => {
    mocks.capability = {
      useSettings: () => ({ status: "ready", data: null }),
      useTeamContacts: () => ({ status: "ready", data: { items: [CONTACT], continueCursor: null, isDone: true } }),
    } as unknown as PageContactsCapability
    render(<I18nProvider locale="fr"><PageContactsPanel pageId="page-1" /></I18nProvider>)
    const mask = screen.getByTestId("masque")
    expect(mask).toHaveAttribute("data-target", "diasporaPageContact:contact-1")
    expect(within(mask).getByText("Bonjour, je voudrais adhérer.")).toBeInTheDocument()
    expect(within(mask).getByRole("button", { name: "signaler" })).toHaveAttribute("data-target", "diasporaPageContact:contact-1")
  })
})
