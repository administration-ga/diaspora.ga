// @vitest-environment jsdom
import { RoutingProvider, type FeatureRoutes } from "@diaspora-ga/features"
import { DataSourceProvider, type DiasporaGaDataSource } from "@diaspora-ga/features/data"
import { DemoStore, createDemoDataSource, createDemoSeed, type DemoState } from "@diaspora-ga/features/demo"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { ComponentProps, ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { TagScreen } from "./tag-screen"

/**
 * SD-12 — la page d'un mot-dièse, sur le fournisseur de démonstration (données fictives) : le mot
 * de l'adresse ramené à sa clé, les publications publiques qui le portent (les plus récentes
 * d'abord), aucun nombre ; un mot qui n'en est pas un le dit ; la garde des membres reste.
 */
const mocks = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mocks.replace, refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/tags/recette",
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock("@/components/app-shell", () => ({ AppShell: (props: { children: ReactNode }) => <>{props.children}</> }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

const NOW = Date.UTC(2026, 10, 30, 12)
const ROUTES: FeatureRoutes = {
  profile: (handle) => `/@${handle}`,
  post: (id) => `/publication/${id}`,
  page: (handle) => `/pages/${handle}`,
  hub: (country) => `/pays/${country}`,
  feed: () => "/fil",
  sponsor: () => "/parrainer",
  settings: () => "/parametres",
  attestation: () => "/verification",
  enter: () => "/entrer",
}
function Link(props: ComponentProps<"a">) {
  return <a {...props} />
}

function post(id: string, body: string, ageMs: number, audience: "public" | "connections" = "public"): DemoState["posts"][number] {
  return { id, author: { kind: "person", id: "p-steeve" }, body, scope: { reach: "diaspora" }, audience, visibility: "network", moderation: "published", createdAt: NOW - ageMs, reactions: {}, baseReactions: 0, editedAt: null }
}

function demoSource(personId: string | null): DiasporaGaDataSource {
  const seed = createDemoSeed(NOW)
  const state: DemoState = {
    ...seed,
    session: { personId },
    posts: [post("tag-1", "Ancienne #Recette du pays", 60_000), post("tag-2", "Nouvelle #recette du dimanche", 1_000), post("tag-3", "Entre nous #recette", 500, "connections"), ...seed.posts],
  }
  const storage = { getItem: () => JSON.stringify(state), setItem: () => undefined, removeItem: () => undefined }
  return createDemoDataSource(new DemoStore(storage, () => NOW, 0))
}

function renderTag(rawTag: string, personId: string | null = "p-mireille") {
  return render(
    <I18nProvider locale="fr">
      <DataSourceProvider source={demoSource(personId)}>
        <RoutingProvider routes={ROUTES} Link={Link}>
          <TagScreen rawTag={rawTag} />
        </RoutingProvider>
      </DataSourceProvider>
    </I18nProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("la page d'un mot-dièse", () => {
  it("le mot de l'adresse ramené à sa clé ; ses publications publiques, les plus récentes d'abord", async () => {
    renderTag("#RECETTE")
    expect(screen.getByRole("heading", { name: "#recette", level: 1 })).toBeInTheDocument()
    const list = await screen.findByRole("list", { name: "Publications avec #recette" })
    const articles = within(list).getAllByRole("article")
    expect(articles).toHaveLength(2)
    expect(articles[0]).toHaveTextContent("Nouvelle")
    expect(articles[1]).toHaveTextContent("Ancienne")
    expect(screen.queryByText(/Entre nous/)).toBeNull()
    expect(screen.getByRole("link", { name: "Retour au fil" })).toHaveAttribute("href", "/fil")
    expect(screen.getByRole("link", { name: "Chercher un autre mot-dièse" })).toHaveAttribute("href", "/explorer?onglet=mots-diese")
  })

  it("un mot sans publication lisible : l'état vide, sans nombre", async () => {
    renderTag("inconnudufil")
    expect(await screen.findByText(/Aucune publication avec #inconnudufil/)).toBeInTheDocument()
  })

  it("un mot qui n'en est pas un le dit, sans lecture", () => {
    renderTag("deux mots")
    expect(screen.getByRole("heading", { name: "Mot-dièse", level: 1 })).toBeInTheDocument()
    expect(screen.getByText(/Ce n’est pas un mot-dièse/)).toBeInTheDocument()
  })

  it("garde la page aux membres", () => {
    renderTag("recette", null)
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull()
    expect(mocks.replace).toHaveBeenCalledWith("/entrer")
  })
})
