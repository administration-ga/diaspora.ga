// @vitest-environment jsdom
import { RoutingProvider, type FeatureRoutes } from "@diaspora-ga/features"
import { DataSourceProvider, recentSearchesKey, type DiasporaGaDataSource, type GroupSearchCapability, type PostSearchCapability, type TagCapability } from "@diaspora-ga/features/data"
import { DemoStore, createDemoDataSource, createDemoSeed } from "@diaspora-ga/features/demo"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { act, cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ComponentProps, ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ExploreScreen } from "./explore-screen"

const mocks = vi.hoisted(() => ({ replace: vi.fn(), params: new URLSearchParams() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mocks.replace, refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/explorer",
  useSearchParams: () => mocks.params,
}))

// La coque a ses propres tests ; l'annuaire des pages appartient au chantier « pages ».
vi.mock("@diaspora-ga/features", async (original) => ({ ...(await original<typeof import("@diaspora-ga/features")>()), MemberSuggestions: () => null }))
vi.mock("@/components/app-shell", () => ({ AppShell: (props: { children: ReactNode }) => <>{props.children}</> }))
vi.mock("@/components/icom", () => ({ useEngineNetwork: () => null }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))
const NOW = Date.UTC(2026, 9, 18, 12)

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
function Link({ children, ...props }: ComponentProps<"a">) {
  return <a {...props}>{children}</a>
}

/** Le fournisseur de DÉMONSTRATION, session ouverte au nom d'une personne du jeu d'essai. */
function demoSource(personId: string | null, overrides: Partial<DiasporaGaDataSource> = {}): DiasporaGaDataSource {
  const state = { ...createDemoSeed(NOW), session: { personId } }
  const storage = { getItem: () => JSON.stringify(state), setItem: () => undefined, removeItem: () => undefined }
  return { ...createDemoDataSource(new DemoStore(storage, () => NOW, 0)), ...overrides }
}

function renderExplore(source: DiasporaGaDataSource, locale: "fr" | "en" = "fr") {
  return render(
    <I18nProvider locale={locale}>
      <DataSourceProvider source={source}>
        <RoutingProvider routes={ROUTES} Link={Link}>
          <ExploreScreen />
        </RoutingProvider>
      </DataSourceProvider>
    </I18nProvider>,
  )
}

/** Une recherche saisie, l'attente de la frappe écoulée. */
async function typeSearch(text: string) {
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
  await user.type(screen.getByRole("searchbox", { name: "Chercher dans DIASPORA" }), text)
  await act(async () => { vi.advanceTimersByTime(300) })
  return user
}

