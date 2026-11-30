/**
 * Projections du fournisseur de démonstration — fonctions PURES de l'état.
 * Elles appliquent les mêmes règles que le moteur appliquera, prises dans
 * `@diaspora-ga/domain` : statut dérivé des faits, badges calculés, visibilité
 * `network`, portées du fil, refus indistinct (un profil introuvable et un
 * profil inaccessible rendent la même chose : `null`).
 */
import { isProfileDiscoverable, isProfilePublished } from "@antsia/social-domain/content"
import {
  admitsInFeedScope,
  capabilitiesOf,
  countsAsHubMember,
  countsInSponsorshipWindow,
  deriveMembershipStatus,
  DIRECTORY_PAGE_SIZE_MAX,
  sponsorSeniorityWaived,
  isCountryOpen,
  isListedInDirectoryFor,
  matchesDirectoryCountry,
  isReadableByOthers,
  isShownInHub,
  pageTrustLevel,
  personBadges,
  presentHubCounters,
  projectFacet,
  rankSuggestions,
  sponsorStanding,
  suggestionReasons,
  writeRateTier,
  type ConsentPurpose,
  type CountryCode,
  type FeedScope,
  type MembershipStatus,
  type PageTrustLevel,
  type TrustBadge,
} from "@diaspora-ga/domain"
import { CONSENT_PURPOSES, CONSENT_TEXT_VERSIONS, isConsentActive } from "@diaspora-ga/domain"

import type {
  AuthorView,
  BookmarkView,
  CommentPageView,
  CommentThreadView,
  CommentView,
  ConsentView,
  CountryHubView,
  EventView,
  MemberHitView,
  MembershipView,
  OpenCountryView,
  OwnProfileView,
  PageDetailView,
  PageView,
  PageViewerRole,
  PostMediaView,
  PostView,
  ProfileView,
  SessionView,
  SharedPostView,
  NotificationView,
  NotificationsPageView,
  RelationView,
  SponsorDashboardView,
  SuggestionView,
  UnreadCountView,
} from "../data/types"
import { COMMENT_REPLIES_PAGE, COMMENT_REPLIES_PREVIEW, COMMENTS_PAGE, MEMBER_SEARCH_MIN_LENGTH, NOTIFICATIONS_PAGE_SIZE } from "../data/types"
import { maskDestination } from "../data/mask"
import { PAGE_DIRECTORY_QUERY_MIN_LENGTH, type HubPagesView, type PageDirectoryEntry, type PageDirectoryRequest } from "../data/pages-port"
import type { DemoAccountView } from "../data/port"
import { demoIllustrationUrl } from "./illustrations"
import type { DemoComment, DemoNotification, DemoPage, DemoPost, DemoState } from "./state"

/** Les champs gardés pour soi ne sont jamais une projection d'acteur public. */
function publishedProfile(state: DemoState, personId: string) {
  const person = state.persons[personId]
  return person?.profile && isProfilePublished(person) ? person.profile : null
}

export function ownProfileView(state: DemoState, personId: string): OwnProfileView | null {
  const person = state.persons[personId]
  if (!person) return null
  return {
    personId,
    handle: person.profile?.handle ?? null,
    displayName: person.profile?.displayName ?? null,
    headline: person.profile?.headline ?? null,
    published: Boolean(person.profile) && isProfilePublished(person),
    private: person.privateAt !== undefined,
  }
}

export function statusOf(state: DemoState, personId: string, now: number): MembershipStatus | null {
  const membership = state.memberships[personId]
  return membership ? deriveMembershipStatus(membership.grounds, now) : null
}

export function badgesOfPerson(state: DemoState, personId: string, now: number): TrustBadge[] {
  const person = state.persons[personId]
  const membership = state.memberships[personId]
  return personBadges({
    ...(person?.idn ? { idnLoa: person.idn.loa } : {}),
    consularAttestation: membership?.grounds.consularAttestation ?? false,
    administrationLink: person?.administrationLink ?? false,
    ...(membership ? { membershipStatus: deriveMembershipStatus(membership.grounds, now) } : {}),
  })
}

/** Aucun abonnement local à une page (la démonstration les tient à côté de l'état, `demo/pages.ts`). */
export const NO_PAGE_FOLLOWS: ReadonlySet<string> = new Set()

/** La clé d'un abonnement local : [qui suit, quelle page]. */
export function pageFollowKey(personId: string, pageId: string): string {
  return `${personId}|${pageId}`
}

/** Les abonnés locaux d'une page — comptés, jamais devinés. */
export function localPageFollowers(follows: ReadonlySet<string>, pageId: string): number {
  let count = 0
  for (const key of follows) if (key.endsWith(`|${pageId}`)) count += 1
  return count
}

/**
 * Une page fictive telle que la lit un membre. Sans contexte, les abonnés du jeu
 * fictif (zéro) et la revendicabilité de la règle du domaine ; la capacité
 * « pages » y joint les abonnements locaux et le rôle du lecteur.
 */
export function pageView(page: DemoPage, context: { readonly follows?: ReadonlySet<string> } = {}): PageView {
  const trust = pageTrustLevel({ ownerKind: page.ownerKind, source: page.source, claimValidated: page.claimValidated })
  return {
    id: page.id,
    handle: page.handle,
    name: page.name,
    ownerKind: page.ownerKind,
    trust,
    badge: trust,
    country: page.country,
    city: page.city,
    description: page.description,
    followers: page.followers + localPageFollowers(context.follows ?? NO_PAGE_FOLLOWS, page.id),
    claimable: trust === "community" && page.ownerKind !== "institution",
    ...(page.associationType ? { associationType: page.associationType } : {}),
    ...(page.sector ? { sector: page.sector } : {}),
    shortName: null,
    logoUrl: null,
  }
}

function authorOf(state: DemoState, author: DemoPost["author"], now: number): AuthorView {
  if (author.kind === "page") {
    const page = state.pages[author.id]
    const view = page ? pageView(page) : null
    return {
      kind: "page",
      id: author.id,
      handle: view?.handle ?? "",
      displayName: view?.name ?? "",
      badges: view ? [view.badge] : ["community"],
    }
  }
  const profile = publishedProfile(state, author.id)
  return {
    kind: "person",
    id: author.id,
    handle: profile?.handle ?? "",
    displayName: profile?.displayName ?? "",
    badges: profile ? badgesOfPerson(state, author.id, now) : [],
  }
}

