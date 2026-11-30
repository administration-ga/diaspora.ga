// @vitest-environment jsdom
import { DEFAULT_FACET_VISIBILITY } from "@diaspora-ga/domain"
import { RoutingProvider, type FeatureRoutes, type LinkComponent } from "@diaspora-ga/features"
import {
  DataSourceProvider,
  gateSource,
  NETWORK_FEATURES,
  type AssociationListPage,
  type DiasporaGaActions,
  type DiasporaGaDataSource,
  type Loadable,
  type ManagedPageView,
  type MembershipView,
  type ModerationDeskView,
  type MyAssociationItemView,
  type NetworkFeature,
  type SleepingPageView,
  type TeamPageView,
} from "@diaspora-ga/features/data"
import { DemoStore, createDemoDataSource } from "@diaspora-ga/features/demo"
import { getFixedT } from "@diaspora-ga/features/i18n"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { MEMBER_MENU_ICONS, memberMenu, type MemberMenuEntry } from "@diaspora-ga/features/navigation"
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { IcomNetwork } from "@/lib/icom-state"
import { memberCreateHref, memberMenuHref } from "@/lib/member-menu"
import { PERSONAL_DESTINATIONS, PRIMARY_DESTINATIONS, ROUTE_DESTINATIONS, type NavDestination, type RouteKey } from "@/lib/nav-destinations"
import { routes } from "@/lib/routes"

import { MySpaceCards } from "@/screens/my-space-screen"

import { AppShell, useComposer, useInformationReader } from "./app-shell"

const mocks = vi.hoisted(() => ({
  pathname: "/fil",
  icom: null as IcomNetwork | null,
  network: null as IcomNetwork | null,
  desktop: true,
  composer: vi.fn(),
  /** Les rendus du lecteur des non-lus : aucun tant qu'iCom est fermé. */
  unreadReads: 0,
  /** Le chiffre que le lecteur remonte à la coque, comme le ferait le serveur. */
  reportUnread: null as ((total: number) => void) | null,
  /** CH-817 : le direct refermé par le code, posé par un test (la position du dépôt est ouverte depuis le 26/11/2026). */
  liveClosed: false,
  /** La demande de création d'un live, posée au magasin du moteur. */
  launch: vi.fn(),
}))

// Le menu partagé, tel quel ; seul un test du direct le referme par le code (CH-817).
vi.mock("@diaspora-ga/features/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@diaspora-ga/features/navigation")>()
  return {
    ...actual,
    memberMenu: (input: Parameters<typeof actual.memberMenu>[0]) =>
      actual.memberMenu(mocks.liveClosed ? { ...input, codeSwitches: { ...actual.MEMBERS_APP_CODE_SWITCH_STATES, live: "closed" } } : input),
  }
})
vi.mock("@antsia/social-features/features/iappel/conference-launch-store", () => ({ requestConferenceLaunch: mocks.launch }))

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

// Un lien ordinaire : suivre un lien dans un test ne déclenche aucune navigation de jsdom.
vi.mock("next/link", () => ({
  default: ({ href, children, onClick, ...rest }: Omit<ComponentProps<"a">, "href"> & { href: string }) => (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event)
        event.preventDefault()
      }}
    >
      {children}
    </a>
  ),
}))

// iCom et le dock du moteur : des sondes, sans Convex ni couche de communication.
vi.mock("@/components/icom", () => ({
  useIcomNetwork: () => mocks.icom,
  useEngineNetwork: () => mocks.network,
  IcomIsland: (props: { children: ReactNode }) => <>{props.children}</>,
}))
vi.mock("@antsia/social-features/messagerie", () => ({ MessagerieDock: () => <section aria-label="Carte iCom" /> }))
// Le lecteur des non-lus a ses propres tests (deux décomptes du serveur) : ici, une sonde que le test fait parler.
vi.mock("@/components/messages-unread", () => ({
  MessagesUnreadReader: (props: { onTotal: (total: number) => void }) => {
    mocks.unreadReads += 1
    mocks.reportUnread = props.onTotal
    return null
  },
}))
vi.mock("@antsia/ui/overlay", () => ({ useIsReseauMobile: () => !mocks.desktop }))

// Le composeur a ses propres tests : ici, une sonde qui dit s'il est ouvert et avec quoi.
vi.mock("@diaspora-ga/features", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@diaspora-ga/features")>()),
  PostComposerSheet: (props: { open: boolean; share?: unknown; memberCountry: string; draftKey?: string }) => {
    mocks.composer(props)
    return props.open ? <div role="dialog" aria-label={props.share === undefined ? "Composeur" : "Partage"} /> : null
  },
}))

const NOW = Date.UTC(2026, 9, 18, 12)
const t = getFixedT("fr")

const MEMBER: MembershipView = {
  personId: "persons_awa",
  handle: "awa.demo",
  displayName: "Awa Ogooué",
  status: "declaree",
  badges: ["community"],
  facet: { countryOfResidence: "FR", city: "Lyon", associationIds: [], helpAvailable: false, visibility: DEFAULT_FACET_VISIBILITY },
  joinedAt: 1,
  verifiedSince: null,
  sponsoredBy: null,
  attestation: { outcome: "none", postSlug: null, requestedAt: null },
  root: { network: "antsia", status: "declaree", derivedFrom: "diaspora-ga" },
  canPublish: true,
  rateTier: "reinforced",
  directoryVisibility: "hidden",
}

const NETWORK = { networkId: "networks_diaspora-ga", slug: "diaspora-ga", personId: MEMBER.personId } as IcomNetwork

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

/** Un écran qui ouvre le composeur de la coque (« Quoi de neuf ? »), comme le fil. */
function ComposerProbe() {
  const composer = useComposer()
  return (
    <>
      <button type="button" onClick={composer.open} disabled={!composer.canPublish}>
        Quoi de neuf ?
      </button>
      {/* Le raccourci Live d'un écran (carte « Quoi de neuf ? ») : seulement quand la coque l'offre. */}
      {composer.goLive === null ? null : (
        <button type="button" onClick={composer.goLive}>
          Live
        </button>
      )}
    </>
  )
}

/** Un responsable reconnu par le serveur : modérateur du réseau (lecture stable). */
const RESPONSIBLE_DESK: Loadable<ModerationDeskView | null> = {
  status: "ready",
  data: { role: "network_admin", networkWide: true, canReviewAppeals: true, canManageTeams: true, canManagePolicy: true, canReviewClaims: true, teams: [] },
}

function withResponsibleAccess(source: DiasporaGaDataSource): DiasporaGaDataSource {
  const { moderationDesk } = source
  if (!moderationDesk) throw new Error("La démonstration sert la modération.")
  return { ...source, moderationDesk: { ...moderationDesk, useDesk: () => RESPONSIBLE_DESK } }
}

const ready = <T,>(data: T): Loadable<T> => ({ status: "ready", data })
const LOADING = { status: "loading" } as const
const REFUSED = { status: "error", code: "not_found" } as const

/** Une page dont le membre fait partie de l'équipe vivante (AS-10), telle que « Mes pages » la lit. */
const TEAM_PAGE: TeamPageView = { id: "pages_amicale", handle: "amicale-lyon", name: "Amicale des Gabonais de Lyon", ownerKind: "association", teamRole: "moderator" }
/** Une page où le membre parle (fournisseur antérieur à AS-10, sans lecture de l'équipe). */
const SPEAKING_PAGE: ManagedPageView = { id: "pages_atelier", handle: "atelier-lyon", name: "Atelier de Lyon", ownerKind: "company", role: "admin" }
/** Une page en sommeil de son équipe (AS-11a) : elle ne se lit plus que dans « Mes pages ». */
const SLEEPING_PAGE: SleepingPageView = {
  id: "pages_dort",
  handle: "atelier-endormi",
  name: "Atelier endormi",
  ownerKind: "company",
  badge: "community",
  country: "FR",
  teamRole: "admin",
  sleepEndsAt: NOW + 86_400_000,
  state: "asleep",
  canWake: true,
}

function associationItem(status: MyAssociationItemView["status"]): MyAssociationItemView {
  return { membershipId: `adhesion-${status}`, status, role: "member", decisionReason: null, statusChangedAt: NOW, page: { id: "pages_amicale", handle: "amicale-lyon", name: "Amicale des Gabonais de Lyon" } }
}

function associationsPage(...statuses: MyAssociationItemView["status"][]): Loadable<AssociationListPage<MyAssociationItemView>> {
  return ready({ items: statuses.map(associationItem), continueCursor: null, isDone: true })
}

/** Ce que les lectures personnelles du membre rendent (équipe des pages, pages en sommeil, adhésions). */
interface Holdings {
  readonly teamPages?: Loadable<readonly TeamPageView[]>
  readonly sleepingPages?: Loadable<readonly SleepingPageView[]>
  readonly associations?: Loadable<AssociationListPage<MyAssociationItemView>>
}

/** Un membre qui gère une page et adhère à une association : « Mes pages » et « Mes associations » ont un contenu. */
const HOLDS_ALL: Holdings = { teamPages: ready([TEAM_PAGE]), sleepingPages: ready([]), associations: associationsPage("accepted") }
/** Un membre qui n'en a aucune : les deux lectures répondent, vides. */
const HOLDS_NOTHING: Holdings = { teamPages: ready([]), sleepingPages: ready([]), associations: associationsPage() }

/** Les lectures de la démonstration remplacées par celles du test, capacités servies par le vrai fournisseur. */
function withHoldings(source: DiasporaGaDataSource, holdings: Holdings): DiasporaGaDataSource {
  const { pageAdmin, associations } = source
  if (!pageAdmin || !associations) throw new Error("La démonstration sert la gestion des pages et les associations.")
  const { teamPages, sleepingPages, associations: mine } = holdings
  const management = pageAdmin.management
  return {
    ...source,
    pageAdmin: {
      ...pageAdmin,
      ...(teamPages ? { useMyTeamPages: () => teamPages } : {}),
      ...(sleepingPages && management ? { management: { ...management, useMySleepingPages: () => sleepingPages } } : {}),
    },
    associations: mine ? { ...associations, useMyAssociations: () => mine } : associations,
  }
}

function renderShell(options: Parameters<typeof shellTree>[0] = {}) {
  return render(shellTree(options))
}

