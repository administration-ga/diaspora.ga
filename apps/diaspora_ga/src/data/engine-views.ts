/**
 * Projections du moteur ANTSIA vers les vues de DIASPORA.GA (`@diaspora-ga/features/data`)
 * — fonctions PURES, testées sans moteur. Le serveur a déjà allowlisté ce qu'il
 * rend ; ici, on ne fait que changer de forme, et une valeur hors forme (un pays
 * inconnu, une facette absente) fait retomber la vue au plus prudent.
 */
import type { MediaWithheld } from "@antsia/social-contracts/media"
import { isServableStatus } from "@antsia/social-domain/filePolicy"
import type { api } from "@convex/_generated/api"
import {
  admitsInFeedScope,
  type ContentModerationState,
  type ContentScope,
  type CountryCode,
  type DiasporaFacet,
  type FacetField,
  type FacetInput,
  type FacetProjection,
  type FeedRelation,
  type FeedScope,
  type PostAudience,
  isFieldVisibility,
  isResidenceCountry,
  parseContentScope,
} from "@diaspora-ga/domain"
import {
  type AccountView,
  type BookmarkView,
  type CommentThreadView,
  type CommentView,
  type ConsentView,
  type CountryHubView,
  maskDestination,
  type MemberBrowsePage,
  type MemberHitView,
  type MembershipView,
  type OpenCountryView,
  type OwnProfileView,
  type PostEventView,
  type PostLiveView,
  type PostMediaView,
  type PostMediaWithheld,
  type PostView,
  type PublishMediaInput,
  type PublishOutcome,
  type SharedPostView,
  ASSOCIATION_EVENT_NOTIFICATION_KINDS,
  COMMUNITY_NOTIFICATION_KINDS,
  CONTEXTUAL_NOTIFICATION_KINDS,
  LIVE_NOTIFICATION_KINDS,
  NOTIFICATION_KINDS,
  PAGE_GOVERNANCE_NOTIFICATION_KINDS,
  PAGE_TEAM_NOTIFICATION_KINDS,
  PAGE_TEAM_ROLES,
  ASSOCIATION_ANNOUNCEMENT_NOTIFICATION_KINDS,
  type PageTeamRole,
  SERVICE_NOTIFICATION_KINDS,
  type CommunityNoticeView,
  type InviteOutcome,
  type NoticeTarget,
  type NotificationKind,
  type NotificationOpeningView,
  type NotificationView,
  type ProfileImageView,
  type ProfileView,
  type RelationView,
  type SponsorDashboardView,
  type SuggestionView,
} from "@diaspora-ga/features/data"
import type { FunctionArgs, FunctionReturnType } from "convex/server"

type MyPerson = NonNullable<FunctionReturnType<typeof api.modules.people.persons.getMyPerson>>
type MyIdentity = NonNullable<FunctionReturnType<typeof api.modules.diaspora.membership.myIdentity>>
type MyMembership = NonNullable<FunctionReturnType<typeof api.modules.diaspora.membership.myMembership>>
type HubView = FunctionReturnType<typeof api.modules.diaspora.hubs.getCountryHub>
/** La vitrine publique des pays ouverts : sa projection stricte, sans la date du comptage des évènements. */
type OpenHubView = FunctionReturnType<typeof api.modules.diaspora.hubs.listOpenCountries>[number]
type FeedItem = FunctionReturnType<typeof api.modules.posts.posts.myFeed>["items"][number]
type EngineMedia = FeedItem["media"][number]
type DeclaredMedia = NonNullable<FunctionArgs<typeof api.modules.posts.posts.publish>["media"]>[number]
type SponsorDashboard = FunctionReturnType<typeof api.modules.diaspora.membership.sponsorDashboard>
type PublicProfile = NonNullable<FunctionReturnType<typeof api.modules.people.profile.getPublicProfile>>
type MemberFacet = NonNullable<FunctionReturnType<typeof api.modules.diaspora.profile.memberFacet>>
type MyConsents = FunctionReturnType<typeof api.modules.diaspora.membership.myConsents>
export type FacetArgs = FunctionArgs<typeof api.modules.diaspora.facet.updateMyFacet>["facet"]

/** La fiche personnelle reste lisible après retrait ; elle n'est jamais un DTO public. */
export function toOwnProfileView(person: MyPerson): OwnProfileView {
  return {
    personId: person._id,
    handle: person.handle ?? null,
    displayName: person.displayName ?? null,
    headline: person.headline ?? null,
    published: person.published,
    private: person.private,
  }
}

/** Le compte de la session : la porte d'entrée (IDN et sa garantie, ou compte léger à adresse masquée). */
export function toAccountView(person: MyPerson, identity: MyIdentity, email: string | null, verifiedPhone?: string | null): AccountView {
  const local: AccountView["local"] = verifiedPhone
    ? { kind: "phone", masked: maskDestination("phone", verifiedPhone) }
    : email ? { kind: "email", masked: maskDestination("email", email) } : null
  return {
    id: person._id,
    idn: identity.idn ? { loa: identity.idn.loa, ...(identity.idn.gaboneseNationality !== undefined ? { gaboneseNationality: identity.idn.gaboneseNationality } : {}) } : null,
    ...(identity.phoneVerified === true ? { phoneVerified: true } : {}),
    local: identity.idn === null && (!identity.phoneVerified || verifiedPhone) ? local : null,
    // Les prénom et nom d'IDN arrivent avec l'identité du moteur (PA4) ; proposés à l'accueil, jamais publiés d'office.
    nameHints: {},
    // Le thème du compte, s'il en a un (le moteur ne rend qu'un thème courant du contrat commun).
    ...(person.theme !== undefined ? { theme: person.theme } : {}),
    // La langue du compte, si la personne en a choisi une.
    ...(person.locale !== undefined ? { locale: person.locale } : {}),
  }
}