/** Identifiant stable d'un lien établi (la paire, dans l'ordre). */
export function connectionKey(a: string, b: string): string {
  return a < b ? `${a}~${b}` : `${b}~${a}`
}

/**
 * Ma relation avec une personne. Le blocage posé par l'AUTRE ne se voit pas :
 * pour le bloqué, il n'y a « rien » — ni lien, ni demande, ni abonnement.
 */
export function relationView(state: DemoState, viewerId: string, otherId: string): RelationView {
  const myBlock = state.blocks.find((block) => block.byId === viewerId && block.targetId === otherId)
  if (myBlock) return { connection: "blocked_by_me", connectionId: myBlock.id, following: false }
  if (state.blocks.some((block) => block.byId === otherId && block.targetId === viewerId)) {
    return { connection: "none", connectionId: null, following: false }
  }
  const following = state.follows.some(([follower, target]) => follower === viewerId && target === otherId)
  if (isConnected(state, viewerId, otherId)) return { connection: "connected", connectionId: connectionKey(viewerId, otherId), following }
  const mine = state.connectionRequests.find((request) => request.fromId === viewerId && request.toId === otherId)
  if (mine) return { connection: "requested_by_me", connectionId: mine.id, following }
  const theirs = state.connectionRequests.find((request) => request.fromId === otherId && request.toId === viewerId)
  if (theirs) return { connection: "requested_by_them", connectionId: theirs.id, following }
  return { connection: "none", connectionId: null, following }
}

/** Un avis de la cloche, tel que le lecteur le voit : l'état vivant d'une demande de relation reçue. */
function notificationRowView(state: DemoState, viewerId: string, item: DemoNotification): NotificationView {
  const actor = item.actorId ? publishedProfile(state, item.actorId) : null
  const request = item.connectionRequestId ? state.connectionRequests.find((candidate) => candidate.id === item.connectionRequestId) : undefined
  const isRequest = item.kind === "connection_request"
  return {
    id: item.id,
    kind: item.kind,
    actor: actor ? { handle: actor.handle, displayName: actor.displayName } : null,
    createdAt: item.createdAt,
    read: item.readAt !== null,
    pendingConnectionId: isRequest && request && request.toId === viewerId ? request.id : null,
    // Une demande tranchée : refusée par moi, acceptée (le lien existe), sinon disparue (retirée, défaite).
    inviteOutcome: !isRequest || request ? null : item.inviteDeclined ? "declined" : item.actorId && isConnected(state, viewerId, item.actorId) ? "accepted" : "gone",
    postId: item.postId,
    // ET-01 : l'objet qu'ouvre un avis du système écrit par une démonstration voisine (une mission).
    ...(item.communityNotice ? { communityNotice: item.communityNotice } : {}),
    // EV-03 : la fiche de l'évènement annoncé (annulation, place obtenue).
    ...(item.associationEvent ? { associationEvent: item.associationEvent } : {}),
  }
}

/** Mes avis, du plus récent au plus ancien (tri stable : à égalité de date, l'ordre du magasin). */
function myNotifications(state: DemoState, viewerId: string): DemoNotification[] {
  return state.notifications
    .filter((item) => item.recipientId === viewerId)
    .sort((a, b) => b.createdAt - a.createdAt)
}

/** La cloche : mes avis, du plus récent, et l'état vivant d'une demande de relation reçue. */
export function notificationsView(state: DemoState, viewerId: string): NotificationView[] {
  return myNotifications(state, viewerId).slice(0, NOTIFICATIONS_PAGE).map((item) => notificationRowView(state, viewerId, item))
}

/** La position d'une page des avis : le dernier avis montré (date, identifiant). */
export interface DemoNotificationBoundary {
  readonly at: number
  readonly id: string
}

/** Le curseur opaque de la démonstration après un avis : jamais un curseur du moteur. */
export function demoNotificationCursor(row: DemoNotificationBoundary): string {
  return JSON.stringify(["demo-notifications", row.at, row.id])
}

/** La position que porte un curseur : `null` pour la première page, `undefined` s'il est illisible. */
export function readDemoNotificationCursor(cursor: string | null): DemoNotificationBoundary | null | undefined {
  if (cursor === null) return null
  try {
    const decoded: unknown = JSON.parse(cursor)
    if (!Array.isArray(decoded) || decoded.length !== 3 || decoded[0] !== "demo-notifications"
      || typeof decoded[1] !== "number" || !Number.isFinite(decoded[1]) || typeof decoded[2] !== "string") return undefined
    return { at: decoded[1], id: decoded[2] }
  } catch {
    return undefined
  }
}

/**
 * NP-04 : une page de mes avis, après la position donnée, comme le moteur les pagine (du plus récent
 * au plus ancien) ; la suite reprend au dernier avis montré, même si d'autres arrivent en tête.
 */
export function notificationsPageView(state: DemoState, viewerId: string, after: DemoNotificationBoundary | null = null, size = NOTIFICATIONS_PAGE_SIZE): NotificationsPageView {
  const all = myNotifications(state, viewerId)
  // Après le dernier avis montré ; s'il a disparu (remise à zéro), après sa date.
  const shown = after === null ? -1 : all.findIndex((item) => item.id === after.id)
  const start = after === null ? 0 : shown >= 0 ? shown + 1 : all.findIndex((item) => item.createdAt < after.at)
  const rest = start < 0 ? [] : all.slice(start)
  const window = rest.slice(0, size)
  const last = window.at(-1)
  return {
    items: window.map((item) => notificationRowView(state, viewerId, item)),
    continueCursor: last ? demoNotificationCursor({ at: last.createdAt, id: last.id }) : after ? demoNotificationCursor(after) : "",
    isDone: rest.length <= size,
  }
}

/** Les avis de la première page de la cloche. */
export const NOTIFICATIONS_PAGE = 30

export function unreadCountView(state: DemoState, viewerId: string): UnreadCountView {
  const count = state.notifications.filter((item) => item.recipientId === viewerId && item.readAt === null).length
  return { count: Math.min(count, 99), capped: count > 99 }
}

/** Repli sans accents et en minuscules, comme la recherche du moteur. */
function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