/** L'arbre de la coque pour ces options : `renderShell` le rend ; un test le re-rend pour changer d'adresse. */
function shellTree(
  options: {
    pathname?: string
    membership?: MembershipView
    icom?: boolean
    network?: boolean
    responsible?: boolean
    /** Les lectures personnelles du membre (CH-816 : une entrée personnelle n'apparaît qu'avec un contenu). */
    holdings?: Holdings
    /** Remplacer une capacité de la source avant la garde (fournisseur antérieur, capacité absente). */
    overrides?: Partial<DiasporaGaDataSource>
    locale?: "fr" | "en"
    actions?: Partial<DiasporaGaActions>
    /** ADR-0041 du moteur : la source gardée comme l'application la monte (clés ouvertes, ou lecture en cours). */
    features?: readonly NetworkFeature[] | "loading"
    /** C-01 : monter le corps de « Mon espace » (ses cartes) à la place de la sonde du composeur. */
    space?: boolean
  } = {},
) {
  mocks.pathname = options.pathname ?? "/fil"
  mocks.icom = options.icom ? NETWORK : null
  mocks.network = options.network ?? options.icom ? NETWORK : null
  const demo = createDemoDataSource(new DemoStore(null, () => NOW, 0))
  const responsible = options.responsible ? withResponsibleAccess(demo) : demo
  const held = { ...(options.holdings ? withHoldings(responsible, options.holdings) : responsible), ...options.overrides }
  const source = options.features === undefined ? held : gateSource(held, options.features === "loading" ? [] : options.features, options.features !== "loading")
  return (
    <I18nProvider locale={options.locale ?? "fr"}>
      <DataSourceProvider source={{ ...source, actions: { ...source.actions, ...options.actions } }}>
        <RoutingProvider routes={featureRoutes} Link={Link}>
          <AppShell membership={options.membership ?? MEMBER}>
            {options.space ? <MySpaceCards membership={options.membership ?? MEMBER} /> : <ComposerProbe />}
          </AppShell>
        </RoutingProvider>
      </DataSourceProvider>
    </I18nProvider>
  )
}

/** Le rail du bureau et la barre basse : deux navigations principales, une seule visible selon la largeur. */
function mainNavigations(locale: "fr" | "en" = "fr") {
  const navs = screen.getAllByRole("navigation", { name: locale === "fr" ? "Navigation principale" : "Main navigation" })
  expect(navs).toHaveLength(2)
  return { rail: navs[0]!, bar: navs[1]! }
}

function linksOf(container: HTMLElement) {
  return within(container)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")])
}

/** Les entrées d'un menu : Radix donne aux liens le rôle « menuitem ». */
function menuItemsOf(container: HTMLElement) {
  return within(container)
    .getAllByRole("menuitem")
    .map((item) => [item.textContent, item.getAttribute("href")])
}

function currentLinks(container: HTMLElement) {
  return within(container)
    .getAllByRole("link")
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent)
}