function toFacet(facet: MyMembership["facet"]): DiasporaFacet | null {
  if (!facet || !isResidenceCountry(facet.countryOfResidence)) return null
  return {
    countryOfResidence: facet.countryOfResidence,
    ...(facet.city !== undefined ? { city: facet.city } : {}),
    ...(facet.postSlug !== undefined ? { postSlug: facet.postSlug } : {}),
    associationIds: facet.associationIds,
    ...(facet.arrivedAt !== undefined ? { arrivedAt: facet.arrivedAt } : {}),
    helpAvailable: facet.helpAvailable,
    visibility: facet.visibility,
  }
}

/** L'adhésion de la session. Sans facette lisible, pas d'adhésion à montrer : l'accueil reprend la main. */
export function toMembershipView(person: MyPerson, membership: MyMembership): MembershipView | null {
  const facet = toFacet(membership.facet)
  if (!facet || !person.handle || !person.displayName) return null
  return {
    personId: person._id,
    handle: person.handle,
    displayName: person.displayName,
    status: membership.status,
    badges: membership.badges,
    facet,
    joinedAt: membership.joinedAt,
    verifiedSince: membership.verifiedSince,
    sponsoredBy: membership.sponsoredBy,
    attestation: membership.attestation,
    root: { network: "antsia", status: membership.root.status ?? "partie", derivedFrom: "diaspora-ga" },
    canPublish: membership.capabilities.includes("publish"),
    rateTier: membership.rateTier,
    directoryVisibility: membership.directoryVisibility,
    // EA-03 : l'écart que dit la tranche, seulement quand il existe (la relecture se déclenche alors).
    ...(membership.statusOutdated === true ? { statusOutdated: true } : {}),
  }
}

export function toOpenCountries(hubs: readonly OpenHubView[]): OpenCountryView[] {
  return hubs.flatMap((hub) =>
    isResidenceCountry(hub.country) ? [{ country: hub.country, counters: hub.counters, countersSource: "materialized" as const }] : [],
  )
}

/**
 * Le hub d'un pays : ses compteurs MATÉRIALISÉS par le passage nocturne (membres
 * sous seuil, associations et entreprises actives du pays — DG-007), jamais
 * comptés à la lecture. Ses pages se lisent par la capacité « pages »
 * (`diaspora.hubPages.listCountryPages`, bornée par nature, `toHubPagesView`) :
 * les listes du hub restent vides ici plutôt que recopiées. Les évènements d'un
 * pays se lisent par `associationEvents.useCountryEvents` (HB-02,
 * `diaspora.hubEvents.listCountryEvents`) : la liste jointe reste vide. Leur
 * compteur n'est « matérialisé » que si le passage nocturne l'a compté exactement
 * (`upcomingEventsComputedAt`) ; sinon il est « non mesuré » et l'écran ne montre
 * aucun nombre (EV-02). La date du dernier passage (`countersComputedAt`) est
 * reprise telle quelle (HB-05) : sans elle, aucun compteur ne se dit mesuré.
 */
export function toCountryHubView(hub: HubView, country: CountryCode): CountryHubView {
  return {
    country,
    open: hub.open,
    counters: hub.counters,
    countersSource: "materialized",
    countersComputedAt: typeof hub.countersComputedAt === "number" ? hub.countersComputedAt : null,
    officialPages: [],
    associations: [],
    companies: [],
    events: [],
    // Un moteur antérieur à HB-02 ne rend pas la date : sans elle, rien n'est mesuré.
    eventsSource: typeof hub.upcomingEventsComputedAt === "number" ? "materialized" : "unmeasured",
  }
}

/**
 * Le lieu d'une publication sans portée lisible (publiée avant que le moteur
 * porte pays et portée) : `diaspora` — c'est exactement ce que dit le domaine
 * d'un contenu sans pays.
 */
export const ENGINE_POST_SCOPE: ContentScope = Object.freeze({ reach: "diaspora" })

/** Portée et pays d'une publication, relus par la règle du domaine (le moteur les a déjà validés à l'écriture). */
function scopeOf(item: FeedItem): ContentScope {
  const scope = parseContentScope({ reach: item.reach ?? ENGINE_POST_SCOPE.reach, country: item.country })
  return scope.ok ? scope.value : ENGINE_POST_SCOPE
}

/** Pourquoi la ligne est dans MON fil, dit par le moteur : l'ordre de « Pour vous », jamais un droit de lecture. */
function relationOf(item: FeedItem): FeedRelation {
  return {
    own: item.isMine || item.reason === "own",
    connection: item.reason === "connection",
    follow: item.reason === "follow",
    followedPage: item.reason === "page",
    memberGroup: item.reason === "group",
  }
}

/**
 * L'audience du moteur dans les mots du domaine : les abonnés d'une page
 * (`followers`, lot des pages du moteur) sont l'audience `page`. Une audience
 * inconnue se dit restreinte, jamais publique.
 */
const ENGINE_AUDIENCES: Readonly<Record<string, PostAudience>> = Object.freeze({
  public: "public",
  connections: "connections",
  group: "group",
  followers: "page",
})

function audienceOf(audience: string): PostAudience {
  return ENGINE_AUDIENCES[audience] ?? "connections"
}

/**
 * Qui parle : une page (sa carte, son badge calculé — l'auteur est alors le
 * SIGNATAIRE, PD5) ou une personne par son profil publié.
 */
function authorOf(item: FeedItem): PostView["author"] {
  if (item.page) {
    return { kind: "page", id: item.page.pageId, handle: item.page.handle, displayName: item.page.name, badges: [item.page.badge] }
  }
  return {
    kind: "person",
    id: item.author.personId ?? "",
    handle: item.author.handle ?? "",
    displayName: item.author.displayName ?? "",
    badges: item.author.badges,
  }
}

/**
 * La raison d'une retenue, dans les mots de l'écran (A1, 25/11/2026) : l'analyse impossible
 * (`fileScanUnavailable`) reste une cause à part, jamais confondue avec un média délivré.
 */
export function toMediaWithheld(withheld: MediaWithheld | null | undefined): PostMediaWithheld | null {
  if (withheld === "fileScanPending") return "scan_pending"
  if (withheld === "fileScanUnavailable") return "scan_unavailable"
  if (withheld === "fileQuarantined") return "quarantined"
  return null
}

