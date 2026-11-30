// @vitest-environment jsdom
import { RoutingProvider, type FeatureRoutes } from "@diaspora-ga/features"
import {
  DataSourceProvider,
  type DiasporaGaDataSource,
  type MembershipView,
  type PostSearchCapability,
  type PostSearchQuery,
  type PostView,
} from "@diaspora-ga/features/data"
import { DemoStore, createDemoDataSource, createDemoSeed } from "@diaspora-ga/features/demo"
import { getFixedT, type Locale } from "@diaspora-ga/features/i18n"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { PostSearchResults } from "./post-search"

/**
 * DS-11 puis SD-11 — les publications trouvées pour des mots, sur le fournisseur de
 * démonstration (données fictives) ou sur une capacité factice pour les états : vide, refus,
 * fenêtre suivante par le curseur du fournisseur. L'ordre est celui de la pertinence.
 */
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }))

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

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
function Link(props: ComponentProps<"a">) {
  return <a {...props} />
}

/** La seule part de l'adhésion que la recherche lit : le droit de réagir. */
const MEMBER = { canPublish: true } as MembershipView

function demoSource(): DiasporaGaDataSource {
  const state = { ...createDemoSeed(NOW), session: { personId: "p-mireille" } }
  const storage = { getItem: () => JSON.stringify(state), setItem: () => undefined, removeItem: () => undefined }
  return createDemoDataSource(new DemoStore(storage, () => NOW, 0))
}

function mount(source: DiasporaGaDataSource, capability: PostSearchCapability, query: string, locale: Locale = "fr") {
  return render(
    <I18nProvider locale={locale}>
      <DataSourceProvider source={source}>
        <RoutingProvider routes={ROUTES} Link={Link}>
          <PostSearchResults capability={capability} membership={MEMBER} query={query} />
        </RoutingProvider>
      </DataSourceProvider>
    </I18nProvider>,
  )
}

/** Une capacité factice : une réponse STABLE par curseur (comme un vrai fournisseur), et les appels reçus. */
function fake(respond: (cursor: string | null) => PostSearchQuery): PostSearchCapability & { calls: { query: string; cursor: string | null }[] } {
  const calls: { query: string; cursor: string | null }[] = []
  const answers = new Map<string | null, PostSearchQuery>()
  return {
    calls,
    usePostSearch: (args) => {
      calls.push(args)
      if (!answers.has(args.cursor)) answers.set(args.cursor, respond(args.cursor))
      return answers.get(args.cursor)!
    },
  }
}

const fixture = (index: number): PostView => ({
  id: `post-fictif-${index}`,
  author: { kind: "person", id: "person-fictive", handle: "awa.fictive", displayName: "Awa FICTIVE", badges: [] },
  body: `Annonce fictive numéro ${index}`,
  media: [],
  share: null,
  shareCount: 0,
  scope: { reach: "diaspora" },
  audience: "public",
  visibility: "network",
  moderation: "published",
  createdAt: NOW - index * 1_000,
  reactionCount: 0,
  commentCount: 0,
  myReaction: null,
  isMine: false,
  bookmarked: false,
  edited: false,
})
const many = (count: number) => Array.from({ length: count }, (_, index) => fixture(index + 1))

/** Le texte tel que Testing Library le lit dans le DOM (espaces insécables ramenées à l'espace simple). */
const plain = (value: string) => value.replace(/\s+/g, " ").trim()
const t = getFixedT("fr")

describe("chercher dans les publications (DS-11, SD-11) — fournisseur de démonstration", () => {
  it("un mot sans accent trouve la publication lisible, et l'écran dit l'ordre par pertinence", async () => {
    const source = demoSource()
    mount(source, source.postSearch!, "medicaments")
    const list = await screen.findByRole("list", { name: t("postSearch.resultsLabel") })
    expect(within(list).getAllByRole("article")).toHaveLength(1)
    expect(within(list).getByText(/Je rentre à Libreville/)).toBeInTheDocument()
    expect(screen.getByText(plain(t("postSearch.lead")))).toBeInTheDocument()
  })

  it("sans résultat, l'état vide reprend les mots cherchés", async () => {
    const source = demoSource()
    mount(source, source.postSearch!, "introuvablefictif")
    expect(await screen.findByText(plain(t("postSearch.emptyTitle", { query: "introuvablefictif" })))).toBeInTheDocument()
    expect(screen.getByText(t("postSearch.emptyBody"))).toBeInTheDocument()
  })
})

describe("chercher dans les publications (DS-11, SD-11) — états", () => {
  it("un refus se dit par son code fermé, sans résultat inventé", async () => {
    mount(demoSource(), fake(() => ({ status: "error", code: "not_member" })), "annonce")
    expect(await screen.findByRole("alert")).toHaveTextContent(t("errors.not_member"))
    expect(screen.queryByRole("list", { name: t("postSearch.resultsLabel") })).toBeNull()
  })

  it("« Voir plus » lit la fenêtre suivante par le curseur du fournisseur et garde les publications lues", async () => {
    const capability = fake((cursor) => (cursor === null ? { status: "ready", data: { items: many(20), continueCursor: "20", isDone: false } } : { status: "ready", data: { items: [fixture(21)], continueCursor: null, isDone: true } }))
    mount(demoSource(), capability, "annonce")
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: t("postSearch.loadMore") }))
    expect(capability.calls.at(-1)).toEqual({ query: "annonce", cursor: "20" })
    expect(within(screen.getByRole("list", { name: t("postSearch.resultsLabel") })).getAllByRole("article")).toHaveLength(21)
    expect(screen.queryByRole("button", { name: t("postSearch.loadMore") })).toBeNull()
  })

  it("parle anglais", async () => {
    const en = getFixedT("en")
    mount(demoSource(), fake(() => ({ status: "ready", data: { items: [], continueCursor: null, isDone: true } })), "nothing", "en")
    expect(await screen.findByText(en("postSearch.emptyTitle", { query: "nothing" }))).toBeInTheDocument()
    expect(screen.getByText(/Ranked by relevance/)).toBeInTheDocument()
  })
})