function accountTrigger(kind: "menu" | "dialog", name = "Menu du compte (Awa Ogooué)") {
  const trigger = screen
    .getAllByRole("button", { name })
    .find((button) => button.getAttribute("aria-haspopup") === kind)
  expect(trigger).toBeDefined()
  return trigger!
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.desktop = true
  mocks.unreadReads = 0
  mocks.reportUnread = null
  mocks.liveClosed = false
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** La navigation de page (`window.location.assign`), que jsdom n'exécute pas. */
function stubPageNavigation() {
  const assign = vi.fn()
  vi.stubGlobal("window", new Proxy(window, {
    get(target, property) {
      return property === "location" ? { assign } : Reflect.get(target, property, target)
    },
  }))
  return assign
}

/** Une sortie que le test termine quand il le décide. */
function pendingSignOut() {
  let finish: () => void = () => {}
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  const action = vi.fn<DiasporaGaActions["signOutEverywhere"]>().mockReturnValueOnce(pending)
  return { action, pending, finish: () => finish() }
}

describe("coque — la barre, cinq entrées au plus (DG-005, menu léger CH-816)", () => {
  it("tous modules servis : Fil, Explorer, Services, Communautés et Messages dans cet ordre, au bureau comme au téléphone", () => {
    renderShell({ icom: true })
    const { rail, bar } = mainNavigations()
    const expected = [
      ["Fil", "/fil"],
      ["Explorer", "/explorer"],
      ["Services", "/services"],
      ["Communautés", "/communautes"],
      ["Messages", "/messages"],
    ]
    expect(linksOf(rail)).toEqual(expected)
    expect(linksOf(bar)).toEqual(expected)
    expect(within(bar).getAllByRole("listitem")).toHaveLength(5)
  })

  it("parle anglais avec les mêmes adresses : « Explore » mène toujours à /explorer", () => {
    renderShell({ icom: true, locale: "en" })
    const { bar } = mainNavigations("en")
    expect(linksOf(bar)).toEqual([
      ["Feed", "/fil"],
      ["Explore", "/explorer"],
      ["Services", "/services"],
      ["Communities", "/communautes"],
      ["Messages", "/messages"],
    ])
  })

  it("sans iCom (démonstration), Messages disparaît sans laisser de trou dans la barre", () => {
    renderShell({ icom: false })
    const { rail, bar } = mainNavigations()
    expect(within(bar).getAllByRole("listitem")).toHaveLength(4)
    expect(linksOf(bar).map(([label]) => label)).toEqual(["Fil", "Explorer", "Services", "Communautés"])
    expect(within(rail).queryByRole("link", { name: "Messages" })).toBeNull()
  })

  it("Explorer et Communautés ne se ressemblent jamais : deux icônes distinctes", () => {
    renderShell({ icom: true, features: ["pages", "groupsAndEvents"] })
    const { rail, bar } = mainNavigations()
    for (const navigation of [rail, bar]) {
      const icon = (name: string) => within(navigation).getByRole("link", { name }).querySelector("svg")?.innerHTML ?? ""
      expect(icon("Explorer")).not.toBe("")
      expect(icon("Communautés")).not.toBe("")
      expect(icon("Explorer")).not.toBe(icon("Communautés"))
    }
  })

  it.each([
    ["/fil", "Fil"],
    ["/publication/post-12", "Fil"],
    ["/actus", "Fil"],
    ["/explorer", "Explorer"],
    ["/membres", "Explorer"],
    ["/services", "Services"],
    ["/services/offre-coiffure", "Services"],
    ["/communautes", "Communautés"],
    ["/pays/fr", "Communautés"],
    ["/pays/ca", "Communautés"],
    ["/messages", "Messages"],
    ["/messages/conversation-7", "Messages"],
    // Décision 5 du plan 02 (UX-05) : la vie communautaire sous Communautés, les pages et les autres membres sous Explorer.
    ["/entraide", "Communautés"],
    ["/entraide/question-1", "Communautés"],
    ["/kit-arrivee", "Communautés"],
    ["/mentorat/mentor-1", "Communautés"],
    ["/emploi/offre-1", "Communautés"],
    ["/talents", "Communautés"],
    ["/agenda", "Communautés"],
    ["/pages/asso-lyon/groupe", "Communautés"],
    ["/pages/asso-lyon/evenements/evt-42", "Communautés"],
    ["/pages", "Explorer"],
    ["/pages/asso-lyon", "Explorer"],
    ["/pages/asso-lyon/revendiquer", "Explorer"],
    ["/@autre.membre", "Explorer"],
    ["/@autre.membre/albums/album-1", "Explorer"],
  ])("sur %s, seule la destination « %s » est courante", (pathname, current) => {
    renderShell({ pathname, icom: true })
    const { rail, bar } = mainNavigations()
    expect(currentLinks(bar)).toEqual([current])
    expect(currentLinks(rail)).toEqual([current])
  })

  it.each(["/servicesx", "/filtre", "/messagesx", "/parametres", "/@awa.demo", "/mes-demandes"])(
    "sur %s, aucune destination principale n'est courante",
    (pathname) => {
      renderShell({ pathname, icom: true })
      const { rail, bar } = mainNavigations()
      expect(currentLinks(bar)).toEqual([])
      expect(currentLinks(rail)).toEqual([])
    },
  )
})

/** C-01 : les cartes de « Mon espace » (nom accessible = libellé), dans l'ordre du menu partagé. */
function spaceCards() {
  return within(screen.getByRole("region", { name: "Mes espaces" })).queryAllByRole("link").map((link) => [link.getAttribute("aria-label"), link.getAttribute("href")])
}

/** Ouvre la feuille du compte (téléphone) et rend sa navigation « Mon compte ». */
async function openAccountSheet() {
  await userEvent.setup().click(accountTrigger("dialog"))
  const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
  return within(sheet).getByRole("navigation", { name: "Mon compte" })
}

/** Ouvre le menu du compte (bureau) et rend ses entrées, liens et sortie. */
async function openAccountMenu() {
  await userEvent.setup().click(accountTrigger("menu"))
  return screen.findByRole("menu")
}

/** Les entrées personnelles et réservées que le rail portait jusqu'au CH-816. */
const PERSONAL_HREFS = [
  routes.myServiceRequests(),
  routes.myActivity(),
  routes.myAssociations(),
  routes.myApplications(),
  routes.myMentoring(),
  routes.relations(),
  routes.bookmarks(),
  routes.sponsor(),
  routes.moderationDesk(),
]

describe("coque — les entrées personnelles, dans le menu du compte seulement (CH-816)", () => {
  it("le rail du bureau n'a plus de groupe « Mon espace » : aucune entrée personnelle hors du menu du compte", () => {
    renderShell({ icom: true, network: true, responsible: true, holdings: HOLDS_ALL })
    expect(screen.queryByRole("navigation", { name: "Mon espace" })).toBeNull()
    expect(screen.queryByText("Mon espace")).toBeNull()
    const links = screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    for (const href of PERSONAL_HREFS) expect(links, href).not.toContain(href)
  })

  it("C-01 : le menu du compte mène à « Mon espace » ; ses cartes portent Mes relations, Mes enregistrements et Parrainer, modules fermés comme ouverts", async () => {
    renderShell({ network: true, features: ["pages"], space: true })
    expect(spaceCards()).toEqual(expect.arrayContaining([["Mes relations", "/relations"], ["Mes enregistrements", "/enregistrements"], ["Parrainer", "/parrainer"]]))
    const menu = await openAccountMenu()
    expect(within(menu).getByRole("menuitem", { name: "Mon espace" })).toHaveAttribute("href", "/mon-espace")
    for (const label of ["Mes relations", "Mes enregistrements", "Parrainer"]) expect(within(menu).queryByRole("menuitem", { name: label })).toBeNull()
  })

  it("garde la règle d'avant pour les relations : absentes sans réseau du moteur", () => {
    renderShell({ network: false, space: true })
    const cards = spaceCards().map(([label]) => label)
    expect(cards).not.toContain("Mes relations")
    expect(cards).toContain("Parrainer")
  })

  it("Modération : une carte de « Mon espace » quand le serveur le dit, absente sinon ; plus aucune entrée de mesure, la clé ouverte (CH-815 A6)", () => {
    renderShell({ responsible: true, features: ["pages", "pilotMetrics"], space: true })
    expect(spaceCards()).toContainEqual(["Modération", routes.moderationDesk()])
    expect(spaceCards().map(([label]) => label).filter((label) => /pilote/i.test(label ?? ""))).toEqual([])
    cleanup()
    renderShell({ features: ["pages", "pilotMetrics"], space: true })
    expect(spaceCards().map(([label]) => label)).not.toContain("Modération")
  })

  it.each([
    ["/mes-demandes", "Mes demandes"],
    ["/mes-demandes/demande-3", "Mes demandes"],
    ["/mon-activite", "Mes pages"],
    ["/mon-activite/demandes/demande-3", "Mes pages"],
    ["/nouvelle-page", "Mes pages"],
    ["/pages/asso-lyon/gerer", "Mes pages"],
    ["/mes-associations", "Mes associations"],
    ["/mes-candidatures", "Mes candidatures"],
    ["/mes-mentorats", "Mes mentorats"],
    ["/relations", "Mes relations"],
    ["/enregistrements", "Mes enregistrements"],
    ["/parrainer", "Parrainer"],
  ])("sur %s (« %s »), « Mon espace » est courante dans le menu du compte (C-01)", async (pathname) => {
    renderShell({ pathname, network: true, holdings: HOLDS_ALL })
    expect(currentLinks(await openAccountSheet())).toEqual(["Mon espace"])
  })

  it("lire une page ou la revendiquer ne relève pas de Mes pages", async () => {
    renderShell({ pathname: "/pages/asso-lyon/revendiquer", network: true, holdings: HOLDS_ALL })
    expect(currentLinks(await openAccountSheet())).toEqual([])
  })
})

describe("coque — « Mes pages » et « Mes associations » n'apparaissent qu'avec un contenu (CH-816)", () => {
  /** C-01 : les libellés des cartes de « Mon espace », le module des pages ouvert. */
  async function accountLabels(options: Parameters<typeof renderShell>[0]) {
    renderShell({ network: true, features: ["pages"], space: true, ...options })
    return spaceCards().map(([label]) => label)
  }

  it("« Mes pages » : absente sans page gérée, présente avec une (modérateur compris), avant « Mes associations »", async () => {
    expect(await accountLabels({ holdings: HOLDS_NOTHING })).not.toContain("Mes pages")
    cleanup()
    const labels = await accountLabels({ holdings: { ...HOLDS_NOTHING, teamPages: ready([TEAM_PAGE]) } })
    expect(labels).toContain("Mes pages")
    expect(spaceCards()).toContainEqual(["Mes pages", routes.myActivity()])
    expect(labels).not.toContain("Mes associations")
  })

  it("« Mes pages » : une page en sommeil suffit, elle reste à son équipe", async () => {
    expect(await accountLabels({ holdings: { ...HOLDS_NOTHING, sleepingPages: ready([SLEEPING_PAGE]) } })).toContain("Mes pages")
  })

  it("« Mes pages » : un fournisseur sans lecture de l'équipe se lit par les pages où je parle", async () => {
    expect(await accountLabels({ overrides: { pageAdmin: { useMyPages: () => ready([SPEAKING_PAGE]) } } })).toContain("Mes pages")
    cleanup()
    expect(await accountLabels({ overrides: { pageAdmin: { useMyPages: () => ready([]) } } })).not.toContain("Mes pages")
  })

  it.each([
    ["en cours de lecture", LOADING],
    ["refusée", REFUSED],
  ] as const)("« Mes pages » : rien tant que la lecture est %s (aucun clignement)", async (_state, read) => {
    expect(await accountLabels({ holdings: { teamPages: read, sleepingPages: read } })).not.toContain("Mes pages")
  })

  it("« Mes associations » : absente sans adhésion, ni avec un refus, un départ ou une exclusion seuls", async () => {
    expect(await accountLabels({ holdings: HOLDS_NOTHING })).not.toContain("Mes associations")
    cleanup()
    expect(await accountLabels({ holdings: { ...HOLDS_NOTHING, associations: associationsPage("rejected", "left", "removed", "cancelled") } })).not.toContain("Mes associations")
  })

  it.each(["accepted", "requested"] as const)("« Mes associations » : présente avec une adhésion %s", async (status) => {
    const labels = await accountLabels({ holdings: { ...HOLDS_NOTHING, associations: associationsPage("left", status) } })
    expect(labels).toContain("Mes associations")
    expect(spaceCards()).toContainEqual(["Mes associations", routes.myAssociations()])
  })

  it.each([
    ["en cours de lecture", LOADING],
    ["refusée", REFUSED],
  ] as const)("« Mes associations » : rien tant que la lecture est %s", async (_state, read) => {
    expect(await accountLabels({ holdings: { ...HOLDS_NOTHING, associations: read } })).not.toContain("Mes associations")
  })

  it("module des pages fermé : ni « Mes pages » ni « Mes associations », même avec un contenu", async () => {
    const labels = await accountLabels({ holdings: HOLDS_ALL, features: [] })
    expect(labels).not.toContain("Mes pages")
    expect(labels).not.toContain("Mes associations")
  })

  it("parle anglais : « My pages » et « My associations »", () => {
    renderShell({ network: true, features: ["pages"], holdings: HOLDS_ALL, locale: "en", space: true })
    const labels = within(screen.getByRole("region", { name: "My spaces" })).getAllByRole("link").map((link) => link.getAttribute("aria-label"))
    expect(labels).toEqual(expect.arrayContaining(["My pages", "My associations"]))
  })
})

describe("coque — une seule entrée courante pour chaque route de membre (UX-05)", () => {
  const LABEL_KEYS: Readonly<Record<NavDestination, string>> = {
    feed: "nav.feed",
    explore: "nav.explore",
    services: "nav.services",
    communities: "nav.communities",
    messages: "nav.messages",
    myRequests: "nav.myRequests",
    myActivity: "nav.myActivity",
    myAssociations: "nav.myAssociations",
    myApplications: "nav.myApplications",
    myMentoring: "nav.myMentoring",
    relations: "nav.relations",
    bookmarks: "bookmarks.title",
    sponsor: "nav.sponsor",
    moderation: "nav.moderation",
    profile: "nav.profile",
    settings: "nav.settings",
    mySpace: "nav.mySpace",
  }
  const PRIMARY = new Set<NavDestination>(PRIMARY_DESTINATIONS)
  /** C-01 : une page personnelle a pour entrée courante « Mon espace », la page de ses cartes. */
  const MY_SPACE_PAGES = new Set<NavDestination>([...PERSONAL_DESTINATIONS, "mySpace"])

  /** Une adresse de la table, composée en donnant la même valeur à chaque paramètre : la route dit elle-même son chemin. */
  function compose(key: RouteKey, value: string): string {
    const route = routes[key] as unknown as (...values: readonly string[]) => string
    return route(value, value, value).split(/[?#]/)[0] ?? ""
  }

  /** Toutes les adresses de membre de la table ; un profil l'est deux fois : le sien, puis celui d'un autre membre. */
  const CASES = (Object.keys(ROUTE_DESTINATIONS) as RouteKey[]).flatMap((key): [string, string, NavDestination][] => {
    const home = ROUTE_DESTINATIONS[key]
    // Hors de la coque, ou page de la coque sous aucune entrée (la page d'un live : scénario à part).
    if (home.kind === "outside" || home.kind === "standalone") return []
    if (home.kind === "person") return [[key, compose(key, MEMBER.handle), "profile"], [key, compose(key, "autre.membre"), "explore"]]
    return [[key, compose(key, "valeur-1"), home.destination]]
  })

  it("parcourt toutes les adresses de membre de la table des routes", () => {
    expect(CASES.length).toBeGreaterThan(60)
  })

  it.each(CASES)("%s (%s) : seule l'entrée de « %s » est courante, à la barre ou dans le menu du compte", async (_key, pathname, destination) => {
    // Tous modules servis, un membre responsable qui gère une page et adhère à une association : chaque entrée existe.
    renderShell({ pathname, icom: true, network: true, responsible: true, holdings: HOLDS_ALL })
    const label = t(LABEL_KEYS[MY_SPACE_PAGES.has(destination) ? "mySpace" : destination])
    const { rail, bar } = mainNavigations()
    const marked = () => Array.from(document.querySelectorAll("[aria-current]")).map((element) => element.textContent)
    if (PRIMARY.has(destination)) {
      expect(currentLinks(rail)).toEqual([label])
      expect(currentLinks(bar)).toEqual([label])
      expect(marked()).toEqual([label, label])
      return
    }
    // Sous l'avatar (CH-816, plus de « Mon espace » au rail) : ni le rail ni la barre ne marquent
    // d'entrée, le menu du compte marque la sienne.
    expect(currentLinks(rail)).toEqual([])
    expect(currentLinks(bar)).toEqual([])
    expect(marked()).toEqual([])
    await userEvent.setup().click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    expect(currentLinks(sheet)).toEqual([label])
    expect(marked()).toEqual([label])
  })
})

describe("coque — la pastille de non-lus sur Messages (UX-06)", () => {
  /** Le chiffre du serveur arrive : la coque le pose, sans rechargement. */
  function report(total: number) {
    const send = mocks.reportUnread
    expect(send).not.toBeNull()
    act(() => send?.(total))
  }

  function badgeOf(link: HTMLElement) {
    return link.querySelector("[data-unread-badge]")
  }

  it("iCom fermé (démonstration, membre qui ne peut pas encore écrire) : aucune lecture, aucune pastille", () => {
    renderShell({ icom: false, network: true })
    expect(mocks.unreadReads).toBe(0)
    expect(mocks.reportUnread).toBeNull()
    expect(document.querySelector("[data-unread-badge]")).toBeNull()
  })

  it("iCom ouvert, rien d'attente : pas de pastille, Messages garde son seul libellé", () => {
    renderShell({ icom: true })
    expect(mocks.unreadReads).toBeGreaterThan(0)
    report(0)
    const { rail, bar } = mainNavigations()
    for (const navigation of [rail, bar]) {
      expect(badgeOf(within(navigation).getByRole("link", { name: "Messages" }))).toBeNull()
    }
  })

  it("un message reçu fait paraître la pastille au rail et à la barre basse, annoncée avec l'entrée ; le lire la retire", () => {
    renderShell({ icom: true })
    report(3)
    const { rail, bar } = mainNavigations()
    for (const navigation of [rail, bar]) {
      const link = within(navigation).getByRole("link", { name: "Messages, 3 non lus" })
      expect(link).toHaveAttribute("href", "/messages")
      // Le chiffre se voit, et ne s'entend qu'une fois : par le nom de l'entrée.
      expect(badgeOf(link)).toHaveTextContent("3")
      expect(badgeOf(link)).toHaveAttribute("aria-hidden", "true")
    }
    report(0)
    for (const navigation of [rail, bar]) {
      expect(badgeOf(within(navigation).getByRole("link", { name: "Messages" }))).toBeNull()
    }
  })

  it("au singulier : « Messages, 1 non lu »", () => {
    renderShell({ icom: true })
    report(1)
    const { rail, bar } = mainNavigations()
    expect(within(rail).getByRole("link", { name: "Messages, 1 non lu" })).toBeInTheDocument()
    expect(within(bar).getByRole("link", { name: "Messages, 1 non lu" })).toBeInTheDocument()
  })

  it("plafonnée comme la carte iCom : « 99+ » à l'écran, « 99 non lus ou plus » annoncé", () => {
    renderShell({ icom: true })
    report(99)
    const { rail, bar } = mainNavigations()
    for (const navigation of [rail, bar]) {
      expect(badgeOf(within(navigation).getByRole("link", { name: "Messages, 99 non lus ou plus" }))).toHaveTextContent("99+")
    }
  })

  it("sur la messagerie, l'entrée reste la seule courante et garde sa pastille", () => {
    renderShell({ pathname: "/messages/conversation-7", icom: true })
    report(2)
    const { rail, bar } = mainNavigations()
    for (const navigation of [rail, bar]) {
      expect(within(navigation).getByRole("link", { name: "Messages, 2 non lus" })).toHaveAttribute("aria-current", "page")
      expect(within(navigation).getAllByRole("link").filter((link) => link.hasAttribute("aria-current"))).toHaveLength(1)
    }
  })

  it("parle anglais", () => {
    renderShell({ icom: true, locale: "en" })
    report(3)
    const { rail, bar } = mainNavigations("en")
    expect(within(rail).getByRole("link", { name: "Messages, 3 unread" })).toBeInTheDocument()
    expect(within(bar).getByRole("link", { name: "Messages, 3 unread" })).toBeInTheDocument()
    report(99)
    expect(within(bar).getByRole("link", { name: "Messages, 99 or more unread" })).toBeInTheDocument()
  })
})

describe("coque — le menu du compte, sous l'avatar", () => {
  // Tous modules servis, un membre qui gère une page et adhère à une association (`HOLDS_ALL`).
  const ACCOUNT = [
    ["Profil", "/@awa.demo"],
    ["Réglages", "/parametres"],
    // C-01 : les entrées personnelles sont les cartes de « Mon espace ».
    ["Mon espace", "/mon-espace"],
    ["Mes données", "/parametres#mes-donnees"],
  ]
  const INFORMATION = [
    ["Aide", "/aide"],
    ["Mentions légales", "/mentions-legales"],
    ["Confidentialité", "/confidentialite"],
    ["Conditions d'utilisation", "/conditions-utilisation"],
    ["Règles de la communauté", "/regles-communaute"],
    ["Contact", "/contact"],
    ["Charte graphique", "/charte"],
  ]
  /** Le groupe des textes du site, en UNE entrée qui ouvre la page flottante (un dialogue), au bureau comme au téléphone. */
  const INFORMATION_LABEL = "Informations"
  const SIGN_OUT = "Se déconnecter partout"

  it("au bureau : un menu au clavier — Entrée l'ouvre, les flèches le parcourent, Échap rend le focus à l'avatar", async () => {
    const user = userEvent.setup()
    renderShell({ pathname: "/parametres", network: true, holdings: HOLDS_ALL })
    const trigger = accountTrigger("menu")
    trigger.focus()
    await user.keyboard("{Enter}")

    const menu = await screen.findByRole("menu")
    const items = within(menu).getAllByRole("menuitem")
    // Le compte, puis UNE entrée « Informations » (elle ouvre la page flottante, sans adresse), puis la sortie (une action, pas un lien).
    expect(items.map((item) => [item.textContent, item.getAttribute("href")])).toEqual([...ACCOUNT, [INFORMATION_LABEL, null], [SIGN_OUT, null]])
    // Les textes du site n'encombrent plus le menu : ils attendent dans la page flottante.
    for (const [label] of INFORMATION) expect(screen.queryByRole("menuitem", { name: label })).toBeNull()
    expect(items.filter((item) => item.getAttribute("aria-current") === "page").map((item) => item.textContent)).toEqual(["Réglages"])
    expect(items[0]).toHaveFocus()
    await user.keyboard("{ArrowDown}")
    expect(items[1]).toHaveFocus()
    await user.keyboard("{End}")
    expect(items[items.length - 1]).toHaveFocus()
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("menu")).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it("au bureau, « Informations » au clavier : Entrée ouvre la page flottante, le focus passe du menu à son titre, puis revient à l'avatar", async () => {
    const user = userEvent.setup()
    renderShell({ pathname: "/parametres", network: true, holdings: HOLDS_ALL })
    const trigger = accountTrigger("menu")
    trigger.focus()
    await user.keyboard("{Enter}")
    const menu = await screen.findByRole("menu")
    await user.keyboard("{End}{ArrowUp}")
    const information = within(menu).getByRole("menuitem", { name: INFORMATION_LABEL })
    expect(information).toHaveFocus()
    expect(information).toHaveAttribute("aria-haspopup", "dialog")
    // Le passage de focus ne fait pas étape sur l'avatar (un lecteur d'écran l'annoncerait).
    const avatarFocused = vi.fn()
    trigger.addEventListener("focus", avatarFocused)
    await user.keyboard("{Enter}")

    const sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    expect(screen.queryByRole("menu")).toBeNull()
    const title = within(sheet).getByRole("heading", { level: 2, name: INFORMATION_LABEL })
    await waitFor(() => expect(title).toHaveFocus())
    // Le menu fermé ne reprend pas le focus au tour suivant (Radix le rendrait à l'avatar).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(title).toHaveFocus()
    expect(avatarFocused).not.toHaveBeenCalled()
    expect(linksOf(within(sheet).getByRole("navigation", { name: INFORMATION_LABEL }))).toEqual(INFORMATION)

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog", { name: INFORMATION_LABEL })).toBeNull()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("au téléphone : une feuille — Échap la ferme et rend le focus à l'avatar, suivre un lien la referme", async () => {
    mocks.desktop = false
    const user = userEvent.setup()
    renderShell({ pathname: "/@awa.demo/albums/album-1", network: true, holdings: HOLDS_ALL })
    const trigger = accountTrigger("dialog")

    await user.click(trigger)
    let sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    expect(linksOf(within(sheet).getByRole("navigation", { name: "Mon compte" }))).toEqual(ACCOUNT)
    // « Informations » : une ligne, plus un volet replié ; elle ouvre une page flottante (un dialogue).
    const information = within(sheet).getByRole("button", { name: INFORMATION_LABEL })
    expect(information).not.toHaveAttribute("aria-expanded")
    expect(information).toHaveAttribute("aria-haspopup", "dialog")
    for (const [label] of INFORMATION) expect(within(sheet).queryByRole("link", { name: label })).toBeNull()
    // Hors de sa fermeture, la feuille n'a que deux boutons : « Informations » et la sortie, neutre.
    expect(within(sheet).getAllByRole("button").map((button) => button.textContent || button.getAttribute("aria-label"))).toEqual([
      "Fermer le menu du compte",
      INFORMATION_LABEL,
      SIGN_OUT,
    ])
    expect(currentLinks(sheet)).toEqual(["Profil"])
    expect(sheet).toHaveTextContent("@awa.demo")
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog", { name: "Mon compte" })).toBeNull()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    await user.click(within(sheet).getByRole("link", { name: "Mon espace" }))
    expect(screen.queryByRole("dialog", { name: "Mon compte" })).toBeNull()
  })

  it("au téléphone, « Informations » ferme la feuille du compte et ouvre la page flottante : le focus passe de l'une à l'autre, puis revient à l'avatar", async () => {
    mocks.desktop = false
    const user = userEvent.setup()
    renderShell({ network: true })
    const trigger = accountTrigger("dialog")
    await user.click(trigger)
    const account = await screen.findByRole("dialog", { name: "Mon compte" })
    // Le passage de focus ne fait pas étape sur l'avatar (un lecteur d'écran l'annoncerait).
    const avatarFocused = vi.fn()
    trigger.addEventListener("focus", avatarFocused)
    await user.click(within(account).getByRole("button", { name: INFORMATION_LABEL }))

    expect(screen.queryByRole("dialog", { name: "Mon compte" })).toBeNull()
    const sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    const title = within(sheet).getByRole("heading", { level: 2, name: INFORMATION_LABEL })
    await waitFor(() => expect(title).toHaveFocus())
    // La feuille du compte, fermée, ne rend pas le focus à l'avatar au tour suivant.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(title).toHaveFocus()
    expect(avatarFocused).not.toHaveBeenCalled()
    expect(linksOf(within(sheet).getByRole("navigation", { name: INFORMATION_LABEL }))).toEqual(INFORMATION)

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).toBeNull()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("aucun lien d'avant n'est perdu : profil, réglages et « Mon espace » à deux gestes ; relations et parrainage, cartes de « Mon espace » (C-01)", async () => {
    const user = userEvent.setup()
    renderShell({ network: true, space: true })
    await user.click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    for (const [label, href] of [
      ["Profil", "/@awa.demo"],
      ["Réglages", "/parametres"],
      ["Mon espace", "/mon-espace"],
    ] as const) {
      expect(within(sheet).getByRole("link", { name: label })).toHaveAttribute("href", href)
    }
    await user.keyboard("{Escape}")
    expect(spaceCards()).toEqual(expect.arrayContaining([["Mes relations", "/relations"], ["Parrainer", "/parrainer"]]))
  })
  it.each([
    ["Aide", "/aide"],
    ["Mentions légales", "/mentions-legales"],
    ["Confidentialité", "/confidentialite"],
    ["Conditions d'utilisation", "/conditions-utilisation"],
    ["Règles de la communauté", "/regles-communaute"],
    ["Contact", "/contact"],
    ["Charte graphique", "/charte"],
  ])("« %s » est à trois gestes depuis tout écran : l'avatar, « Informations », puis le lien, au bureau comme au téléphone", async (label, href) => {
    const user = userEvent.setup()
    renderShell({ pathname: "/services/offre-coiffure" })

    await user.click(accountTrigger("menu"))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: INFORMATION_LABEL }))
    let sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    expect(within(sheet).getByRole("link", { name: label })).toHaveAttribute("href", href)
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    mocks.desktop = false
    await user.click(accountTrigger("dialog"))
    await user.click(within(await screen.findByRole("dialog", { name: "Mon compte" })).getByRole("button", { name: INFORMATION_LABEL }))
    sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    const link = within(sheet).getByRole("link", { name: label })
    expect(link).toHaveAttribute("href", href)
    await user.click(link)
    if (href === routes.charte() || href === routes.help()) {
      // La charte et l'aide : des liens ordinaires, qui quittent la feuille.
      expect(screen.queryByRole("dialog")).toBeNull()
    } else {
      // Un texte : il s'ouvre dans la page flottante, sur son sommaire.
      expect(within(screen.getByRole("dialog")).getByRole("navigation", { name: t("legal.summary") })).toBeInTheDocument()
    }
  })

  it("sur un texte du site, « Informations » le dit : la page courante marquée dans l'index de la page flottante, au bureau comme au téléphone", async () => {
    const user = userEvent.setup()
    renderShell({ pathname: "/confidentialite" })

    await user.click(accountTrigger("menu"))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: INFORMATION_LABEL }))
    let sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    expect(currentLinks(sheet)).toEqual(["Confidentialité"])
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    mocks.desktop = false
    await user.click(accountTrigger("dialog"))
    await user.click(within(await screen.findByRole("dialog", { name: "Mon compte" })).getByRole("button", { name: INFORMATION_LABEL }))
    sheet = await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    expect(currentLinks(sheet)).toEqual(["Confidentialité"])
  })

  it("une adresse qui change (un renvoi suivi depuis une rubrique) referme la page flottante", async () => {
    const user = userEvent.setup()
    const view = renderShell({ pathname: "/fil" })
    await user.click(accountTrigger("menu"))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: INFORMATION_LABEL }))
    await screen.findByRole("dialog", { name: INFORMATION_LABEL })
    view.rerender(shellTree({ pathname: routes.explore() }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    // Revenir à l'adresse d'avant (retour du navigateur) ne la rouvre pas.
    view.rerender(shellTree({ pathname: "/fil" }))
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("au bureau, le menu se lit par familles : le compte et « Mon espace », puis « Mes données » et « Informations », puis la sortie (C-01)", async () => {
    renderShell({ network: true, holdings: HOLDS_ALL })
    const menu = await openAccountMenu()
    // Plus de groupe titré « Mon espace » : une entrée, avec le profil et les réglages.
    expect(within(menu).queryByRole("group", { name: "Mon espace" })).toBeNull()
    const order = Array.from(menu.querySelectorAll('[role="menuitem"], [role="separator"]')).map((node) =>
      node.getAttribute("role") === "separator" ? "—" : node.textContent,
    )
    expect(order.filter((item) => item === "—" || item === "Mon espace" || item === "Profil" || item === "Mes données" || item === INFORMATION_LABEL || item === SIGN_OUT)).toEqual([
      "—",
      "Profil",
      "Mon espace",
      "—",
      "Mes données",
      INFORMATION_LABEL,
      "—",
      SIGN_OUT,
    ])
  })

  it("au téléphone, la feuille se lit par les mêmes familles ; « Informations » suit « Mes données »", async () => {
    mocks.desktop = false
    renderShell({ network: true, holdings: HOLDS_ALL })
    const account = await openAccountSheet()
    expect(within(account).queryByRole("group", { name: "Mon espace" })).toBeNull()
    // Toujours les mêmes liens, dans le même ordre, dans la navigation du compte.
    expect(linksOf(account)).toEqual(ACCOUNT)
    const data = within(account).getByRole("link", { name: "Mes données" })
    const information = within(account).getByRole("button", { name: INFORMATION_LABEL })
    expect(data.closest("[data-account-family]")).toBe(information.closest("[data-account-family]"))
    expect(data.compareDocumentPosition(information) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("parle anglais : « My space »", async () => {
    renderShell({ network: true, holdings: HOLDS_ALL, locale: "en" })
    await userEvent.setup().click(accountTrigger("menu", "Account menu (Awa Ogooué)"))
    expect(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "My space" })).toHaveAttribute("href", "/mon-espace")
  })

  it.each([
    ["/parametres", "Réglages", "settings"],
    ["/relations", "Mes relations", "relations"],
    ["/enregistrements", "Mes enregistrements", "bookmarks"],
  ] as const)("sur %s, la carte de l'avatar du rail dit la page personnelle courante (« %s »), sans changer son nom", (pathname, label, id) => {
    renderShell({ pathname, network: true, holdings: HOLDS_ALL })
    const card = accountTrigger("menu")
    expect(card).toHaveAccessibleName("Menu du compte (Awa Ogooué)")
    const current = card.querySelector("[data-account-current]")
    expect(current).toHaveTextContent(label)
    const icon = render(createElement(MEMBER_MENU_ICONS[id])).container.querySelector("svg")
    expect(current?.querySelector("svg")?.innerHTML).toBe(icon?.innerHTML)
    // Un repère visuel : aucune entrée courante en plus (UX-05), le menu garde la sienne.
    expect(card).not.toHaveAttribute("aria-current")
  })

  it("ailleurs (une page de la barre), la carte de l'avatar ne dit rien de plus", () => {
    renderShell({ pathname: "/fil", network: true })
    expect(accountTrigger("menu").querySelector("[data-account-current]")).toBeNull()
  })

  it("se déconnecter partout depuis le menu du bureau, au clavier : la porte unique est appelée une fois, le menu dit l'attente", async () => {
    const user = userEvent.setup()
    const exit = pendingSignOut()
    renderShell({ actions: { signOutEverywhere: exit.action } })
    const trigger = accountTrigger("menu")
    trigger.focus()
    await user.keyboard("{Enter}")
    const menu = await screen.findByRole("menu")
    await user.keyboard("{End}")
    expect(within(menu).getByRole("menuitem", { name: SIGN_OUT })).toHaveFocus()

    await user.keyboard("{Enter}")
    await user.keyboard("{Enter}")
    expect(exit.action).toHaveBeenCalledOnce()
    // Le menu reste ouvert : la sortie s'y lit, fermée à un second geste.
    const pending = within(screen.getByRole("menu")).getByRole("menuitem", { name: "Déconnexion…" })
    expect(pending).toHaveAttribute("aria-disabled", "true")
    expect(screen.getByRole("menu")).toHaveAttribute("aria-busy", "true")

    // La démonstration recharge l'accueil une fois la sortie faite (le moteur garde sa propre navigation).
    const assign = stubPageNavigation()
    await act(async () => {
      exit.finish()
      await exit.pending
    })
    expect(assign).toHaveBeenCalledExactlyOnceWith(routes.home())
  })

  it("se déconnecter partout depuis la feuille du téléphone ; un échec reste générique, passe par un avis et laisse réessayer", async () => {
    mocks.desktop = false
    const user = userEvent.setup()
    const failed = vi.spyOn(toast, "error")
    const action = vi.fn<DiasporaGaActions["signOutEverywhere"]>().mockRejectedValueOnce(new Error("diagnostic privé de la révocation")).mockReturnValue(new Promise<void>(() => {}))
    renderShell({ actions: { signOutEverywhere: action } })
    await user.click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })

    await user.click(within(sheet).getByRole("button", { name: SIGN_OUT }))
    await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce())
    expect(failed).toHaveBeenCalledWith(t("errors.unknown"), expect.objectContaining({ id: expect.any(String) }))
    expect(screen.queryByText(/diagnostic privé/)).toBeNull()
    expect(within(sheet).getByRole("button", { name: SIGN_OUT })).toBeEnabled()

    await user.click(within(sheet).getByRole("button", { name: SIGN_OUT }))
    expect(action).toHaveBeenCalledTimes(2)
    expect(within(sheet).getByRole("button", { name: "Déconnexion…" })).toBeDisabled()
    expect(failed).toHaveBeenCalledOnce()
  })

  it("parle anglais : informations et sortie dans la langue de la personne", async () => {
    const user = userEvent.setup()
    renderShell({ locale: "en" })
    await user.click(accountTrigger("menu", "Account menu (Awa Ogooué)"))
    const menu = await screen.findByRole("menu")
    expect(within(menu).getByRole("menuitem", { name: "Sign out everywhere" })).not.toHaveAttribute("href")
    await user.click(within(menu).getByRole("menuitem", { name: "Information" }))
    const sheet = await screen.findByRole("dialog", { name: "Information" })
    expect(linksOf(within(sheet).getByRole("navigation", { name: "Information" }))).toEqual([
      ["Help", "/aide"],
      ["Legal notice", "/mentions-legales"],
      ["Privacy", "/confidentialite"],
      ["Terms of use", "/conditions-utilisation"],
      ["Community rules", "/regles-communaute"],
      ["Contact", "/contact"],
      ["Design charter", "/charte"],
    ])
    expect(within(sheet).getByRole("button", { name: "Close information" })).toBeInTheDocument()
  })
})