/** Un média tel que la garde des fichiers le délivre : son URL, ou la raison de sa retenue (sans adresse). */
export function toPostMediaView(media: EngineMedia): PostMediaView {
  const withheld = toMediaWithheld(media.withheld)
  return {
    kind: media.kind,
    url: withheld === null ? media.url : null,
    withheld,
    altText: media.altText ?? null,
    width: media.width ?? null,
    height: media.height ?? null,
  }
}

/** Un média déposé, déclaré à la publication ; le moteur confronte la déclaration au fichier stocké. */
export function toDeclaredMedia(item: PublishMediaInput): DeclaredMedia {
  const altText = item.altText.trim()
  return {
    storageId: item.upload.ref as DeclaredMedia["storageId"],
    kind: item.upload.kind,
    mimeType: item.upload.mimeType,
    sizeBytes: item.upload.sizeBytes,
    ...(item.upload.width !== undefined ? { width: item.upload.width } : {}),
    ...(item.upload.height !== undefined ? { height: item.upload.height } : {}),
    ...(item.upload.durationMs !== undefined ? { durationMs: item.upload.durationMs } : {}),
    ...(altText ? { altText } : {}),
  }
}

/** L'original cité, re-gardé par le moteur pour CE lecteur : une page parle en son nom, sinon la personne. */
export function toSharedPostView(share: NonNullable<FeedItem["share"]>): SharedPostView {
  if (!share.available) return { available: false }
  return {
    available: true,
    postId: share.postId,
    author: share.page
      ? { kind: "page", handle: share.page.handle, displayName: share.page.name }
      : { kind: "person", handle: share.author.handle, displayName: share.author.displayName },
    body: share.body,
    media: share.media.map(toPostMediaView),
    publishedAt: share.publishedAt,
  }
}

/**
 * Les états de modération que le moteur rend à l'AUTEUR de sa publication (FD-04) : ceux
 * de `moderationContentStates` qu'il peut encore lire. Un contenu retiré n'est servi à
 * personne, son auteur compris.
 */
export type EngineOwnPostModeration = "published" | "pending_review"

/**
 * L'état de modération d'une publication telle que le moteur la sert à CE lecteur (FD-04).
 * Le moteur ne sert à un autre lecteur que du publié (`canReadModeratedContent`) : l'état
 * « en relecture » n'est jamais montré qu'à l'auteur. Pour l'auteur, l'état vient du champ
 * `moderation` réservé à soi (issue [S1] de FD-04) ; tant que le moteur ne le rend pas,
 * rien n'est affirmé et la carte n'affiche aucun avis.
 */
export function postModerationOf(item: { readonly isMine: boolean; readonly moderation?: EngineOwnPostModeration | undefined }): ContentModerationState {
  return item.isMine && item.moderation === "pending_review" ? "pending_review" : "published"
}

/**
 * Ce que la publication est devenue à l'envoi (FD-04), tel que le moteur le rend. Sans
 * le champ `moderation` (issue [S1] de FD-04), l'état n'est pas connu : `null`, et le
 * composeur n'annonce ni « Publié. » ni « en relecture ».
 */
export function toPublishOutcome(result: { readonly postId: string; readonly moderation?: EngineOwnPostModeration | undefined }): PublishOutcome {
  return { moderation: result.moderation ?? null }
}

/** Lot A5 : le direct annoncé, tel que le moteur le relit à chaque lecture — sa référence, son statut, son titre. */
export function toPostLiveView(live: NonNullable<FeedItem["live"]>): PostLiveView {
  return { sessionId: live.sessionId, status: live.status, title: live.title }
}

/**
 * Lot A5 : l'évènement annoncé, relu à chaque lecture (statut, MA réponse). L'identifiant de ma
 * ligne d'invitation (`myParticipationId`) n'est pas repris : la carte de DIASPORA.GA ne répond pas
 * depuis le fil.
 */
export function toPostEventView(event: NonNullable<FeedItem["event"]>): PostEventView {
  return {
    eventId: event.eventId,
    title: event.title,
    startAt: event.startAt,
    endAt: event.endAt,
    timeZone: event.timeZone,
    status: event.status,
    myParticipation: event.myParticipation,
  }
}

export function toPostView(item: FeedItem): PostView {
  return {
    id: item._id,
    ...(item.eventGalleryId === undefined ? {} : { eventGalleryId: item.eventGalleryId }),
    author: authorOf(item),
    body: item.body,
    media: item.media.map(toPostMediaView),
    share: item.share ? toSharedPostView(item.share) : null,
    shareCount: item.shareCount,
    scope: scopeOf(item),
    audience: audienceOf(item.audience),
    visibility: item.visibility,
    moderation: postModerationOf(item),
    createdAt: item.publishedAt,
    reactionCount: item.reactions.total,
    commentCount: item.commentCount,
    myReaction: item.reactions.mine,
    isMine: item.isMine,
    bookmarked: item.viewer.bookmarked,
    // FD-10 : la marque `notify` du lecteur, rendue par le moteur avec ses signets.
    notifying: item.viewer.notifying,
    edited: item.editedAt !== null,
    editedAt: item.editedAt,
    // Lot A5 : le direct et l'évènement annoncés, relus par le moteur ; absents (ou `null`), la carte reste ordinaire.
    ...(item.live ? { live: toPostLiveView(item.live) } : {}),
    ...(item.event ? { event: toPostEventView(item.event) } : {}),
  }
}

/** Le fil d'une portée : ce que le moteur rend au lecteur, trié par la règle du domaine (`admitsInFeedScope`). */
export function toFeed(items: readonly FeedItem[], scope: FeedScope, viewerCountry: CountryCode): PostView[] {
  return items.filter((item) => admitsInFeedScope(scope, { scope: scopeOf(item), relation: relationOf(item) }, viewerCountry)).map(toPostView)
}