/** Chaque mot cherché commence un mot du nom affiché ou de l'identifiant. */
function matchesMember(query: string, displayName: string, handle: string): boolean {
  const words = fold(`${displayName} ${handle} ${handle.replace(/[._-]+/g, " ")}`).split(/\s+/)
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => words.some((word) => word.startsWith(term)))
}

/**
 * L'annuaire opt-in, rendu comme par la tranche du moteur : chaque personne est
 * jugée par LA règle du domaine (niveau choisi, consentement en vigueur, statut,
 * pays du lecteur, blocage dans la paire) ; la facette est projetée pour le
 * lecteur ; vingt au plus. Le filtre de pays restreint, il n'ouvre rien.
 */
/**
 * LA règle de l'annuaire pour un candidat, comme dans la tranche du moteur :
 * niveau choisi, consentement en vigueur, statut, pays du lecteur, blocage —
 * puis la vue du membre, facette projetée pour le lecteur. `null` : absent.
 */
export function listedMemberView(state: DemoState, viewerId: string, personId: string, now: number): MemberHitView | null {
  const person = state.persons[personId]
  const membership = state.memberships[personId]
  const viewerMembership = state.memberships[viewerId]
  const viewerStatus = statusOf(state, viewerId, now)
  if (!person?.profile || !isProfileDiscoverable(person) || !membership || !viewerMembership || !viewerStatus) return null
  const facet = membership.facet
  const viewerCountry = viewerMembership.facet.countryOfResidence
  const isSelf = personId === viewerId
  const listed = isListedInDirectoryFor(
    {
      status: deriveMembershipStatus(membership.grounds, now),
      visibility: membership.directoryVisibility,
      consentActive: isConsentActive(
        state.consents.filter((record) => record.personId === personId),
        "directory",
      ),
      country: facet.countryOfResidence,
    },
    { status: viewerStatus, country: viewerCountry, isSelf, blockedWithTarget: !isSelf && blockedBetween(state, viewerId, personId) },
  )
  if (!listed) return null
  return {
    personId,
    handle: person.profile.handle,
    displayName: person.profile.displayName,
    headline: person.profile.headline,
    badges: badgesOfPerson(state, personId, now),
    facet: projectFacet(facet, {
      isSelf,
      isConnection: isConnected(state, personId, viewerId),
      isSameCountryMember: viewerCountry === facet.countryOfResidence,
      isActiveMember: true,
    }),
  }
}

export function memberSearchView(state: DemoState, viewerId: string, query: string, country: CountryCode | undefined, now: number): MemberHitView[] {
  const term = query.trim().replace(/^@/, "")
  if (term.length < MEMBER_SEARCH_MIN_LENGTH) return []
  const hits: MemberHitView[] = []
  for (const person of Object.values(state.persons)) {
    if (!person.profile || !matchesMember(term, person.profile.displayName, person.profile.handle)) continue
    const hit = listedMemberView(state, viewerId, person.id, now)
    // Le filtre de pays de la tranche : sur la facette projetée pour le lecteur.
    if (!hit || (country !== undefined && !matchesDirectoryCountry(hit.facet, country))) continue
    hits.push(hit)
  }
  return hits.sort((a, b) => a.displayName.localeCompare(b.displayName, "fr")).slice(0, DIRECTORY_PAGE_SIZE_MAX)
}

/**
 * Des membres à rencontrer, comme la tranche les rend : l'annuaire opt-in, le
 * classement du domaine sur la facette projetée (pays, ville, associations,
 * relations communes). Jamais soi, une relation, une demande, un blocage, ni
 * une personne écartée.
 */
export function suggestionsView(state: DemoState, viewerId: string, now: number): SuggestionView[] {
  const reader = state.memberships[viewerId]
  if (!reader) return []
  const myConnections = new Set(
    state.connections.flatMap(([a, b]) => (a === viewerId ? [b] : b === viewerId ? [a] : [])),
  )
  const asked = new Set(
    state.connectionRequests.flatMap((request) => (request.fromId === viewerId ? [request.toId] : request.toId === viewerId ? [request.fromId] : [])),
  )
  const dismissed = new Set(state.suggestionDismissals.flatMap(([by, target]) => (by === viewerId ? [target] : [])))
  const pool = Object.values(state.persons)
    .sort((a, b) => b.createdAt - a.createdAt)
    .flatMap((person) => {
      if (person.id === viewerId || myConnections.has(person.id) || asked.has(person.id) || dismissed.has(person.id)) return []
      const hit = listedMemberView(state, viewerId, person.id, now)
      if (!hit) return []
      const mutual = state.connections.filter(([a, b]) => (a === person.id && myConnections.has(b)) || (b === person.id && myConnections.has(a))).length
      return [{ ...hit, reasons: suggestionReasons(reader.facet, hit.facet, mutual) }]
    })
  return rankSuggestions(pool)
}

export function isConnected(state: DemoState, a: string, b: string): boolean {
  return state.connections.some(([x, y]) => (x === a && y === b) || (x === b && y === a))
}

/**
 * Lecture d'un contenu `network` : il faut être membre de DIASPORA.GA avec un
 * droit de lecture (un suspendu sans lecture ne lit rien). Puis l'audience
 * héritée tranche ; un contenu non publié n'existe que pour son auteur.
 */
export function canRead(state: DemoState, post: DemoPost, viewerId: string, now: number): boolean {
  const isMine = post.author.kind === "person" && post.author.id === viewerId
  const pageContext = PAGE_READING_CONTEXTS.get(state)
  // AS-11a : la garde de page du moteur — une page absente des pages lisibles (en sommeil) ne parle plus, à personne.
  if (post.author.kind === "page" && pageContext?.pages !== undefined && pageContext.pages[post.author.id] === undefined) return false
  const isPageSignatory = post.author.kind === "page" && (pageContext?.isSignatory?.(post.author.id, viewerId) ?? false)
  if (!isReadableByOthers(post.moderation) && !isMine && !isPageSignatory) return false
  const status = statusOf(state, viewerId, now)
  if (status === null) return false
  const readAccess = state.memberships[viewerId]?.grounds.suspension?.readAccess ?? "none"
  if (!capabilitiesOf(status, { suspensionReadAccess: readAccess }).has("read_network")) return false
  if (isMine || isPageSignatory) return true
  if (post.audience === "connections") return post.author.kind === "person" && isConnected(state, post.author.id, viewerId)
  // AS-10 : la note aux abonnés se lit aussi par toute l'équipe vivante, modérateurs compris (comme le moteur).
  if (post.audience === "page") return post.author.kind === "page" && ((pageContext?.isFollowing?.(post.author.id, viewerId) ?? false) || isDemoPageTeamMember(state, post.author.id, viewerId))
  return post.audience === "public"
}