describe("coque — Publier, une action stable", () => {
  it("ouvre le composeur depuis l'en-tête, depuis le rail et depuis un écran (useComposer)", async () => {
    const user = userEvent.setup()
    renderShell()
    const [railButton, headerButton] = screen.getAllByRole("button", { name: "Créer" })
    expect(railButton).not.toHaveAttribute("aria-disabled")
    expect(headerButton).not.toHaveAttribute("aria-disabled")

    await user.click(headerButton!)
    expect(screen.queryByRole("dialog", { name: "Composeur" })).toBeNull()
    await user.click(screen.getByRole("menuitem", { name: "Poster" }))
    expect(await screen.findByRole("dialog", { name: "Composeur" })).toBeInTheDocument()
    expect(mocks.composer).toHaveBeenCalledWith(
      expect.objectContaining({ open: true, memberCountry: "FR", draftKey: "diaspora-ga:brouillon:persons_awa" }),
    )
  })

  it("un écran ouvre le même composeur par useComposer", async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getByRole("button", { name: "Quoi de neuf ?" }))
    expect(screen.getByRole("dialog", { name: "Composeur" })).toBeInTheDocument()
  })

  it("fermée pour un compte en attente : focalisable, raison annoncée, explication et chemins sans composeur", async () => {
    const user = userEvent.setup()
    renderShell({ membership: { ...MEMBER, status: "en_attente", canPublish: false } })
    const reason = "Publication possible après un parrainage ou une vérification"
    const buttons = screen.getAllByRole("button", { name: "Publier" })
    expect(buttons).toHaveLength(1)
    for (const button of buttons) {
      expect(button).toHaveAttribute("aria-disabled", "true")
      expect(button).not.toBeDisabled()
      expect(button).toHaveAccessibleDescription(reason)
    }
    expect(screen.getAllByText(reason)).toHaveLength(1)

    const headerButton = buttons[0]!
    await user.click(headerButton)
    const explanation = await screen.findByRole("dialog", { name: reason })
    expect(explanation).toHaveTextContent("Pour publier, demandez un parrainage à un membre vérifié")
    expect(within(explanation).getByRole("link", { name: "Obtenir un parrainage" })).toHaveAttribute("href", "/parametres#parrainage")
    expect(within(explanation).getByRole("link", { name: "Vérifier mon inscription consulaire" })).toHaveAttribute("href", "/verification")
    expect(screen.queryByRole("dialog", { name: "Composeur" })).toBeNull()
    expect(mocks.composer).not.toHaveBeenCalled()

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog", { name: reason })).toBeNull()
    expect(headerButton).toHaveFocus()

    // Suivre un chemin referme l'explication.
    await user.click(headerButton)
    await user.click(within(await screen.findByRole("dialog", { name: reason })).getByRole("link", { name: "Obtenir un parrainage" }))
    expect(screen.queryByRole("dialog", { name: reason })).toBeNull()
  })

  it("fermée pendant une suspension : la raison et le chemin des recours", async () => {
    const user = userEvent.setup()
    renderShell({ membership: { ...MEMBER, status: "suspendue", canPublish: false } })
    const [railButton] = screen.getAllByRole("button", { name: "Publier" })
    expect(railButton).toHaveAccessibleDescription("Publication indisponible pendant la suspension du compte")

    await user.click(railButton!)
    const explanation = await screen.findByRole("dialog", { name: "Votre compte est suspendu." })
    expect(explanation).toHaveTextContent("Vous pourrez publier de nouveau à la fin de la suspension.")
    // Le chemin des recours : l'onglet « Décisions et signalements » de « Mes données » (lot 2b).
    expect(within(explanation).getByRole("link", { name: "Mes données" })).toHaveAttribute("href", "/parametres#mes-decisions")
    await user.click(within(explanation).getByRole("button", { name: "Fermer l'explication" }))
    expect(screen.queryByRole("dialog", { name: "Votre compte est suspendu." })).toBeNull()
  })
})