/**
 * Le mur d'un auteur : l'épinglée d'abord, jamais deux fois. Chaque publication du mur dit si elle
 * est l'épinglée (FD-10) ; le moteur ne rend l'épingle qu'en première page, les suivantes n'en ont pas.
 */
export function toWall(wall: { readonly items: readonly FeedItem[]; readonly pinned: FeedItem | null }): PostView[] {
  const pinned = wall.pinned
  return [...(pinned ? [pinned] : []), ...wall.items.filter((item) => item._id !== pinned?._id)].map((item) => ({
    ...toPostView(item),
    pinned: item._id === pinned?._id,
  }))
}

export function toSponsorDashboardView(dashboard: SponsorDashboard): SponsorDashboardView {
  return {
    eligible: dashboard.eligible,
    code: dashboard.code,
    refusal: dashboard.refusal,
    remaining: dashboard.remaining,
    windowDays: dashboard.windowDays,
    seniorityReachedAt: dashboard.seniorityReachedAt,
    given: dashboard.given.map((row) => ({
      id: row._id,
      sponsored: row.sponsored,
      createdAt: row.createdAt,
      revokedAt: row.revokedAt,
    })),
  }
}

export function toConsentViews(consents: MyConsents): ConsentView[] {
  return consents.map((consent) => ({
    purpose: consent.purpose,
    granted: consent.granted,
    recordedAt: consent.recordedAt,
    textVersion: consent.textVersion,
  }))
}

/** La saisie de facette au format des arguments du moteur : listes copiées, niveaux inconnus écartés. */
export function toFacetArgs(input: FacetInput): FacetArgs {
  const visibility: NonNullable<FacetArgs["visibility"]> = {}
  for (const [field, level] of Object.entries(input.visibility ?? {})) {
    if (level !== undefined && isFieldVisibility(level)) visibility[field as FacetField] = level
  }
  return {
    countryOfResidence: input.countryOfResidence,
    ...(input.city !== undefined ? { city: input.city } : {}),
    ...(input.associationIds !== undefined ? { associationIds: [...input.associationIds] } : {}),
    ...(input.arrivedAt !== undefined ? { arrivedAt: input.arrivedAt } : {}),
    ...(input.helpAvailable !== undefined ? { helpAvailable: input.helpAvailable } : {}),
    ...(Object.keys(visibility).length > 0 ? { visibility } : {}),
  }
}

/** Une projection de facette reçue du moteur : un pays inconnu est écarté, jamais deviné. */
function toFacetProjection(projection: Omit<FacetProjection, "countryOfResidence"> & { readonly countryOfResidence?: string }): FacetProjection {
  const { countryOfResidence, ...rest } = projection
  return { ...rest, ...(countryOfResidence !== undefined && isResidenceCountry(countryOfResidence) ? { countryOfResidence } : {}) }
}

/**
 * Le profil d'un membre : identité publique du moteur (`getPublicProfile`),
 * facette projetée pour le lecteur (`memberFacet`) et mur de l'auteur
 * (`personPosts`). Le nom du poste arrive avec les pages (PD5).
 */
function toProfileImage(image: PublicProfile["avatar"] | undefined): ProfileImageView | null {
  if (!image || (image.url === null && image.withheld === null)) return null
  return { url: image.withheld === null ? image.url : null, withheld: image.withheld }
}

export function toProfileView(profile: PublicProfile, member: MemberFacet, posts: readonly PostView[] = []): ProfileView {
  const facet = toFacetProjection(member.facet)
  return {
    personId: profile.personId,
    handle: profile.handle,
    displayName: profile.displayName,
    headline: profile.headline,
    avatar: toProfileImage(profile.avatar),
    cover: toProfileImage(profile.cover),
    badges: profile.badges,
    facet,
    ...(member.fanCount !== undefined ? { fanCount: member.fanCount } : {}),
    publicFacet: member.preview ? toFacetProjection(member.preview) : facet,
    postName: null,
    isSelf: profile.isMe,
    posts,
  }
}

type DirectoryHit = FunctionReturnType<typeof api.modules.diaspora.directory.searchMembers>[number]

/** Un membre trouvé dans l'annuaire de la tranche : la facette déjà projetée pour le lecteur, un pays inconnu écarté. */
export function toMemberHitView(hit: DirectoryHit): MemberHitView {
  return {
    personId: hit.personId,
    handle: hit.handle,
    displayName: hit.displayName,
    headline: hit.headline,
    badges: hit.badges,
    facet: toFacetProjection(hit.facet),
  }
}

type DirectoryBrowsePage = FunctionReturnType<typeof api.modules.diaspora.directory.browseMembers>

/**
 * CH-816 P3 — une fenêtre du parcours de l'annuaire : les mêmes cartes que la recherche
 * (`toMemberHitView`), et la suite du serveur. Une suite sans curseur se lit comme une fin :
 * jamais une lecture sans fin.
 */
export function toMemberBrowsePage(dto: DirectoryBrowsePage): MemberBrowsePage {
  const isDone = dto.isDone || dto.continueCursor.length === 0
  return { items: dto.page.map(toMemberHitView), continueCursor: isDone ? null : dto.continueCursor, isDone }
}

type EngineSuggestion = FunctionReturnType<typeof api.modules.diaspora.suggestions.forMe>[number]

/** Une suggestion de la tranche : la facette déjà projetée pour le lecteur, et ce qui rapproche. */
export function toSuggestionView(item: EngineSuggestion): SuggestionView {
  return { ...toMemberHitView(item), reasons: item.reasons }
}

type ConnectionWith = FunctionReturnType<typeof api.modules.graph.connections.connectionWith>

/**
 * Ma relation avec une personne, depuis le graphe du moteur. Une demande refusée
 * se lit « aucune relation » : le moteur permet de redemander. Un blocage posé
 * par l'autre est déjà rendu « none » par le moteur.
 *
 * Bloquer retire au moteur les abonnements de la paire, dans les deux sens
 * (PF-01) : sous mon blocage, l'écran ne montre jamais « abonné », même le temps
 * que `isFollowing` soit relu. Débloquer ne rétablit rien : après le déblocage,
 * la vue est celle que rend le moteur, sans relation ni abonnement (RP-03).
 */