// Des réponses STABLES, comme celles d'un vrai fournisseur (une fenêtre lue ne change pas d'identité à chaque rendu).
const FOUND_GROUPS = { status: "ready", data: [{ id: "g-1", name: "Cuisine du pays", description: "Recettes fictives", country: null }] } as const
const GROUPS: GroupSearchCapability = { useGroupSearch: () => FOUND_GROUPS }
const NO_POSTS = { status: "ready", data: { items: [], continueCursor: null, isDone: true } } as const
const TAG_HITS = { status: "ready", data: [{ tag: "recette" }, { tag: "recettes" }] } as const

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  mocks.params = new URLSearchParams()
  window.localStorage.clear()
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe("Explorer", () => {
  it("un titre, un seul champ, et sans mots la page d'avant : partage, pages et autres espaces", async () => {
    renderExplore(demoSource("p-mireille"))
    expect(screen.getByRole("heading", { name: "Explorer", level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole("searchbox")).toHaveLength(1)
    expect(screen.queryByRole("navigation", { name: "Que cherchez-vous ?" })).toBeNull()
    expect(screen.getByRole("button", { name: "Partager mon profil" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Toutes les pages" })).toHaveAttribute("href", "/pages")
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
    await user.click(screen.getByText("Autres espaces du réseau"))
    expect(screen.getByRole("link", { name: "Entraide" })).toHaveAttribute("href", "/entraide?pays=FR")
  })

  it("avec des mots : les onglets des natures servies ; un module ou une capacité absents retirent leur onglet", async () => {
    renderExplore(demoSource("p-mireille"))
    await typeSearch("valise")
    const tabs = screen.getByRole("navigation", { name: "Que cherchez-vous ?" })
    // La démonstration ne sert pas les groupes thématiques : pas d'onglet Groupes.
    expect(within(tabs).getAllByRole("link").map((link) => link.textContent)).toEqual(["Tout", "Membres", "Pages", "Publications", "Mots-dièse", "Services", "Emploi"])
    expect(within(tabs).getByRole("link", { name: "Tout" })).toHaveAttribute("aria-current", "page")
    // Les mots n'entrent jamais dans l'adresse : seul l'onglet y vit.
    expect(within(tabs).getByRole("link", { name: "Publications" })).toHaveAttribute("href", "/explorer?onglet=publications")
    expect(within(tabs).getByRole("link", { name: "Tout" })).toHaveAttribute("href", "/explorer")
    cleanup()
    // Le module des pages fermé, celui des groupes ouvert et servi.
    renderExplore({ ...demoSource("p-mireille", { groupSearch: GROUPS }), openFeatures: ["groupsAndEvents"], featuresReady: true })
    await typeSearch("valise")
    expect(within(screen.getByRole("navigation", { name: "Que cherchez-vous ?" })).getAllByRole("link").map((link) => link.textContent)).toEqual(["Tout", "Membres", "Groupes", "Publications", "Mots-dièse"])
  })

  it.each([
    ["services", "services", "tresses", "Tresses et coiffure afro (démo)", "/services/offer-demo-coiffure"],
    ["emploi", "jobs", "traiteur", "Cuisinier ou cuisinière en traiteur (démo)", "/emploi/job-demo-cuisine"],
  ] as const)("l’onglet %s mène à l’offre et ne lit que son catalogue", async (slug, key, term, title, href) => {
    mocks.params = new URLSearchParams({ onglet: slug })
    const source = demoSource("p-mireille")
    const services = vi.fn(source.services!.useSearch)
    const jobs = vi.fn(source.jobs!.useSearch)
    renderExplore({ ...source, services: { ...source.services!, useSearch: services }, jobs: { ...source.jobs!, useSearch: jobs } })
    await typeSearch(term)
    expect(screen.getByRole("link", { name: title })).toHaveAttribute("href", href)
    expect(key === "services" ? jobs : services).not.toHaveBeenCalled()
  })

  it("« Tout » montre chaque nature dans sa rubrique ; l'onglet de l'adresse appelle sa seule recherche", async () => {
    const searched = vi.fn()
    const postSearch: PostSearchCapability = { usePostSearch: (args) => { searched(args); return NO_POSTS } }
    renderExplore(demoSource("p-mireille", { postSearch, groupSearch: GROUPS }))
    await typeSearch("cuisine")
    for (const name of ["Membres", "Pages", "Groupes", "Publications", "Mots-dièse"]) expect(screen.getByRole("heading", { name, level: 2 })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Cuisine du pays/ })).toHaveAttribute("href", "/groupes?groupe=g-1")
    expect(searched).toHaveBeenLastCalledWith({ query: "cuisine", cursor: null })
    cleanup()
    mocks.params = new URLSearchParams({ onglet: "publications" })
    renderExplore(demoSource("p-mireille", { postSearch, groupSearch: GROUPS }))
    await typeSearch("valise")
    expect(screen.queryByRole("heading", { name: "Membres", level: 2 })).toBeNull()
    expect(await screen.findByText(/Aucune publication pour/)).toBeInTheDocument()
    expect(screen.getByText(/Rangées par pertinence/)).toBeInTheDocument()
    expect(searched).toHaveBeenLastCalledWith({ query: "valise", cursor: null })
  })

  it("l'onglet des mots-dièse mène à la page d'un mot", async () => {
    const tags: TagCapability = {
      useTagFeed: () => NO_POSTS,
      useTagSuggest: () => TAG_HITS,
    }
    mocks.params = new URLSearchParams({ onglet: "mots-diese" })
    renderExplore(demoSource("p-mireille", { tags }))
    await typeSearch("recet")
    expect(screen.getByRole("link", { name: "#recette" })).toHaveAttribute("href", "/tags/recette")
    expect(screen.getByRole("link", { name: "#recettes" })).toHaveAttribute("href", "/tags/recettes")
  })

  it("garde une recherche validée parmi les récentes de ce navigateur, la relance et l'efface", async () => {
    renderExplore(demoSource("p-mireille"))
    const user = await typeSearch("valise")
    await user.keyboard("{Enter}")
    expect(JSON.parse(window.localStorage.getItem(recentSearchesKey("p-mireille")) ?? "[]")).toEqual(["valise"])
    await user.clear(screen.getByRole("searchbox", { name: "Chercher dans DIASPORA" }))
    await act(async () => { vi.advanceTimersByTime(300) })
    const recent = screen.getByRole("region", { name: "Recherches récentes" })
    await user.click(within(recent).getByRole("button", { name: "Chercher à nouveau « valise »" }))
    expect(screen.getByRole("searchbox", { name: "Chercher dans DIASPORA" })).toHaveValue("valise")
    await user.clear(screen.getByRole("searchbox", { name: "Chercher dans DIASPORA" }))
    await act(async () => { vi.advanceTimersByTime(300) })
    await user.click(within(screen.getByRole("region", { name: "Recherches récentes" })).getByRole("button", { name: "Tout effacer" }))
    expect(screen.queryByRole("region", { name: "Recherches récentes" })).toBeNull()
    expect(window.localStorage.getItem(recentSearchesKey("p-mireille"))).toBeNull()
  })

  it("localise le titre, le champ et les invitations", () => {
    renderExplore(demoSource("p-mireille"), "en")
    expect(screen.getByRole("heading", { name: "Explore", level: 1 })).toBeInTheDocument()
    expect(screen.getByRole("searchbox", { name: "Search DIASPORA" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Invite a contact" })).toBeInTheDocument()
  })

  it("conserve la garde de l'annuaire de membres", () => {
    renderExplore(demoSource(null))
    expect(screen.queryByRole("heading", { name: "Explorer" })).toBeNull()
    expect(mocks.replace).toHaveBeenCalledWith("/entrer")
  })
})
