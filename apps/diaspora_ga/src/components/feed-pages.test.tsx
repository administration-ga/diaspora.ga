// @vitest-environment jsdom
import { DEFAULT_FACET_VISIBILITY, type FeedScope } from "@diaspora-ga/domain"
import { RoutingProvider, useRouting, type FeatureRoutes } from "@diaspora-ga/features"
import type { AssociationGroupWallCapability, FeedCursorView, FeedPageView, MembershipView, PagePinnedQuery, PostView, ReactionKind } from "@diaspora-ga/features/data"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { useEffect, type ButtonHTMLAttributes, type HTMLAttributes } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FeedPages, GroupPostPages, ProfilePostPages, type FeedPagesProps, type GroupPostPagesProps, type ProfilePostPagesProps } from "./feed-pages"
import { routes } from "@/lib/routes"

interface PageResult {
  data: FeedPageView | undefined
  isLoading: boolean
  error: "unknown" | "network_unavailable" | "suspended" | "not_member" | null
  retry: () => void
}

const mocks = vi.hoisted(() => ({
  kind: "engine" as "engine" | "demo",
  pages: new Map<string, PageResult>(),
  profilePages: new Map<string, PageResult>(),
  read: vi.fn(),
  readProfile: vi.fn(),
  mounted: vi.fn(),
  unmounted: vi.fn(),
  profileMounted: vi.fn(),
  profileUnmounted: vi.fn(),
  react: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  card: vi.fn(),
  groupPages: new Map<string, PageResult>(),
  groupPinned: { data: null, isLoading: false, error: null, retry: () => undefined } as PagePinnedQuery,
  readGroup: vi.fn(),
  pin: vi.fn(),
  unpin: vi.fn(),
  removeGroupPost: vi.fn(),
}))

function cursorKey(cursor: FeedCursorView | null | undefined) {
  return cursor ? `${cursor.publishedAt}:${cursor.postId}` : "first"
}

// Les constantes et règles réelles du port restent exportées (les gestes du mur des pages
// en lisent au chargement) ; seules la source et ses lectures sont remplacées.
vi.mock("@diaspora-ga/features/data", async (original) => ({
  ...(await original<typeof import("@diaspora-ga/features/data")>()),
  useDataSource: () => ({ kind: mocks.kind }),
  useActions: () => ({ react: mocks.react }),
  useFeedPage: (args: { scope: FeedScope; hubCountry?: string; tag?: string; cursor?: FeedCursorView | null }) => {
    const key = cursorKey(args.cursor)
    mocks.read(args)
    useEffect(() => {
      mocks.mounted(key)
      return () => { mocks.unmounted(key) }
    }, [key])
    return mocks.pages.get(key) ?? { data: undefined, isLoading: true, error: null, retry: vi.fn() }
  },
  useProfilePostsPage: (args: { handle: string; cursor?: FeedCursorView | null }) => {
    const key = `${args.handle}:${cursorKey(args.cursor)}`
    mocks.readProfile(args)
    useEffect(() => {
      mocks.profileMounted(key)
      return () => { mocks.profileUnmounted(key) }
    }, [key])
    return mocks.profilePages.get(key) ?? { data: undefined, isLoading: true, error: null, retry: vi.fn() }
  },
}))

vi.mock("@diaspora-ga/features/i18n/client", () => ({
  useDiasporaGaT: () => ({ t: (key: string, options?: { count?: number }) => options?.count === undefined ? key : `${key}:${options.count}` }),
}))

vi.mock("sonner", () => ({ toast: { error: mocks.error, success: mocks.success } }))
// La feuille de confirmation a ses propres tests ; ici, confirmer exécute le geste.
vi.mock("./service-request-sheets", () => ({
  ConfirmSheet: (props: { title: string; onConfirm: () => Promise<unknown> }) => <button type="button" onClick={() => void props.onConfirm()}>confirmer : {props.title}</button>,
}))