describe("coque — le contexte pays", () => {
  it("garde le pays de résidence visible et le relie à Communautés", () => {
    renderShell()
    const homeLinks = screen.getAllByRole("link", { name: /^Mon pays/ })
    expect(homeLinks.length).toBeGreaterThan(0)
    for (const link of homeLinks) {
      expect(link).toHaveAttribute("href", "/communautes")
      expect(link).toHaveTextContent("France")
    }
  })

  it("annonce la zone consultée sur le hub d'un autre pays, sans toucher à la résidence", () => {
    renderShell({ pathname: "/pays/ca" })
    const note = screen.getByRole("note")
    expect(note).toHaveTextContent("Zone consultée : Canada")
    expect(note).toHaveTextContent("Votre pays de résidence ne change pas : France.")
    expect(within(note).getByRole("link", { name: "Revenir à mon pays" })).toHaveAttribute("href", "/communautes")
  })

  it.each(["/pays/fr", "/pays/zz", "/pays/xx", "/communautes", "/fil"])("sur %s, aucune zone consultée n'est annoncée", (pathname) => {
    renderShell({ pathname })
    expect(screen.queryByRole("note")).toBeNull()
  })

  it("dit la zone consultée en anglais", () => {
    renderShell({ pathname: "/pays/be", locale: "en" })
    expect(screen.getByRole("note")).toHaveTextContent("Area you're viewing: Belgium")
    expect(screen.getByRole("link", { name: "Back to my country" })).toHaveAttribute("href", "/communautes")
  })

  /** Les deux liens « Mon pays » : au rail du bureau et dans l'en-tête du téléphone. */
  function homeCountryLinks() {
    const links = screen.getAllByRole("link", { name: /^Mon pays/ })
    expect(links).toHaveLength(2)
    return links
  }

  it.each(["/communautes", "/pays/fr", "/pays/ca"])(
    "sur %s, sans « Communautés » dans la barre, « Mon pays » est l'entrée courante (CH-816)",
    (pathname) => {
      // Modules tous fermés : depuis N-01, les pages seules offrent déjà « Communautés ».
      renderShell({ pathname, icom: true, features: [] })
      const { rail, bar } = mainNavigations()
      expect(currentLinks(rail)).toEqual([])
      expect(currentLinks(bar)).toEqual([])
      for (const link of homeCountryLinks()) expect(link).toHaveAttribute("aria-current", "page")
    },
  )

  it.each([[["pages"]], [["pages", "groupsAndEvents"]]] as const)("avec « Communautés » dans la barre (modules %j), c'est elle l'entrée courante du hub, pas « Mon pays »", (features) => {
    renderShell({ pathname: "/pays/fr", icom: true, features })
    expect(currentLinks(mainNavigations().bar)).toEqual(["Communautés"])
    for (const link of homeCountryLinks()) expect(link).not.toHaveAttribute("aria-current")
  })

  it("hors des adresses de Communautés, « Mon pays » n'est jamais courant", () => {
    renderShell({ pathname: "/fil", icom: true, features: ["pages"] })
    const homeLink = screen.getByRole("link", { name: /^Mon pays/ })
    expect(homeLink).not.toHaveAttribute("aria-current")
    expect(homeLink).not.toHaveTextContent("Lyon")
    expect(homeLink.closest("[data-desktop-rail]")).not.toBeNull()
  })
})