/** AS-10 : la personne est-elle membre VIVANT de l'équipe de la page (modérateur compris) ? Sans contexte de pages, non. */
export function isDemoPageTeamMember(state: DemoState, pageId: string, personId: string): boolean {
  return PAGE_READING_CONTEXTS.get(state)?.isPageTeamMember?.(pageId, personId) ?? false
}

/**
 * Qui retire un commentaire, comme le moteur (`commentRemovalRight`, AS-10) : son
 * auteur ; l'auteur d'une publication PERSONNELLE ; sous une publication de PAGE,
 * tout membre vivant de son équipe (le rôle vivant compte, jamais l'auteur historique).
 */
export function canRemoveDemoComment(state: DemoState, post: DemoPost, comment: DemoComment, viewerId: string): boolean {
  if (comment.authorId === viewerId) return true
  if (post.author.kind === "person") return post.author.id === viewerId
  return isDemoPageTeamMember(state, post.author.id, viewerId)
}

function mediaViews(post: DemoPost): PostMediaView[] {
  return (post.media ?? []).map((item) => ({
    kind: item.kind,
    // A6 : une illustration fictive se dessine à la lecture, aux couleurs du thème affiché.
    url: item.illustration === undefined ? item.url : demoIllustrationUrl(item.illustration, item.width, item.height),
    withheld: null,
    altText: item.altText,
    width: item.width,
    height: item.height,
  }))
}

/** L'original cité, re-gardé pour CE lecteur : retiré ou hors de sa portée, il est « indisponible ». */
function sharedPostView(state: DemoState, postId: string, viewerId: string, now: number): SharedPostView {
  const original = state.posts.find((item) => item.id === postId)
  if (!original || !canRead(state, original, viewerId, now)) return { available: false }
  const author = authorOf(state, original.author, now)
  return {
    available: true,
    postId: original.id,
    author: { kind: author.kind, handle: author.handle || null, displayName: author.displayName || null },
    body: original.body,
    media: mediaViews(original),
    publishedAt: original.createdAt,
  }
}

export function postView(state: DemoState, post: DemoPost, viewerId: string, now: number): PostView {
  const reactionsByOthers = Object.entries(post.reactions).filter(([personId]) => personId !== viewerId).length
  const mine = post.reactions[viewerId] ?? null
  return {
    id: post.id,
    author: authorOf(state, post.author, now),
    body: post.body,
    media: mediaViews(post),
    share: post.sharedPostId === undefined ? null : sharedPostView(state, post.sharedPostId, viewerId, now),
    shareCount: state.posts.filter((item) => item.sharedPostId === post.id).length,
    scope: post.scope,
    audience: post.audience,
    visibility: post.visibility,
    moderation: post.moderation,
    createdAt: post.createdAt,
    reactionCount: post.baseReactions + reactionsByOthers + (mine ? 1 : 0),
    commentCount: liveComments(state, post.id, viewerId).length,
    myReaction: mine,
    isMine: post.author.kind === "person" && post.author.id === viewerId,
    bookmarked: state.marks.some((mark) => mark.personId === viewerId && mark.postId === post.id && mark.kind === "bookmark"),
    notifying: state.marks.some((mark) => mark.personId === viewerId && mark.postId === post.id && mark.kind === "notify"),
    edited: post.editedAt !== null,
    editedAt: post.editedAt,
  }
}

/** Une publication seule, pour ce lecteur ; `null` : introuvable, illisible ou écartée (même réponse). */
export function postDetailView(state: DemoState, postId: string, viewerId: string, now: number): PostView | null {
  const post = state.posts.find((candidate) => candidate.id === postId)
  if (!post || !canRead(state, post, viewerId, now) || setAside(state, post, viewerId, false)) return null
  return postView(state, post, viewerId, now)
}

/** Mes signets, du plus récent ; une publication devenue illisible disparaît. */
export function bookmarksView(state: DemoState, viewerId: string, now: number): BookmarkView[] {
  return state.marks
    .filter((mark) => mark.personId === viewerId && mark.kind === "bookmark")
    .flatMap((mark) => {
      const post = state.posts.find((candidate) => candidate.id === mark.postId)
      if (!post || !canRead(state, post, viewerId, now) || setAside(state, post, viewerId, false)) return []
      const author = authorOf(state, post.author, now)
      return [
        {
          postId: post.id,
          author: { kind: author.kind, handle: author.handle, displayName: author.displayName },
          body: post.body,
          publishedAt: post.createdAt,
          markedAt: mark.createdAt,
        },
      ]
    })
    .sort((a, b) => b.markedAt - a.markedAt)
}

/** Un blocage, dans un sens ou dans l'autre, entre deux personnes. */
export function blockedBetween(state: DemoState, a: string, b: string): boolean {
  return state.blocks.some((block) => (block.byId === a && block.targetId === b) || (block.byId === b && block.targetId === a))
}

/**
 * RP-03 (décision 5 du plan 05), la règle de la tranche (`isPageClosedByBlocks`) :
 * une page est FERMÉE à une personne quand elle a au moins un signataire vivant
 * et que TOUS sont en blocage avec elle, dans un sens ou dans l'autre. Un seul
 * signataire ne ferme pas une page collective ; la personne elle-même
 * signataire n'est jamais fermée. La page fermée répond comme une page retirée.
 */
export function isPageClosedByBlocks(state: DemoState, liveSignatoryIds: readonly string[], personId: string): boolean {
  return liveSignatoryIds.length > 0 && liveSignatoryIds.every((signatoryId) => signatoryId !== personId && blockedBetween(state, signatoryId, personId))
}

/**
 * Ce que le lecteur a écarté, comme le moteur l'écarte : une publication
 * masquée (ou signalée) par lui, un blocage dans la paire, et — dans les fils
 * seulement — un auteur en sourdine.
 */