// Les vraies règles de chaîne du moteur restent actives ; seules les cartes,
// leurs propres dialogues et les lectures réseau sont remplacés.
vi.mock("@diaspora-ga/features", async (original) => {
  const real = await original<typeof import("@diaspora-ga/features")>()
  return {
    RoutingProvider: real.RoutingProvider,
    useRouting: real.useRouting,
    Button: ({ children, variant: _variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => <button type="button" {...props}>{children}</button>,
    Card: (props: HTMLAttributes<HTMLDivElement>) => <div {...props} />,
    Skeleton: () => <span data-testid="skeleton" />,
    PostCard: (props: { post: PostView; canReact: boolean; onReact: (kind: ReactionKind | null) => Promise<void> }) => {
      const { routes } = useRouting()
      mocks.card(props)
      return (
        <article aria-label={props.post.id}>
          <p>{props.post.body}</p>
          <a href={routes.feed("été")}>#ÉTÉ</a>
          <button type="button" disabled={!props.canReact} onClick={() => void props.onReact("like")}>Réagir</button>
        </article>
      )
    },
  }
})

const membership: MembershipView = {
  personId: "persons_awa",
  handle: "awa.demo",
  displayName: "Awa",
  status: "declaree",
  badges: ["community"],
  facet: { countryOfResidence: "FR", associationIds: [], helpAvailable: false, visibility: DEFAULT_FACET_VISIBILITY },
  joinedAt: 1,
  verifiedSince: null,
  sponsoredBy: null,
  attestation: { outcome: "none", postSlug: null, requestedAt: null },
  root: { network: "antsia", status: "declaree", derivedFrom: "diaspora-ga" },
  canPublish: true,
  rateTier: "reinforced",
  directoryVisibility: "hidden",
}

const second: FeedCursorView = { publishedAt: 200, postId: "post-second" }
const third: FeedCursorView = { publishedAt: 100, postId: "post-third" }
const shifted: FeedCursorView = { publishedAt: 250, postId: "post-shifted" }

function post(id: string, body = id): PostView {
  return {
    id,
    author: { kind: "person", id: "person-author", handle: "auteur", displayName: "Auteur", badges: [] },
    body,
    media: [],
    share: null,
    shareCount: 0,
    scope: { reach: "local", country: "FR" },
    audience: "public",
    visibility: "network",
    moderation: "published",
    createdAt: 300,
    reactionCount: 0,
    commentCount: 0,
    myReaction: null,
    isMine: false,
    bookmarked: false,
    edited: false,
  }
}

function setPage(cursor: FeedCursorView | null, items: readonly PostView[], nextCursor: FeedCursorView | null, overrides: Partial<PageResult> = {}) {
  const result: PageResult = { data: { items, nextCursor, lacunar: false }, isLoading: false, error: null, retry: vi.fn(), ...overrides }
  mocks.pages.set(cursorKey(cursor), result)
  return result
}

function tree(overrides: Partial<FeedPagesProps> = {}) {
  const featureRoutes: FeatureRoutes = {
    profile: routes.profile, post: routes.post, page: routes.page, hub: routes.hub,
    feed: (tag, context) => routes.feed(context?.scope, tag, context?.country),
    sponsor: routes.sponsor, settings: routes.settings, attestation: routes.attestation, enter: routes.enter,
  }
  return (
    <RoutingProvider routes={featureRoutes} Link={({ children, ...rest }) => <a {...rest}>{children}</a>}>
      <FeedPages membership={membership} scope="mon_pays" now={1_000} emptyFallback={<p>Fil vide confirmé</p>} {...overrides} />
    </RoutingProvider>
  )
}

function setProfilePage(cursor: FeedCursorView | null, items: readonly PostView[], nextCursor: FeedCursorView | null, overrides: Partial<PageResult> = {}, handle = "awa.demo") {
  const result: PageResult = { data: { items, nextCursor, lacunar: false }, isLoading: false, error: null, retry: vi.fn(), ...overrides }
  mocks.profilePages.set(`${handle}:${cursorKey(cursor)}`, result)
  return result
}

function profileTree(overrides: Partial<ProfilePostPagesProps> = {}) {
  const featureRoutes: FeatureRoutes = {
    profile: routes.profile, post: routes.post, page: routes.page, hub: routes.hub,
    feed: (tag, context) => routes.feed(context?.scope, tag, context?.country),
    sponsor: routes.sponsor, settings: routes.settings, attestation: routes.attestation, enter: routes.enter,
  }
  return (
    <RoutingProvider routes={featureRoutes} Link={({ children, ...rest }) => <a {...rest}>{children}</a>}>
      <ProfilePostPages membership={membership} handle="awa.demo" now={1_000} emptyFallback={<p>Mur vide confirmé</p>} {...overrides} />
    </RoutingProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.kind = "engine"
  mocks.pages.clear()
  mocks.profilePages.clear()
  mocks.groupPages.clear()
  mocks.groupPinned = { data: null, isLoading: false, error: null, retry: () => undefined }
  mocks.pin.mockResolvedValue({ ok: true, value: null })
  mocks.unpin.mockResolvedValue({ ok: true, value: null })
  mocks.removeGroupPost.mockResolvedValue({ ok: true, value: null })
  mocks.react.mockResolvedValue({ ok: true, value: null })
})

afterEach(cleanup)

describe("ProfilePostPages — le même chaînage pour le mur personnel", () => {
  it("lit seulement le mur et garde l'épinglée déjà projetée une seule fois, dans l'ordre reçu", () => {
    setProfilePage(null, [post("épinglée"), post("publication courante")], second)
    setProfilePage(second, [post("publication antérieure")], null)
    render(profileTree({ handle: " @AWA.DEMO " }))

    expect(mocks.readProfile).toHaveBeenLastCalledWith({ handle: "awa.demo", cursor: null })
    expect(mocks.read).not.toHaveBeenCalled()
    expect(screen.getAllByRole("link", { name: "#ÉTÉ" })[0]).toHaveAttribute("href", "/fil?tag=%C3%A9t%C3%A9")
    expect(screen.queryByText("feed.pagination.added:1")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
      "épinglée", "publication courante", "publication antérieure",
    ])
    expect(screen.getAllByRole("article", { name: "épinglée" })).toHaveLength(1)
    expect(mocks.readProfile).toHaveBeenLastCalledWith({ handle: "awa.demo", cursor: second })
    expect(screen.queryByRole("button", { name: "feed.pagination.loadMore" })).not.toBeInTheDocument()
    expect(screen.getByText("feed.pagination.added:1")).toBeInTheDocument()
  })

  it("conserve le début du mur et le cache d'une page en erreur, puis reprend son abonnement", () => {
    setProfilePage(null, [post("début du mur")], second)
    const failed = setProfilePage(second, [post("suite en cache")], null, { error: "unknown" })
    const view = render(profileTree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    expect(screen.getByRole("alert")).toHaveTextContent("feed.pagination.errorBody")
    expect(screen.getByRole("article", { name: "début du mur" })).toBeInTheDocument()
    expect(screen.getByRole("article", { name: "suite en cache" })).toBeInTheDocument()
    expect(screen.queryByText("Mur vide confirmé")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.retry" }))
    expect(failed.retry).toHaveBeenCalledOnce()

    setProfilePage(second, [post("suite rétablie")], null)
    view.rerender(profileTree())
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("article", { name: "suite rétablie" })).toBeInTheDocument()
    expect(mocks.profileMounted).toHaveBeenCalledTimes(2)
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it("dit la suspension sur le mur aussi, sans reprise", () => {
    setProfilePage(null, [], null, { data: undefined, error: "suspended" })
    render(profileTree())

    expect(screen.getByRole("alert")).toHaveTextContent("errors.suspended")
    expect(screen.queryByRole("button", { name: "feed.pagination.retry" })).not.toBeInTheDocument()
  })

  it("réaligne le mur quand sa frontière amont change et ignore l'ancien terminal", () => {
    setProfilePage(null, [post("début du mur")], second)
    setProfilePage(second, [post("ancienne suite")], third)
    setProfilePage(third, [post("ancienne fin")], null)
    setProfilePage(shifted, [post("nouvelle suite")], third)
    const view = render(profileTree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    setProfilePage(null, [post("nouveau début du mur")], shifted)
    setProfilePage(third, [post("résultat terminal tardif")], null)
    view.rerender(profileTree())

    expect(screen.getByRole("article", { name: "nouvelle suite" })).toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "ancienne suite" })).not.toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "résultat terminal tardif" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "feed.pagination.loadMore" })).toBeInTheDocument()
    expect(mocks.profileUnmounted).toHaveBeenCalledWith(`awa.demo:${cursorKey(second)}`)
    expect(mocks.profileUnmounted).toHaveBeenCalledWith(`awa.demo:${cursorKey(third)}`)
  })

  it.each(["handle", "person", "source"] as const)("réinitialise le mur après changement de %s", (kind) => {
    setProfilePage(null, [post("début du mur")], second)
    setProfilePage(second, [post("suite du mur")], null)
    setProfilePage(null, [post("autre profil")], second, {}, "autre.demo")
    const view = render(profileTree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    const overrides: Partial<ProfilePostPagesProps> = kind === "handle" ? { handle: "autre.demo" }
      : kind === "person" ? { membership: { ...membership, personId: "persons_autre" } } : {}
    if (kind === "source") mocks.kind = "demo"
    view.rerender(profileTree(overrides))

    expect(screen.queryByRole("article", { name: "suite du mur" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "feed.pagination.loadMore" })).toBeInTheDocument()
    expect(mocks.profileUnmounted).toHaveBeenCalledWith(`awa.demo:${cursorKey(second)}`)
    expect(mocks.profileMounted.mock.calls.filter(([key]) => key.endsWith(":first"))).toHaveLength(2)
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it("conserve la chaîne quand seul l'habillage du même handle normalisé change", () => {
    setProfilePage(null, [post("début du mur")], second)
    setProfilePage(second, [post("suite du mur")], null)
    const view = render(profileTree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    view.rerender(profileTree({ handle: " @AWA.DEMO " }))

    expect(screen.getByRole("article", { name: "suite du mur" })).toBeInTheDocument()
    expect(mocks.profileUnmounted).not.toHaveBeenCalled()
    expect(mocks.profileMounted).toHaveBeenCalledTimes(2)
    expect(mocks.readProfile).toHaveBeenLastCalledWith({ handle: "awa.demo", cursor: second })
  })

  it("ferme aussi les réactions du mur pour le membre en attente", async () => {
    setProfilePage(null, [post("début du mur")], null)
    render(profileTree({ membership: { ...membership, status: "en_attente", canPublish: false } }))

    expect(within(screen.getByRole("article")).getByRole("button", { name: "Réagir" })).toBeDisabled()
    const card = mocks.card.mock.lastCall?.[0] as { onReact: (kind: ReactionKind | null) => Promise<void> }
    await card.onReact("like")
    expect(mocks.react).not.toHaveBeenCalled()
  })
})

describe("FeedPages — abonnements réactifs du fil DIASPORA", () => {
  it("attend le geste Voir plus, conserve la première page et clôt la seconde", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    render(tree())

    expect(mocks.read.mock.calls.every(([args]) => args.cursor === null)).toBe(true)
    expect(screen.queryByText("feed.pagination.added:1")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(screen.getByRole("article", { name: "première" })).toBeInTheDocument()
    expect(screen.getByRole("article", { name: "seconde" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "feed.pagination.loadMore" })).not.toBeInTheDocument()
    expect(screen.getByText("feed.pagination.added:1")).toHaveAttribute("aria-live", "polite")
  })

  it.each([undefined, "gabon"])("continue après une page vide munie d'un curseur, filtre %s", (tag) => {
    setPage(null, [], second)
    setPage(second, [post("accessible après filtrage")], null)
    render(tree(tag === undefined ? {} : { tag }))

    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    expect(screen.getByRole("article", { name: "accessible après filtrage" })).toBeInTheDocument()
    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
  })

  it("garde le bouton et le focus pendant le chargement de la page demandée", () => {
    setPage(null, [post("première")], second)
    mocks.pages.set(cursorKey(second), { data: undefined, isLoading: true, error: null, retry: vi.fn() })
    const view = render(tree())
    const button = screen.getByRole("button", { name: "feed.pagination.loadMore" })
    button.focus()
    fireEvent.click(button)

    expect(screen.getByRole("button", { name: "feed.pagination.loading" })).toBe(button)
    expect(button).toBeDisabled()
    expect(button).toHaveFocus()
    expect(screen.getByRole("article", { name: "première" })).toBeInTheDocument()
    expect(screen.queryByText("feed.pagination.added:1")).not.toBeInTheDocument()

    setPage(second, [post("seconde")], third)
    view.rerender(tree())
    expect(screen.getByRole("button", { name: "feed.pagination.loadMore" })).toBe(button)
    expect(button).toBeEnabled()
    expect(button).toHaveFocus()
    expect(screen.getByText("feed.pagination.added:1")).toBeInTheDocument()
  })

  it("n'affiche l'état vide global qu'une fois toutes les pages vides et la fin confirmée", () => {
    setPage(null, [], second)
    setPage(second, [], null)
    render(tree())

    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    expect(screen.getByText("Fil vide confirmé")).toBeInTheDocument()
    expect(screen.getByText("feed.pagination.noneAdded")).toBeInTheDocument()
  })

  it("conserve les publications lors d'une erreur de seconde page puis reprend cette même lecture", () => {
    setPage(null, [post("première")], second)
    const failed = setPage(second, [post("seconde en cache")], null, { error: "unknown" })
    const view = render(tree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    expect(screen.getByRole("article", { name: "première" })).toBeInTheDocument()
    expect(screen.getByRole("article", { name: "seconde en cache" })).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("feed.pagination.errorTitle")
    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.retry" }))
    expect(failed.retry).toHaveBeenCalledOnce()

    setPage(second, [post("seconde rétablie")], null)
    view.rerender(tree())
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("article", { name: "seconde rétablie" })).toBeInTheDocument()
    expect(screen.getByText("feed.pagination.added:1")).toBeInTheDocument()
    expect(mocks.mounted).toHaveBeenCalledTimes(2)
  })

  it.each(["suspended", "not_member"] as const)("dit le refus d'accès %s tel quel, sans « Réessayer » ni message de connexion", (code) => {
    const refused = setPage(null, [], null, { data: undefined, error: code })
    render(tree())

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("feed.pagination.deniedTitle")
    expect(alert).toHaveTextContent(`errors.${code}`)
    expect(screen.queryByText("feed.pagination.errorBody")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "feed.pagination.retry" })).not.toBeInTheDocument()
    expect(refused.retry).not.toHaveBeenCalled()
    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
  })

  it("garde le message de panne et sa reprise quand le réseau est injoignable", () => {
    const failed = setPage(null, [], null, { data: undefined, error: "network_unavailable" })
    render(tree())

    expect(screen.getByRole("alert")).toHaveTextContent("feed.pagination.errorTitle")
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.retry" }))
    expect(failed.retry).toHaveBeenCalledOnce()
  })

  it("donne la priorité à une erreur initiale sur l'état vide même avec un résultat vide en cache", () => {
    setPage(null, [], null, { error: "unknown" })
    render(tree())

    expect(screen.getByRole("alert")).toBeInTheDocument()
    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "feed.pagination.loadMore" })).not.toBeInTheDocument()
  })

  it("dit le chargement initial sans conclure à une fin ni à un fil vide", () => {
    render(tree())

    expect(screen.getByText("feed.pagination.loading")).toBeInTheDocument()
    expect(screen.getByTestId("skeleton")).toBeInTheDocument()
    expect(screen.queryByText("Fil vide confirmé")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "feed.pagination.loadMore" })).not.toBeInTheDocument()
  })

  it("garde chaque page montée réactive tant que sa frontière ne change pas", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    const view = render(tree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))

    setPage(null, [post("première", "Première modifiée")], second)
    setPage(second, [post("seconde", "Seconde modifiée")], null)
    view.rerender(tree())

    expect(screen.getByText("Première modifiée")).toBeInTheDocument()
    expect(screen.getByText("Seconde modifiée")).toBeInTheDocument()
    expect(mocks.unmounted).not.toHaveBeenCalled()
  })

  it("réaligne une frontière amont et abandonne la fin annoncée par l'ancienne page terminale", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("ancienne seconde")], third)
    setPage(third, [post("ancienne terminale")], null)
    setPage(shifted, [post("nouvelle seconde")], third)
    const view = render(tree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    expect(screen.queryByRole("button", { name: "feed.pagination.loadMore" })).not.toBeInTheDocument()

    setPage(null, [post("première", "Frontière déplacée")], shifted)
    // Cet ancien terminal publie aussi un nouveau résultat au même rendu.
    setPage(third, [post("ancienne terminale", "Résultat tardif")], null)
    view.rerender(tree())

    expect(screen.getByRole("article", { name: "nouvelle seconde" })).toBeInTheDocument()
    expect(screen.queryByRole("article", { name: "ancienne seconde" })).not.toBeInTheDocument()
    expect(screen.queryByText("Résultat tardif")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "feed.pagination.loadMore" })).toBeInTheDocument()
    expect(mocks.unmounted).toHaveBeenCalledWith(cursorKey(second))
    expect(mocks.unmounted).toHaveBeenCalledWith(cursorKey(third))
  })

  it.each(["scope", "hub", "residence", "person", "source", "tag"] as const)("remet la chaîne à zéro après changement de %s", (kind) => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    const view = render(tree())
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    const overrides: Partial<FeedPagesProps> = kind === "scope" ? { scope: "diaspora" }
      : kind === "hub" ? { hubCountry: "CA" }
        : kind === "residence" ? { membership: { ...membership, facet: { ...membership.facet, countryOfResidence: "CA" } } }
          : kind === "person" ? { membership: { ...membership, personId: "persons_autre" } }
            : kind === "tag" ? { tag: "été" } : {}
    if (kind === "source") mocks.kind = "demo"
    view.rerender(tree(overrides))

    expect(screen.queryByRole("article", { name: "seconde" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "feed.pagination.loadMore" })).toBeInTheDocument()
    expect(mocks.unmounted).toHaveBeenCalledWith(cursorKey(second))
    expect(mocks.mounted.mock.calls.filter(([key]) => key === "first")).toHaveLength(2)
  })

  it("transmet le tag canonique à chaque page sans toucher au curseur, à la portée ni au pays du hub", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    render(tree({ scope: "mon_pays", hubCountry: "CA", tag: " İSTANBUL " }))
    expect(mocks.read).toHaveBeenLastCalledWith({ scope: "mon_pays", hubCountry: "CA", tag: "i̇stanbul", cursor: null })
    expect(screen.getByRole("link", { name: "#ÉTÉ" })).toHaveAttribute("href", "/fil?scope=mon_pays&tag=%C3%A9t%C3%A9&country=CA")
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    expect(mocks.read).toHaveBeenLastCalledWith({ scope: "mon_pays", hubCountry: "CA", tag: "i̇stanbul", cursor: second })
  })

  it("retirer ou remplacer le tag démonte les anciennes pages et repart de la première", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    const view = render(tree({ tag: "gabon" }))
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    view.rerender(tree({ tag: "été" }))
    expect(screen.queryByRole("article", { name: "seconde" })).not.toBeInTheDocument()
    expect(mocks.read).toHaveBeenLastCalledWith({ scope: "mon_pays", tag: "été", cursor: null })
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    view.rerender(tree())
    expect(screen.queryByRole("article", { name: "seconde" })).not.toBeInTheDocument()
    expect(mocks.read).toHaveBeenLastCalledWith({ scope: "mon_pays", cursor: null })
  })

  it("un tag de même forme canonique ne réinitialise pas sa chaîne", () => {
    setPage(null, [post("première")], second)
    setPage(second, [post("seconde")], null)
    const view = render(tree({ tag: " ÉTÉ " }))
    fireEvent.click(screen.getByRole("button", { name: "feed.pagination.loadMore" }))
    view.rerender(tree({ tag: "été" }))
    expect(screen.getByRole("article", { name: "seconde" })).toBeInTheDocument()
    expect(mocks.unmounted).not.toHaveBeenCalled()
  })

  it("transmet le hub et l'horloge à chaque carte et prévient d'une page lacunaire", () => {
    setPage(null, [post("première")], null, { data: { items: [post("première")], nextCursor: null, lacunar: true } })
    render(tree({ hubCountry: "CA", now: 12_345 }))

    expect(mocks.read).toHaveBeenLastCalledWith({ scope: "mon_pays", hubCountry: "CA", cursor: null })
    expect(mocks.card).toHaveBeenLastCalledWith(expect.objectContaining({ hubCountry: "CA", now: 12_345 }))
    expect(screen.getByText("feed.pagination.lacunar")).toBeInTheDocument()
  })

  it("ferme les réactions d'un membre en attente, y compris son callback", async () => {
    setPage(null, [post("première")], null)
    render(tree({ membership: { ...membership, status: "en_attente", canPublish: false } }))

    expect(within(screen.getByRole("article")).getByRole("button", { name: "Réagir" })).toBeDisabled()
    const card = mocks.card.mock.lastCall?.[0] as { onReact: (kind: ReactionKind | null) => Promise<void> }
    await card.onReact("like")
    expect(mocks.react).not.toHaveBeenCalled()
  })

  it("traduit les refus d'une réaction avec les codes fermés existants", async () => {
    setPage(null, [post("première")], null)
    mocks.react.mockResolvedValue({ ok: false, code: "status_insufficient" })
    render(tree())
    const card = mocks.card.mock.lastCall?.[0] as { onReact: (kind: ReactionKind | null) => Promise<void> }
    await card.onReact("like")

    expect(mocks.react).toHaveBeenCalledExactlyOnceWith("première", "like")
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("errors.status_insufficient")
  })
})