describe("coque — « Créer », le menu de création (modèle du réseau de l'administration)", () => {
  it("au bureau, sous « Publier » : un live et une actu quand iCom est ouvert, puis les deux inscriptions, chacune dite en une ligne", async () => {
    const user = userEvent.setup()
    renderShell({ icom: true })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem")
    // N-03 : « Poster », puis exactement les formats du menu partagé, dans son ordre (D-09 : l'actu y est enfin).
    expect(items.map((item) => item.textContent)).toEqual(["Poster", "Live", "Actu", "+ Association", "+ Entreprise"])
    expect(items.map((item) => item.getAttribute("href"))).toEqual([null, null, routes.newStory(), routes.newPage("association"), routes.newPage("company")])
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("menu")).toBeNull()
  })

  it("sans iCom (démonstration), seulement les inscriptions", async () => {
    const user = userEvent.setup()
    renderShell()
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem")
    expect(items.map((item) => item.getAttribute("href"))).toEqual([null, routes.newPage("association"), routes.newPage("company")])
  })

  it("au téléphone, la feuille du compte porte « Créer » ; suspendu, aucun format", async () => {
    mocks.desktop = false
    const user = userEvent.setup()
    renderShell({ network: true })
    await user.click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    expect(within(sheet).queryByRole("navigation", { name: "Créer" })).toBeNull()
    cleanup()
    renderShell({ membership: { ...MEMBER, status: "suspendue", canPublish: false } })
    expect(screen.queryByRole("button", { name: "Créer" })).toBeNull()
  })
})

describe("coque — « Créer → Un live » (CH-817), derrière l'interrupteur du direct", () => {
  it("ouvert par le code (la position du dépôt), au bureau : le premier geste du menu, sans adresse, qui demande au moteur la création d'un live", async () => {
    const user = userEvent.setup()
    renderShell({ icom: true, features: ["pages"] })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem")
    expect(items.map((item) => item.getAttribute("href"))).toEqual([null, null, routes.newStory(), routes.newPage("association"), routes.newPage("company")])
    expect(items[1]).toHaveTextContent("Live")
    await user.click(items[1]!)
    expect(mocks.launch).toHaveBeenCalledExactlyOnceWith({ userIds: [], quickSetup: true })
    expect(screen.queryByRole("menu")).toBeNull()
  })

  it("ouvert, au téléphone : un bouton de la feuille du compte, qui la referme et demande la création", async () => {
    mocks.desktop = false
    const user = userEvent.setup()
    renderShell({ icom: true, features: ["pages"] })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[1]!)
    await user.click(await screen.findByRole("menuitem", { name: "Live" }))
    expect(mocks.launch).toHaveBeenCalledExactlyOnceWith({ userIds: [], quickSetup: true })
    expect(screen.queryByRole("dialog", { name: "Mon compte" })).toBeNull()
  })

  it("ouvert, sans iCom (démonstration, membre qui n'écrit pas) : aucun live, l'hôte du direct n'étant pas monté", async () => {
    const user = userEvent.setup()
    renderShell({ features: ["pages"] })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    expect(within(await screen.findByRole("menu")).getAllByRole("menuitem").map((item) => item.getAttribute("href"))).toEqual([null, routes.newPage("association"), routes.newPage("company")])
  })

  it("refermé par le code : aucun live, au bureau comme au téléphone", async () => {
    mocks.liveClosed = true
    const user = userEvent.setup()
    renderShell({ icom: true, features: ["pages"] })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    expect(within(await screen.findByRole("menu")).queryByRole("menuitem", { name: /^Live$/ })).toBeNull()
    await user.keyboard("{Escape}")
    await user.click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    expect(within(sheet).queryByRole("button", { name: "Un live" })).toBeNull()
    expect(mocks.launch).not.toHaveBeenCalled()
  })
})

describe("coque — le live offert aux écrans et au composeur (26/11/2026), par la même règle que « Créer »", () => {
  /** Les propriétés du composeur principal (pas celui d'un partage) au dernier rendu. */
  const lastComposerProps = () => {
    const calls = mocks.composer.mock.calls.map(([props]) => props as { share?: unknown; onGoLive?: () => void })
    return calls.filter((props) => props.share === undefined).at(-1)
  }

  it("ouvert, iCom ouvert : les écrans reçoivent le geste (`useComposer().goLive`) et le composeur aussi (`onGoLive`) ; chacun demande la création d'un live", async () => {
    const user = userEvent.setup()
    renderShell({ icom: true, features: ["pages"] })
    await user.click(screen.getByRole("button", { name: "Live" }))
    expect(mocks.launch).toHaveBeenCalledExactlyOnceWith({ userIds: [], quickSetup: true })
    expect(lastComposerProps()).not.toHaveProperty("onGoLive")
    // Le composeur d'un partage n'offre jamais le live.
    expect(mocks.composer.mock.calls.map(([props]) => props as { share?: unknown; onGoLive?: unknown }).filter((props) => props.share !== undefined).every((props) => props.onGoLive === undefined)).toBe(true)
  })

  it.each([
    ["démonstration ou iCom fermé", { icom: false }, false],
    ["direct refermé par le code", { icom: true }, true],
  ] as const)("%s : aucun live, ni pour les écrans ni dans le composeur", (_name, options, closed) => {
    mocks.liveClosed = closed
    renderShell({ ...options, features: ["pages"] })
    expect(screen.queryByRole("button", { name: "Live" })).toBeNull()
    expect(lastComposerProps()).toBeDefined()
    expect(lastComposerProps()).not.toHaveProperty("onGoLive")
  })
})

describe("coque — le rail du bureau, une carte détachée (26/11/2026)", () => {
  it("une carte collante dans une gouttière : surface des cartes, arrondie, la carte du compte en bas, dedans", () => {
    renderShell({ icom: true })
    const gutter = document.querySelector<HTMLElement>("[data-desktop-rail]")!
    expect(gutter).toHaveClass("sticky", "top-0", "h-dvh", "py-3.5", "pl-3.5", "hidden", "min-[960px]:block")
    const card = gutter.firstElementChild as HTMLElement
    expect(card.tagName).toBe("ASIDE")
    expect(card).toHaveClass("h-full", "rounded-xl", "bg-card", "text-card-foreground", "shadow-card")
    // Plus de filet collé au contenu : la carte se détache par sa surface.
    expect(card).not.toHaveClass("border-r")
    const { rail } = mainNavigations()
    expect(card).toContainElement(rail)
    // La carte du compte ferme la carte du rail, à l'intérieur, sur un creux du fond (pas une carte sur une carte).
    const account = within(card).getByRole("button", { name: t("nav.account.open", { name: MEMBER.displayName }) })
    expect(account).toHaveClass("mt-auto", "bg-background")
    expect(account).not.toHaveClass("shadow-card")
  })
})