export function setAside(state: DemoState, post: DemoPost, viewerId: string, inFeed: boolean): boolean {
  if (state.marks.some((mark) => mark.personId === viewerId && mark.postId === post.id && mark.kind === "hidden")) return true
  if (post.author.kind !== "person" || post.author.id === viewerId) return false
  const authorId = post.author.id
  if (inFeed && state.mutes.some(([by, target]) => by === viewerId && target === authorId)) return true
  return blockedBetween(state, viewerId, authorId)
}

/**
 * Les commentaires vivants d'une publication pour ce lecteur, comme le moteur
 * les rend : retirés écartés, réponses d'une racine retirée écartées, auteurs
 * bloqués (dans un sens ou dans l'autre) écartés.
 */
function liveComments(state: DemoState, postId: string, viewerId: string): DemoComment[] {
  const blocked = (personId: string) =>
    personId !== viewerId &&
    state.blocks.some((block) => (block.byId === viewerId && block.targetId === personId) || (block.byId === personId && block.targetId === viewerId))
  const live = state.comments.filter((item) => item.postId === postId && item.removedAt === null && !blocked(item.authorId))
  const liveRoots = new Set(live.filter((item) => item.parentId === null).map((item) => item.id))
  return live.filter((item) => item.parentId === null || liveRoots.has(item.parentId))
}

function commentView(state: DemoState, post: DemoPost, item: DemoComment, viewerId: string): CommentView {
  const profile = publishedProfile(state, item.authorId)
  return {
    id: item.id,
    author: { personId: item.authorId, handle: profile?.handle ?? null, displayName: profile?.displayName ?? null },
    body: item.body,
    createdAt: item.createdAt,
    edited: item.editedAt !== undefined,
    isMine: item.authorId === viewerId,
    // AS-10 : posé seulement quand le lecteur peut le retirer, omis sinon (comme le moteur).
    ...(canRemoveDemoComment(state, post, item, viewerId) ? { canRemove: true } : {}),
  }
}

/** Des plus anciens aux plus récents ; à date égale, l'identifiant départage (pages stables). */
const byAge = (a: DemoComment, b: DemoComment) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

/** La position d'une page de commentaires de démonstration : la dernière ligne déjà lue. */
export interface DemoCommentBoundary {
  readonly at: number
  readonly id: string
}

/** Le curseur opaque d'une page de commentaires de démonstration (FD-03), propre à une liste. */
export function demoCommentCursor(list: string, row: DemoCommentBoundary): string {
  return JSON.stringify(["demo-comments", list, row.at, row.id])
}

/** La position que porte un curseur : `null` pour la première page, `undefined` s'il est illisible ou d'une autre liste. */
export function readDemoCommentCursor(list: string, cursor: string | null): DemoCommentBoundary | null | undefined {
  if (cursor === null) return null
  try {
    const decoded: unknown = JSON.parse(cursor)
    if (!Array.isArray(decoded) || decoded.length !== 4 || decoded[0] !== "demo-comments" || decoded[1] !== list
      || typeof decoded[2] !== "number" || !Number.isFinite(decoded[2]) || typeof decoded[3] !== "string") return undefined
    return { at: decoded[2], id: decoded[3] }
  } catch {
    return undefined
  }
}

/** La liste d'une page de réponses : celles d'UNE racine d'UNE publication. */
export const demoRepliesList = (postId: string, commentId: string) => `${postId}/${commentId}`

/** Une fenêtre ordonnée après la position donnée, sa suite et sa fin. */
function commentWindow(list: string, rows: readonly DemoComment[], after: DemoCommentBoundary | null, size: number) {
  const remaining = [...rows].sort(byAge).filter((item) => after === null || item.createdAt > after.at || (item.createdAt === after.at && item.id > after.id))
  const window = remaining.slice(0, size)
  const last = window.at(-1)
  return { window, isDone: remaining.length <= size, continueCursor: last ? demoCommentCursor(list, { at: last.createdAt, id: last.id }) : "" }
}

/**
 * Une page des commentaires d'une publication lisible (FD-03) : racines des plus anciennes,
 * vingt par page, trois réponses au plus en aperçu ; `null` : publication introuvable ou illisible.
 */
export function commentsPageView(state: DemoState, postId: string, viewerId: string, now: number, after: DemoCommentBoundary | null = null): CommentPageView<CommentThreadView> | null {
  const post = state.posts.find((candidate) => candidate.id === postId)
  if (!post || !canRead(state, post, viewerId, now)) return null
  const live = liveComments(state, postId, viewerId)
  const page = commentWindow(postId, live.filter((item) => item.parentId === null), after, COMMENTS_PAGE)
  return {
    items: page.window.map((root) => {
      const replies = live.filter((item) => item.parentId === root.id).sort(byAge)
      return {
        ...commentView(state, post, root, viewerId),
        replyCount: replies.length,
        replies: replies.slice(0, COMMENT_REPLIES_PREVIEW).map((reply) => commentView(state, post, reply, viewerId)),
      }
    }),
    continueCursor: page.continueCursor,
    isDone: page.isDone,
  }
}

/** Une page des réponses d'une racine vivante (FD-03), cinquante par page, dans l'ordre. */
export function repliesPageView(state: DemoState, postId: string, commentId: string, viewerId: string, now: number, after: DemoCommentBoundary | null = null): CommentPageView<CommentView> | null {
  const post = state.posts.find((candidate) => candidate.id === postId)
  if (!post || !canRead(state, post, viewerId, now)) return null
  const live = liveComments(state, postId, viewerId)
  if (!live.some((item) => item.id === commentId && item.parentId === null)) return null
  const page = commentWindow(demoRepliesList(postId, commentId), live.filter((item) => item.parentId === commentId), after, COMMENT_REPLIES_PAGE)
  return { items: page.window.map((reply) => commentView(state, post, reply, viewerId)), continueCursor: page.continueCursor, isDone: page.isDone }
}