// ── AS-08 : le mur du groupe d'une association, par la même chaîne ─────────────

const GROUP_WALL: AssociationGroupWallCapability = {
  useWall: (args) => {
    mocks.readGroup(args)
    return mocks.groupPages.get(cursorKey(args.cursor)) ?? { data: undefined, isLoading: true, error: null, retry: vi.fn() }
  },
  usePinned: () => mocks.groupPinned,
  pin: (input) => mocks.pin(input),
  unpin: (input) => mocks.unpin(input),
}

function setGroupPage(cursor: FeedCursorView | null, items: readonly PostView[], nextCursor: FeedCursorView | null) {
  mocks.groupPages.set(cursorKey(cursor), { data: { items, nextCursor, lacunar: false }, isLoading: false, error: null, retry: vi.fn() })
}

function groupTree(overrides: Partial<GroupPostPagesProps> = {}) {
  const featureRoutes: FeatureRoutes = {
    profile: routes.profile, post: routes.post, page: routes.page, hub: routes.hub,
    feed: (tag, context) => routes.feed(context?.scope, tag, context?.country),
    sponsor: routes.sponsor, settings: routes.settings, attestation: routes.attestation, enter: routes.enter,
  }
  return (
    <RoutingProvider routes={featureRoutes} Link={({ children, ...rest }) => <a {...rest}>{children}</a>}>
      <GroupPostPages groupId="group-1" capability={GROUP_WALL} moderator={false} remove={mocks.removeGroupPost} membership={membership} now={1_000} emptyFallback={<p>Groupe vide confirmé</p>} {...overrides} />
    </RoutingProvider>
  )
}