export function toRelationView(connection: ConnectionWith, following: boolean): RelationView {
  switch (connection.state) {
    case "none":
    case "declined":
      return { connection: "none", connectionId: null, following }
    case "blocked_by_me":
      return { connection: "blocked_by_me", connectionId: connection.connectionId, following: false }
    default:
      return { connection: connection.state, connectionId: connection.connectionId, following }
  }
}

type EngineNotification = FunctionReturnType<typeof api.modules.notifications.bell.paginateNotifications>["page"][number]

const SPOKEN_KINDS: ReadonlySet<string> = new Set(NOTIFICATION_KINDS)

type ServiceNoticeView = import("@diaspora-ga/features/data").ServiceNoticeView

/** Les avis de mise en relation (DG-010, DG-015, DG-016) : leur cible vient du moteur, relue avec les droits du lecteur. */
const SERVICE_NOTICE_KINDS: ReadonlySet<string> = new Set(SERVICE_NOTIFICATION_KINDS)

/** La cible d'un avis de mise en relation, telle que le moteur l'a relue : un interlocuteur et des références, jamais un contenu. */
function toServiceNoticeView(notice: EngineNotification["serviceNotice"]): ServiceNoticeView | null {
  return notice ? { audience: notice.audience, requestId: notice.requestId, pageHandle: notice.pageHandle } : null
}

/** Les avis de la vie communautaire (vague H) : l'objet qu'ils ouvrent, relu par le moteur avec les droits du lecteur. */
const COMMUNITY_NOTICE_KINDS: ReadonlySet<string> = new Set(COMMUNITY_NOTIFICATION_KINDS)

/** Les avis d'un évènement d'association (rappel ; EV-03 : annulation, place obtenue) : sans acteur, ils mènent à la fiche. */
const ASSOCIATION_EVENT_NOTICE_KINDS: ReadonlySet<string> = new Set(ASSOCIATION_EVENT_NOTIFICATION_KINDS)

/** Les avis d'une conversation de mise en relation (CC-2b) : le fil est leur seul sujet. */
const CONTEXTUAL_NOTICE_KINDS: ReadonlySet<string> = new Set(CONTEXTUAL_NOTIFICATION_KINDS)

function toCommunityNoticeView(notice: EngineNotification["communityNotice"]): CommunityNoticeView | null {
  return notice ? { audience: notice.audience, opens: notice.opens, objectId: notice.objectId, pageHandle: notice.pageHandle } : null
}

/**
 * NP-04 : les invitations dont le serveur pose la RÉSOLUTION dans la transaction qui tranche
 * (groupe thématique, évènement personnel ; PG-01 : signer pour une page). Comparées comme
 * chaînes : un genre que ce moteur ne déclare pas encore ne casse pas le typage.
 */
const RESOLVED_INVITE_KINDS: ReadonlySet<string> = new Set(["thematic_group_invite", "event_invite", "page_signatory_invite", "group_added", "live_invite", "live_antenna_invite"])

/** IM-04 : les avis d'un groupe de discussion d'iCom (message, invitation) — le fil est leur seul sujet. */
const GROUP_THREAD_NOTICE_KINDS: ReadonlySet<string> = new Set(["group_message", "group_added"])

/** NP-04 · PG-01 : les avis de gouvernance d'une page, menés à la page relue pour le lecteur. */
const PAGE_GOVERNANCE_NOTICE_KINDS: ReadonlySet<string> = new Set(PAGE_GOVERNANCE_NOTIFICATION_KINDS)

/**
 * AS-10 du moteur (antsia#184) : un changement de rôle dans l'équipe d'une page, mené à la page
 * relue pour le lecteur (destination typée « page »). Comparé comme chaîne : un moteur qui ne
 * déclare pas encore ce genre ne casse pas le typage.
 */
const PAGE_ROLE_NOTICE_KINDS: ReadonlySet<string> = new Set(PAGE_TEAM_NOTIFICATION_KINDS)

/**
 * AS-09 du moteur (antsia#179) : l'annonce d'une association, menée à son groupe. Le moteur sert la
 * carte publique de l'association et le groupe (destination typée « thematicGroup ») tant que le
 * lecteur lit l'annonce ; l'adresse vient de la carte, seulement quand le groupe est servi.
 */
const ANNOUNCEMENT_NOTICE_KINDS: ReadonlySet<string> = new Set(ASSOCIATION_ANNOUNCEMENT_NOTIFICATION_KINDS)

/** Le groupe d'une destination typée `thematicGroup`, lu sans dépendre de sa déclaration. */
function servesThematicGroup(target: unknown): boolean {
  if (typeof target !== "object" || target === null) return false
  const typed = target as { readonly kind?: unknown; readonly groupId?: unknown }
  return typed.kind === "thematicGroup" && typeof typed.groupId === "string" && typed.groupId !== ""
}

/** Le rôle actuel relu par le moteur (`pageRole`), lu sans dépendre de sa déclaration ; une valeur inconnue n'en est pas un. */
function pageRoleOf(item: unknown): PageTeamRole | null {
  if (typeof item !== "object" || item === null) return null
  const role = (item as { readonly pageRole?: unknown }).pageRole
  return typeof role === "string" && (PAGE_TEAM_ROLES as readonly string[]).includes(role) ? (role as PageTeamRole) : null
}

/**
 * IC-09 du moteur (antsia#204) : un message à deux, mené à SA conversation (destination typée
 * `personalThread`). Comparé comme chaîne : un moteur qui ne déclare pas encore ce genre ne casse
 * pas le typage, et l'avis ne s'y présente simplement jamais.
 */
const PERSONAL_THREAD_NOTICE_KINDS: ReadonlySet<string> = new Set(["personal_message"])

/**
 * Lot `live` du moteur : les avis d'un live (démarrage, invitations, replay publié) désignent la
 * SESSION (sujet `liveSession`), relue avec sa garde par la page du live. Le moteur ne sert pas son
 * titre dans l'avis : la vue n'en porte pas.
 */