export function feedView(
  state: DemoState,
  viewerId: string,
  scope: FeedScope,
  now: number,
  hubCountry?: CountryCode,
): PostView[] {
  const membership = state.memberships[viewerId]
  if (!membership) return []
  const viewerCountry = hubCountry ?? membership.facet.countryOfResidence
  const followsPage = new Set<string>()
  return state.posts
    .filter((post) => canRead(state, post, viewerId, now) && !setAside(state, post, viewerId, true))
    .filter((post) =>
      hubCountry !== undefined
        ? isShownInHub(post.scope, hubCountry)
        : admitsInFeedScope(
            scope,
            {
              scope: post.scope,
              relation: {
                own: post.author.kind === "person" && post.author.id === viewerId,
                connection: post.author.kind === "person" && isConnected(state, post.author.id, viewerId),
                follow: false,
                followedPage: post.author.kind === "page" && followsPage.has(post.author.id),
                memberGroup: false,
              },
            },
            viewerCountry,
          ),
    )
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((post) => postView(state, post, viewerId, now))
}

function eventView(state: DemoState, event: DemoState["events"][number], now: number): EventView {
  return {
    id: event.id,
    title: event.title,
    startsAt: event.startsAt,
    city: event.city,
    scope: event.scope,
    category: event.category,
    organizer: authorOf(state, { kind: "page", id: event.organizerPageId }, now),
    capacity: event.capacity,
    registered: event.registered,
    moderation: event.moderation,
  }
}

/** Compteurs « matérialisés » du hub — recalculés depuis l'état, comme le ferait le cron quotidien. */
export function hubCounters(state: DemoState, country: CountryCode, now: number) {
  const members = Object.entries(state.memberships).filter(
    ([personId, membership]) => {
      const person = state.persons[personId]
      return !!person?.profile && isProfileDiscoverable(person) && membership.facet.countryOfResidence === country && countsAsHubMember({
        status: deriveMembershipStatus(membership.grounds, now),
        directoryVisibility: membership.directoryVisibility,
        directoryConsent: isConsentActive(
          state.consents.filter((record) => record.personId === personId),
          "directory",
        ),
      })
    },
  ).length
  const pages = Object.values(state.pages).filter((page) => page.country === country)
  return presentHubCounters({
    members,
    associations: pages.filter((page) => page.ownerKind === "association").length,
    companies: pages.filter((page) => page.ownerKind === "company").length,
    // AS-11a : compté comme la liste du hub — l'évènement d'une page qui n'est plus lisible (en sommeil) se tait avec elle.
    upcomingEvents: state.events.filter(
      (event) => event.startsAt > now && event.moderation === "published" && isShownInHub(event.scope, country) && state.pages[event.organizerPageId] !== undefined,
    ).length,
  })
}

export function countryHubView(state: DemoState, country: CountryCode, now: number): CountryHubView {
  const pages = Object.values(state.pages)
    .filter((page) => page.country === country)
    .map((page) => pageView(page))
  return {
    country,
    open: isCountryOpen(country, state.openCountries),
    counters: hubCounters(state, country, now),
    countersSource: "demo",
    // Aucun passage ici : les compteurs se comptent à la lecture sur les données fictives, et le hub le dit (HB-05).
    countersComputedAt: null,
    officialPages: pages.filter((page) => page.trust === "official"),
    associations: pages.filter((page) => page.ownerKind === "association"),
    companies: pages.filter((page) => page.ownerKind === "company"),
    events: state.events
      // AS-11a : l'évènement d'une page qui n'est plus lisible (en sommeil) se tait avec elle.
      .filter((event) => event.startsAt > now && event.moderation === "published" && isShownInHub(event.scope, country) && state.pages[event.organizerPageId] !== undefined)
      .sort((a, b) => a.startsAt - b.startsAt)
      .map((event) => eventView(state, event, now)),
    eventsSource: "demo",
  }
}

export function openCountriesView(state: DemoState, now: number): OpenCountryView[] {
  return state.openCountries.map((country) => ({
    country,
    counters: hubCounters(state, country, now),
    countersSource: "demo" as const,
  }))
}

export function membershipView(state: DemoState, personId: string, now: number): MembershipView | null {
  const membership = state.memberships[personId]
  const person = state.persons[personId]
  if (!membership || !person?.profile) return null
  const status = deriveMembershipStatus(membership.grounds, now)
  const badges = badgesOfPerson(state, personId, now)
  const sponsorship = state.sponsorships.find((item) => item.sponsoredId === personId && item.revokedAt === null)
  const sponsor = sponsorship ? publishedProfile(state, sponsorship.sponsorId) : null
  const rootVerified = badges.includes("verified")
  return {
    personId,
    handle: person.profile.handle,
    displayName: person.profile.displayName,
    status,
    badges,
    facet: membership.facet,
    joinedAt: membership.joinedAt,
    verifiedSince: membership.verifiedSince,
    sponsoredBy: sponsor ? { handle: sponsor.handle, displayName: sponsor.displayName } : null,
    attestation: membership.attestation,
    // Politique `open` du réseau racine (cahier ANTSIA §6.2) : déclarée d'emblée,
    // vérifiée avec une preuve forte ; une suspension racine se lit partout.
    root: {
      network: "antsia",
      status: status === "partie" ? "declaree" : status === "suspendue" ? "suspendue" : rootVerified ? "verifiee" : "declaree",
      derivedFrom: "diaspora-ga",
    },
    canPublish: capabilitiesOf(status).has("publish"),
    rateTier: writeRateTier(status, badges),
    directoryVisibility: membership.directoryVisibility,
  }
}

export function sessionView(state: DemoState, now: number): SessionView {
  const personId = state.session.personId
  const person = personId ? state.persons[personId] : undefined
  if (!personId || !person) return { status: "anonymous" }
  const local = person.local
  return {
    status: "signed_in",
    account: {
      id: person.id,
      idn: person.idn ? { loa: person.idn.loa } : null,
      local: local ? { kind: local.kind, masked: maskDestination(local.kind, local.value) } : null,
      nameHints: person.idn ? { firstName: person.idn.firstName, lastName: person.idn.lastName } : {},
      ...(person.theme !== undefined ? { theme: person.theme } : {}),
      ...(person.locale !== undefined ? { locale: person.locale } : {}),
    },
    membership: membershipView(state, personId, now),
  }
}

