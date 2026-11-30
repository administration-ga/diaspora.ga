"use client"

// Le magasin seul (module pur) : la coque ne charge ni la couche d'appel ni le direct du moteur.
import { requestConferenceLaunch } from "@antsia/social-features/features/iappel/conference-launch-store"
import { MessagerieDock } from "@antsia/social-features/messagerie"
import { MESSAGES_UNREAD_CAP } from "@antsia/social-features/shell/reseau-menu-destinations"
import { useIsReseauMobile } from "@antsia/ui/overlay"
import { parseResidenceCountry, type AssociationMembershipStatus, type CountryCode, type MembershipStatus } from "@diaspora-ga/domain"
import {
  Avatar,
  Button,
  CountryTag,
  NotificationBell,
  Skeleton,
  PostComposerSheet,
  PostShareProvider,
  Sheet,
  SheetContent,
  SheetTrigger,
  TrustBadges,
  cn,
  countryName,
} from "@diaspora-ga/features"
import {
  useAssociations,
  useFeatureGate,
  useModerationDesk,
  usePageAdmin,
  useSession,
  NETWORK_FEATURES,
  type AssociationListPage,
  type AssociationsCapability,
  type Loadable,
  type MembershipView,
  type ModerationDeskCapability,
  type PageAdminCapability,
  type PostView,
} from "@diaspora-ga/features/data"
import { BrandLogo } from "@diaspora-ga/features/brand/logo"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import {
  MEMBER_DATA_ENTRY,
  MEMBER_MY_SPACE_ENTRY,
  type MemberMenu,
  MEMBER_GATEWAY_GROUP_LABEL_KEY,
  MEMBER_GATEWAY_ICONS,
  MEMBER_INFORMATION_ENTRIES,
  MEMBER_INFORMATION_ICON,
  MEMBER_MENU_ICONS,
  memberMenu,
  type MemberMenuEntry,
  type MemberMenuEntryId,
} from "@diaspora-ga/features/navigation"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  LogOutIcon,
  PenSquareIcon,
  PlusIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"