describe("coque — une page large (`layout=\"wide\"`) : la page d'un live", () => {
  function wideTree() {
    mocks.pathname = routes.conference("sessions_1")
    mocks.icom = NETWORK
    mocks.network = NETWORK
    return (
      <I18nProvider locale="fr">
        <DataSourceProvider source={createDemoDataSource(new DemoStore(null, () => NOW, 0))}>
          <RoutingProvider routes={featureRoutes} Link={Link}>
            <AppShell membership={MEMBER} layout="wide">
              <p>Scène du live</p>
            </AppShell>
          </RoutingProvider>
        </DataSourceProvider>
      </I18nProvider>
    )
  }

  it("le document défile comme un flux, le contenu prend la colonne du rail droit, le rail droit reste monté mais caché, la navigation reste", () => {
    render(wideTree())
    const root = document.querySelector<HTMLElement>("[data-layout]")!
    expect(root).toHaveAttribute("data-layout", "wide")
    expect(root).not.toHaveClass("tall:h-dvh")
    const main = document.getElementById("contenu")!
    expect(main).toHaveClass("min-[960px]:pb-10")
    const column = main.firstElementChild as HTMLElement
    expect(column).toHaveClass("xl:col-span-2")
    expect(column).not.toHaveClass("max-w-[792px]", "tall:min-h-0")
    const aside = main.querySelector("aside")!
    expect(within(aside).getByRole("region", { name: "Carte iCom" })).toBeInTheDocument()
    expect(aside).toHaveClass("hidden")
    expect(aside).not.toHaveClass("xl:flex")
    // Le rail du bureau et la barre basse du téléphone entourent la page.
    expect(mainNavigations().rail).toBeInTheDocument()
    expect(screen.getByText("Scène du live")).toBeInTheDocument()
  })

  it("aucune entrée n'est courante sur la page d'un live — ni Explorer, ni Fil —, au rail, à la barre ni dans le menu du compte", async () => {
    // Constaté en ligne à 1 440 px avant le correctif : « Membres » (aujourd’hui « Explorer ») marqué courant sur `/direct/<id>`.
    // Comme antsia.ga (ni rail ni barre sur un direct) et administration.ga (aucun onglet sur sa page de conférence).
    render(wideTree())
    const { rail, bar } = mainNavigations()
    expect(within(rail).getByRole("link", { name: "Explorer" })).not.toHaveAttribute("aria-current")
    expect(within(rail).getByRole("link", { name: "Fil" })).not.toHaveAttribute("aria-current")
    expect(currentLinks(rail)).toEqual([])
    expect(currentLinks(bar)).toEqual([])
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(0)
    await userEvent.setup().click(accountTrigger("dialog"))
    const sheet = await screen.findByRole("dialog", { name: "Mon compte" })
    expect(currentLinks(sheet)).toEqual([])
  })
})