/** `awa@example.com` → `a…@example.com` ; `+33 6 12 34 56 78` → `…5678`. Jamais l'adresse entière à l'écran. */
export function profileView(state: DemoState, handle: string, viewerId: string | null, now: number, options: { readonly includePosts?: boolean } = {}): ProfileView | null {
  const person = Object.values(state.persons).find((candidate) => candidate.profile?.handle === handle)
  const membership = person ? state.memberships[person.id] : undefined
  if (!person?.profile || !isProfilePublished(person) || !membership || viewerId === null) return null
  if (deriveMembershipStatus(membership.grounds, now) === "partie") return null
  const viewerStatus = statusOf(state, viewerId, now)
  const readAccess = state.memberships[viewerId]?.grounds.suspension?.readAccess ?? "none"
  if (viewerStatus === null || !capabilitiesOf(viewerStatus, { suspensionReadAccess: readAccess }).has("read_network")) return null
  const isSelf = person.id === viewerId
  // Un blocage dans la paire : le même « introuvable » qu'un identifiant inconnu.
  if (!isSelf && blockedBetween(state, viewerId, person.id)) return null
  const viewerMembership = state.memberships[viewerId]
  const activeViewer = viewerStatus === "declaree" || viewerStatus === "verifiee"
  const facet = projectFacet(membership.facet, {
    isSelf,
    isConnection: isConnected(state, person.id, viewerId),
    isSameCountryMember: activeViewer && viewerMembership?.facet.countryOfResidence === membership.facet.countryOfResidence,
    isActiveMember: activeViewer,
  })
  const publicFacet = projectFacet(membership.facet, {
    isSelf: false,
    isConnection: false,
    isSameCountryMember: false,
    isActiveMember: true,
  })
  const postSlug = facet.postSlug
  const postPage = postSlug ? Object.values(state.pages).find((page) => page.handle === postSlug) : undefined
  return {
    personId: person.id,
    handle: person.profile.handle,
    displayName: person.profile.displayName,
    headline: person.profile.headline,
    avatar: null,
    cover: null,
    badges: badgesOfPerson(state, person.id, now),
    facet,
    publicFacet,
    postName: postPage?.name ?? null,
    isSelf,
    posts: options.includePosts === false ? [] : state.posts
      .filter((post) => post.author.kind === "person" && post.author.id === person.id)
      .filter((post) => canRead(state, post, viewerId, now) && !setAside(state, post, viewerId, false))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((post) => postView(state, post, viewerId, now)),
  }
}

export function sponsorFacts(state: DemoState, sponsorId: string, now: number) {
  const membership = state.memberships[sponsorId]
  const status = membership ? deriveMembershipStatus(membership.grounds, now) : "partie"
  return {
    status,
    ...(status === "verifiee" && membership?.verifiedSince != null ? { verifiedSince: membership.verifiedSince } : {}),
    // EA-01 : la dispense d'ancienneté suit l'admission fondatrice en vigueur, comme dans le moteur.
    ...(membership && sponsorSeniorityWaived(membership.grounds) ? { seniorityWaived: true } : {}),
    sponsorshipsInWindow: state.sponsorships.filter(
      (item) => item.sponsorId === sponsorId && countsInSponsorshipWindow(item.createdAt, now),
    ).length,
  }
}

export function sponsorDashboardView(state: DemoState, viewerId: string, now: number): SponsorDashboardView {
  const standing = sponsorStanding(sponsorFacts(state, viewerId, now), now)
  return {
    ...standing,
    code: standing.eligible ? state.memberships[viewerId]?.sponsorCode ?? null : null,
    given: state.sponsorships
      .filter((item) => item.sponsorId === viewerId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((item) => {
        const sponsored = publishedProfile(state, item.sponsoredId)
        return {
          id: item.id,
          sponsored: { handle: sponsored?.handle ?? "", displayName: sponsored?.displayName ?? "" },
          createdAt: item.createdAt,
          revokedAt: item.revokedAt,
        }
      }),
  }
}

export function consentsView(state: DemoState, personId: string): ConsentView[] {
  const records = state.consents.filter((record) => record.personId === personId)
  return CONSENT_PURPOSES.map((purpose: ConsentPurpose) => {
    const latest = records
      .filter((record) => record.purpose === purpose)
      .sort((a, b) => b.recordedAt - a.recordedAt)[0]
    return {
      purpose,
      granted: isConsentActive(records, purpose),
      recordedAt: latest?.recordedAt ?? null,
      textVersion: latest?.textVersion ?? CONSENT_TEXT_VERSIONS[purpose],
    }
  })
}

export function demoAccountsView(state: DemoState): DemoAccountView[] {
  return Object.values(state.persons)
    .filter((person) => person.demoAccountKey !== null || person.id === state.session.personId)
    .map((person) => ({
      personId: person.id,
      displayName: person.profile?.displayName ?? person.idn?.firstName ?? person.local?.value ?? person.id,
      handle: person.profile?.handle ?? null,
      descriptionKey: person.demoAccountKey ?? "demo.accounts.mine",
      current: person.id === state.session.personId,
    }))
}

// ═══════════════════════════════════════════════════════════════
// Pages (DG-007) — fiche, annuaire, listes du hub
// ═══════════════════════════════════════════════════════════════

/**
 * Ce que la capacité « pages » de démonstration joint à une page fictive :
 * l'identité et la confiance à jour (surcouches de la gestion des pages) et le
 * rôle VIVANT du lecteur. Sans elle, la page du jeu fictif, sans rôle.
 */
/** `orphan` (AS-11a) : la page n'a plus de responsable ; absent, la fiche n'en dit rien. */
export type DemoPageStanding = (page: DemoPage, base: PageView) => { readonly view: PageView; readonly role: PageViewerRole | null; readonly orphan?: boolean }

export interface DemoPageContext {
  /** Les abonnements locaux ([qui suit, quelle page], `pageFollowKey`). */
  readonly follows?: ReadonlySet<string>
  readonly standing?: DemoPageStanding
  /** Identités de la gestion des pages, y compris celles créées dans ce navigateur. */
  readonly pages?: Readonly<Record<string, DemoPage>>
  /** Parle au nom de la page (administrateur ou éditeur vivant) ; jamais un modérateur. */
  readonly isSignatory?: (pageId: string, personId: string) => boolean
  /** AS-10 : membre VIVANT de l'équipe, modérateur compris (retirer un commentaire, lire les notes aux abonnés). */
  readonly isPageTeamMember?: (pageId: string, personId: string) => boolean
  readonly isFollowing?: (pageId: string, personId: string) => boolean
}

/** Contexte de lecture seulement : il ne se sérialise jamais dans le jeu fictif. */
const PAGE_READING_CONTEXTS = new WeakMap<DemoState, DemoPageContext>()

export function withDemoPageContext(state: DemoState, context: DemoPageContext): DemoState {
  const projected = context.pages ? { ...state, pages: context.pages } : state
  PAGE_READING_CONTEXTS.set(projected, context)
  return projected
}

/** L'ordre de l'annuaire, comme le moteur : la confiance d'abord. */
const PAGE_TRUST_RANK: Readonly<Record<PageTrustLevel, number>> = { official: 2, verified: 1, community: 0 }

/** Pages montrées par nature dans le hub, comme le moteur ; au-delà, l'annuaire. */
export const DEMO_HUB_PAGES_PER_KIND = 12

/** La page fictive d'une adresse (repliée comme une adresse saisie), quel que soit le lecteur. */
export function findDemoPage(state: DemoState, rawHandle: string): DemoPage | null {
  const handle = rawHandle.trim().replace(/^@/, "").toLowerCase()
  return Object.values(state.pages).find((candidate) => candidate.handle === handle) ?? null
}

function standingOf(page: DemoPage, context: DemoPageContext): ReturnType<DemoPageStanding> {
  const base = pageView(page, { follows: context.follows ?? NO_PAGE_FOLLOWS })
  return context.standing ? context.standing(page, base) : { view: base, role: null }
}

/** Chaque mot cherché commence un mot du nom, du sigle ou de l'adresse — sans accents, comme le moteur. */
function matchesPage(query: string, page: PageView): boolean {
  const words = fold(`${page.name} ${page.shortName ?? ""} ${page.handle} ${page.handle.replace(/[._-]+/g, " ")}`).split(/\s+/)
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => words.some((word) => word.startsWith(term)))
}