const LIVE_NOTICE_KINDS: ReadonlySet<string> = new Set(LIVE_NOTIFICATION_KINDS)

/** La session d'un avis de live : seulement un sujet `liveSession` ; tout autre sujet, aucune. */
function liveSessionOf(subject: { readonly kind: string; readonly id: string } | null): string | null {
  return subject?.kind === "liveSession" && subject.id !== "" ? subject.id : null
}

/** L'issue d'une invitation d'après la résolution du serveur ; annulée ou expirée, elle n'est plus d'actualité. */
function resolutionOutcome(resolution: EngineNotification["resolution"]): InviteOutcome | null {
  switch (resolution?.kind) {
    case undefined:
      return null
    case "accepted":
      return "accepted"
    case "declined":
      return "declined"
    case "maybe":
      return "maybe"
    case "cancelled":
    case "expired":
      return "gone"
  }
}

/**
 * L'adresse de la page d'une destination typée `page` (PG-01 du moteur, PR antsia 144), lue sans
 * dépendre de sa déclaration : tant que ce moteur ne la sert pas, aucune adresse.
 */
function pageTargetHandle(target: unknown): string | null {
  if (typeof target !== "object" || target === null) return null
  const typed = target as { readonly kind?: unknown; readonly pageHandle?: unknown }
  return typed.kind === "page" && typeof typed.pageHandle === "string" && typed.pageHandle !== "" ? typed.pageHandle : null
}

/**
 * Le fil d'une destination typée `personalThread` (IC-09 du moteur), lu sans dépendre de sa
 * déclaration : tant que ce moteur ne la sert pas, aucun fil.
 */
function personalThreadTarget(target: unknown): string | null {
  if (typeof target !== "object" || target === null) return null
  const typed = target as { readonly kind?: unknown; readonly threadId?: unknown }
  return typed.kind === "personalThread" && typeof typed.threadId === "string" && typed.threadId !== "" ? typed.threadId : null
}

/**
 * Un avis de la cloche du moteur. Un genre que DIASPORA.GA ne sait pas dire se dit
 * « nouvelle activité » ; une demande de relation porte son état VIVANT (encore à
 * trancher par moi, acceptée, refusée, ou disparue).
 */
export function toNotificationView(item: EngineNotification): NotificationView {
  const kind = (SPOKEN_KINDS.has(item.kind) ? item.kind : "other") as NotificationKind
  const invite = item.inviteState
  const subject = item.subject
  const pendingConnectionId =
    item.kind === "connection_request" && invite?.status === "requested" && invite.iAmRecipient && subject?.kind === "connection" ? subject.id : null
  const connectionOutcome =
    item.kind !== "connection_request" || !invite || invite.status === "requested"
      ? null
      : invite.status === "accepted"
        ? "accepted"
        : invite.status === "declined"
          ? "declined"
          : "gone"
  const inviteOutcome = RESOLVED_INVITE_KINDS.has(item.kind) ? resolutionOutcome(item.resolution) : connectionOutcome
  return {
    id: item.notificationId,
    kind,
    actor: !ASSOCIATION_EVENT_NOTICE_KINDS.has(item.kind) && item.actor?.handle && item.actor.displayName ? { handle: item.actor.handle, displayName: item.actor.displayName } : null,
    createdAt: item.createdAt,
    read: item.readAt !== null,
    pendingConnectionId,
    inviteOutcome,
    postId: subject?.kind === "post" ? subject.id : null,
    ...(ASSOCIATION_EVENT_NOTICE_KINDS.has(item.kind) ? { associationEvent: subject?.kind === "event" && item.associationEvent?.eventId === subject.id ? { eventId: item.associationEvent.eventId, pageHandle: item.associationEvent.pageHandle } : null } : {}),
    ...(SERVICE_NOTICE_KINDS.has(item.kind) ? { serviceNotice: toServiceNoticeView(item.serviceNotice) } : {}),
    ...(COMMUNITY_NOTICE_KINDS.has(item.kind) ? { communityNotice: toCommunityNoticeView(item.communityNotice) } : {}),
    // P16 · G9 : la carte de la page porteuse n'est servie qu'au signataire vivant d'un dossier de page ; sinon « Mes données ».
    ...(item.kind === "moderation_decision" ? { moderationDecision: { pageHandle: item.page?.handle ?? null } } : {}),
    // CC-6 : le fil d'une conversation de mise en relation, relu pour le destinataire par le moteur.
    ...(CONTEXTUAL_NOTICE_KINDS.has(item.kind) ? { contextualThreadId: subject?.kind === "contextualThread" ? subject.id : null } : {}),
    // NP-04 : la page suivie qui a publié, par sa carte publique relue (son nom dit qui parle).
    ...(item.kind === "page_post" ? { page: item.page ? { handle: item.page.handle, name: item.page.name } : null } : {}),
    // AS-09 : l'association qui annonce (carte publique relue) et son groupe, servi au lecteur ; jamais l'annonce.
    ...(ANNOUNCEMENT_NOTICE_KINDS.has(item.kind)
      ? { page: item.page ? { handle: item.page.handle, name: item.page.name } : null, governancePageHandle: item.page && servesThematicGroup(item.target) ? item.page.handle : null }
      : {}),
    // AS-10 : la page de l'équipe (carte publique relue), le rôle actuel du lecteur et la page où lire l'équipe.
    ...(PAGE_ROLE_NOTICE_KINDS.has(item.kind)
      ? { page: item.page ? { handle: item.page.handle, name: item.page.name } : null, pageRole: pageRoleOf(item), governancePageHandle: pageTargetHandle(item.target) }
      : {}),
    // NP-04 : l'album publié, sur le profil de son auteur.
    ...(item.kind === "album_published" ? { albumId: subject?.kind === "album" ? subject.id : null } : {}),
    // NP-04 : un fichier retenu que l'analyse a depuis libéré (statut vivant relu par le serveur).
    ...(item.kind === "file_withheld" ? { fileReleased: isServableStatus(item.fileScanStatus) } : {}),
    // NP-04 · PG-01 : la page d'un avis de gouvernance, lisible par le destinataire à l'instant.
    ...(PAGE_GOVERNANCE_NOTICE_KINDS.has(item.kind) ? { governancePageHandle: pageTargetHandle(item.target) } : {}),
    // IM-04 : le fil de groupe d'iCom, relu avec sa garde à l'ouverture (jamais un message).
    ...(GROUP_THREAD_NOTICE_KINDS.has(item.kind) ? { groupThreadId: subject?.kind === "groupThread" ? subject.id : null } : {}),
    // IC-09 : la conversation à deux de l'expéditeur, relue pour le destinataire (jamais le message).
    ...(PERSONAL_THREAD_NOTICE_KINDS.has(item.kind) ? { personalThreadId: personalThreadTarget(item.target) } : {}),
    // Lot `live` : la session du live, que sa page relit avec sa garde (direct ou replay) ; jamais son titre.
    ...(LIVE_NOTICE_KINDS.has(item.kind) ? { liveSessionId: liveSessionOf(subject) } : {}),
  }
}