describe("réseau simple (ADR-0041 du moteur) : la coque ne monte que les modules ouverts", () => {
  const MODULE_HREFS = [routes.services(), routes.myServiceRequests(), routes.myActivity(), routes.myAssociations(), routes.myApplications(), routes.myMentoring()]

  it("tout fermé : la barre est Fil, Explorer, Messages ; le menu du compte garde le socle", async () => {
    renderShell({ icom: true, network: true, responsible: true, features: [], holdings: HOLDS_ALL, space: true })
    const { bar } = mainNavigations()
    expect(within(bar).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([routes.feed(), routes.explore(), routes.messages()])
    // C-01 : les entrées personnelles sont les cartes de « Mon espace ».
    const hrefs = spaceCards().map(([, href]) => href)
    for (const href of MODULE_HREFS) expect(hrefs, href).not.toContain(href)
    for (const href of [routes.relations(), routes.bookmarks(), routes.sponsor(), routes.moderationDesk()]) expect(hrefs, href).toContain(href)
  })

  // Fiche de lancement, § 4, amendée par N-01 (décision D-1 du 29/11/2026) : quatre entrées au jour J
  // (les pages ouvertes offrent « Communautés », le hub du pays), cinq dès les services.
  it.each([
    [[], ["Fil", "Explorer", "Messages"]],
    [["pages"], ["Fil", "Explorer", "Communautés", "Messages"]],
    [["pages", "pilotMetrics"], ["Fil", "Explorer", "Communautés", "Messages"]],
    [["pages", "services"], ["Fil", "Explorer", "Services", "Communautés", "Messages"]],
    [["mutualAid"], ["Fil", "Explorer", "Communautés", "Messages"]],
    [["pages", "services", "groupsAndEvents"], ["Fil", "Explorer", "Services", "Communautés", "Messages"]],
    [["pages", "jobs"], ["Fil", "Explorer", "Communautés", "Messages"]],
  ] as const)("modules ouverts %j : la barre est %j, au rail comme au téléphone", (features, labels) => {
    renderShell({ icom: true, features })
    const { rail, bar } = mainNavigations()
    expect(linksOf(rail).map(([label]) => label)).toEqual(labels)
    expect(linksOf(bar).map(([label]) => label)).toEqual(labels)
    // Aucun nombre de colonnes écrit : de trois à cinq onglets se partagent la largeur, sans trou.
    const items = within(bar).getAllByRole("listitem")
    expect(items).toHaveLength(labels.length)
    for (const item of items) expect(item).toHaveClass("flex-auto")
    expect(bar.querySelector('[class*="grid-cols"]')).toBeNull()
  })

  it("tout fermé : « Créer » n'offre plus l'inscription d'une organisation (le live et l'actu restent, ils ne sont pas des modules)", async () => {
    const user = userEvent.setup()
    renderShell({ icom: true, features: [] })
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    const items = within(await screen.findByRole("menu")).getAllByRole("menuitem")
    expect(items.map((item) => item.getAttribute("href"))).toEqual([null, null, routes.newStory()])
    expect(items[1]).toHaveTextContent("Live")
  })

  it("un module ouvert retrouve ses entrées, les autres restent fermés", async () => {
    renderShell({ icom: true, network: true, features: ["pages", "services"], holdings: HOLDS_ALL, space: true })
    const { bar } = mainNavigations()
    expect(within(bar).getAllByRole("link").map((link) => link.getAttribute("href"))).toContain(routes.services())
    const hrefs = spaceCards().map(([, href]) => href)
    expect(hrefs).toEqual(expect.arrayContaining([routes.myServiceRequests(), routes.myActivity(), routes.myAssociations()]))
    expect(hrefs).not.toContain(routes.myApplications())
    expect(hrefs).not.toContain(routes.myMentoring())
  })

  it("l'adresse d'un module fermé dit « pas encore ouverte » dans la coque, avec le fil et l'aide (D-9)", () => {
    renderShell({ pathname: routes.jobs(), features: [] })
    expect(screen.getByRole("heading", { level: 1, name: t("featureClosed.title") })).toBeTruthy()
    expect(screen.queryByRole("heading", { level: 1, name: t("notFound.title") })).toBeNull()
    expect(screen.queryByRole("button", { name: "Quoi de neuf ?" })).toBeNull()
    expect(screen.getByRole("link", { name: t("appError.backToFeed") }).getAttribute("href")).toBe(routes.feed())
    expect(screen.getAllByRole("link", { name: t("nav.help") }).map((link) => link.getAttribute("href"))).toContain(routes.help())
    cleanup()
    renderShell({ pathname: routes.jobs(), features: ["pages", "jobs"] })
    expect(screen.queryByRole("heading", { level: 1, name: t("featureClosed.title") })).toBeNull()
    expect(screen.getByRole("button", { name: "Quoi de neuf ?" })).toBeTruthy()
  })

  it("le socle reste servi ; pendant la lecture des modules, l'adresse d'un module attend sans rien affirmer", () => {
    renderShell({ pathname: routes.feed(), features: [] })
    expect(screen.getByRole("button", { name: "Quoi de neuf ?" })).toBeTruthy()
    cleanup()
    renderShell({ pathname: routes.mentoring(), features: "loading" })
    expect(screen.queryByRole("heading", { level: 1, name: t("featureClosed.title") })).toBeNull()
    expect(screen.queryByRole("button", { name: "Quoi de neuf ?" })).toBeNull()
  })
})

describe("coque — elle rend exactement le menu partagé, celui que montre l'aperçu d'admin.diaspora.ga (CH-815 A5)", () => {
  // Deux situations : un membre qui écrit, sans contenu ni rôle ; un responsable qui gère une page et adhère à une association.
  const SITUATIONS = [
    { name: "un membre qui écrit", icom: true, network: true, responsible: false, holdings: HOLDS_NOTHING, holds: false },
    { name: "un responsable qui gère une page et adhère", icom: true, network: true, responsible: true, holdings: HOLDS_ALL, holds: true },
  ] as const
  const FEATURE_SETS: readonly (readonly NetworkFeature[])[] = [[], ["pages"], NETWORK_FEATURES]
  // Le direct ouvert (la position du dépôt depuis le 26/11/2026) partout ; refermé par le code (CH-817) avec tous les modules.
  const CASES = [
    ...FEATURE_SETS.flatMap((features) => SITUATIONS.map((situation) => [features, situation.name, situation, true] as const)),
    ...SITUATIONS.map((situation) => [NETWORK_FEATURES, `${situation.name}, direct refermé`, situation, false] as const),
  ]

  const entryLink = (entry: MemberMenuEntry) => [t(entry.labelKey), memberMenuHref(entry, MEMBER.handle)]
  it.each(CASES)("modules %j, %s : rail, barre du téléphone, menu du compte et « Créer », au bureau comme au téléphone", async (features, _name, situation, liveOpen) => {
    mocks.liveClosed = !liveOpen
    const user = userEvent.setup()
    renderShell({ icom: situation.icom, network: situation.network, responsible: situation.responsible, holdings: situation.holdings, features })
    const expected = memberMenu({
      openFeatures: features,
      icom: situation.icom,
      engineNetwork: situation.network,
      canPublish: MEMBER.canPublish,
      status: MEMBER.status,
      holdsPageRole: situation.holds,
      holdsAssociation: situation.holds,
      moderator: situation.responsible,
    })

    // La barre : le rail du bureau et la barre basse du téléphone.
    const { rail, bar } = mainNavigations()
    expect(linksOf(rail)).toEqual(expected.rail.map(entryLink))
    expect(linksOf(bar)).toEqual(expected.phoneBar.map(entryLink))

    // « Créer », au bureau.
    await user.click(screen.getAllByRole("button", { name: "Créer" })[0]!)
    const create = within(await screen.findByRole("menu")).getAllByRole("menuitem")
    // « Poster », puis EXACTEMENT les formats du menu partagé, dans son ordre (N-03, D-09).
    expect(create.map((item) => item.getAttribute("href"))).toEqual([null, ...expected.create.map((entry) => memberCreateHref(entry))])
    await user.keyboard("{Escape}")

    // Le menu du compte, au bureau : profil, réglages, « Mon espace », mes données ; puis les
    // informations, dans l'index de la page flottante qu'ouvre leur entrée unique.
    const accountMenu = await openAccountMenu()
    const account = menuItemsOf(accountMenu).filter(([, href]) => href !== null)
    expect(account).toEqual(expected.account.map(entryLink))
    await user.click(within(accountMenu).getByRole("menuitem", { name: "Informations" }))
    let information = await screen.findByRole("dialog", { name: "Informations" })
    expect(linksOf(within(information).getByRole("navigation", { name: "Informations" }))).toEqual(expected.information.map(entryLink))
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    // La feuille du compte, au téléphone : les mêmes entrées, « Créer », puis la même page flottante.
    await user.click(accountTrigger("dialog"))
    const sheet = within(await screen.findByRole("dialog", { name: "Mon compte" }))
    expect(linksOf(sheet.getByRole("navigation", { name: "Mon compte" }))).toEqual(expected.account.map(entryLink))
    expect(sheet.queryByRole("navigation", { name: "Créer" })).toBeNull()
    expect(expected.create.some((entry) => entry.id === "live")).toBe(liveOpen)
    await user.click(sheet.getByRole("button", { name: "Informations" }))
    information = await screen.findByRole("dialog", { name: "Informations" })
    expect(linksOf(within(information).getByRole("navigation", { name: "Informations" }))).toEqual(expected.information.map(entryLink))
  })
})

describe("coque — une vue (« une page = une vue », lot 2a) : `layout=\"view\"`", () => {
  /** Un écran qui ouvre la page flottante « Informations » par la coque, comme la ligne des réglages. */
  function InformationProbe() {
    const reader = useInformationReader()
    return (
      <button type="button" aria-haspopup={reader.available ? "dialog" : undefined} onClick={(event) => reader.open(event.currentTarget)}>
        Lire les informations
      </button>
    )
  }

  /** La coque sur `/parametres`, en vue ou en flux, autour d'un écran donné. */
  function viewTree(options: { readonly view: boolean; readonly icom?: boolean; readonly children?: ReactNode }) {
    mocks.pathname = "/parametres"
    mocks.icom = options.icom ? NETWORK : null
    mocks.network = options.icom ? NETWORK : null
    const source = createDemoDataSource(new DemoStore(null, () => NOW, 0))
    const child = options.children ?? <ComposerProbe />
    return (
      <I18nProvider locale="fr">
        <DataSourceProvider source={source}>
          <RoutingProvider routes={featureRoutes} Link={Link}>
            {options.view ? (
              <AppShell membership={MEMBER} layout="view">
                {child}
              </AppShell>
            ) : (
              <AppShell membership={MEMBER}>{child}</AppShell>
            )}
          </RoutingProvider>
        </DataSourceProvider>
      </I18nProvider>
    )
  }

  const shellRoot = () => document.querySelector<HTMLElement>("[data-layout]")!
  const main = () => document.getElementById("contenu")!
  const contentColumn = () => main().firstElementChild as HTMLElement

  // Le type refuse un rail droit à une vue : sa colonne revient au contenu. (Vérifié par le typage, jamais exécuté.)
  function refusesRail() {
    // @ts-expect-error — une vue ne porte pas de rail droit.
    return <AppShell membership={MEMBER} layout="view" rail={<p />}>{null}</AppShell>
  }
  void refusesRail

  it("la racine dit sa nature : `data-layout=\"view\"` en vue, `stream` sans rien demander", () => {
    render(viewTree({ view: true }))
    expect(shellRoot()).toHaveAttribute("data-layout", "view")
    cleanup()
    render(viewTree({ view: false }))
    expect(shellRoot()).toHaveAttribute("data-layout", "stream")
  })

  it("l'invite de première visite (accueil en un écran) : dans une page de flux, jamais dans une vue, qui garde sa hauteur", () => {
    render(viewTree({ view: false }))
    const prompt = screen.getByRole("region", { name: t("firstChoices.title") })
    // En tête du contenu, avant l'écran.
    expect(contentColumn()).toContainElement(prompt)
    cleanup()
    render(viewTree({ view: true }))
    expect(screen.queryByRole("region", { name: t("firstChoices.title") })).not.toBeInTheDocument()
  })

  it("en vue, le cadre tient l'écran sous `tall:` seulement, sans jamais masquer un débordement", () => {
    render(viewTree({ view: true }))
    expect(shellRoot()).toHaveClass("min-h-dvh", "tall:flex", "tall:h-dvh", "tall:min-h-0", "tall:flex-col")
    expect(main()).toHaveClass("tall:min-h-0", "tall:flex-1", "tall:grid-rows-[minmax(0,1fr)]", "min-[960px]:pb-6")
    expect(main()).not.toHaveClass("min-[960px]:pb-10")
    // Le contenu prend la colonne du rail droit, au même bord gauche que le fil.
    expect(contentColumn()).toHaveClass("tall:min-h-0", "xl:col-span-2")
    expect(contentColumn()).not.toHaveClass("max-w-[792px]")
    // Le cadre, de la racine à la colonne du contenu : aucun débordement masqué (il doit rester visible au relevé).
    const container = shellRoot().firstElementChild as HTMLElement
    const column = main().parentElement as HTMLElement
    for (const node of [shellRoot(), container, column, main(), contentColumn()]) expect(node).not.toHaveClass("overflow-hidden")
    expect(container).toHaveClass("tall:min-h-0", "tall:flex-1")
    expect(column).toHaveClass("flex", "flex-col", "tall:min-h-0")
  })

  it("une page de flux garde son cadre : le document défile, la colonne du fil est bornée", () => {
    render(viewTree({ view: false }))
    expect(shellRoot()).not.toHaveClass("tall:h-dvh")
    expect(main()).toHaveClass("min-[960px]:pb-10")
    expect(main()).not.toHaveClass("tall:flex-1")
    expect(contentColumn()).toHaveClass("max-w-[792px]")
    expect(contentColumn()).not.toHaveClass("xl:col-span-2")
  })

  it("en vue, le rail droit reste monté sans `xl:flex` : la carte iCom s'y ouvre détachée, comme entre 960 et 1 279 px", () => {
    render(viewTree({ view: true, icom: true }))
    const aside = main().querySelector("aside")!
    expect(within(aside).getByRole("region", { name: "Carte iCom" })).toBeInTheDocument()
    expect(aside).toHaveClass("hidden")
    expect(aside).not.toHaveClass("xl:flex")
    cleanup()
    render(viewTree({ view: false, icom: true }))
    expect(main().querySelector("aside")).toHaveClass("hidden", "xl:flex")
  })

  it("un écran ouvre la page flottante « Informations » par la coque ; à la fermeture, le focus lui revient", async () => {
    const user = userEvent.setup()
    render(viewTree({ view: true, children: <InformationProbe /> }))
    const trigger = screen.getByRole("button", { name: "Lire les informations" })
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog")
    await user.click(trigger)
    const sheet = await screen.findByRole("dialog", { name: "Informations" })
    await waitFor(() => expect(within(sheet).getByRole("heading", { level: 2, name: "Informations" })).toHaveFocus())
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog", { name: "Informations" })).toBeNull()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("hors de la coque, la page flottante n'est pas offerte", async () => {
    const user = userEvent.setup()
    render(
      <I18nProvider locale="fr">
        <InformationProbe />
      </I18nProvider>,
    )
    const trigger = screen.getByRole("button", { name: "Lire les informations" })
    expect(trigger).not.toHaveAttribute("aria-haspopup")
    await user.click(trigger)
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})

/**
 * Messages dans la coque (vague 1 bis, 30/11/2026) : Messages est une VUE de la coque. Au téléphone,
 * une conversation ou un composeur est immersif (`immersiveOnPhone`) : l'en-tête, la barre basse et
 * sa réserve se masquent EN CSS sous 960 px, sans changer d'arbre ; au bureau, rien ne change.
 */
describe("coque — Messages en vue, immersif au téléphone (`immersiveOnPhone`)", () => {
  function messagesTree(options: { readonly pathname: string; readonly immersive: boolean }) {
    mocks.pathname = options.pathname
    mocks.icom = NETWORK
    mocks.network = NETWORK
    const source = createDemoDataSource(new DemoStore(null, () => NOW, 0))
    return (
      <I18nProvider locale="fr">
        <DataSourceProvider source={source}>
          <RoutingProvider routes={featureRoutes} Link={Link}>
            <AppShell membership={MEMBER} layout="view" immersiveOnPhone={options.immersive}>
              <ComposerProbe />
            </AppShell>
          </RoutingProvider>
        </DataSourceProvider>
      </I18nProvider>
    )
  }

  const PHONE_HIDDEN = "max-[959px]:hidden"
  const phoneHeader = () => document.querySelector<HTMLElement>("header.sticky")!
  const phoneBar = () => mainNavigations().bar
  const main = () => document.getElementById("contenu")!

  it.each(["/messages", "/messages/chat/c-1", "/messages/nouveau"])("sur %s, « Messages » est la seule entrée courante, au rail comme dans la barre", (pathname) => {
    render(messagesTree({ pathname, immersive: pathname !== "/messages" }))
    const { rail, bar } = mainNavigations()
    expect(currentLinks(rail)).toEqual(["Messages"])
    expect(currentLinks(bar)).toEqual(["Messages"])
  })

  it("une conversation : l'en-tête, la barre et la réserve basse se masquent au téléphone, dans le même arbre", () => {
    render(messagesTree({ pathname: "/messages/chat/c-1", immersive: true }))
    expect(phoneHeader()).toHaveClass(PHONE_HIDDEN, "min-[960px]:hidden")
    expect(phoneBar()).toHaveClass(PHONE_HIDDEN, "min-[960px]:hidden")
    expect(main()).toHaveClass("max-[959px]:px-0", "max-[959px]:pt-0", "max-[959px]:pb-[env(safe-area-inset-bottom)]")
    // Au bureau, la vue garde son cadre : rien d'autre ne change.
    expect(main()).toHaveClass("min-[960px]:pb-6", "tall:flex-1")
    expect(document.querySelector("[data-layout]")).toHaveAttribute("data-layout", "view")
  })

  it("la liste n'est pas immersive : la coque du téléphone reste visible", () => {
    render(messagesTree({ pathname: "/messages", immersive: false }))
    expect(phoneHeader()).not.toHaveClass(PHONE_HIDDEN)
    expect(phoneBar()).not.toHaveClass(PHONE_HIDDEN)
    expect(main()).not.toHaveClass("max-[959px]:pt-0")
    expect(main()).toHaveClass("pb-[calc(var(--esp-reseau-tabbar-inset)+env(safe-area-inset-bottom)+1rem)]")
  })

  it("la barre basse porte le repère que mesurent les surfaces flottantes du moteur (`data-mobile-nav`)", () => {
    render(messagesTree({ pathname: "/messages", immersive: false }))
    expect(phoneBar()).toHaveAttribute("data-mobile-nav", "")
    // Le rail du bureau n'est pas un obstacle bas : un seul repère dans la page.
    expect(document.querySelectorAll("[data-mobile-nav]")).toHaveLength(1)
  })

  it("en flux comme en page large, l'option n'existe pas (vérifié par le typage, jamais exécuté)", () => {
    function refusesImmersiveStream() {
      // @ts-expect-error — seule une vue peut être immersive au téléphone.
      return <AppShell membership={MEMBER} immersiveOnPhone>{null}</AppShell>
    }
    function refusesImmersiveWide() {
      // @ts-expect-error — seule une vue peut être immersive au téléphone.
      return <AppShell membership={MEMBER} layout="wide" immersiveOnPhone>{null}</AppShell>
    }
    expect([refusesImmersiveStream, refusesImmersiveWide]).toHaveLength(2)
  })
})
