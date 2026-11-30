// @vitest-environment jsdom
import { RoutingProvider, type FeatureRoutes, type LinkComponent } from "@diaspora-ga/features"
import { DataSourceProvider, type DiasporaGaDataSource } from "@diaspora-ga/features/data"
import { DemoStore, createDemoDataSource, createDemoSeed } from "@diaspora-ga/features/demo"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { FeedPagesProps } from "@/components/feed-pages"
import { routes } from "@/lib/routes"

import { CommunitiesScreen } from "./communities-screen"
import { HubScreen } from "./hub-screen"

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), feed: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/communautes",
  useSearchParams: () => new URLSearchParams(),
}))

// Une seule coque : le hub la pose ; la sonde la rend visible dans le DOM.
vi.mock("@/components/app-shell", () => ({
  AppShell: (props: { children: ReactNode }) => <div data-slot="coque-sonde">{props.children}</div>,
  useComposer: () => ({ canPublish: true, open: vi.fn() }),
}))
vi.mock("@/components/status-banner", () => ({ StatusBanner: () => null }))
vi.mock("@/components/feed-pages", () => ({
  FeedPages: (props: FeedPagesProps) => {
    mocks.feed(props)
    return <section aria-label="Publications paginées du hub" />
  },
}))

const NOW = Date.UTC(2026, 9, 18, 12)

/** La table de routes de l'application, telle que les cartes de `@diaspora-ga/features` la lisent. */
const featureRoutes: FeatureRoutes = {
  profile: routes.profile,
  post: routes.post,
  page: routes.page,
  hub: routes.hub,
  feed: (tag, context) => routes.feed(context?.scope, tag, context?.country),
  sponsor: routes.sponsor,
  settings: routes.settings,
  attestation: routes.attestation,
  enter: routes.enter,
}
const Link: LinkComponent = ({ href, children, ...rest }) => (
  <a href={href} {...rest}>
    {children}
  </a>
)

function demo(personId: string) {
  const state = { ...createDemoSeed(NOW), session: { personId } }
  const storage = { getItem: () => JSON.stringify(state), setItem: () => undefined, removeItem: () => undefined }
  const store = new DemoStore(storage, () => NOW, 0)
  return { store, source: createDemoDataSource(store) }
}