type EngineOpening = FunctionReturnType<typeof api.modules.notifications.open.resolveOpenTarget>
type EngineOpenTarget = Extract<NonNullable<EngineOpening>, { channel: "notification" }>["target"]

/** La page des décisions d'un avis de modération (destination typée relue), ou rien sans destination de décision. */
function openedModerationDecision(target: EngineOpenTarget): NoticeTarget["moderationDecision"] {
  if (target?.kind === "pageModerationDecisions") return { pageHandle: target.pageHandle }
  if (target?.kind === "personalDecisions") return { pageHandle: null }
  return undefined
}

/**
 * DS-14 (ouverture) : la destination d'une notification poussée, relue par le moteur à l'instant
 * (`notifications/open:resolveOpenTarget`), dans la forme qu'un lien d'avis lit (`NoticeTarget`).
 * Mêmes sujets que la ligne de la cloche ; les destinations typées relues pour le lecteur (mise en
 * relation, vie communautaire, décisions, page, message à deux) ; la session d'un live. Un avis d'évènement d'association
 * n'y porte pas l'adresse de sa page : il retombe sur le repli neutre. `null` reste `null`.
 */
export function toNotificationOpeningView(opening: EngineOpening): NotificationOpeningView | null {
  if (opening === null) return null
  if (opening.channel === "call") return { channel: "call", ringing: opening.ringing }
  const kind = (SPOKEN_KINDS.has(opening.kind) ? opening.kind : "other") as NotificationKind
  const { subject, target } = opening
  const decision = opening.kind === "moderation_decision" ? openedModerationDecision(target) : undefined
  const notice: NoticeTarget = {
    kind,
    actor: opening.actorHandle ? { handle: opening.actorHandle } : null,
    postId: subject?.kind === "post" ? subject.id : null,
    ...(ASSOCIATION_EVENT_NOTICE_KINDS.has(opening.kind) ? { associationEvent: null } : {}),
    ...(SERVICE_NOTICE_KINDS.has(opening.kind)
      ? { serviceNotice: target?.kind === "diasporaServiceNotice" ? { audience: target.audience, requestId: target.requestId, pageHandle: target.pageHandle } : null }
      : {}),
    ...(COMMUNITY_NOTICE_KINDS.has(opening.kind)
      ? { communityNotice: target?.kind === "diasporaCommunityNotice" ? { audience: target.audience, opens: target.opens, objectId: target.objectId, pageHandle: target.pageHandle } : null }
      : {}),
    // P16 · G9 : les décisions de la page dont je signe, ou les miennes ; sans destination de décision, le repli.
    ...(decision !== undefined ? { moderationDecision: decision } : {}),
    ...(CONTEXTUAL_NOTICE_KINDS.has(opening.kind) ? { contextualThreadId: subject?.kind === "contextualThread" ? subject.id : null } : {}),
    ...(opening.kind === "album_published" ? { albumId: subject?.kind === "album" ? subject.id : null } : {}),
    ...(PAGE_GOVERNANCE_NOTICE_KINDS.has(opening.kind) || PAGE_ROLE_NOTICE_KINDS.has(opening.kind) ? { governancePageHandle: pageTargetHandle(target) } : {}),
    ...(GROUP_THREAD_NOTICE_KINDS.has(opening.kind) ? { groupThreadId: subject?.kind === "groupThread" ? subject.id : null } : {}),
    ...(PERSONAL_THREAD_NOTICE_KINDS.has(opening.kind) ? { personalThreadId: personalThreadTarget(target) } : {}),
    ...(LIVE_NOTICE_KINDS.has(opening.kind) ? { liveSessionId: liveSessionOf(subject) } : {}),
  }
  return { channel: "notice", notice }
}

type EngineComment = FunctionReturnType<typeof api.modules.engagement.engagement.paginateComments>["page"][number]
type EngineReply = EngineComment["replies"][number]

/**
 * AS-10 : le moteur pose `canRemove: true` quand le lecteur peut retirer ce commentaire
 * (le sien, l'auteur d'une publication personnelle, l'équipe vivante d'une page) et
 * l'omet sinon ; seule la valeur `true` ouvre le geste.
 */
function removableByReader(item: { readonly commentId: string; readonly canRemove?: boolean | undefined }): boolean {
  return item.canRemove === true
}

/** Un commentaire du moteur : l'auteur par son profil publié (nom neutre s'il est retiré), jamais un corps relu ailleurs. */
export function toCommentView(item: EngineReply): CommentView {
  return {
    id: item.commentId,
    author: { personId: item.author.personId, handle: item.author.handle, displayName: item.author.displayName },
    body: item.body,
    createdAt: item.createdAt,
    edited: item.editedAt !== null,
    isMine: item.isMine,
    ...(removableByReader(item) ? { canRemove: true } : {}),
  }
}