/** Fiche d'une page (institution, association, entreprise) : identité propre, publications, évènements, lecteur. */
export function pageDetailView(state: DemoState, handle: string, viewerId: string | null, now: number, context: DemoPageContext = {}): PageDetailView | null {
  const page = findDemoPage(state, handle)
  if (!page || viewerId === null || statusOf(state, viewerId, now) === null) return null
  const { view, role, orphan } = standingOf(page, context)
  const pagePosts = state.posts.filter((post) => post.author.kind === "page" && post.author.id === page.id)
  return {
    page: view,
    bannerUrl: null,
    postCount: pagePosts.filter((post) => post.moderation === "published").length,
    posts: pagePosts
      .filter((post) => canRead(state, post, viewerId, now))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((post) => postView(state, post, viewerId, now)),
    morePosts: false,
    events: state.events
      .filter((event) => event.organizerPageId === page.id && event.startsAt > now && event.moderation === "published")
      .sort((a, b) => a.startsAt - b.startsAt)
      .map((event) => eventView(state, event, now)),
    viewer: { role, following: (context.follows ?? NO_PAGE_FOLLOWS).has(pageFollowKey(viewerId, page.id)) },
    ...(orphan !== undefined ? { orphan } : {}),
  }
}

/**
 * L'annuaire des pages fictives, dans l'ordre du moteur (confiance, puis l'ordre
 * du jeu) : la recherche ne s'applique qu'à partir de
 * `PAGE_DIRECTORY_QUERY_MIN_LENGTH` caractères ; le pays, la nature et la catégorie
 * restreignent avant pagination, n'ouvrent rien.
 */
export function pageDirectoryEntries(
  state: DemoState,
  viewerId: string,
  args: Pick<PageDirectoryRequest, "query" | "country" | "ownerKind" | "associationType" | "sector">,
  context: DemoPageContext = {},
): PageDirectoryEntry[] {
  const follows = context.follows ?? NO_PAGE_FOLLOWS
  const term = args.query.trim()
  const searching = term.length >= PAGE_DIRECTORY_QUERY_MIN_LENGTH
  return Object.values(state.pages)
    .map((page) => standingOf(page, context).view)
    .filter((view) => args.country === undefined || view.country === args.country)
    .filter((view) => args.ownerKind === undefined || view.ownerKind === args.ownerKind)
    .filter((view) => args.associationType === undefined || view.associationType === args.associationType)
    .filter((view) => args.sector === undefined || view.sector === args.sector)
    .filter((view) => !searching || matchesPage(term, view))
    .sort((left, right) => PAGE_TRUST_RANK[right.trust] - PAGE_TRUST_RANK[left.trust])
    .map((view) => ({ ...view, following: follows.has(pageFollowKey(viewerId, view.id)) }))
}

/** Mes pages suivies encore lisibles : les derniers ajouts au Set passent d'abord. */
export function followedPageEntries(state: DemoState, viewerId: string, context: DemoPageContext = {}): PageDirectoryEntry[] {
  const readable = new Map(pageDirectoryEntries(state, viewerId, { query: "" }, context)
    .map((entry) => [pageFollowKey(viewerId, entry.id), entry] as const))
  return [...(context.follows ?? NO_PAGE_FOLLOWS)].reverse().flatMap((key) => {
    const entry = readable.get(key)
    return entry ? [entry] : []
  })
}

/** Les pages fictives d'un pays, par nature, bornées comme celles du moteur. */
export function hubPagesView(state: DemoState, country: CountryCode, context: DemoPageContext = {}): HubPagesView {
  const lists: { officialPages: PageView[]; associations: PageView[]; companies: PageView[] } = { officialPages: [], associations: [], companies: [] }
  const more = { officialPages: false, associations: false, companies: false }
  const views = Object.values(state.pages)
    .map((page) => standingOf(page, context).view)
    .filter((view) => view.country === country)
    .sort((left, right) => PAGE_TRUST_RANK[right.trust] - PAGE_TRUST_RANK[left.trust])
  for (const view of views) {
    const kind = view.trust === "official" ? "officialPages" : view.ownerKind === "association" ? "associations" : view.ownerKind === "company" ? "companies" : null
    if (kind === null) continue
    if (lists[kind].length >= DEMO_HUB_PAGES_PER_KIND) more[kind] = true
    else lists[kind].push(view)
  }
  return { country, ...lists, more }
}