function renderCommunities(source: DiasporaGaDataSource, locale: "fr" | "en" = "fr") {
  return render(
    <I18nProvider locale={locale}>
      <DataSourceProvider source={source}>
        <RoutingProvider routes={featureRoutes} Link={Link}>
          <CommunitiesScreen />
        </RoutingProvider>
      </DataSourceProvider>
    </I18nProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(cleanup)

describe("/communautes — le hub de mon pays", () => {
  it("monte, dans une seule coque, le hub du pays de résidence de la personne", () => {
    const { source } = demo("p-mireille")
    const { container } = renderCommunities(source)

    // Le titre porte une espace insécable avant le tiret (typographie française).
    expect(screen.getByRole("heading", { level: 1, name: /^La communauté\s—\sFrance$/ })).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="coque-sonde"]')).toHaveLength(1)
    // N-02 : les structures s'ouvrent d'emblée ; les actualités du pays sont le dernier volet.
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Actualités" }), { button: 0 })
    expect(mocks.feed).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "mon_pays", hubCountry: "FR" }))
    expect(screen.getByRole("button", { name: "Changer de pays" })).toBeInTheDocument()
  })

  it("suit la résidence de chacun : le Canada pour un membre de Montréal", () => {
    const { source } = demo("p-rodrigue")
    renderCommunities(source, "en")
    expect(screen.getByRole("heading", { level: 1, name: /^The community\s—\sCanada$/ })).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByRole("tab", { name: "News" }), { button: 0 })
    expect(mocks.feed).toHaveBeenLastCalledWith(expect.objectContaining({ hubCountry: "CA" }))
  })

  it("changer de zone mène au hub choisi, visiblement, sans modifier la résidence", async () => {
    const user = userEvent.setup()
    const { store, source } = demo("p-mireille")
    renderCommunities(source)

    await user.click(screen.getByRole("button", { name: "Changer de pays" }))
    const sheet = await screen.findByRole("dialog", { name: "Changer de pays" })
    await user.type(within(sheet).getByRole("searchbox", { name: "Rechercher un pays" }), "Canada")
    await user.click(within(sheet).getByRole("button", { name: /Canada/ }))

    expect(mocks.push).toHaveBeenCalledWith("/pays/ca")
    expect(store.getState().memberships["p-mireille"]?.facet.countryOfResidence).toBe("FR")
  })

  it("garde ses rubriques, posées par le hub, sur le pays de résidence ; Mon agenda y reste", () => {
    const { source } = demo("p-mireille")
    renderCommunities(source)

    const shortcuts = screen.getByRole("navigation", { name: "Vie communautaire du pays" })
    expect(within(shortcuts).getByRole("link", { name: "Entraide" })).toHaveAttribute("href", routes.mutualAid("FR"))
    expect(within(shortcuts).getByRole("link", { name: "Services" })).toHaveAttribute("href", routes.services({ country: "FR" }))
    expect(within(shortcuts).getByRole("link", { name: "Mon agenda" })).toHaveAttribute("href", routes.agenda())
    // Une seule rangée : Communautés ne pose plus la sienne à côté de celle du hub.
    expect(screen.getAllByRole("navigation", { name: "Vie communautaire du pays" })).toHaveLength(1)
  })

  it("démonstration : le bloc « À propos » et ce que comptent les membres visibles, sans date de passage (HB-05)", () => {
    const { source } = demo("p-mireille")
    renderCommunities(source)

    expect(screen.getByText("Compteurs de démonstration, calculés sur les données fictives.")).toBeInTheDocument()
    expect(screen.getByText("Membres visibles : ceux qui ont choisi l'annuaire.")).toBeInTheDocument()
    expect(screen.queryByText(/Comptés le/)).not.toBeInTheDocument()
    const details = screen.getByText(/^À propos du hub/).closest("details")
    expect(details).toHaveTextContent("Pays ouvert : les membres qui y résident peuvent publier dans ce hub.")
  })

  it("sans session, ne montre aucun hub et renvoie vers l'entrée", () => {
    const { source } = demo("p-mireille")
    const anonymous: DiasporaGaDataSource = { ...source, useSession: () => ({ status: "ready", data: { status: "anonymous" } }) }
    renderCommunities(anonymous)
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull()
    expect(mocks.replace).toHaveBeenCalledWith("/entrer")
  })
})

describe("/pays/ca — le hub d'un autre pays que la résidence (HB-04)", () => {
  function renderHub(source: DiasporaGaDataSource, iso: string) {
    return render(
      <I18nProvider locale="fr">
        <DataSourceProvider source={source}>
          <RoutingProvider routes={featureRoutes} Link={Link}>
            <HubScreen iso={iso} />
          </RoutingProvider>
        </DataSourceProvider>
      </I18nProvider>,
    )
  }

  it("ouvre chaque rubrique sur le Canada, sans toucher la résidence française de la personne", () => {
    const { store, source } = demo("p-mireille")
    renderHub(source, "ca")

    expect(screen.getByRole("heading", { level: 1, name: /^La communauté\s—\sCanada$/ })).toBeInTheDocument()
    const shortcuts = screen.getByRole("navigation", { name: "Vie communautaire du pays" })
    const expected: Record<string, string> = {
      "Kit d'arrivée": routes.arrivalKit("CA"),
      Entraide: routes.mutualAid("CA"),
      Mentorat: routes.mentoring("CA"),
      Emploi: routes.jobs("CA"),
      Services: routes.services({ country: "CA" }),
      Pages: routes.pages({ country: "CA" }),
      "Mon agenda": routes.agenda(),
      // DS-09 : les groupes thématiques du réseau, comme l'agenda, ne suivent pas le pays consulté.
      Groupes: routes.groups(),
    }
    for (const [name, href] of Object.entries(expected)) {
      expect(within(shortcuts).getByRole("link", { name })).toHaveAttribute("href", href)
    }
    expect(within(shortcuts).getAllByRole("link")).toHaveLength(Object.keys(expected).length)
    expect(store.getState().memberships["p-mireille"]?.facet.countryOfResidence).toBe("FR")
  })
})