describe("GroupPostPages — AS-08 : le mur du groupe d'une association au format du fil", () => {
  it("lit le mur du groupe seulement, l'épinglée en tête et une seule fois", () => {
    mocks.groupPinned = { data: post("épinglée"), isLoading: false, error: null, retry: vi.fn() }
    setGroupPage(null, [post("courante"), post("épinglée")], null)
    render(groupTree())
    expect(mocks.readGroup).toHaveBeenLastCalledWith({ groupId: "group-1", cursor: null })
    expect(mocks.read).not.toHaveBeenCalled()
    expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual(["épinglée", "courante"])
    expect(within(screen.getByRole("region", { name: "associationActivities.group.pinnedSection" })).getByRole("article", { name: "épinglée" })).toBeInTheDocument()
    // Sans rôle d'animation, aucun geste collectif sous les cartes.
    expect(screen.queryByRole("button", { name: "associationActivities.group.pinPostOf" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "associationActivities.group.removePostOf" })).not.toBeInTheDocument()
  })

  it("qui anime le groupe épingle, désépingle et retire la publication d'autrui ; la sienne se retire par le menu de la carte", async () => {
    mocks.groupPinned = { data: post("épinglée"), isLoading: false, error: null, retry: vi.fn() }
    setGroupPage(null, [post("courante"), { ...post("la mienne"), isMine: true }, { ...post("en relecture"), moderation: "pending_review" }], null)
    render(groupTree({ moderator: true }))
    // Épingler : chaque publication publiée ; retirer : celle d'autrui seulement (épinglée et courante).
    expect(screen.getAllByRole("button", { name: "associationActivities.group.pinPostOf" })).toHaveLength(2)
    expect(screen.getAllByRole("button", { name: "associationActivities.group.removePostOf" })).toHaveLength(2)
    const pins = screen.getAllByRole("button", { name: "associationActivities.group.pinPostOf" })
    fireEvent.click(pins[0]!)
    await vi.waitFor(() => expect(mocks.pin).toHaveBeenCalledWith({ groupId: "group-1", postId: "courante" }))
    await vi.waitFor(() => expect(mocks.success).toHaveBeenCalledWith("associationActivities.group.pinned"))
    fireEvent.click(screen.getByRole("button", { name: "associationActivities.group.unpinPostOf" }))
    // antsia#182 : le geste cite l'épingle lue.
    await vi.waitFor(() => expect(mocks.unpin).toHaveBeenCalledWith({ groupId: "group-1", expectedPinnedPostId: "épinglée" }))
    // Retirer la publication d'autrui passe par le geste d'animation du groupe, jamais par la suppression d'auteur.
    fireEvent.click(screen.getAllByRole("button", { name: "associationActivities.group.removePostOf" })[1]!)
    fireEvent.click(screen.getByRole("button", { name: /^confirmer/ }))
    await vi.waitFor(() => expect(mocks.removeGroupPost).toHaveBeenCalledWith({ groupId: "group-1", postId: "courante", isMine: false }))
  })

  it("antsia#182 : une épingle changée entre-temps par un autre animateur est dite, sans succès annoncé", async () => {
    mocks.groupPinned = { data: post("épinglée"), isLoading: false, error: null, retry: vi.fn() }
    setGroupPage(null, [post("courante")], null)
    mocks.unpin.mockResolvedValueOnce({ ok: false, code: "association_group_pin_changed" })
    render(groupTree({ moderator: true }))
    fireEvent.click(screen.getByRole("button", { name: "associationActivities.group.unpinPostOf" }))
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalledWith("errors.association_group_pin_changed"))
    expect(mocks.unpin).toHaveBeenCalledWith({ groupId: "group-1", expectedPinnedPostId: "épinglée" })
    expect(mocks.success).not.toHaveBeenCalledWith("associationActivities.group.unpinned")
  })

  it("un membre en attente n'a pas de geste d'animation, même responsable ; seule l'épinglée n'est pas un mur vide", () => {
    mocks.groupPinned = { data: post("épinglée"), isLoading: false, error: null, retry: vi.fn() }
    setGroupPage(null, [post("épinglée")], null)
    render(groupTree({ moderator: true, membership: { ...membership, status: "en_attente", canPublish: false } }))
    expect(screen.queryByRole("button", { name: "associationActivities.group.pinPostOf" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "associationActivities.group.unpinPostOf" })).not.toBeInTheDocument()
    expect(screen.queryByText("Groupe vide confirmé")).not.toBeInTheDocument()
  })

  it("un mur sans publication ni épingle dit son état vide", () => {
    setGroupPage(null, [], null)
    render(groupTree())
    expect(screen.getByText("Groupe vide confirmé")).toBeInTheDocument()
  })
})