export function toCommentThreadView(item: EngineComment): CommentThreadView {
  return { ...toCommentView(item), replyCount: item.replyCount, replies: item.replies.map(toCommentView) }
}

type EngineBookmark = FunctionReturnType<typeof api.modules.marks.marks.paginateBookmarks>["page"][number]

/** Un signet du moteur : la page quand elle parle, sinon la personne par son profil publié. */
export function toBookmarkView(item: EngineBookmark): BookmarkView {
  return {
    postId: item.postId,
    author: item.page
      ? { kind: "page", handle: item.page.handle, displayName: item.page.name }
      : { kind: "person", handle: item.author.handle, displayName: item.author.displayName },
    body: item.body,
    publishedAt: item.publishedAt,
    markedAt: item.markedAt,
  }
}

// ═══════════════════════════════════════════════════════════════
// Pages (DG-007, chantier « pages ») — fiche, annuaire, listes du hub
// ═══════════════════════════════════════════════════════════════

type PageView = import("@diaspora-ga/features/data").PageView
type PageDetailView = import("@diaspora-ga/features/data").PageDetailView
type PageDirectoryEntry = import("@diaspora-ga/features/data").PageDirectoryEntry
type PageDirectoryPage = import("@diaspora-ga/features/data").PageDirectoryPage
type HubPagesView = import("@diaspora-ga/features/data").HubPagesView
type EngineTrustBadge = import("@diaspora-ga/domain").TrustBadge
type EnginePageTrust = import("@diaspora-ga/domain").PageTrustLevel

type EnginePage = NonNullable<FunctionReturnType<typeof api.modules.pages.pages.getPage>>
type EnginePageWall = FunctionReturnType<typeof api.modules.pages.pages.pagePosts>
type EnginePageSummary = FunctionReturnType<typeof api.modules.pages.pages.paginateDiscover>["page"][number]
type EngineHubPages = FunctionReturnType<typeof api.modules.diaspora.hubPages.listCountryPages>
type EngineHubPage = EngineHubPages["associations"][number]
type EnginePageStanding = FunctionReturnType<typeof api.modules.diaspora.hubPages.pageStanding>
type EnginePageCard = Pick<EnginePage, "pageId" | "handle" | "name" | "shortName" | "logoUrl" | "badge" | "ownerKind" | "country">
  & { readonly city?: EnginePage["city"] | undefined; readonly associationType?: EnginePage["associationType"] | undefined; readonly sector?: EnginePage["sector"] | undefined }

/** La confiance d'une page se lit dans son badge, calculé par le moteur depuis elle (jamais déclaré). */
function pageTrustOf(badge: EngineTrustBadge): EnginePageTrust {
  return badge === "official" || badge === "verified" ? badge : "community"
}

/**
 * La carte allowlistée d'une page du moteur, dans les mots de DIASPORA.GA : le
 * logo tel que la garde des fichiers le délivre, un pays hors diaspora écarté
 * (jamais deviné), la ville et la catégorie déclarées par la page quand elles existent.
 */
function toEnginePageView(card: EnginePageCard, extra: { readonly description: string | null; readonly followerCount: number; readonly claimable: boolean }): PageView {
  return {
    id: card.pageId,
    handle: card.handle,
    name: card.name,
    ownerKind: card.ownerKind,
    trust: pageTrustOf(card.badge),
    badge: card.badge,
    country: card.country !== null && isResidenceCountry(card.country) ? card.country : null,
    city: card.city ?? null,
    ...(card.associationType != null ? { associationType: card.associationType } : {}),
    ...(card.sector != null ? { sector: card.sector } : {}),
    description: extra.description ?? "",
    followers: extra.followerCount,
    claimable: extra.claimable,
    shortName: card.shortName,
    logoUrl: card.logoUrl,
  }
}

/**
 * La fiche d'une page : la projection de `getPage` (compteurs de l'agrégat,
 * bannière par la garde des fichiers, rôle VIVANT et abonnement du lecteur), la
 * première fenêtre du mur projetée comme le fil, la revendicabilité jugée par la
 * tranche et (AS-11a) l'absence de responsable, un booléen seulement. Le moteur n'a
 * pas d'organisateur « page » : aucun évènement inventé.
 */
export function toPageDetailView(page: EnginePage, wall: EnginePageWall, standing: EnginePageStanding): PageDetailView {
  return {
    page: toEnginePageView(page, { description: page.description, followerCount: page.followerCount, claimable: standing?.claimable ?? false }),
    bannerUrl: page.bannerUrl,
    postCount: page.postCount,
    posts: wall.items.map(toPostView),
    morePosts: wall.nextCursor !== null,
    // Sans réponse de la tranche, rien n'est affirmé : la page n'est pas dite sans responsable.
    orphan: standing?.orphan === true,
    events: [],
    viewer: { role: page.viewer.role, following: page.viewer.following },
  }
}

/** Une ligne de l'annuaire du moteur ; il ne dit pas la revendicabilité (la fiche la dit). */
export function toPageDirectoryEntry(row: EnginePageSummary): PageDirectoryEntry {
  return { ...toEnginePageView(row, { description: row.description, followerCount: row.followerCount, claimable: false }), following: row.following }
}

/** Une fenêtre de l'annuaire : la fin se lit dans `isDone`, jamais dans une fenêtre vide. */
export function toPageDirectoryPage(result: { readonly page: readonly EnginePageSummary[]; readonly isDone: boolean; readonly continueCursor: string }): PageDirectoryPage {
  return { items: result.page.map(toPageDirectoryEntry), isDone: result.isDone, continueCursor: result.isDone ? null : result.continueCursor }
}

/** Les pages publiées et lisibles d'un pays (tranche `diaspora`), par nature, bornées. */
export function toHubPagesView(hub: EngineHubPages, country: CountryCode): HubPagesView {
  const view = (row: EngineHubPage) => toEnginePageView(row, row)
  return {
    country,
    officialPages: hub.officialPages.map(view),
    associations: hub.associations.map(view),
    companies: hub.companies.map(view),
    more: hub.more,
  }
}