import NextLink from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { DropdownMenu, Popover } from "radix-ui"
import { createContext, Suspense, useContext, useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react"
import { toast } from "sonner"

import {
  configuredConsulateGateway,
  CONSULATE_LINK_ATTRIBUTES,
  consulateGatewaySeen,
  consulateGatewayState,
  interceptsConsulateClick,
  rememberConsulateGatewaySeen,
  type ConsulateGatewayLinks,
} from "@/lib/consulate-gateway"
import { createFormatOf, type CreateFormat } from "@/lib/create-menu"
import { publicEnv } from "@/lib/env"
import { memberMenuHref } from "@/lib/member-menu"
import { MY_SPACE_DESTINATION, navDestinationOf, PERSONAL_DESTINATIONS, type NavDestination } from "@/lib/nav-destinations"
import { featureOfPath } from "@/lib/network-features"
import { isPlainClick } from "@/lib/plain-click"
import { routes } from "@/lib/routes"

import { CreationActions } from "./creation-actions"
import { ConsulateGatewaySheet } from "./consulate-gateway-sheet"
import { FirstChoicesPrompt } from "./first-choices-prompt"
import { IcomIsland, useEngineNetwork, useIcomNetwork } from "./icom"
import { InformationReaderContext } from "./information-reader"
import { InformationSheet, type InformationTarget } from "./information-sheet"
import { MessagesUnreadReader } from "./messages-unread"
import { NetworkStatusNotice } from "./network-status"
import { useSignOutEverywhere } from "./sign-out-settings"
import { AppDemoChip } from "./site-chrome"
import { Wordmark } from "./wordmark"

interface ComposerControl {
  readonly open: () => void
  readonly formats: readonly CreateFormat[]
  readonly canPublish: boolean
  /**
   * Lancer un live (le même geste que « Créer → Un live ») ; `null` quand le live n'est pas offert
   * à ce membre : interrupteur du direct fermé, démonstration, iCom fermé ou publication fermée.
   */
  readonly goLive: (() => void) | null
}

const ComposerContext = createContext<ComposerControl>({ open: () => {}, formats: [], canPublish: false, goLive: null })

/** Ouvre le composeur de la coque depuis un écran (« Quoi de neuf ? »). */
export function useComposer(): ComposerControl {
  return useContext(ComposerContext)
}

// Le lecteur « Informations » vit dans son module ; la coque le réexporte pour ses écrans.
export { useInformationReader } from "./information-reader"

// ═══════════════════════════════════════════════════════════════
// Arborescence (DG-005, menu léger CH-816) — une barre de cinq entrées au plus, le menu du compte
// ═══════════════════════════════════════════════════════════════

/**
 * Les entrées : celles du menu des membres partagé (`@diaspora-ga/features/navigation`), dont les
 * identifiants sont ceux de la table des destinations (`lib/nav-destinations`), sous lesquelles
 * chaque page de membre se range, puis l'ancre « Mes données » et les textes du site.
 */
type EntryId = MemberMenuEntryId

/** Une entrée de navigation : une adresse de la table des routes, son icône, sa clé de libellé, son état courant. */
interface NavEntry {
  readonly id: EntryId
  readonly href: string
  readonly icon: LucideIcon
  readonly labelKey: string
  /** Le chemin courant relève de cette entrée : `aria-current="page"`. */
  readonly active: boolean
  /** Les non-lus portés par l'entrée (Messages seulement, UX-06) : pastille plafonnée, nombre dans le nom accessible. */
  readonly unread?: number
}

type ShellT = ReturnType<typeof useDiasporaGaT>["t"]

/**
 * Les familles du menu du compte (une page = une vue, lot 1) : le compte (profil, réglages),
 * « Mon espace » (`menu.personal` : entrées personnelles, puis celles des responsables), puis
 * « Mes données ». Leur suite redonne `menu.account`, dans son ordre.
 */
interface AccountGroups {
  readonly own: readonly NavEntry[]
  readonly personal: readonly NavEntry[]
  readonly data: readonly NavEntry[]
}

/**
 * La passerelle « consulat.ga » telle que la coque la monte (CH-863) : un VRAI lien vers l'espace
 * consulat.ga, dans le même onglet, sans ouvreur ni référent. Elle n'existe que si le menu partagé
 * l'offre (le module du réseau `consulateGateway`, fermé par défaut, ouvert dans admin.diaspora.ga)
 * ET que l'adresse de consulat.ga est configurée.
 */
interface ConsulateGateway {
  readonly links: ConsulateGatewayLinks
  readonly icon: LucideIcon
  /** Le libellé du menu du compte : « consulat.ga », ou « Mon espace consulat.ga » pour un inscrit attesté. */
  readonly labelKey: string
  /** Le libellé du lien au pied du rail du bureau. */
  readonly railLabelKey: string
  /** « Autre application, dans cet onglet » : annoncé avec chaque lien de la passerelle. */
  readonly hintKey: string
  /**
   * Un clic sur un de ses liens. La première fois, un clic SIMPLE ouvre la feuille d'information à
   * la place de la navigation (rend `true`, le focus reviendra à `returnFocus`) ; un clic avec une
   * touche de modification, les fois suivantes, ou un inscrit attesté : le lien mène à consulat.ga.
   */
  readonly intercept: (event: MouseEvent<HTMLAnchorElement>, returnFocus: HTMLElement | null) => boolean
}

/**
 * Le nom accessible d'une entrée qui porte des non-lus : « Messages, 3 non lus », « … 99 non lus ou
 * plus » au plafond. La pastille n'est pas le seul signal : le nombre s'entend avec l'entrée. Sans
 * non-lus, le libellé visible reste le nom.
 */
function unreadName(t: ShellT, entry: NavEntry): string | undefined {
  const unread = entry.unread ?? 0
  if (unread <= 0) return undefined
  return unread >= MESSAGES_UNREAD_CAP ? t("nav.messagesUnreadCapped", { count: MESSAGES_UNREAD_CAP }) : t("nav.messagesUnread", { count: unread })
}

/** La pastille : le chiffre plafonné (« 99+ », même plafond que la carte iCom), muet pour les lecteurs d'écran. */
function UnreadBadge(props: { count: number; className?: string }) {
  return (
    <span
      aria-hidden
      data-unread-badge=""
      className={cn("min-w-5 rounded-full bg-primary px-1 text-center text-[11px] font-semibold leading-5 tabular-nums text-primary-foreground", props.className)}
    >
      {props.count >= MESSAGES_UNREAD_CAP ? `${MESSAGES_UNREAD_CAP}+` : props.count}
    </span>
  )
}

/** Le chemin d'une adresse de la table, sans requête ni ancre. */
function pathOf(href: string): string {
  const end = href.search(/[?#]/)
  return end === -1 ? href : href.slice(0, end)
}

/** La rubrique d'une adresse : son premier segment (« /pays/fr » → « /pays »). */
function sectionOf(href: string): string {
  const path = pathOf(href)
  const next = path.indexOf("/", 1)
  return next === -1 ? path : path.slice(0, next)
}

/** Le chemin relève-t-il de la rubrique d'une de ces adresses ? `/services` couvre `/services/…`, jamais `/servicesx`. */
function withinAny(pathname: string, hrefs: readonly string[]): boolean {
  return hrefs.some((href) => {
    const section = sectionOf(href)
    return pathname === section || pathname.startsWith(`${section}/`)
  })
}

/**
 * Une entrée du menu partagé, telle que la coque la monte : son adresse (table des routes), son
 * icône (table partagée), son état courant et, pour Messages, ses non-lus. Une seule entrée relève
 * du chemin courant (UX-05) ; « Mes données » est une ancre des réglages, jamais « courante » ; un
 * texte du site l'est sur sa rubrique.
 */
function navEntryOf(entry: MemberMenuEntry, context: { readonly handle: string; readonly current: NavDestination | null; readonly pathname: string; readonly messagesUnread: number }): NavEntry {
  const href = memberMenuHref(entry, context.handle)
  const information = (MEMBER_INFORMATION_ENTRIES as readonly string[]).includes(entry.id)
  // C-01 : « Mon espace » est courant sur sa page et sur chacune de ses cartes.
  const active = entry.id === MEMBER_DATA_ENTRY
    ? false
    : information
      ? withinAny(context.pathname, [href])
      : entry.id === MEMBER_MY_SPACE_ENTRY
        ? context.current === MY_SPACE_DESTINATION || (PERSONAL_DESTINATIONS as readonly string[]).includes(context.current ?? "")
        : context.current === entry.id
  return {
    id: entry.id,
    href,
    icon: MEMBER_MENU_ICONS[entry.id],
    labelKey: entry.labelKey,
    active,
    ...(entry.id === "messages" ? { unread: context.messagesUnread } : {}),
  }
}

/**
 * Le menu exact d'un membre, par la règle partagée avec l'aperçu d'admin.diaspora.ga (fiche CH-815, § 5) :
 * la barre (Fil, Membres, Services, Communautés, Messages selon les modules et iCom), le menu du compte,
 * les cartes de « Mon espace » (`personal`, C-01) et « Créer ». La coque et la page « Mon espace » le lisent.
 */
export function useMemberMenuOf(membership: MembershipView): MemberMenu {
  const icom = useIcomNetwork()
  const network = useEngineNetwork()
  const features = useFeatureGate()
  const desk = (useModerationDesk() ?? NO_MODERATION_DESK).useDesk(membership.personId)
  const holdsPageRole = useHoldsPageRole()
  const holdsAssociation = useHoldsAssociation()
  return memberMenu({
    openFeatures: NETWORK_FEATURES.filter((key) => features.isOpen(key)),
    icom: icom !== null,
    engineNetwork: network !== null,
    canPublish: membership.canPublish,
    status: membership.status,
    holdsPageRole,
    holdsAssociation,
    moderator: desk.status === "ready" && desk.data !== null,
  })
}

/**
 * Sans capacité servie, aucune entrée réservée : ces lectures constantes (sans hook) remplacent la
 * capacité absente et gardent l'ordre des hooks, la source de données ne changeant pas d'un rendu à l'autre.
 */
const NO_MODERATION_DESK: Pick<ModerationDeskCapability, "useDesk"> = { useDesk: () => ({ status: "ready", data: null }) }

/**
 * Même règle pour les entrées personnelles qui attendent un contenu : sans capacité (module des
 * pages fermé, fournisseur qui ne la sert pas), une lecture constante qui ne prouve rien.
 */
const NOTHING_HELD: Loadable<readonly never[]> = { status: "ready", data: [] }
const NO_ASSOCIATION_ITEMS: Loadable<AssociationListPage<never>> = { status: "ready", data: { items: [], continueCursor: null, isDone: true } }
const NO_PAGE_ADMIN: Pick<PageAdminCapability, "useMyPages" | "useMyTeamPages" | "management"> = { useMyPages: () => NOTHING_HELD }
const NO_ASSOCIATIONS: Pick<AssociationsCapability, "useMyAssociations"> = { useMyAssociations: () => NO_ASSOCIATION_ITEMS }
/** La première fenêtre de « Mes associations », la plus récemment changée : une constante, lue telle quelle à chaque rendu. */
const FIRST_ASSOCIATIONS_WINDOW = { cursor: null } as const

/** Une lecture prête qui montre au moins un élément ; en cours, refusée ou vide : rien n'est affirmé. */
function holdsAny(read: Loadable<readonly unknown[]>): boolean {
  return read.status === "ready" && read.data.length > 0
}

/**
 * « Mes pages » : au moins une page où je tiens un rôle vivant — l'équipe entière, modérateur
 * compris, quand le fournisseur la sert (sinon les pages où je parle), et mes pages en sommeil,
 * qui restent les miennes et ne se lisent plus que là. Tant qu'aucune lecture ne l'a prouvé,
 * l'entrée ne paraît pas (aucun clignement). La source ne change pas pendant la vie de l'arbre
 * (un changement des modules ouverts le remonte) : les appels facultatifs sont stables.
 */
function useHoldsPageRole(): boolean {
  const pageAdmin = usePageAdmin() ?? NO_PAGE_ADMIN
  const team: Loadable<readonly unknown[]> = pageAdmin.useMyTeamPages ? pageAdmin.useMyTeamPages() : pageAdmin.useMyPages()
  const sleeping: Loadable<readonly unknown[]> = pageAdmin.management?.useMySleepingPages?.() ?? NOTHING_HELD
  return holdsAny(team) || holdsAny(sleeping)
}

/** Une adhésion vivante, ou une demande qui attend sa réponse ; un refus, un départ ou une exclusion seuls n'ouvrent rien. */
const ASSOCIATION_HELD: ReadonlySet<AssociationMembershipStatus> = new Set<AssociationMembershipStatus>(["requested", "accepted"])

/** « Mes associations » : au moins une adhésion ou une demande en cours dans la première fenêtre de la liste. */
function useHoldsAssociation(): boolean {
  const mine = (useAssociations() ?? NO_ASSOCIATIONS).useMyAssociations(FIRST_ASSOCIATIONS_WINDOW)
  return mine.status === "ready" && mine.data.items.some((item) => ASSOCIATION_HELD.has(item.status))
}

/**
 * Le pays CONSULTÉ, quand il n'est pas celui de résidence : le hub d'un autre pays
 * (`/pays/<iso>`). Consulter une zone ne réécrit jamais la résidence (plan G1, point 5).
 */
function exploredZone(pathname: string, home: CountryCode): CountryCode | null {
  const base = `${sectionOf(routes.hub(home))}/`
  if (!pathname.startsWith(base)) return null
  const parsed = parseResidenceCountry(pathname.slice(base.length).split("/", 1)[0])
  return parsed.ok && parsed.value !== home ? parsed.value : null
}

interface PublishRefusal {
  /** La raison courte, annoncée avec le bouton (`aria-describedby`). */
  readonly hintKey: string
  readonly titleKey: string
  readonly bodyKey: string
  /** Les chemins qui rouvrent la publication — les adresses de la carte de statut. */
  readonly paths: readonly { readonly href: string; readonly labelKey: string }[]
}

function publishRefusal(status: MembershipStatus): PublishRefusal {
  if (status === "suspendue") {
    return {
      hintKey: "nav.publish.suspendedHint",
      titleKey: "status.suspendedTitle",
      bodyKey: "nav.publish.suspendedBody",
      // La décision qui le suspend et son recours : l'onglet « Décisions et signalements » de « Mes données ».
      paths: [{ href: routes.settingsDecisions(), labelKey: "nav.myData" }],
    }
  }
  return {
    hintKey: "composer.notAllowed",
    titleKey: "composer.notAllowed",
    bodyKey: "status.pendingBody",
    paths: [
      { href: routes.sponsorHelp(), labelKey: "status.sponsorHelp" },
      { href: routes.attestation(), labelKey: "status.verifyConsular" },
    ],
  }
}

// ═══════════════════════════════════════════════════════════════
// La coque
// ═══════════════════════════════════════════════════════════════

/**
 * Une page de flux (`stream`, par défaut : le document défile, rail droit dès 1 280 px), une vue
 * (`view`) : une vue ne porte pas de rail droit, sa colonne revient au contenu ; ou une page large
 * (`wide`) : le document défile comme un flux, mais sans rail droit, le contenu prend sa colonne
 * (la page d'un live : la scène et sa discussion côte à côte).
 */
type AppShellProps = { readonly membership: MembershipView; readonly children: ReactNode } & (
  | { readonly layout?: "stream"; readonly rail?: ReactNode; readonly immersiveOnPhone?: never }
  | { readonly layout: "view"; readonly rail?: never; readonly immersiveOnPhone?: boolean }
  | { readonly layout: "wide"; readonly rail?: never; readonly immersiveOnPhone?: never }
)

/**
 * Coque des pages membres — squelette de l'espace agent (charte §8), arborescence DG-005,
 * menu léger (CH-816, lot P1) :
 *   · bureau (≥ 960 px) : rail gauche (pays, la barre de trois à cinq entrées, Publier,
 *     Créer, carte de l'avatar qui ouvre le menu du compte), colonne du fil
 *     (≤ 792 px), rail droit de 312 px dès 1 280 px ;
 *   · téléphone : en-tête collant (mot-symbole, Publier, cloche, avatar → feuille du
 *     compte), barre basse flottante aux mêmes entrées, composeur en feuille.
 * Les entrées personnelles (Mes relations, Enregistrements, Parrainer ; Mes pages et Mes
 * associations quand j'en ai ; celles d'un module ouvert) et celles des responsables
 * (Modération) vivent dans le menu du compte seulement, plus dans le rail.
 *
 * Publier vit dans l'en-tête au téléphone, pas en bouton flottant : au-dessus de la
 * barre basse se tient la pile des cartes flottantes (démonstration, statut d'adhésion,
 * avis — pleine largeur), qui le masquerait ou qu'il masquerait ; et le futur fil
 * vertical (G6) ne doit rien porter sur le sujet d'une vidéo. L'en-tête collant le
 * garde au même endroit sur chaque écran.
 *
 * Aucune perte d'accès : chaque lien d'avant reste à un geste (barre, Publier, cloche,
 * « Mon pays » pour le hub de son pays) ou à deux (la recherche des membres par Membres ;
 * Profil, Réglages, Relations, Parrainer par le menu du compte). Le menu du compte porte
 * aussi les textes du site (« Informations ») et « Se déconnecter partout » (UX-03).
 * Jamais d'AppShell de l'administration, jamais de chrome du Poste.
 *
 * `layout="view"` (« une page = une vue », lot 2a), demandé par l'écran (la table
 * `lib/route-views.ts` le déclare, un cliquet vérifie qu'ils concordent) : dans une fenêtre d'au
 * moins 600 px de haut (variante `tall`), la coque tient l'écran et le `ViewFrame` de l'écran
 * prend la hauteur qui reste sous les avis ; le document ne défile plus. Le contenu prend la
 * colonne du rail droit, au même bord gauche que le fil ; le rail droit reste monté mais caché,
 * comme entre 960 et 1 279 px (la carte iCom s'ouvre alors détachée). Sous 600 px de haut, la page
 * redevient un document. Jamais d'`overflow-hidden` : un débordement doit rester visible.
 *
 * `immersiveOnPhone` (une vue seulement ; Messages dans la coque, 30/11/2026) : au téléphone
 * (sous 960 px), l'en-tête, la barre basse et sa réserve se masquent EN CSS, sans changer d'arbre
 * — la conversation et les composeurs de Messages prennent l'écran ; au bureau, rien ne change.
 * Même modèle que les pages de membre d'antsia.ga (`member-chrome.tsx`).
 */
export function AppShell(props: AppShellProps) {
  const { t } = useDiasporaGaT()
  const pathname = usePathname() ?? ""
  const [composerOpen, setComposerOpen] = useState(false)
  // Partage cité : la publication citée reste posée pendant la fermeture de la feuille (pas de bascule de titre).
  const [shareTarget, setShareTarget] = useState<PostView | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  // Chaque partage remonte son composeur : formulaire, aperçu et clé d'idempotence repartent de zéro.
  const [shareSession, setShareSession] = useState(0)
  // iCom (PD7) : en mode moteur, pour un membre qui peut écrire ; le dock se monte au bureau seulement
  // (seuil du moteur, 960 px ; inconnu au rendu serveur, donc rien avant le premier passage client).
  const icom = useIcomNetwork()
  const desktop = useIsReseauMobile() === false
  // Les non-lus de Messages, remontés par le lecteur monté sous l'îlot iCom (UX-06) ; rien quand iCom est fermé.
  const [messagesUnread, setMessagesUnread] = useState(0)
  const { membership } = props
  const view = props.layout === "view"
  const wide = props.layout === "wide"
  const immersiveOnPhone = view && props.immersiveOnPhone === true
  const canPublish = membership.canPublish
  // Une seule entrée relève du chemin courant, rail et barre basse confondus (UX-05).
  const current = navDestinationOf(pathname, membership.handle)
  // ADR-0041 du moteur : les modules ouverts sur le réseau ; la barre et le menu du compte n'offrent que ceux-là.
  const features = useFeatureGate()
  const menu = useMemberMenuOf(membership)
  const entryContext = { handle: membership.handle, current, pathname, messagesUnread: icom === null ? 0 : messagesUnread }
  const rail = menu.rail.map((entry) => navEntryOf(entry, entryContext))
  const phoneBar = menu.phoneBar.map((entry) => navEntryOf(entry, entryContext))
  // Sur le hub de son pays sans « Communautés » dans la barre, « Mon pays » est l'entrée courante (une entrée l'est toujours).
  const homeCountryCurrent = current === "communities" && !rail.some((entry) => entry.id === "communities")
  const account = menu.account.map((entry) => navEntryOf(entry, entryContext))
  // C-01 : les entrées personnelles ne sont plus dans le menu du compte, elles sont les cartes de « Mon espace ».
  const personalIds = new Set<EntryId>(menu.personal.map((entry) => entry.id))
  const accountGroups: AccountGroups = {
    own: account.filter((entry) => !personalIds.has(entry.id) && entry.id !== MEMBER_DATA_ENTRY),
    personal: account.filter((entry) => personalIds.has(entry.id)),
    data: account.filter((entry) => entry.id === MEMBER_DATA_ENTRY),
  }
  const information = menu.information.map((entry) => navEntryOf(entry, entryContext))
  // La page personnelle courante (amendement 5 b) : la carte de l'avatar du rail la dit, puisque le
  // rail n'a plus d'entrée pour elle.
  // C-01 : sur une page personnelle, la carte dit cette page (« Mes relations »), pas seulement « Mon espace ».
  const personalCurrent = menu.personal.map((entry) => navEntryOf(entry, entryContext)).find((entry) => entry.active) ?? null
  const accountCurrent = personalCurrent ?? [...account, ...information].find((entry) => entry.active) ?? null
  // Le menu « Créer » (modèle du réseau de l'administration) : le live et les actus suivent iCom, l'inscription la règle partagée.
  const create = menu.create.map(createFormatOf)
  // Le live, offert par la même règle que « Créer → Un live » (interrupteur du direct, publication et iCom
  // ouverts — iCom ne l'est qu'avec le moteur) : le fil et le menu ouvrent le même studio.
  const goLive = create.some((format) => format.id === "live") ? launchConference : null
  // La garde des adresses : un module fermé dit « introuvable », comme une page qui n'existe pas.
  const feature = featureOfPath(pathname)
  const content = feature === null || (features.ready && features.isOpen(feature)) ? props.children : features.ready ? <FeatureClosed /> : <FeatureLoading />
  const publishOrigin = useRef<HTMLElement | null>(null)
  const openComposer = () => {
    publishOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setComposerOpen(true)
  }
  // La page flottante « Informations » (une page = une vue) : ouverte depuis le menu ou la feuille du
  // compte, sur l'adresse où elle l'a été. Suivre un lien qui mène ailleurs (un renvoi d'une rubrique)
  // la referme d'elle-même : l'adresse a changé.
  const [informationAt, setInformationAt] = useState<string | null>(null)
  // Fermée par un changement d'adresse, elle l'est pour de bon : revenir à l'adresse d'avant (retour
  // du navigateur) ne la rouvre pas. État ajusté pendant le rendu, sans effet.
  if (informationAt !== null && informationAt !== pathname) setInformationAt(null)
  const informationReturn = useRef<HTMLElement | null>(null)
  const [informationTarget, setInformationTarget] = useState<InformationTarget | null>(null)
  const openInformation = (returnFocus: HTMLElement | null, target?: InformationTarget) => {
    informationReturn.current = returnFocus
    setInformationTarget(target ?? null)
    setInformationAt(pathname)
  }

  // La passerelle « consulat.ga » (CH-863) : offerte par le menu partagé quand son module est ouvert
  // sur le réseau (`menu.gateways` : les modules servis ci-dessus), composée sur l'adresse configurée ;
  // la feuille d'information s'ouvre au premier clic simple, puis plus jamais dans ce navigateur.
  // L'état de la personne vient des vues du port (adhésion, compte).
  const session = useSession()
  const [gatewayOpen, setGatewayOpen] = useState(false)
  const gatewayReturn = useRef<HTMLElement | null>(null)
  const consulateLinks = configuredConsulateGateway()
  const consulateEntry = menu.gateways.find((entry) => entry.id === "consulate")
  const consulateState = consulateGatewayState({
    attestation: membership.attestation.outcome,
    hasIdn: session.status === "ready" && session.data.status === "signed_in" && session.data.account.idn !== null,
    status: membership.status,
  })
  const consulate: ConsulateGateway | null =
    consulateLinks === null || consulateEntry === undefined
      ? null
      : {
          links: consulateLinks,
          icon: MEMBER_GATEWAY_ICONS.consulate,
          labelKey: consulateState === "attested" ? "consulateGateway.entry.attestedLabel" : consulateEntry.labelKey,
          railLabelKey: consulateState === "attested" ? "consulateGateway.entry.attestedLabel" : "consulateGateway.rail",
          hintKey: consulateEntry.hintKey,
          intercept: (event, returnFocus) => {
            if (!isPlainClick(event) || !interceptsConsulateClick(consulateState, consulateGatewaySeen())) return false
            event.preventDefault()
            rememberConsulateGatewaySeen()
            gatewayReturn.current = returnFocus
            setGatewayOpen(true)
            return true
          },
        }

  const startShare = (post: PostView) => {
    setShareTarget(post)
    setShareSession((session) => session + 1)
    setShareOpen(true)
  }

  return (
    <PostShareProvider value={canPublish ? startShare : null}>
      <div data-layout={props.layout ?? "stream"} className={cn("min-h-dvh", view && "tall:flex tall:h-dvh tall:min-h-0 tall:flex-col")}>
        <div className={cn("mx-auto flex w-full max-w-[1400px]", view && "tall:min-h-0 tall:flex-1")}>
          <DesktopRail
            membership={membership}
            primary={rail}
            homeCountryCurrent={homeCountryCurrent}
            account={accountGroups}
            accountCurrent={accountCurrent}
            information={information}
            create={create}
            consulate={consulate}
            onPublish={openComposer}
            onInformation={openInformation}
          />

          <div className={cn("min-w-0 flex-1", view && "flex flex-col tall:min-h-0")}>
            <MobileHeader
              hiddenOnPhone={immersiveOnPhone}
              pathname={pathname}
              section={phoneBar.find((entry) => entry.active) ?? accountCurrent}
              membership={membership}
              homeCountryCurrent={homeCountryCurrent}
              account={accountGroups}
              information={information}
              create={create}
              consulate={consulate}
              onPublish={openComposer}
              onInformation={openInformation}
            />
            <main
              id="contenu"
              data-feed-ticket={Boolean(consulateEntry && consulateLinks && pathname === routes.feed()) || undefined}
              className={cn(
                // Au téléphone, la réserve basse reste : la vue finit au-dessus de la barre flottante.
                "mx-auto grid w-full gap-6 px-4 pb-[calc(var(--esp-reseau-tabbar-inset)+env(safe-area-inset-bottom)+1rem)] pt-4 min-[960px]:pt-6 xl:grid-cols-[minmax(0,792px)_312px] xl:justify-center",
                view ? "min-[960px]:pb-6 tall:min-h-0 tall:flex-1 tall:grid-rows-[minmax(0,1fr)]" : "min-[960px]:pb-10",
                // Immersive au téléphone : ni réserve basse ni gouttières, la vue prend l'écran (zone sûre gardée).
                immersiveOnPhone && "max-[959px]:px-0 max-[959px]:pt-0 max-[959px]:pb-[env(safe-area-inset-bottom)]",
              )}
            >
              <ComposerContext.Provider value={{ open: openComposer, formats: create, canPublish, goLive }}>
                <InformationReaderContext.Provider value={{ available: information.length > 0, open: openInformation }}>
                  {/* En vue, les avis prennent leur hauteur et le `ViewFrame` de l'écran le reste. */}
                  <div className={cn("flex min-w-0 flex-col gap-4", view ? "tall:min-h-0 xl:col-span-2" : wide ? "xl:col-span-2" : "max-w-[792px]")}>
                    {/* L'état du réseau (MO-05) : dit en tête du contenu, sans rien masquer. */}
                    {consulateEntry && consulateLinks && pathname === routes.feed() && (
                      <a href={consulateLinks.mySpace} {...CONSULATE_LINK_ATTRIBUTES}
                        data-consulate-ticket=""
                        aria-label={t("consulateGateway.entry.label")}
                        title={t(consulateEntry.hintKey)}
                        // N-05 (vague 1, D-10 du 29/11/2026) : au bureau seulement. Au téléphone, l'onglet prenait
                        // 44 px aux 375 du fil ; la passerelle y reste dans le menu du compte (« Démarches administratives »).
                        className="fixed right-0 top-[38%] z-30 flex min-h-28 w-11 items-stretch justify-end rounded-s-xl focus-visible:shadow-focus max-[959px]:hidden">
                        <span className="flex w-8 items-center justify-center rounded-s-xl bg-secondary text-xs font-bold tracking-wide text-secondary-foreground shadow-float">
                          <span className="rotate-180 [writing-mode:vertical-rl]">{t("consulateGateway.entry.label")}</span>
                        </span>
                      </a>
                    )}
                    <NetworkStatusNotice />
                    <ZoneNotice pathname={pathname} membership={membership} />
                    {/* L'invite de première visite (accueil en un écran, 25/11/2026) : annuaire et notifications,
                        proposés après l'entrée, quelle que soit la page d'arrivée. Pas dans une vue : elle tient
                        l'écran, et les réglages (une vue) portent déjà ces choix. */}
                    {view ? null : <FirstChoicesPrompt membership={membership} />}
                    {content}
                  </div>
                </InformationReaderContext.Provider>
              </ComposerContext.Provider>
              {/* Le rail droit (dès 1 280 px). Sa première place revient à la carte iCom ; montée dès 960 px,
                  elle reste disponible entre 960 et 1 280 px, rail retiré : une adresse de messagerie l'ouvre
                  détachée, en carte flottante (même doctrine que la page réseau du moteur). En vue et en page
                  large, il reste monté mais caché à toute largeur : sa colonne revient au contenu. */}
              {props.rail || (icom && desktop) ? (
                <aside className={cn("hidden flex-col gap-4", !view && !wide && "xl:flex")}>
                  {icom && desktop ? (
                    <IcomIsland network={icom}>
                      <Suspense fallback={null}>
                        <MessagerieDock />
                      </Suspense>
                    </IcomIsland>
                  ) : null}
                  {props.rail}
                </aside>
              ) : null}
            </main>
          </div>
        </div>

        <MobileTabBar entries={phoneBar} hiddenOnPhone={immersiveOnPhone} />
        {/* Le lecteur des non-lus de Messages : sous l'îlot iCom, et seulement iCom ouvert
            (aucune lecture en démonstration ni pour un membre qui ne peut pas écrire). */}
        {icom ? (
          <IcomIsland network={icom}>
            <MessagesUnreadReader onTotal={setMessagesUnread} />
          </IcomIsland>
        ) : null}

        {canPublish ? (
          <PostComposerSheet
            open={composerOpen}
            onOpenChange={setComposerOpen}
            memberCountry={membership.facet.countryOfResidence}
            draftKey={`diaspora-ga:brouillon:${membership.personId}`}
            returnFocus={() => publishOrigin.current}
          />
        ) : null}
        {canPublish ? (
          <PostComposerSheet
            key={shareSession}
            open={shareOpen}
            onOpenChange={setShareOpen}
            memberCountry={membership.facet.countryOfResidence}
            share={shareTarget}
          />
        ) : null}
        {information.length > 0 ? (
          <InformationSheet
            open={informationAt === pathname}
            onOpenChange={(next) => setInformationAt(next ? pathname : null)}
            entries={information}
            returnFocus={() => informationReturn.current}
            initial={informationTarget}
          />
        ) : null}
        {consulateLinks !== null && consulateEntry !== undefined && consulateState !== "attested" ? (
          <ConsulateGatewaySheet
            open={gatewayOpen}
            onOpenChange={setGatewayOpen}
            links={consulateLinks}
            state={consulateState}
            idnPortalUrl={publicEnv.idnPortalUrl}
            returnFocus={() => gatewayReturn.current}
          />
        ) : null}
      </div>
    </PostShareProvider>
  )
}

/**
 * L'adresse d'un module fermé sur le réseau (ADR-0041 du moteur), atteinte par un lien : un message
 * dédié, dans la coque (décision D-9 du rapport du 29/11/2026, « Cette rubrique n'est pas encore
 * ouverte »), avec le retour au fil et l'aide. Le module n'entre pas dans la barre pour autant.
 */
function FeatureClosed() {
  const { t } = useDiasporaGaT()
  const link = "inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 focus-visible:shadow-focus"
  return (
    <section className="flex flex-col items-start gap-3 py-6">
      <h1 className="font-display text-3xl font-bold">{t("featureClosed.title")}</h1>
      <p className="text-muted-foreground">{t("featureClosed.body")}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <NextLink href={routes.feed()} className={link}>
          {t("appError.backToFeed")}
        </NextLink>
        <NextLink href={routes.help()} className={link}>
          {t("nav.help")}
        </NextLink>
      </div>
    </section>
  )
}

/** Tant que les modules ouverts ne sont pas lus, l'adresse d'un module attend, sans rien affirmer. */
function FeatureLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-28 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// Bureau : le rail gauche
// ═══════════════════════════════════════════════════════════════

/**
 * Le rail du bureau : le pays, la barre, Publier, Créer, puis la carte de l'avatar. Plus de
 * groupe « Mon espace » (CH-816) : les entrées personnelles sont dans le menu du compte, qui
 * les montrait déjà ; le rail ne double plus ce menu.
 *
 * Une CARTE détachée (demande du propriétaire du 26/11/2026), comme la barre de l'espace personnel
 * d'administration.ga (`PersonalSpaceLanding` du socle) : posée dans une gouttière de 14 px, arrondie,
 * sur la surface des cartes — celle de la carte iCom du rail droit —, collante sur la hauteur de la
 * fenêtre, la carte du compte en bas, à l'intérieur. Ni filet ni ombre : la charte détache une carte
 * par l'écart de clarté entre la carte et le fond, dans les deux modes.
 */
function DesktopRail(props: {
  membership: MembershipView
  primary: readonly NavEntry[]
  homeCountryCurrent: boolean
  account: AccountGroups
  accountCurrent: NavEntry | null
  information: readonly NavEntry[]
  create: readonly CreateFormat[]
  consulate: ConsulateGateway | null
  onPublish: () => void
  onInformation: (returnFocus: HTMLElement | null) => void
}) {
  const { t } = useDiasporaGaT()
  return (
    <div data-desktop-rail="" className="sticky top-0 hidden h-dvh shrink-0 py-3.5 pl-3.5 min-[960px]:block">
    <aside className="flex h-full w-[240px] flex-col gap-4 overflow-y-auto overscroll-contain rounded-xl bg-card px-3 py-4 text-card-foreground shadow-card">
      <div className="flex flex-wrap items-center gap-2 px-2">
        <NextLink href={routes.feed()} aria-label={t("nav.feed")} className="rounded-md focus-visible:shadow-focus">
          <Wordmark />
        </NextLink>
        <AppDemoChip />
        <NotificationBell className="ml-auto" />
      </div>
      <HomeCountryLink membership={props.membership} caption="visible" current={props.homeCountryCurrent} className="mx-2 flex-col items-start gap-1" />
      <nav aria-label={t("nav.label")} className="flex flex-col gap-1">
        {props.primary.map((entry) => (
          <RailLink key={entry.id} entry={entry} />
        ))}
      </nav>
      {props.membership.canPublish || props.create.length > 0 ? (
        <CreateMenu placement="rail" formats={props.create} onPost={props.membership.canPublish ? props.onPublish : null} />
      ) : null}
      {!props.membership.canPublish ? <PublishAction variant="rail" membership={props.membership} /> : null}
      <AccountMenu
        membership={props.membership}
        groups={props.account}
        current={props.accountCurrent}
        information={props.information}
        consulate={props.consulate}
        onInformation={props.onInformation}
      />
      {props.consulate !== null ? <RailConsulateLink gateway={props.consulate} /> : null}
    </aside>
    </div>
  )
}

/**
 * La passerelle « consulat.ga » au pied de la carte du rail (CH-863) : un lien discret, visible sans
 * ouvrir le menu du compte. Son nom est son libellé ; « Autre application, dans cet onglet » le
 * décrit. La première fois, la feuille d'information s'ouvre et lui rend le focus à la fermeture.
 */
function RailConsulateLink(props: { gateway: ConsulateGateway }) {
  const { t } = useDiasporaGaT()
  const ids = useId()
  const Icon = props.gateway.icon
  return (
    <a
      href={props.gateway.links.mySpace}
      {...CONSULATE_LINK_ATTRIBUTES}
      aria-labelledby={`${ids}-libelle`}
      aria-describedby={`${ids}-aide`}
      onClick={(event) => void props.gateway.intercept(event, event.currentTarget)}
      className="-mt-2 flex min-h-9 min-w-0 shrink-0 items-center gap-2 rounded-[var(--esp-r-chrome)] px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:shadow-focus"
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span id={`${ids}-libelle`} className="min-w-0 flex-1 truncate">
        {t(props.gateway.railLabelKey)}
      </span>
      <ArrowUpRightIcon className="size-3.5 shrink-0" aria-hidden />
      <span id={`${ids}-aide`} className="sr-only">
        {t(props.gateway.hintKey)}
      </span>
    </a>
  )
}

function RailLink(props: { entry: NavEntry }) {
  const { t } = useDiasporaGaT()
  const Icon = props.entry.icon
  const unread = props.entry.unread ?? 0
  return (
    <NextLink
      href={props.entry.href}
      aria-current={props.entry.active ? "page" : undefined}
      aria-label={unreadName(t, props.entry)}
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-3 rounded-[var(--esp-r-chrome)] px-3 text-[15px] font-medium transition-colors focus-visible:shadow-focus",
        props.entry.active ? "bg-[var(--esp-accent-soft)] text-[var(--esp-accent-deep)]" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{t(props.entry.labelKey)}</span>
      {unread > 0 ? <UnreadBadge count={unread} className="ml-auto shrink-0" /> : null}
    </NextLink>
  )
}

/**
 * Le pays de résidence, contexte permanent (charte §5) : il mène au hub de son pays
 * (`/communautes`, socle). Quand « Communautés » n'est pas dans la barre (aucun module rangé
 * sous elle n'est ouvert), c'est lui l'entrée courante sur ces adresses : `aria-current`, et la
 * légende passe à la couleur et à la graisse de l'entrée courante.
 */
function HomeCountryLink(props: { membership: MembershipView; caption: "visible" | "hidden"; current: boolean; className?: string }) {
  const { t } = useDiasporaGaT()
  return (
    <NextLink
      href={routes.communities()}
      aria-current={props.current ? "page" : undefined}
      className={cn("flex min-w-0 rounded-md focus-visible:shadow-focus", props.className)}
    >
      <span
        className={
          props.caption === "visible" ? cn("text-xs", props.current ? "font-bold text-[var(--esp-accent-deep)]" : "font-semibold text-muted-foreground") : "sr-only"
        }
      >
        {t("nav.hub")}
      </span>
      <CountryTag country={props.membership.facet.countryOfResidence} className="min-w-0 shrink" />
    </NextLink>
  )
}

/** L'avis d'un échec de sortie : un seul à la fois, quel que soit le menu qui l'a tenté. */
const SIGN_OUT_FAILED_TOAST = "diaspora-ga:sortie-echouee"

/**
 * Se déconnecter partout depuis le menu du compte (UX-03), par la porte unique des
 * réglages et de l'accueil (`useSignOutEverywhere`) : un seul geste à la fois, la
 * navigation de la source conservée. Le menu reste ouvert pendant la sortie, qui s'y
 * lit (« Déconnexion… ») ; un échec, toujours générique, passe par un avis.
 */
function useAccountSignOut() {
  const { t } = useDiasporaGaT()
  const exit = useSignOutEverywhere()
  const failure = t("errors.unknown")
  useEffect(() => {
    if (exit.failed) toast.error(failure, { id: SIGN_OUT_FAILED_TOAST })
  }, [exit.failed, failure])
  return { busy: exit.busy, run: () => void exit.signOutEverywhere(), label: t(exit.busy ? "settings.signingOut" : "settings.signOutEverywhere") }
}

/** Le titre d'une famille du menu ou de la feuille du compte (« Mon espace », « Créer ») : 13 px au moins. */
const FAMILY_TITLE_CLASS = "px-3 pb-1 pt-2 text-[13px] font-semibold text-muted-foreground"

/**
 * Le contenu d'un lien de la passerelle « consulat.ga » dans le menu ou la feuille du compte :
 * l'icône, le libellé (le nom du lien, `aria-labelledby`), la ligne qui dit qu'il ouvre une autre
 * application (sa description, `aria-describedby`), la flèche de sortie.
 */
function ConsulateLinkBody(props: { gateway: ConsulateGateway; labelId: string; hintId: string; size: "menu" | "sheet" }) {
  const { t } = useDiasporaGaT()
  const Icon = props.gateway.icon
  const icon = props.size === "menu" ? "size-4" : "size-5"
  return (
    <>
      <Icon className={cn(icon, "shrink-0")} aria-hidden />
      <span className="min-w-0 flex-1">
        <span id={props.labelId} className="block truncate">
          {t(props.gateway.labelKey)}
        </span>
        <span id={props.hintId} className="block truncate text-[13px] font-normal text-muted-foreground">
          {t(props.gateway.hintKey)}
        </span>
      </span>
      <ArrowUpRightIcon className={cn(icon, "shrink-0 text-muted-foreground")} aria-hidden />
    </>
  )
}

function MenuLink(props: { entry: NavEntry }) {
  const { t } = useDiasporaGaT()
  const { entry } = props
  const Icon = entry.icon
  return (
    <DropdownMenu.Item asChild>
      <NextLink
        href={entry.href}
        aria-current={entry.active ? "page" : undefined}
        className={cn(
          "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none focus-visible:shadow-focus data-[highlighted]:bg-muted",
          // La page courante se lit aussi sans la couleur : graisse et `aria-current`.
          entry.active ? "font-semibold text-[var(--esp-accent-deep)]" : "font-medium",
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {t(entry.labelKey)}
      </NextLink>
    </DropdownMenu.Item>
  )
}

/**
 * Le menu du compte au bureau : la carte de l'avatar l'ouvre (flèches, Échap, focus rendu par Radix).
 * « Informations » y est UNE entrée, qui ouvre la page flottante (un dialogue) : le menu se ferme
 * sans rendre le focus à l'avatar, la page flottante le prend sur son titre puis le lui rend.
 */
function AccountMenu(props: {
  membership: MembershipView
  groups: AccountGroups
  /** La page personnelle courante, que la carte de l'avatar dit (amendement 5 b). */
  current: NavEntry | null
  information: readonly NavEntry[]
  consulate: ConsulateGateway | null
  onInformation: (returnFocus: HTMLElement | null) => void
}) {
  const { t } = useDiasporaGaT()
  const exit = useAccountSignOut()
  const { membership, groups, current } = props
  const trigger = useRef<HTMLButtonElement>(null)
  const handingOff = useRef(false)
  const spaceId = useId()
  const gatewayIds = useId()
  // Ouvert ou fermé par la coque aussi : un clic intercepté sur la passerelle (feuille d'information)
  // annule le lien, donc la fermeture que Radix fait au choix d'une entrée.
  const [open, setOpen] = useState(false)
  const InformationIcon = MEMBER_INFORMATION_ICON
  const CurrentIcon = current?.icon
  const informationCurrent = props.information.some((entry) => entry.active)
  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger
        ref={trigger}
        aria-label={t("nav.account.open", { name: membership.displayName })}
        className="mt-auto flex w-full min-w-0 shrink-0 flex-col gap-2 rounded-float bg-background p-3 text-left text-foreground transition-colors hover:bg-muted focus-visible:shadow-focus data-[state=open]:bg-muted"
      >
        <span className="flex w-full min-w-0 items-center gap-3">
          <Avatar id={membership.personId} name={membership.displayName} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{membership.displayName}</span>
            <TrustBadges badges={membership.badges} className="mt-1" />
          </span>
          <ChevronsUpDownIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </span>
        {/* La page personnelle courante : le rail n'a plus d'entrée pour elle, la carte la dit (libellé,
            icône, paire de l'entrée courante du rail). Un repère visuel : le nom de la carte ne change pas,
            et l'entrée courante reste celle du menu (une seule, UX-05). */}
        {current !== null && CurrentIcon !== undefined ? (
          <span
            data-account-current=""
            className="flex w-full min-w-0 items-center gap-2 rounded-[var(--esp-r-chrome)] bg-[var(--esp-accent-soft)] px-2.5 py-1.5 text-[13px] font-semibold text-[var(--esp-accent-deep)]"
          >
            <CurrentIcon aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{t(current.labelKey)}</span>
          </span>
        ) : null}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          aria-busy={exit.busy}
          onCloseAutoFocus={(event) => {
            // Passage de focus : « Informations » choisie, la page flottante qui s'ouvre le prend.
            if (!handingOff.current) return
            handingOff.current = false
            event.preventDefault()
          }}
          className="z-60 max-h-[var(--radix-dropdown-menu-content-available-height)] w-[min(16rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-float bg-popover p-1.5 text-popover-foreground shadow-float"
        >
          <DropdownMenu.Label className="px-3 py-2">
            <span className="block truncate text-sm font-semibold">{membership.displayName}</span>
            <span className="block truncate text-[13px] text-muted-foreground">@{membership.handle}</span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {/* Les familles : le compte, « Mon espace », puis « Mes données » et « Informations », puis la sortie. */}
          {groups.own.map((entry) => (
            <MenuLink key={entry.id} entry={entry} />
          ))}
          {groups.personal.length > 0 ? (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Group aria-labelledby={spaceId}>
                <DropdownMenu.Label id={spaceId} className={FAMILY_TITLE_CLASS}>
                  {t("nav.account.space")}
                </DropdownMenu.Label>
                {groups.personal.map((entry) => (
                  <MenuLink key={entry.id} entry={entry} />
                ))}
              </DropdownMenu.Group>
            </>
          ) : null}
          {/* « Démarches administratives » (CH-863) : la passerelle vers consulat.ga, une autre application. */}
          {props.consulate !== null ? (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-border" />
              <DropdownMenu.Group aria-labelledby={`${gatewayIds}-groupe`}>
                <DropdownMenu.Label id={`${gatewayIds}-groupe`} className={FAMILY_TITLE_CLASS}>
                  {t(MEMBER_GATEWAY_GROUP_LABEL_KEY)}
                </DropdownMenu.Label>
                <DropdownMenu.Item asChild>
                  <a
                    href={props.consulate.links.mySpace}
                    {...CONSULATE_LINK_ATTRIBUTES}
                    aria-labelledby={`${gatewayIds}-libelle`}
                    aria-describedby={`${gatewayIds}-aide`}
                    onClick={(event) => {
                      if (!props.consulate?.intercept(event, trigger.current)) return
                      // Passage de focus : la feuille d'information qui s'ouvre le prend, puis le rend à l'avatar.
                      handingOff.current = true
                      setOpen(false)
                    }}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium outline-none focus-visible:shadow-focus data-[highlighted]:bg-muted"
                  >
                    <ConsulateLinkBody gateway={props.consulate} labelId={`${gatewayIds}-libelle`} hintId={`${gatewayIds}-aide`} size="menu" />
                  </a>
                </DropdownMenu.Item>
              </DropdownMenu.Group>
            </>
          ) : null}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {groups.data.map((entry) => (
            <MenuLink key={entry.id} entry={entry} />
          ))}
          {/* Les textes du site, le contact et la charte : une seule entrée, qui ouvre la page flottante. */}
          {props.information.length > 0 ? (
            <DropdownMenu.Item
              aria-haspopup="dialog"
              onSelect={() => {
                handingOff.current = true
                props.onInformation(trigger.current)
              }}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm outline-none focus-visible:shadow-focus data-[highlighted]:bg-muted",
                // La page courante en relève : l'entrée le dit aussi, par la graisse.
                informationCurrent ? "font-semibold text-[var(--esp-accent-deep)]" : "font-medium",
              )}
            >
              <InformationIcon className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{t("nav.account.info")}</span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </DropdownMenu.Item>
          ) : null}
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          {/* L'action neutre de sortie : le menu reste ouvert pendant qu'elle se fait. */}
          <DropdownMenu.Item
            disabled={exit.busy}
            onSelect={(event) => {
              event.preventDefault()
              exit.run()
            }}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none focus-visible:shadow-focus data-[disabled]:cursor-wait data-[disabled]:opacity-70 data-[highlighted]:bg-muted"
          >
            <LogOutIcon className="size-4 shrink-0" aria-hidden />
            {exit.label}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

// ═══════════════════════════════════════════════════════════════
// Téléphone : l'en-tête, la feuille du compte, la barre basse
// ═══════════════════════════════════════════════════════════════

function MobileHeader(props: {
  /** Une vue immersive au téléphone (`immersiveOnPhone`) : l'en-tête se masque en CSS, l'arbre reste. */
  hiddenOnPhone?: boolean
  pathname: string
  section: NavEntry | null
  membership: MembershipView
  homeCountryCurrent: boolean
  account: AccountGroups
  information: readonly NavEntry[]
  create: readonly CreateFormat[]
  consulate: ConsulateGateway | null
  onPublish: () => void
  onInformation: (returnFocus: HTMLElement | null) => void
}) {
  const { t } = useDiasporaGaT()
  const router = useRouter()
  const section = props.section
  const home = props.pathname === routes.feed()
  const root = [routes.feed(), routes.explore(), routes.communities(), routes.messages(), routes.services()].includes(props.pathname)
  const parent = section && section.href !== props.pathname ? section.href : routes.feed()
  // Keep the last internal link only in this tab. Direct entries have a stable section fallback.
  useEffect(() => {
    const record = (event: globalThis.MouseEvent) => {
      if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof Element)) return
      const link = event.target.closest<HTMLAnchorElement>("a[href]")
      if (!link || link.dataset.headerBack !== undefined || link.target && link.target !== "_self" || link.hasAttribute("download")) return
      const target = new URL(link.href)
      if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return
      try { sessionStorage.setItem("diaspora:last-internal-link", target.pathname + target.search) } catch { /* Storage may be disabled. */ }
    }
    document.addEventListener("click", record, true)
    return () => document.removeEventListener("click", record, true)
  }, [])
  return (
    <header className={cn("sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-2 bg-card px-3 backdrop-blur min-[360px]:px-4 min-[960px]:hidden", props.hiddenOnPhone && "max-[959px]:hidden")}>
      <div className="flex min-w-0 items-center gap-2 max-[420px]:[&_[data-slot=demo-chip]>span]:sr-only">
        {root ? null : (
          <NextLink data-header-back="" href={parent} aria-label={t("common.back")}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-muted focus-visible:shadow-focus"
            onClick={(event) => {
              if (!isPlainClick(event)) return
              try {
                if (sessionStorage.getItem("diaspora:last-internal-link") !== window.location.pathname + window.location.search || window.history.length < 2) return
                sessionStorage.removeItem("diaspora:last-internal-link")
                event.preventDefault()
                router.back()
              } catch { /* Follow the section link when storage is unavailable. */ }
            }}>
            <ArrowLeftIcon aria-hidden className="size-5" />
          </NextLink>
        )}
        {home || !section ? (
          <NextLink href={routes.feed()} aria-label={t("nav.feed")} className="inline-flex min-h-11 min-w-0 items-center rounded-md focus-visible:shadow-focus">
            <Wordmark className="w-[clamp(5rem,28vw,10rem)]" />
          </NextLink>
        ) : (
          <>
            <NextLink href={routes.feed()} aria-label={t("nav.feed")} className="grid size-11 shrink-0 place-items-center rounded-md focus-visible:shadow-focus">
              <BrandLogo variant="symbol" decorative className="w-7" />
            </NextLink>
            <span className="truncate text-base font-bold">{t(section.labelKey)}</span>
          </>
        )}
        <AppDemoChip />
      </div>
      <div className="flex shrink-0 items-center justify-end gap-1">
        {!home && <HomeCountryLink membership={props.membership} caption="hidden" current={props.homeCountryCurrent} className="hidden min-[440px]:flex" />}
        {props.membership.canPublish || props.create.length > 0 ? (
          <CreateMenu placement="header" formats={props.create} onPost={props.membership.canPublish ? props.onPublish : null} />
        ) : <PublishAction variant="header" membership={props.membership} />}
        <NotificationBell />
        <AccountSheet
          membership={props.membership}
          groups={props.account}
          information={props.information}
          consulate={props.consulate}
          onInformation={props.onInformation}
        />
      </div>
    </header>
  )
}

function SheetLink(props: { entry: NavEntry; onFollow: () => void }) {
  const { t } = useDiasporaGaT()
  const { entry } = props
  const Icon = entry.icon
  return (
    <li>
      <NextLink
        href={entry.href}
        aria-current={entry.active ? "page" : undefined}
        onClick={props.onFollow}
        className={cn(
          "flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors focus-visible:shadow-focus",
          entry.active ? "bg-[var(--esp-accent-soft)] text-[var(--esp-accent-deep)]" : "hover:bg-muted",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden />
        <span className="min-w-0 truncate">{t(entry.labelKey)}</span>
      </NextLink>
    </li>
  )
}

/**
 * « Créer → Un live » (CH-817) : la même demande que « Créer → Conférence » du moteur
 * (`use-creation-controller`), sans adresse ni réseau à faire descendre. L'hôte du direct, monté
 * une fois dans la couche de communication d'iCom quand le direct est ouvert (`liveAvailable`), la
 * consomme et ouvre le dialogue de création du moteur (« Lancer un live », textes surchargés par
 * DIASPORA.GA) ; le live créé, il mène à sa page. Le raccourci « Live » de la carte « Quoi de neuf ? »
 * utilise la même demande.
 */
function launchConference(): void {
  requestConferenceLaunch({ userIds: [], quickSetup: true })
}

/** Run a dialog action after Radix restores focus to the menu trigger. */
function CreateMenu(props: { placement: "rail" | "header"; formats: readonly CreateFormat[]; onPost: (() => void) | null }) {
  const { t } = useDiasporaGaT()
  const nextAction = useRef<(() => void) | null>(null)
  const mobile = props.placement === "header"
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button aria-label={t("nav.create.label")} type="button" className={mobile ? HEADER_PUBLISH_CLASS : "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-fab bg-primary-fill px-3 font-semibold text-primary-on hover:bg-primary-fill-hover focus-visible:shadow-focus"}>
          <PlusIcon aria-hidden className="size-5" />
          {mobile ? null : t("nav.create.label")}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side={mobile ? "bottom" : "right"} align={mobile ? "end" : "start"} sideOffset={8} collisionPadding={12}
          aria-label={t("nav.create.title")}
          onCloseAutoFocus={() => {
            const open = nextAction.current
            nextAction.current = null
            if (open) queueMicrotask(open)
          }}
          className="z-60 w-52 rounded-float bg-popover p-1.5 text-popover-foreground shadow-float">
          <CreationActions formats={props.formats}
            onPost={props.onPost ? () => { nextAction.current = props.onPost } : null}
            onLive={() => { nextAction.current = launchConference }} />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * Le menu du compte au téléphone : une feuille (piège de focus, Échap, focus rendu à l'avatar).
 * « Informations » y est une ligne qui ferme la feuille du compte et ouvre la page flottante : le
 * focus passe de l'une à l'autre sans revenir à l'avatar, qui le retrouve à la fermeture.
 */
function AccountSheet(props: {
  membership: MembershipView
  groups: AccountGroups
  information: readonly NavEntry[]
  consulate: ConsulateGateway | null
  onInformation: (returnFocus: HTMLElement | null) => void
}) {
  const { t } = useDiasporaGaT()
  const [open, setOpen] = useState(false)
  const spaceId = useId()
  const gatewayIds = useId()
  const exit = useAccountSignOut()
  const { membership, groups } = props
  const trigger = useRef<HTMLButtonElement>(null)
  const handingOff = useRef(false)
  const close = () => setOpen(false)
  const InformationIcon = MEMBER_INFORMATION_ICON
  const informationCurrent = props.information.some((entry) => entry.active)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        ref={trigger}
        aria-label={t("nav.account.open", { name: membership.displayName })}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:shadow-focus"
      >
        <Avatar id={membership.personId} name={membership.displayName} size="sm" />
      </SheetTrigger>
      <SheetContent
        title={t("nav.account.title")}
        description={t("nav.account.description")}
        hideDescription
        closeLabel={t("nav.account.close")}
        onCloseAutoFocus={(event) => {
          // Passage de focus : « Informations » choisie, la page flottante qui s'ouvre le prend.
          if (!handingOff.current) return
          handingOff.current = false
          event.preventDefault()
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar id={membership.personId} name={membership.displayName} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{membership.displayName}</p>
            <p className="truncate text-[13px] text-muted-foreground">@{membership.handle}</p>
          </div>
        </div>
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
          <TrustBadges badges={membership.badges} />
          <CountryTag country={membership.facet.countryOfResidence} />
        </div>
        {/* Les familles : le compte, « Mon espace », puis « Mes données » et « Informations » ; puis « Créer »
            (au téléphone seulement) et la sortie. Tous les liens du compte restent dans sa navigation, dans
            l'ordre du menu partagé. */}
        <nav aria-label={t("nav.account.title")} className="mt-4">
          <ul className="flex flex-col gap-0.5">
            {groups.own.map((entry) => (
              <SheetLink key={entry.id} entry={entry} onFollow={close} />
            ))}
          </ul>
          {groups.personal.length > 0 ? (
            <div role="group" aria-labelledby={spaceId} className="mt-3 border-t border-border pt-1">
              <p id={spaceId} className={FAMILY_TITLE_CLASS}>
                {t("nav.account.space")}
              </p>
              <ul className="flex flex-col gap-0.5">
                {groups.personal.map((entry) => (
                  <SheetLink key={entry.id} entry={entry} onFollow={close} />
                ))}
              </ul>
            </div>
          ) : null}
          {/* « Démarches administratives » (CH-863) : la passerelle vers consulat.ga, une autre application. */}
          {props.consulate !== null ? (
            <div role="group" aria-labelledby={`${gatewayIds}-groupe`} className="mt-3 border-t border-border pt-1">
              <p id={`${gatewayIds}-groupe`} className={FAMILY_TITLE_CLASS}>
                {t(MEMBER_GATEWAY_GROUP_LABEL_KEY)}
              </p>
              <ul className="flex flex-col gap-0.5">
                <li>
                  <a
                    href={props.consulate.links.mySpace}
                    {...CONSULATE_LINK_ATTRIBUTES}
                    aria-labelledby={`${gatewayIds}-libelle`}
                    aria-describedby={`${gatewayIds}-aide`}
                    onClick={(event) => {
                      if (!props.consulate?.intercept(event, trigger.current)) return
                      // Passage de focus : la feuille du compte se ferme, celle d'information le prend.
                      handingOff.current = true
                      close()
                    }}
                    className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 py-1.5 text-[15px] font-medium transition-colors hover:bg-muted focus-visible:shadow-focus"
                  >
                    <ConsulateLinkBody gateway={props.consulate} labelId={`${gatewayIds}-libelle`} hintId={`${gatewayIds}-aide`} size="sheet" />
                  </a>
                </li>
              </ul>
            </div>
          ) : null}
          <div data-account-family="" className="mt-3 flex flex-col gap-0.5 border-t border-border pt-3">
            <ul className="flex flex-col gap-0.5">
              {groups.data.map((entry) => (
                <SheetLink key={entry.id} entry={entry} onFollow={close} />
              ))}
            </ul>
            {/* Les textes du site, le contact et la charte : une ligne, qui ouvre la page flottante. */}
            {props.information.length > 0 ? (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  handingOff.current = true
                  close()
                  props.onInformation(trigger.current)
                }}
                className={cn(
                  "flex min-h-12 w-full min-w-0 items-center gap-3 rounded-lg px-3 text-left text-[15px] transition-colors hover:bg-muted focus-visible:shadow-focus",
                  informationCurrent ? "font-semibold text-[var(--esp-accent-deep)]" : "font-medium",
                )}
              >
                <InformationIcon className="size-5 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{t("nav.account.info")}</span>
                <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              </button>
            ) : null}
          </div>
        </nav>
        {/* La sortie, en bouton neutre ; la feuille reste ouverte pendant qu'elle se fait. */}
        <div aria-busy={exit.busy} className="mt-3 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={exit.busy} onClick={exit.run} className="w-full">
            <LogOutIcon aria-hidden className="size-4" />
            {exit.label}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/**
 * La barre basse flottante : les entrées de la barre, de trois à cinq selon les modules
 * ouverts et iCom (même liste que le rail). Aucun nombre de colonnes écrit : chaque onglet
 * prend la largeur de son libellé et partage le reste (« Communautés » ne tient pas dans un
 * cinquième de 320 px), et garde 44 px au moins ; un libellé trop long pour un très grand
 * texte se tronque, son nom accessible reste entier. Posée au-dessus de la zone sûre.
 *
 * `data-mobile-nav` : le REPÈRE que mesurent les surfaces flottantes du moteur (pilule d'appel,
 * carte détachée — `use-surface-insets.ts`) pour se caler au-dessus de la barre ; masquée (vue
 * immersive, bureau), elle ne mesure rien et ne réserve rien.
 */
function MobileTabBar(props: { entries: readonly NavEntry[]; hiddenOnPhone?: boolean }) {
  const { t } = useDiasporaGaT()
  return (
    <nav
      aria-label={t("nav.label")}
      data-mobile-nav=""
      className={cn("fixed inset-x-2 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-dock bg-[var(--esp-mobilebar-bg)] shadow-[var(--esp-mobilebar-shadow)] backdrop-blur min-[360px]:inset-x-3 min-[960px]:hidden", props.hiddenOnPhone && "max-[959px]:hidden")}
    >
      <ul className="flex h-16 items-stretch px-1">
        {props.entries.map((entry) => {
          const Icon = entry.icon
          const unread = entry.unread ?? 0
          return (
            <li key={entry.id} className="flex min-w-11 flex-auto">
              <NextLink
                href={entry.href}
                aria-current={entry.active ? "page" : undefined}
                aria-label={unreadName(t, entry)}
                className={cn(
                  "flex w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[11px] transition-colors focus-visible:shadow-focus",
                  entry.active ? "font-semibold text-[var(--esp-accent-deep)]" : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {/* La pastille s'accroche au coin de l'icône et s'étend vers la droite : « 99+ » ne la décentre pas. */}
                <span className="relative flex shrink-0">
                  <Icon className="size-5 shrink-0" aria-hidden />
                  {unread > 0 ? <UnreadBadge count={unread} className="absolute -top-1.5 left-3" /> : null}
                </span>
                <span className="max-w-full truncate">{t(entry.labelKey)}</span>
              </NextLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

// ═══════════════════════════════════════════════════════════════
// Publier : une action stable, expliquée quand elle est fermée
// ═══════════════════════════════════════════════════════════════

/**
 * « Créer » dans l'en-tête du téléphone : un rond de 44 px en TEINTE (lot N-03), plus un disque plein —
 * la couleur forte de l'écran revient au contenu ; le geste garde sa place sur chaque écran.
 */
const HEADER_PUBLISH_CLASS =
  "grid size-11 shrink-0 place-items-center rounded-fab bg-primary-soft text-primary transition-colors hover:bg-primary-soft-hover focus-visible:shadow-focus"

/**
 * Publier, dans le rail (bouton plein) ou l'en-tête (rond de 44 px). Fermée, l'action
 * reste focalisable (`aria-disabled`, jamais `disabled`) : sa raison est annoncée avec
 * elle, écrite sous le bouton au bureau, et un geste ouvre l'explication avec les
 * chemins qui la rouvrent (parrainage, vérification ; recours pendant une suspension).
 */
function PublishAction(props: { variant: "rail" | "header"; membership: MembershipView }) {
  const { t } = useDiasporaGaT()
  const ids = useId()
  const [explaining, setExplaining] = useState(false)
  const rail = props.variant === "rail"
  const refusal = publishRefusal(props.membership.status)
  const hintId = `${ids}-raison`
  const titleId = `${ids}-titre`
  return (
    <Popover.Root open={explaining} onOpenChange={setExplaining}>
      {rail ? (
        <div className="flex flex-col gap-1.5">
          <Popover.Trigger asChild>
            <Button aria-disabled="true" aria-describedby={hintId} className="w-full opacity-55">
              <PenSquareIcon aria-hidden />
              {t("composer.open")}
            </Button>
          </Popover.Trigger>
          <p id={hintId} className="px-1 text-[13px] leading-snug text-muted-foreground">
            {t(refusal.hintKey)}
          </p>
        </div>
      ) : (
        <>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={t("composer.open")}
              aria-disabled="true"
              aria-describedby={hintId}
              className={cn(HEADER_PUBLISH_CLASS, "opacity-55")}
            >
              <PlusIcon aria-hidden className="size-5" />
            </button>
          </Popover.Trigger>
          <span id={hintId} className="sr-only">
            {t(refusal.hintKey)}
          </span>
        </>
      )}
      <Popover.Portal>
        <Popover.Content
          aria-labelledby={titleId}
          side={rail ? "right" : "bottom"}
          align={rail ? "center" : "end"}
          sideOffset={8}
          collisionPadding={12}
          className="z-60 w-[min(20rem,calc(100vw-1.5rem))] rounded-float bg-popover p-4 text-popover-foreground shadow-float"
        >
          <div className="flex items-start gap-2">
            <p id={titleId} className="min-w-0 flex-1 font-semibold leading-snug">
              {t(refusal.titleKey)}
            </p>
            <Popover.Close
              aria-label={t("nav.publish.close")}
              className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:shadow-focus"
            >
              <XIcon aria-hidden className="size-4" />
            </Popover.Close>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t(refusal.bodyKey)}</p>
          <ul className="mt-2 flex flex-col">
            {refusal.paths.map((path) => (
              <li key={path.href}>
                <NextLink
                  href={path.href}
                  onClick={() => setExplaining(false)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:shadow-focus"
                >
                  {t(path.labelKey)}
                  <ArrowRightIcon aria-hidden className="size-4" />
                </NextLink>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

// ═══════════════════════════════════════════════════════════════
// Le contexte pays : une zone consultée reste visible
// ═══════════════════════════════════════════════════════════════

/** Sur le hub d'un autre pays : la zone consultée, la résidence inchangée, le retour à son pays. */
function ZoneNotice(props: { pathname: string; membership: MembershipView }) {
  const { t, locale } = useDiasporaGaT()
  const home = props.membership.facet.countryOfResidence
  const zone = exploredZone(props.pathname, home)
  if (zone === null) return null
  return (
    <div role="note" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted px-3 py-2">
      <CountryTag country={zone} />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">{t("nav.zone.title", { country: countryName(zone, locale) })}</span>{" "}
        <span className="text-muted-foreground">{t("nav.zone.body", { home: countryName(home, locale) })}</span>
      </p>
      <NextLink
        href={routes.communities()}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:shadow-focus"
      >
        <ArrowLeftIcon aria-hidden className="size-4" />
        {t("nav.zone.back")}
      </NextLink>
    </div>
  )
}
