// @vitest-environment jsdom
/**
 * NP-14 — la ligne des réglages des avis : les associations dont j'ai coupé les annonces, et
 * « Rétablir ». Absente tant qu'il n'y a rien à rétablir ; une association illisible garde sa ligne.
 */
import type { AssociationActivityPage, AssociationGroupsCapability, Loadable, MutedAssociationView } from "@diaspora-ga/features/data"
import { getFixedT } from "@diaspora-ga/features/i18n"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ANNOUNCEMENT_MUTES_ANCHOR, AssociationAnnouncementMutesSettings } from "./association-announcement-mutes-settings"

const mocks = vi.hoisted(() => ({
  groups: null as AssociationGroupsCapability | null,
  success: vi.fn(),
  error: vi.fn(),
}))
vi.mock("@diaspora-ga/features/data", async (original) => ({
  ...await original<typeof import("@diaspora-ga/features/data")>(),
  useAssociationGroups: () => mocks.groups,
}))
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }))

const t = getFixedT("fr")
const ROWS: readonly MutedAssociationView[] = [
  { pageId: "page-1", mutedAt: Date.UTC(2026, 10, 30, 10), page: { name: "Amicale de Lyon", handle: "amicale-lyon" } },
  { pageId: "page-2", mutedAt: Date.UTC(2026, 10, 29, 10), page: null },
]

function capability(windows: Readonly<Record<string, AssociationActivityPage<MutedAssociationView>>>, setMute = vi.fn(async (input: { pageId: string; muted: boolean }) => ({ ok: true as const, value: { muted: input.muted } }))) {
  const read = (cursor: string | null): Loadable<AssociationActivityPage<MutedAssociationView>> => {
    const page = windows[cursor ?? "premiere"]
    return page ? { status: "ready", data: page } : { status: "loading" }
  }
  mocks.groups = {
    announcements: { useStanding: () => ({ status: "ready", data: { canAnnounce: false } }), announce: vi.fn(), useMutedAssociations: read, setMute },
  } as unknown as AssociationGroupsCapability
  return setMute
}

function tree() {
  return <I18nProvider locale="fr"><AssociationAnnouncementMutesSettings /></I18nProvider>
}

beforeEach(() => { vi.clearAllMocks(); mocks.groups = null })
afterEach(cleanup)

describe("NP-14 — associations en sourdine, dans les réglages des avis", () => {
  it("rien à rétablir : aucune section ; sans la capacité du fournisseur non plus", () => {
    capability({ premiere: { items: [], continueCursor: null, isDone: true } })
    const { container, unmount } = render(tree())
    expect(container).toBeEmptyDOMElement()
    unmount()
    mocks.groups = null
    expect(render(tree()).container).toBeEmptyDOMElement()
  })

  it("liste les associations (nom, ou ligne neutre si illisible) et rétablit les annonces de l'une d'elles", async () => {
    const setMute = capability({ premiere: { items: ROWS, continueCursor: null, isDone: true } })
    render(tree())
    expect(screen.getByRole("heading", { level: 2, name: t("settings.announcementMutes.title") }).closest("section")).toHaveAttribute("id", ANNOUNCEMENT_MUTES_ANCHOR)
    expect(screen.getByText("Amicale de Lyon")).toBeInTheDocument()
    expect(screen.getByText(t("settings.announcementMutes.unnamed"))).toBeInTheDocument()
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: t("settings.announcementMutes.restoreOf", { name: "Amicale de Lyon" }) })) })
    expect(setMute).toHaveBeenCalledWith({ pageId: "page-1", muted: false })
    expect(mocks.success).toHaveBeenCalledWith(t("settings.announcementMutes.restored"))
  })

  it("« Afficher plus » ajoute la fenêtre suivante sous la première", () => {
    capability({
      premiere: { items: [ROWS[0]!], continueCursor: "curseur-2", isDone: false },
      "curseur-2": { items: [ROWS[1]!], continueCursor: null, isDone: true },
    })
    render(tree())
    expect(screen.queryByText(t("settings.announcementMutes.unnamed"))).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: t("settings.announcementMutes.more") }))
    expect(screen.getByText(t("settings.announcementMutes.unnamed"))).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: t("settings.announcementMutes.more") })).not.toBeInTheDocument()
  })
})
