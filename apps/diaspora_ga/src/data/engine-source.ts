"use client"

/**
 * La source de données « moteur » de DIASPORA.GA (PD2) : la même interface que la
 * démonstration (`DiasporaGaDataSource`), branchée sur le moteur ANTSIA.
 *
 * - Lectures : abonnements Convex aux fonctions du moteur — tranche `diaspora`
 *   (adhésion, hubs, parrainage, consentements) et chemins génériques (personne,
 *   profil, fil) — toutes bornées par le réseau `diaspora-ga`. Une erreur du
 *   serveur devient un état `error` à code fermé, jamais un écran blanc.
 * - Écritures : client Convex et client Better Auth (codes à usage unique) ;
 *   chacune rend un résultat à code FERMÉ (`errors.<code>`), jamais une exception.
 * - Ce que le moteur ne sert pas encore rend `feature_unavailable` : le SMS
 *   (PA4) — jamais une donnée inventée. L'attestation consulaire (PD3) rend
 *   `attestation_unavailable` tant que le déploiement n'a pas sa clé de service.
 * - IDN (EA-02) : le départ et la lecture des portes ouvertes vivent dans
 *   `engine-idn.ts`.
 * - Les capacités du plan global (docs/14 : pages, gestion des pages, services,
 *   demandes, droits personnels, associations, avis) vivent chacune dans son
 *   fichier `engine-<capacité>.ts`, sur les briques communes de `engine-kit.ts`.
 */
import type { EngineAuthClient } from "@antsia/api/auth-client"
import { signOutEverywhere } from "@antsia/api/sign-out-everywhere"
import { isMemberThemeId } from "@antsia/social-contracts/appearance"
import { DEMO_GATE_TOKEN_HEADER, normalizeDemoGatePhone } from "@antsia/social-contracts/demoGate"
import { isSupportedLocale } from "@diaspora-ga/features/i18n"
import { useAuthenticatedConvexQuery, useStableConvexAuth } from "@antsia/api/hooks"
import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import {
  type ConsentPurpose,
  consentScope,
  type CountryCode,
  DIASPORA_GA_NETWORK_SLUG,
  type FeedScope,
  parseContentScope,
  parseResidenceCountry,
} from "@diaspora-ga/domain"
import type {
  ActionErrorCode,
  ActionResult,
  BookmarkView,
  BookmarksPageQuery,
  BookmarksPageRequest,
  BookmarksPageView,
  CommentPageQuery,
  CommentsPageRequest,
  CommentThreadView,
  CommentView,
  ConsentView,
  ContentPreferenceItem,
  ContentPreferencesPage,
  ContentPreferencesQuery,
  ContentPreferencesRequest,
  CountryHubView,
  DiasporaGaActions,
  DiasporaGaDataSource,
  FeedPageQuery,
  FeedPageRequest,
  Loadable,
  MemberBrowseCapability,
  MemberBrowsePage,
  MemberBrowseQuery,
  MemberHitView,
  OpenCountryView,
  PostView,
  NotificationView,
  NotificationsPageQuery,
  NotificationsPageRequest,
  ProfileView,
  ProfilePostsPageRequest,
  ReactionKind,
  RelationView,
  RepliesPageRequest,
  SessionView,
  SignInCodeOptions,
  SponsorDashboardView,
  SuggestionView,
  UnreadCountView,
} from "@diaspora-ga/features/data"
import { BOOKMARKS_PAGE_SIZE, COMMENT_REPLIES_PAGE, COMMENTS_PAGE, MEMBER_SEARCH_MIN_LENGTH, NOTIFICATIONS_PAGE_SIZE, prepareMediaFile } from "@diaspora-ga/features/data"
import { type ConvexReactClient, type RequestForQueries, useQueries } from "convex/react"
import { type FunctionArgs, type FunctionReference, type FunctionReturnType, getFunctionName, makeFunctionReference } from "convex/server"
import { convexToJson, jsonToConvex, type Value } from "convex/values"
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react"

import { routes } from "@/lib/routes"
import { clearDiasporaGaDrafts } from "@/lib/sign-out-state"

import { authActionErrorCode, engineActionErrorCode } from "./engine-errors"
import {
  type EngineSourceDeps,
  failed,
  LOADING,
  type Loaded,
  memberReadError,
  PAGE_ACCESS_ERRORS,
  ready,
  Refusal,
  useEngineMember,
  useLoaded,
  useNetworkId,
  useReadablePostsQuery,
} from "./engine-kit"
import { createEngineAssociations } from "./engine-associations"
import { createEngineDataRights } from "./engine-data-rights"
import { createEnginePageAdmin } from "./engine-page-admin"
import { createEnginePages, useEnginePage } from "./engine-pages"
import { createEnginePagePublications } from "./engine-page-publications"
import { createEngineProfileImagesActions } from "./engine-profile-images"
import { createEngineServiceRequests } from "./engine-service-requests"
import { createEngineServiceReviews } from "./engine-service-reviews"
import { createEngineAssociationActivities } from "./engine-association-activities"
import { createEngineServices } from "./engine-services"
import { createEngineContentReports } from "./engine-content-reports"
import { createEngineMutualAid } from "./engine-mutual-aid"
import { createEngineArrivalKit } from "./engine-arrival-kit"
import { createEngineMentoring } from "./engine-mentoring"
import { createEngineJobs } from "./engine-jobs"
import { createEngineModerationDesk } from "./engine-moderation-desk"
import { createEngineConversations } from "./engine-conversations"
import { createEngineCounterpartPlace } from "./engine-counterpart-place"
import { createEngineNotificationOpening } from "./engine-notification-opening"
import { createEngineDemoAccounts } from "./engine-demo-accounts"
import { createEngineDemoGate, demoGateTokenFor, demoGateTokens, toDemoGateState } from "./engine-demo-gate"
import { createEnginePageDecisions } from "./engine-page-decisions"
import { createEnginePageContacts } from "./engine-page-contacts"
import { startIdnSignIn, useEngineEntryDoors } from "./engine-idn"
import { createEngineNetworkFeatures } from "./engine-network-features"
import { createEngineCallSettings } from "./engine-call-settings"
import { createEngineDeviceNotifications } from "./engine-device-notifications"
import { createEngineEntryPrefill } from "./engine-entry-prefill"
import { createEnginePostSearch } from "./engine-post-search"
import { createEngineGroupSearch } from "./engine-group-search"
import { createEngineTags } from "./engine-tags"
import { defaultUploadTransport } from "./engine-upload"
import {
  toAccountView,
  toConsentViews,
  toCountryHubView,
  toDeclaredMedia,
  toFacetArgs,
  toFeed,
  toBookmarkView,
  toCommentThreadView,
  toCommentView,
  toMemberBrowsePage,
  toMemberHitView,
  toMembershipView,
  toWall,
  toNotificationView,
  toOpenCountries,
  toOwnProfileView,
  toPostView,
  toProfileView,
  toPublishOutcome,
  toRelationView,
  toSuggestionView,
  toSponsorDashboardView,
} from "./engine-views"

/**
 * CH-816 P3 — parcourir l'annuaire de la tranche (`directory.browseMembers`), une fenêtre par
 * curseur. Réservé aux membres qui consultent l'annuaire : sinon le refus standard, sans appel au
 * moteur (qui refuserait de même). Une réponse identique garde la même fenêtre : la chaîne des
 * fenêtres de l'écran ne se relance pas à chaque rendu.
 */
export function createEngineMemberBrowse(deps: EngineSourceDeps): MemberBrowseCapability {
  // Une lecture réactive seulement : aucune écriture.
  void deps
  return {
    useBrowse(args): MemberBrowseQuery {
      const member = useEngineMember()
      const error = memberReadError(member, "view_directory")
      const networkId = member.networkId.state === "ready" ? member.networkId.value : null
      const canRead = error === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null
      const city = args.city?.trim() ?? ""
      const loaded = useLoaded(
        api.modules.diaspora.directory.browseMembers,
        canRead && networkId
          ? { networkId, country: args.country, cursor: args.cursor, ...(city ? { city } : {}), ...(args.verifiedOnly ? { verifiedOnly: true } : {}) }
          : "skip",
      )
      const value = loaded.state === "ready" ? loaded.value : undefined
      const code = loaded.state === "error" ? loaded.code : null
      return useMemo((): MemberBrowseQuery => {
        if (error !== null) return failed<MemberBrowsePage>(error)
        if (code !== null) return failed<MemberBrowsePage>(code)
        return value === undefined ? LOADING : ready(toMemberBrowsePage(value))
      }, [error, code, value])
    },
  }
}

/** Taille d'une fenêtre du fil DIASPORA.GA (le moteur accepte jusqu'à cinquante lignes). */
const FEED_PAGE = 30

/**
 * La requête du fil pour une portée. « Pour vous » et « Récents » sont celles du
 * moteur ; « Mon pays » et « Toute la diaspora » composent ses voies selon LA
 * règle du domaine (`isShownInHub`) : le local du pays, plus toute la diaspora.
 */
export function feedRequest(scope: FeedScope, country: CountryCode) {
  switch (scope) {
    case "pour_vous":
      return { scope: "pour_vous" as const }
    case "recents":
      return { scope: "recents" as const }
    case "mon_pays":
      return { lanes: [{ reach: "local", country }, { reach: "diaspora" }] }
    case "diaspora":
      return { lanes: [{ reach: "diaspora" }] }
  }
}
/** La première page de la cloche. */
const BELL_PAGE = 30
/** Les signets lus d'un coup (première page). */
const BOOKMARKS_PAGE = BOOKMARKS_PAGE_SIZE

/** L'issue d'une attestation se lit au plus quinze secondes : au-delà, elle est tenue pour indisponible. */
export const ATTESTATION_POLL_MS = 750
export const ATTESTATION_POLLS = 20

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export type { EngineSourceDeps } from "./engine-kit"

export function createEngineDataSource(deps: EngineSourceDeps): DiasporaGaDataSource {
  /** Réactions connues du lecteur, relevées par le fil : « retirer ma réaction » rejoue la même. */
  const myReactions = new Map<string, ReactionKind | null>()

  async function ownPerson(personId: string) {
    const person = await deps.convex.query(api.modules.people.persons.getMyPerson, {})
    if (!person) throw new Refusal("not_signed_in")
    if (person._id !== personId) throw new Refusal("not_found")
    return person
  }

  async function profileCommand(work: () => Promise<void>): Promise<ActionResult> {
    try {
      await work()
      return { ok: true, value: null }
    } catch (error) {
      return { ok: false, code: error instanceof Refusal ? error.code : engineActionErrorCode(error) }
    }
  }

  const useMember = useEngineMember
  const associationActivities = createEngineAssociationActivities(deps, { onPosts: (posts) => { for (const post of posts) myReactions.set(post.id, post.myReaction) } })

  return {
    kind: "engine",
    profileImages: createEngineProfileImagesActions({ convex: deps.convex, prepareImage: deps.prepareImage }),
    // Lot A4 (accueil en un écran) : le pré-remplissage d'après IDN ; sans la fonction du moteur, la saisie.
    entryPrefill: createEngineEntryPrefill(deps),
    // Capacités des chantiers du plan global (docs/14), chacune dans son fichier.
    // Les publications lues dans une fiche de page alimentent aussi « retirer ma réaction ».
    pages: createEnginePages(deps, { onPosts: (posts) => { for (const post of posts) myReactions.set(post.id, post.myReaction) } }),
    pagePublications: createEnginePagePublications(deps, { onPosts: (posts) => { for (const post of posts) myReactions.set(post.id, post.myReaction) } }),
    pageAdmin: createEnginePageAdmin(deps),
    services: createEngineServices(deps),
    serviceRequests: createEngineServiceRequests(deps),
    dataRights: createEngineDataRights(deps),
    associations: createEngineAssociations(deps),
    associationGroups: associationActivities.groups,
    associationEvents: associationActivities.events,
    serviceReviews: createEngineServiceReviews(deps),
    contentReports: createEngineContentReports(deps),
    // Vague H du plan global (entraide, kit d'arrivée, mentorat, emploi, modération, mesure).
    mutualAid: createEngineMutualAid(deps),
    arrivalKit: createEngineArrivalKit(deps),
    mentoring: createEngineMentoring(deps),
    jobs: createEngineJobs(deps),
    moderationDesk: createEngineModerationDesk(deps),
    // P16 · G9 : décisions qui ont retiré un contenu porté par une page, et leur recours.
    pageDecisions: createEnginePageDecisions(deps),
    conversations: createEngineConversations(deps),
    // IM-09 : le pays du correspondant dans l'en-tête d'une conversation, sous la visibilité par champ (`diaspora/profile.memberFacet`).
    counterpartPlace: createEngineCounterpartPlace(),
    // IM-06 : écrire à une page, prise de contact acceptée par l'équipe (`diaspora/pageContacts`).
    pageContacts: createEnginePageContacts(deps),
    // Comptes de démonstration par acteur : développement local du moteur seulement.
    demoAccounts: createEngineDemoAccounts(deps),
    // CH-817 (lot A1) : la porte des comptes de démonstration (numéro WhatsApp, code, session de l'onglet).
    demoGate: createEngineDemoGate({ siteUrl: deps.convexSiteUrl ?? null, tokens: deps.demoGateTokens ?? demoGateTokens, ...(deps.fetch ? { fetch: deps.fetch } : {}) }),
    // IM-02 : réglages d'appel et de présence de la personne, valables aussi dans ANTSIA.
    callSettings: createEngineCallSettings(deps),
    // DS-14 (volet push) : abonner cet appareil aux notifications du navigateur, par les fonctions existantes du moteur.
    deviceNotifications: createEngineDeviceNotifications(deps),
    // ADR-0041 du moteur : les fonctionnalités activables du réseau (clés ouvertes, réglages de l'administration).
    networkFeatures: createEngineNetworkFeatures(deps),
    // CH-816 P3 : parcourir l'annuaire de la tranche par pays ouvert, ville et confiance.
    memberBrowse: createEngineMemberBrowse(deps),
    // DS-14 (ouverture) : la destination d'une notification poussée, relue par le moteur à l'instant.
    notificationOpening: createEngineNotificationOpening(deps),
    // CH-817 (DS-11) : chercher dans les publications lisibles (`posts.search`) ; elles alimentent aussi « retirer ma réaction ».
    postSearch: createEnginePostSearch(deps, { onPosts: (posts) => { for (const post of posts) myReactions.set(post.id, post.myReaction) } }),
    // SD-11 : chercher un groupe thématique (module des groupes et évènements).
    groupSearch: createEngineGroupSearch(deps),
    // SD-12 : la page d'un mot-dièse et la suggestion, par l'index des mots-dièse du moteur.
    tags: createEngineTags(deps, { onPosts: (posts) => { for (const post of posts) myReactions.set(post.id, post.myReaction) } }),
    contentPreferences: {
      usePage(args: ContentPreferencesRequest): ContentPreferencesQuery {
        const { auth, networkId, membership } = useMember()
        const id = networkId.state === "ready" ? networkId.value : null
        const member = membership.state === "ready" ? membership.value : null
        const canRead = auth.isAuthenticated && id !== null && member?.capabilities.includes("read_network") === true
        const reference = args.kind === "hiddenPosts"
          ? api.modules.diaspora.contentPreferences.paginateHiddenPosts
          : api.modules.diaspora.contentPreferences.paginateMutedAuthors
        const query = useAuthenticatedConvexQuery(reference, canRead && id ? {
          networkId: id,
          expectedPersonId: args.personId as Id<"persons">,
          paginationOpts: { cursor: args.cursor, numItems: 20 },
        } : "skip")
        let error: ActionErrorCode | null = query.isError ? engineActionErrorCode(query.error) : null
        if (auth.isUnauthenticated) error = "not_signed_in"
        else if (networkId.state === "error") error = networkId.code
        else if (membership.state === "error") error = membership.code
        else if (networkId.state === "ready" && id === null) error = "network_unavailable"
        else if (membership.state === "ready" && !member) error = "not_member"
        else if (member && !member.capabilities.includes("read_network")) error = member.status === "suspendue" ? "suspended" : "not_member"
        const requestKey = JSON.stringify([id, args.personId, args.kind, args.cursor, canRead])
        // Le cache d'un ancien lecteur ou d'une page refusée ne réautorise jamais la lecture.
        const readable = useReadablePostsQuery<{ page: ContentPreferenceItem[]; continueCursor: string; isDone: boolean }>(query, requestKey, canRead, error)
        const retry = async () => { readable.retry() }
        if (readable.error) return { ...failed<ContentPreferencesPage>(readable.error), retry }
        if (readable.data === undefined) return { ...LOADING, retry }
        return {
          status: "ready",
          data: {
            items: readable.data.page.map((row) => ({
              choiceId: row.choiceId,
              at: row.at,
              postId: row.postId,
              body: row.body,
              author: row.author,
            })),
            continueCursor: readable.data.isDone ? null : readable.data.continueCursor,
            isDone: readable.data.isDone,
          },
          retry,
        }
      },
      async restore({ personId, kind, choiceId }) {
        try {
          await ownPerson(personId)
          const network = await deps.convex.query(api.modules.networks.networks.getBySlug, { slug: DIASPORA_GA_NETWORK_SLUG })
          if (!network) throw new Refusal("network_unavailable")
          const result = kind === "hiddenPosts"
            ? await deps.convex.mutation(api.modules.diaspora.contentPreferences.restoreHiddenPost, {
              networkId: network._id,
              expectedPersonId: personId as Id<"persons">,
              choiceId: choiceId as Id<"postMarks">,
            })
            : await deps.convex.mutation(api.modules.diaspora.contentPreferences.restoreMutedAuthor, {
              networkId: network._id,
              expectedPersonId: personId as Id<"persons">,
              choiceId: choiceId as Id<"mutes">,
            })
          return { ok: true, value: result }
        } catch (error) {
          return { ok: false, code: error instanceof Refusal ? error.code : engineActionErrorCode(error) }
        }
      },
    },
    profilePublication: {
      updateIdentity: (personId, input) => profileCommand(async () => {
        const person = await ownPerson(personId)
        if (!person.handle || !person.displayName) throw new Refusal("not_member")
        await deps.convex.mutation(api.modules.people.profile.updateMyProfile, {
          expectedPersonId: personId as Id<"persons">,
          displayName: input.displayName,
          headline: input.headline,
        })
      }),
      useMyProfile() {
        const auth = useStableConvexAuth()
        const person = useLoaded(api.modules.people.persons.getMyPerson, auth.isAuthenticated ? {} : "skip")
        if (auth.isPending) return LOADING
        if (!auth.isAuthenticated) return failed("not_signed_in")
        if (person.state === "error") return failed(person.code)
        return person.state === "ready" ? ready(person.value ? toOwnProfileView(person.value) : null) : LOADING
      },
      setPrivacy: (personId, isPrivate) => profileCommand(async () => {
        const person = await ownPerson(personId)
        if (!person.handle || !person.displayName) throw new Refusal("not_member")
        if (person.private !== isPrivate) await deps.convex.mutation(api.modules.people.profile.setMyProfilePrivacy, { private: isPrivate })
      }),
      withdraw: (personId) => profileCommand(async () => {
        const person = await ownPerson(personId)
        if (person.published) await deps.convex.mutation(api.modules.people.profile.withdrawMyProfile, {})
      }),
      republish: (personId) => profileCommand(async () => {
        const person = await ownPerson(personId)
        if (person.published) return
        if (!person.handle || !person.displayName) throw new Refusal("not_member")
        await deps.convex.mutation(api.modules.people.profile.publishMyProfile, {
          handle: person.handle,
          displayName: person.displayName,
          ...(person.headline === undefined ? {} : { headline: person.headline }),
        })
      }),
    },

    useSession(): Loadable<SessionView> {
      const { auth, networkId, membership } = useMember()
      const signedIn = auth.isAuthenticated
      const person = useLoaded(api.modules.people.persons.getMyPerson, signedIn ? {} : "skip")
      const identity = useLoaded(api.modules.diaspora.membership.myIdentity, signedIn ? {} : "skip")
      const authSession = deps.authClient.useSession() as { data?: { user?: { email?: string | null; phoneNumber?: string | null; phoneNumberVerified?: boolean } } | null }
      if (auth.isPending) return LOADING
      if (auth.isUnauthenticated) return ready({ status: "anonymous" })
      for (const loaded of [networkId, person, identity, membership]) if (loaded.state === "error") return failed(loaded.code)
      if (networkId.state !== "ready" || person.state !== "ready" || identity.state !== "ready") return LOADING
      if (networkId.value === null) return failed("network_unavailable")
      // La personne naît à la première session (`ensureMyPerson`) : un instant, elle n'existe pas encore.
      if (person.value === null || identity.value === null || membership.state !== "ready") return LOADING
      return ready({
        status: "signed_in",
        account: toAccountView(person.value, identity.value, authSession.data?.user?.email ?? null,
          authSession.data?.user?.phoneNumberVerified === true ? authSession.data.user.phoneNumber : null),
        membership: membership.value ? toMembershipView(person.value, membership.value) : null,
      })
    },

    // EA-02 : les portes que ce déploiement sait servir, lues sans session.
    useEntryDoors: useEngineEntryDoors,

    useOpenCountries(): Loadable<readonly OpenCountryView[]> {
      const networkId = useNetworkId()
      const id = networkId.state === "ready" ? networkId.value : null
      const hubs = useLoaded(api.modules.diaspora.hubs.listOpenCountries, id ? { networkId: id } : "skip")
      if (networkId.state === "error") return failed(networkId.code)
      if (networkId.state === "ready" && networkId.value === null) return failed("network_unavailable")
      if (hubs.state === "error") return failed(hubs.code)
      return hubs.state === "ready" ? ready(toOpenCountries(hubs.value)) : LOADING
    },

    useCountryHub(country: CountryCode): Loadable<CountryHubView> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const hub = useLoaded(api.modules.diaspora.hubs.getCountryHub, id ? { networkId: id, country } : "skip")
      if (networkId.state === "error") return failed(networkId.code)
      if (hub.state === "error") return failed(hub.code)
      return hub.state === "ready" ? ready(toCountryHubView(hub.value, country)) : LOADING
    },

    useFeed(args: { scope: FeedScope; hubCountry?: CountryCode }): Loadable<readonly PostView[]> {
      const { networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const memberCountry = membership.state === "ready" ? membership.value?.facet?.countryOfResidence : undefined
      const country = args.hubCountry ?? (memberCountry !== undefined && parseResidenceCountry(memberCountry).ok ? (memberCountry as CountryCode) : null)
      const feed = useLoaded(api.modules.posts.posts.myFeed, id && country ? { networkId: id, limit: FEED_PAGE, ...feedRequest(args.scope, country) } : "skip")
      for (const loaded of [networkId, membership, feed]) if (loaded.state === "error") return failed(loaded.code)
      if (membership.state !== "ready") return LOADING
      if (country === null) return failed("not_member")
      if (feed.state !== "ready") return LOADING
      const posts = toFeed(feed.value.items, args.scope, country)
      for (const post of posts) myReactions.set(post.id, post.myReaction)
      return ready(posts)
    },

    useFeedPage(args: FeedPageRequest): FeedPageQuery {
      const { auth, networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const member = membership.state === "ready" ? membership.value : null
      const residence = member?.facet?.countryOfResidence
      const country = args.hubCountry ?? (residence !== undefined && parseResidenceCountry(residence).ok ? (residence as CountryCode) : null)
      const tag = args.tag?.trim().toLowerCase() || undefined
      const canRead = auth.isAuthenticated && id !== null && country !== null && member?.capabilities.includes("read_network") === true
      const query = useAuthenticatedConvexQuery(
        api.modules.posts.posts.myFeed,
        canRead && id && country ? {
          networkId: id,
          limit: FEED_PAGE,
          ...feedRequest(args.scope, country),
          ...(tag === undefined ? {} : { tag }),
          ...(args.cursor ? { cursor: { publishedAt: args.cursor.publishedAt, postId: args.cursor.postId as Id<"posts"> } } : {}),
        } : "skip",
      )
      let error: ActionErrorCode | null = query.isError ? engineActionErrorCode(query.error) : null
      if (auth.isUnauthenticated) error = "not_signed_in"
      else if (networkId.state === "error") error = networkId.code
      else if (membership.state === "error") error = membership.code
      else if (networkId.state === "ready" && id === null) error = "network_unavailable"
      else if (membership.state === "ready" && (!member || country === null)) error = "not_member"
      else if (member && !member.capabilities.includes("read_network")) error = member.status === "suspendue" ? "suspended" : "not_member"
      const page = useReadablePostsQuery(query, JSON.stringify(["feed", id, args.scope, country, tag ?? null, args.cursor ?? null]), canRead, error)
      const items = page.data === undefined ? undefined : toFeed(page.data.items, args.scope, country as CountryCode)
      if (items) for (const post of items) myReactions.set(post.id, post.myReaction)
      return {
        ...page,
        data: page.data === undefined || items === undefined ? undefined : { items, nextCursor: page.data.nextCursor, lacunar: page.data.lacunar },
      }
    },

    useProfile(handle: string): Loadable<ProfileView | null> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const args = id ? { networkId: id, handle } : "skip"
      const profile = useLoaded(api.modules.people.profile.getPublicProfile, args)
      const member = useLoaded(api.modules.diaspora.profile.memberFacet, args)
      for (const loaded of [networkId, profile, member]) if (loaded.state === "error") return failed(loaded.code)
      if (profile.state !== "ready" || member.state !== "ready") return LOADING
      // Inconnu, non publié, hors réseau ou bloqué : le même « introuvable ».
      if (!profile.value || !member.value) return ready(null)
      return ready(toProfileView(profile.value, member.value))
    },

    useProfilePostsPage(args: ProfilePostsPageRequest): FeedPageQuery {
      const { auth, networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const member = membership.state === "ready" ? membership.value : null
      const canRead = auth.isAuthenticated && id !== null && member?.capabilities.includes("read_network") === true
      const handle = args.handle.trim().replace(/^@/, "").toLowerCase()
      const query = useAuthenticatedConvexQuery(
        api.modules.posts.posts.personPosts,
        canRead && id ? {
          networkId: id,
          handle,
          limit: FEED_PAGE,
          ...(args.cursor ? { cursor: { publishedAt: args.cursor.publishedAt, postId: args.cursor.postId as Id<"posts"> } } : {}),
        } : "skip",
      )
      let error: ActionErrorCode | null = query.isError ? engineActionErrorCode(query.error) : null
      if (auth.isUnauthenticated) error = "not_signed_in"
      else if (networkId.state === "error") error = networkId.code
      else if (membership.state === "error") error = membership.code
      else if (networkId.state === "ready" && id === null) error = "network_unavailable"
      else if (membership.state === "ready" && !member) error = "not_member"
      else if (member && !member.capabilities.includes("read_network")) error = member.status === "suspendue" ? "suspended" : "not_member"
      const page = useReadablePostsQuery(query, JSON.stringify(["profile", id, handle, args.cursor ?? null]), canRead, error)
      const items = page.data === undefined ? undefined : toWall({ items: page.data.items, pinned: args.cursor ? null : page.data.pinned })
      if (items) for (const post of items) myReactions.set(post.id, post.myReaction)
      return {
        ...page,
        data: page.data === undefined || items === undefined ? undefined : { items, nextCursor: page.data.nextCursor, lacunar: false },
      }
    },

    useRelation(personId: string): Loadable<RelationView> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const other = personId as Id<"persons">
      const connection = useLoaded(api.modules.graph.connections.connectionWith, id ? { networkId: id, otherPersonId: other } : "skip")
      const following = useLoaded(api.modules.graph.follows.isFollowing, id ? { networkId: id, targetPersonId: other } : "skip")
      for (const loaded of [networkId, connection, following]) if (loaded.state === "error") return failed(loaded.code)
      if (connection.state !== "ready" || following.state !== "ready") return LOADING
      return ready(toRelationView(connection.value, following.value))
    },

    useMemberSearch(args: { query: string; country?: CountryCode }): Loadable<readonly MemberHitView[]> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const term = args.query.trim()
      const searching = term.length >= MEMBER_SEARCH_MIN_LENGTH
      const hits = useLoaded(
        api.modules.diaspora.directory.searchMembers,
        id && searching ? { networkId: id, query: term, ...(args.country ? { country: args.country } : {}) } : "skip",
      )
      if (networkId.state === "error") return failed(networkId.code)
      if (!searching) return ready([])
      if (hits.state === "error") return failed(hits.code)
      return hits.state === "ready" ? ready(hits.value.map(toMemberHitView)) : LOADING
    },

    usePost(postId: string): Loadable<PostView | null> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const post = useLoaded(api.modules.posts.posts.getPost, id ? { networkId: id, postId: postId as Id<"posts"> } : "skip")
      if (networkId.state === "error") return failed(networkId.code)
      // Introuvable, illisible ou bloqué : le moteur répond « notFound », l'écran dit « introuvable ».
      if (post.state === "error") return post.code === "not_found" ? ready(null) : failed(post.code)
      if (post.state !== "ready") return LOADING
      const view = toPostView(post.value)
      myReactions.set(view.id, view.myReaction)
      return ready(view)
    },

    useBookmarks(): Loadable<readonly BookmarkView[]> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const page = useLoaded(api.modules.marks.marks.paginateBookmarks, id ? { networkId: id, paginationOpts: { numItems: BOOKMARKS_PAGE, cursor: null } } : "skip")
      for (const loaded of [networkId, page]) if (loaded.state === "error") return failed(loaded.code)
      return page.state === "ready" ? ready(page.value.page.map(toBookmarkView)) : LOADING
    },

    useBookmarksPage(args: BookmarksPageRequest): BookmarksPageQuery {
      const { auth, networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const member = membership.state === "ready" ? membership.value : null
      const canRead = auth.isAuthenticated && id !== null && member?.capabilities.includes("read_network") === true
      const query = useAuthenticatedConvexQuery(api.modules.marks.marks.paginateBookmarks,
        canRead && id ? { networkId: id, paginationOpts: { numItems: BOOKMARKS_PAGE_SIZE, cursor: args.cursor ?? null } } : "skip",
      )
      const requestKey = JSON.stringify([id, args.cursor ?? null, canRead])
      const generation = useMemo(() => Symbol(requestKey), [requestKey])
      const activeGeneration = useRef<symbol | null>(null)
      useLayoutEffect(() => {
        activeGeneration.current = generation
        return () => { if (activeGeneration.current === generation) activeGeneration.current = null }
      }, [generation])
      const [denial, setDenial] = useState<{ key: string; code: ActionErrorCode; dataUpdatedAt: number } | null>(null)
      let error: ActionErrorCode | null = query.isError ? engineActionErrorCode(query.error) : null
      if (auth.isUnauthenticated) error = "not_signed_in"
      else if (networkId.state === "error") error = networkId.code
      else if (membership.state === "error") error = membership.code
      else if (networkId.state === "ready" && id === null) error = "network_unavailable"
      else if (membership.state === "ready" && !member) error = "not_member"
      else if (member && !member.capabilities.includes("read_network")) error = member.status === "suspendue" ? "suspended" : "not_member"
      const denied = error !== null && PAGE_ACCESS_ERRORS.has(error)
      const blocked = denial?.key === requestKey ? denial : null
      const fresh = query.isSuccess && !query.isFetching && query.data !== undefined
        && blocked !== null && query.dataUpdatedAt > blocked.dataUpdatedAt
      useLayoutEffect(() => {
        if (denied && error !== null) {
          const code = error
          setDenial((previous) => previous?.key === requestKey && previous.code === code && previous.dataUpdatedAt === query.dataUpdatedAt
            ? previous : { key: requestKey, code, dataUpdatedAt: query.dataUpdatedAt })
        } else if (fresh || (denial !== null && denial.key !== requestKey)) setDenial(null)
      }, [denied, error, requestKey, query.dataUpdatedAt, fresh, denial])
      const refetch = query.refetch
      const retry = useCallback(async (): Promise<BookmarksPageView | undefined> => {
        if (!canRead || activeGeneration.current !== generation) return undefined
        try {
          const result = await refetch()
          if (activeGeneration.current !== generation || !result.isSuccess || result.isError || result.isFetching || result.data === undefined) return undefined
          setDenial((previous) => previous?.key === requestKey ? null : previous)
          return { items: result.data.page.map(toBookmarkView), continueCursor: result.data.continueCursor, isDone: result.data.isDone }
        } catch { return undefined }
      }, [canRead, refetch, requestKey, generation])
      const data = useMemo(() => query.data === undefined ? undefined : {
        items: query.data.page.map(toBookmarkView),
        continueCursor: query.data.continueCursor,
        isDone: query.data.isDone,
      }, [query.data])
      if (denied || (blocked !== null && !fresh)) return { data: undefined, isLoading: query.isFetching === true, error: denied ? error : blocked!.code, retry }
      if (!canRead && error !== null) return { data: undefined, isLoading: false, error, retry }
      if (!canRead) return { data: undefined, isLoading: true, error: null, retry }
      return { data, isLoading: query.isFetching === true || (data === undefined && !query.isError), error, retry }
    },

    useSuggestions(): Loadable<readonly SuggestionView[]> {
      const { auth, networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const member = membership.state === "ready" ? membership.value : null
      const canPublish = auth.isAuthenticated && member?.capabilities.includes("publish") === true
      const list = useLoaded(api.modules.diaspora.suggestions.forMe, id && canPublish ? { networkId: id } : "skip")
      if (auth.isUnauthenticated) return failed("not_signed_in")
      for (const loaded of [networkId, membership]) if (loaded.state === "error") return failed(loaded.code)
      if (auth.isPending || networkId.state !== "ready" || membership.state !== "ready") return LOADING
      if (id === null) return failed("network_unavailable")
      if (!member) return failed("not_member")
      if (!member.capabilities.includes("read_network")) return failed(member.status === "suspendue" ? "suspended" : "not_member")
      if (!canPublish) return ready([])
      if (list.state === "error") return failed(list.code)
      return list.state === "ready" ? ready(list.value.map(toSuggestionView)) : LOADING
    },

    // FD-03 : les commentaires se lisent page après page, sur le curseur du moteur (`paginateComments`).
    // Une panne garde la page déjà lue pendant la reprise ; un refus d'accès ne sert aucun cache.
    useCommentsPage(args: CommentsPageRequest): CommentPageQuery<CommentThreadView> {
      const member = useMember()
      const id = member.networkId.state === "ready" ? member.networkId.value : null
      const row = member.membership.state === "ready" ? member.membership.value : null
      const canRead = member.auth.isAuthenticated && id !== null && row?.capabilities.includes("read_network") === true
      const query = useAuthenticatedConvexQuery(
        api.modules.engagement.engagement.paginateComments,
        canRead && id ? { networkId: id, postId: args.postId as Id<"posts">, paginationOpts: { numItems: COMMENTS_PAGE, cursor: args.cursor ?? null } } : "skip",
      )
      const error = memberReadError(member) ?? (query.isError ? engineActionErrorCode(query.error) : null)
      const page = useReadablePostsQuery(query, JSON.stringify(["comments", id, args.postId, args.cursor ?? null]), canRead, error)
      const data = useMemo(() => page.data === undefined ? undefined : {
        items: page.data.page.map(toCommentThreadView),
        continueCursor: page.data.continueCursor,
        isDone: page.data.isDone,
      }, [page.data])
      return { data, isLoading: page.isLoading, error: page.error, retry: page.retry }
    },

    // FD-03 : les réponses d'une racine, page après page (`paginateReplies`), mêmes règles de reprise.
    useRepliesPage(args: RepliesPageRequest): CommentPageQuery<CommentView> {
      const member = useMember()
      const id = member.networkId.state === "ready" ? member.networkId.value : null
      const row = member.membership.state === "ready" ? member.membership.value : null
      const canRead = member.auth.isAuthenticated && id !== null && row?.capabilities.includes("read_network") === true
      const query = useAuthenticatedConvexQuery(
        api.modules.engagement.engagement.paginateReplies,
        canRead && id ? {
          networkId: id,
          postId: args.postId as Id<"posts">,
          commentId: args.commentId as Id<"postComments">,
          paginationOpts: { numItems: COMMENT_REPLIES_PAGE, cursor: args.cursor ?? null },
        } : "skip",
      )
      const error = memberReadError(member) ?? (query.isError ? engineActionErrorCode(query.error) : null)
      const page = useReadablePostsQuery(query, JSON.stringify(["replies", id, args.postId, args.commentId, args.cursor ?? null]), canRead, error)
      const data = useMemo(() => page.data === undefined ? undefined : {
        items: page.data.page.map(toCommentView),
        continueCursor: page.data.continueCursor,
        isDone: page.data.isDone,
      }, [page.data])
      return { data, isLoading: page.isLoading, error: page.error, retry: page.retry }
    },

    useNotifications(): Loadable<readonly NotificationView[]> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const page = useLoaded(api.modules.notifications.bell.paginateNotifications, id ? { networkId: id, paginationOpts: { numItems: BELL_PAGE, cursor: null } } : "skip")
      for (const loaded of [networkId, page]) if (loaded.state === "error") return failed(loaded.code)
      return page.state === "ready" ? ready(page.value.page.map(toNotificationView)) : LOADING
    },

    // NP-04 : la page des notifications lit la cloche page après page, sur le curseur natif du moteur
    // (`paginateNotifications`), mêmes gardes que la feuille : une adhésion au réseau, le serveur juge
    // le reste. Une panne garde la page déjà lue pendant la reprise ; un refus d'accès ne sert aucun cache.
    useNotificationsPage(args: NotificationsPageRequest): NotificationsPageQuery {
      const { auth, networkId, membership } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const row = membership.state === "ready" ? membership.value : null
      const canRead = auth.isAuthenticated && id !== null && row !== null
      const query = useAuthenticatedConvexQuery(
        api.modules.notifications.bell.paginateNotifications,
        canRead && id ? { networkId: id, paginationOpts: { numItems: NOTIFICATIONS_PAGE_SIZE, cursor: args.cursor ?? null } } : "skip",
      )
      let error: ActionErrorCode | null = query.isError ? engineActionErrorCode(query.error) : null
      if (auth.isUnauthenticated) error = "not_signed_in"
      else if (networkId.state === "error") error = networkId.code
      else if (membership.state === "error") error = membership.code
      else if (networkId.state === "ready" && id === null) error = "network_unavailable"
      else if (membership.state === "ready" && !row) error = "not_member"
      const page = useReadablePostsQuery(query, JSON.stringify(["notifications", id, args.cursor ?? null, canRead]), canRead, error)
      const data = useMemo(() => page.data === undefined ? undefined : {
        items: page.data.page.map(toNotificationView),
        continueCursor: page.data.continueCursor,
        isDone: page.data.isDone,
      }, [page.data])
      return { data, isLoading: page.isLoading, error: page.error, retry: page.retry }
    },

    useUnreadCount(): Loadable<UnreadCountView> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const count = useLoaded(api.modules.notifications.bell.unreadCount, id ? { networkId: id } : "skip")
      for (const loaded of [networkId, count]) if (loaded.state === "error") return failed(loaded.code)
      return count.state === "ready" ? ready(count.value) : LOADING
    },

    // Les pages du réseau (officielles, associations, entreprises) : DG-007, `engine-pages.ts`.
    usePage: useEnginePage,

    useHandleSuggestions(displayName: string): readonly string[] {
      const auth = useStableConvexAuth()
      const name = displayName.trim()
      const suggestions = useLoaded(api.modules.people.profile.suggestHandles, auth.isAuthenticated && name.length >= 2 ? { displayName: name } : "skip")
      return suggestions.state === "ready" ? suggestions.value.filter((item) => item.available).map((item) => item.handle) : []
    },

    useSponsorDashboard(): Loadable<SponsorDashboardView> {
      const { networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const dashboard = useLoaded(api.modules.diaspora.membership.sponsorDashboard, id ? { networkId: id } : "skip")
      if (networkId.state === "error") return failed(networkId.code)
      if (dashboard.state === "error") return failed(dashboard.code)
      return dashboard.state === "ready" ? ready(toSponsorDashboardView(dashboard.value)) : LOADING
    },

    useMyConsents(): Loadable<readonly ConsentView[]> {
      const { auth, networkId } = useMember()
      const id = networkId.state === "ready" ? networkId.value : null
      const consents = useLoaded(api.modules.diaspora.membership.myConsents, auth.isAuthenticated && id ? { networkId: id } : "skip")
      if (networkId.state === "error") return failed(networkId.code)
      if (consents.state === "error") return failed(consents.code)
      return consents.state === "ready" ? ready(toConsentViews(consents.value)) : LOADING
    },

    actions: createEngineActions(deps, myReactions),
    demo: null,
  }
}

/**
 * La portée d'un consentement, telle que le moteur la relit (NP-01) : le réseau DIASPORA.GA
 * pour une finalité de réseau (annuaire, notifications, attestation consulaire), rien pour
 * une finalité de la personne (profil social). Un accord posé sans réseau ne compte pas pour
 * les envois ; un retrait sans réseau ne retire pas l'accord du réseau.
 */
function consentScopeArgs(purpose: ConsentPurpose, networkId: Id<"networks">): { networkId?: Id<"networks"> } {
  return consentScope(purpose) === "network" ? { networkId } : {}
}

/** Les écritures : un résultat à code fermé, jamais une exception jusqu'à l'écran. */
export function createEngineActions(deps: EngineSourceDeps, myReactions: Map<string, ReactionKind | null> = new Map()): DiasporaGaActions {
  let networkId: Id<"networks"> | null = null
  /** L'adresse à laquelle le dernier code a été envoyé (la vérification la reprend). */
  let pendingDestination: Parameters<DiasporaGaActions["requestCode"]>[0] | null = null

  async function diasporaGa(): Promise<Id<"networks">> {
    if (networkId) return networkId
    const network = await deps.convex.query(api.modules.networks.networks.getBySlug, { slug: DIASPORA_GA_NETWORK_SLUG })
    if (!network) throw new Refusal("network_unavailable")
    networkId = network._id
    return networkId
  }

  async function attempt<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
    try {
      return { ok: true, value: await work() }
    } catch (error) {
      return { ok: false, code: error instanceof Refusal ? error.code : engineActionErrorCode(error) }
    }
  }

  /**
   * CH-817 E5 — l'en-tête de la porte sur l'envoi du code et sur la connexion : porte armée, le moteur
   * refuse ces deux requêtes à la famille réservée sans jeton de session de porte valide. Il ne part
   * que pour un acteur choisi dans la feuille de la pastille (`demoActor`), à son adresse déclarée, et
   * avec une session de porte dans l'onglet ; jamais pour une adresse saisie au formulaire ordinaire,
   * jamais dans une adresse ni un journal.
   */
  function demoGateHeaders(email: string, options: SignInCodeOptions | undefined): Record<string, string> {
    if (options?.demoActor !== true) return {}
    const token = demoGateTokenFor(email, deps.demoGateTokens ?? demoGateTokens)
    return token === null ? {} : { [DEMO_GATE_TOKEN_HEADER]: token }
  }

  /** Les options de requête de Better Auth : rien sans en-tête, pour laisser la requête telle quelle. */
  function withHeaders(headers: Record<string, string>): { fetchOptions?: { headers: Record<string, string> } } {
    return Object.keys(headers).length > 0 ? { fetchOptions: { headers } } : {}
  }

  /**
   * Le code à recopier du formulaire ordinaire (CH-817 E5, fiche § 7.3) : relu seulement quand la porte
   * de démonstration n'est PAS armée (`open` : développement local, démonstration sans porte ; un moteur
   * d'avant la porte compte comme tel). Armée, indisponible ou fermée, et au moindre refus de lecture :
   * `null` — la feuille de la pastille est alors la seule à relire un code, avec son jeton.
   */
  async function codeShownWhenGateOpen(email: string): Promise<string | null> {
    try {
      const configuration = await deps.convex.query(api.modules.platform.authentication.configuration, {})
      if (toDemoGateState(configuration.demoGate) !== "open") return null
      const latest = await deps.convex.query(api.modules.platform.devTools.latestOtp, { email })
      return latest?.code ?? null
    } catch {
      return null
    }
  }

  return {
    // EA-02 : départ vers IDN par le client du moteur ; l'identité simulée de la démonstration est ignorée.
    // CH-863 D2 : l'option de la porte d'arrivée (entrée sans ressaisie) passe telle quelle.
    signInWithIdn: (_input, options) => startIdnSignIn(deps, options),

    async requestCode(destination, options) {
      if (destination.kind === "phone") {
        const phoneNumber = normalizeDemoGatePhone(destination.value)
        if (phoneNumber === null) return { ok: false, code: "phone_invalid" }
        const locale = deps.locale?.()
        const sent = await deps.authClient.phoneNumber.sendOtp({
          phoneNumber,
          ...withHeaders(locale ? { "Accept-Language": locale } : {}),
        })
        if (sent.error) return { ok: false, code: authActionErrorCode(sent.error) }
        pendingDestination = { kind: "phone", value: phoneNumber }
        return { ok: true, value: { demoCode: null } }
      }
      const email = destination.value.trim().toLowerCase()
      // La langue affichée accompagne la demande (`Accept-Language`, relayé tel quel par
      // `/api/auth/*`) : le moteur compose le code dans cette langue, à la marque DIASPORA.GA.
      // Le relais transmet aussi l'en-tête de la porte (CH-817 E5).
      const locale = deps.locale?.()
      const headers = { ...(locale ? { "Accept-Language": locale } : {}), ...demoGateHeaders(email, options) }
      const sent = await deps.authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in", ...withHeaders(headers) })
      if (sent.error) return { ok: false, code: authActionErrorCode(sent.error) }
      pendingDestination = { kind: "email", value: email }
      // Le moteur ne rend le code qu'en développement local ou sur la démonstration déclarée ; porte armée,
      // le formulaire ordinaire ne le relit plus (CH-817 E5).
      return { ok: true, value: { demoCode: await codeShownWhenGateOpen(email) } }
    },

    async verifyCode(code, destination, options) {
      // EA-08, MO-04 : l'adresse que l'écran a gardée dans l'onglet survit au rechargement, la
      // mémoire de cette source non ; sans elle, l'adresse du dernier envoi de cette session.
      const target = destination ?? pendingDestination
      if (!target) return { ok: false, code: "code_expired" }
      const otp = code.replace(/\s/g, "")
      if (!/^\d{6}$/.test(otp)) return { ok: false, code: "code_invalid" }
      if (target.kind === "phone") {
        const phoneNumber = normalizeDemoGatePhone(target.value)
        if (phoneNumber === null) return { ok: false, code: "phone_invalid" }
        const signedIn = await deps.authClient.phoneNumber.verify({ phoneNumber, code: otp, disableSession: false })
        if (signedIn.error) return { ok: false, code: authActionErrorCode(signedIn.error) }
      } else {
        const email = target.value.trim().toLowerCase()
        const signedIn = await deps.authClient.signIn.emailOtp({ email, otp, ...withHeaders(demoGateHeaders(email, options)) })
        if (signedIn.error) return { ok: false, code: authActionErrorCode(signedIn.error) }
      }
      pendingDestination = null
      // Rechargement complet : la session amorce proprement le jeton Convex de la personne qui arrive.
      if (typeof window !== "undefined") window.location.assign(routes.welcome())
      return { ok: true, value: null }
    },

    async signOutEverywhere() {
      await signOutEverywhere(deps.authClient, {
        resetLocalState: () => {
          myReactions.clear()
          networkId = null
          pendingDestination = null
          clearDiasporaGaDrafts()
        },
        // La navigation reste sous le verrou du moteur, pour préserver l'avis
        // même lorsque la garde de session observe la révocation en parallèle.
        navigate: (result) => {
          if (typeof window !== "undefined") window.location.assign(routes.enterAfterSignOut(!result.serverRevoked || !result.localCleared))
        },
      })
    },

    checkHandle: (handle) => attempt(() => deps.convex.query(api.modules.people.profile.isHandleAvailable, { handle })),

    join: (input) =>
      attempt(async () => {
        if (!input.consents.social_profile) throw new Refusal("consent_social_profile_required")
        const country = parseResidenceCountry(input.facet.countryOfResidence)
        if (!country.ok) throw new Refusal(country.code)
        const id = await diasporaGa()
        // EA-04 : le profil commun est relu à chaque essai. Publié (membre d'ANTSIA, retour après
        // un départ), il n'est ni réécrit ni renommé ; retiré, il attend le geste de la personne ;
        // absent, il naît de l'accueil. Une entrée interrompue reprend ainsi sans double écriture.
        const person = await deps.convex.query(api.modules.people.persons.getMyPerson, {})
        if (!person) throw new Refusal("not_signed_in")
        const newProfile = !person.handle || !person.displayName ? { handle: input.handle ?? "", displayName: input.displayName ?? "" } : null
        if (newProfile === null && !person.published) throw new Refusal("profile_republish_required")
        if (newProfile !== null && !newProfile.handle.trim()) throw new Refusal("handle_required")
        if (newProfile !== null && !newProfile.displayName.trim()) throw new Refusal("display_name_invalid")
        const registration = {
          networkId: id,
          ...(input.phoneRegistration ? { phoneRegistration: input.phoneRegistration } : {}),
        }
        await deps.convex.query(api.modules.diaspora.membership.checkRegistration, registration)
        // Le clic « Créer mon profil et entrer » EST le consentement au profil social (décision du
        // 25/11/2026) : il s'enregistre AVANT que le profil ne naisse, pour qu'aucun profil n'existe
        // jamais sans son accord. Idempotent côté moteur : un accord déjà en vigueur n'est pas réécrit.
        await deps.convex.mutation(api.modules.people.consents.recordConsent, { purpose: "social_profile", origin: "onboarding", ...consentScopeArgs("social_profile", id) })
        if (newProfile !== null) await deps.convex.mutation(api.modules.people.profile.publishMyProfile, newProfile)
        // L'annuaire et les notifications valent pour le réseau : le moteur ne relit que l'accord
        // du réseau exact avant tout envoi (`notificationConsent`).
        const priorMembership = input.guestProfile ? await deps.convex.query(api.modules.diaspora.membership.myMembership, { networkId: id }) : null
        if (input.consents.directory && !priorMembership) {
          await deps.convex.mutation(api.modules.people.consents.recordConsent, { purpose: "directory", origin: "onboarding", ...consentScopeArgs("directory", id) })
        }
        if (input.consents.notifications) {
          await deps.convex.mutation(api.modules.people.consents.recordConsent, { purpose: "notifications", origin: "onboarding", ...consentScopeArgs("notifications", id) })
        }
        const joined = await deps.convex.mutation(api.modules.diaspora.membership.joinDiasporaGa, {
          ...registration,
          ...(input.guestProfile !== undefined ? { guestProfile: input.guestProfile } : {}),
          facet: toFacetArgs(input.facet),
          directoryVisibility: input.consents.directory ? input.directoryVisibility : "hidden",
        })
        return { country: country.value, status: joined.status }
      }),

    // Dépôt en deux temps (garde des fichiers du moteur) : URL de dépôt pour l'usage
    // `media_social`, puis envoi du fichier ; il n'existe pour personne tant
    // qu'une publication ne l'a pas vérifié et embarqué. Une photo part PRÉPARÉE
    // (FD-01) : ré-encodée, 2 048 px au plus, sans métadonnées ; un échec la
    // refuse avant toute URL de dépôt, et l'original ne part jamais. Une vidéo
    // part PRÉPARÉE (FD-02) : convertie en MP4 ou WebM dans le navigateur quand
    // il le faut (le .mov de l'iPhone), pesée, sa durée bornée ; l'écran en suit
    // l'avancement et peut l'annuler (`options`) — annulée, rien ne part. Ce même
    // dépôt sert le fil, les publications de page et la galerie d'évènement.
    uploadMedia: (file, options) =>
      attempt(async () => {
        const signal = options?.signal
        const prepared = await prepareMediaFile(file, deps.prepareImage, {
          ...(deps.prepareVideo ? { prepareVideo: deps.prepareVideo } : {}),
          ...(signal ? { signal } : {}),
          ...(options?.onPhase ? { onPhase: options.onPhase } : {}),
        })
        if (!prepared.ok) throw new Refusal(prepared.code)
        const { file: upload, facts } = prepared.value
        const networkId = await diasporaGa()
        if (signal?.aborted) throw new Refusal("media_cancelled")
        const url = await deps.convex.mutation(api.modules.media.media.generateUploadUrl, { networkId, usage: "media_social" })
        if (signal?.aborted) throw new Refusal("media_cancelled")
        options?.onPhase?.({ phase: "uploading" })
        let storageId: string
        try {
          // A3 : l'envoi dit son avancement (XHR), au pour cent près ; l'annulation l'interrompt.
          const onPhase = options?.onPhase
          const response = await (deps.uploadTransport ?? defaultUploadTransport())({
            url,
            file: upload,
            ...(signal ? { signal } : {}),
            ...(onPhase ? { onProgress: (progress: number) => { if (!signal?.aborted) onPhase({ phase: "uploading", progress }) } } : {}),
          })
          if (response.status < 200 || response.status >= 300) throw new Refusal("media_upload_failed")
          const parsed: unknown = JSON.parse(response.body)
          const stored = typeof parsed === "object" && parsed !== null && "storageId" in parsed ? parsed.storageId : null
          if (typeof stored !== "string" || stored.length === 0) throw new Refusal("media_upload_failed")
          storageId = stored
        } catch (error) {
          if (signal?.aborted) throw new Refusal("media_cancelled")
          throw error instanceof Refusal ? error : new Refusal("media_upload_failed")
        }
        // A1 : la garde des fichiers analyse le fichier à la publication ; il ne se montre qu'après.
        return { ref: storageId, ...facts, pendingCheck: true }
      }),

    publish: (input) =>
      attempt(async () => {
        const scope = parseContentScope({ reach: input.reach, country: input.country ?? null })
        if (!scope.ok) throw new Refusal(scope.code)
        const networkId = await diasporaGa()
        // L'état que le moteur rend (publiée, ou retenue en relecture) ; jamais « publiée » d'office.
        const published = await deps.convex.mutation(api.modules.posts.posts.publish, {
          networkId,
          body: input.body,
          audience: input.audience,
          reach: scope.value.reach,
          ...(scope.value.country !== undefined ? { country: scope.value.country } : {}),
          alsoOnRoot: input.alsoOnRoot && input.audience === "public",
          ...(input.guestVisible && input.audience === "public" && !input.sharedPostId ? { guestVisible: true } : {}),
          ...(input.media && input.media.length > 0 ? { media: input.media.map(toDeclaredMedia) } : {}),
          // Partage cité : le moteur re-garde l'original, et cite l'original d'un partage.
          ...(input.sharedPostId ? { sharedPostId: input.sharedPostId as Id<"posts"> } : {}),
          ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
        })
        return toPublishOutcome(published)
      }),

    comment: (input) =>
      attempt(async () => {
        const created = await deps.convex.mutation(api.modules.engagement.engagement.comment, {
          networkId: await diasporaGa(),
          postId: input.postId as Id<"posts">,
          body: input.body,
          ...(input.parentCommentId !== undefined ? { parentCommentId: input.parentCommentId as Id<"postComments"> } : {}),
        })
        // L'identifiant du commentaire créé : l'écran le montre aussitôt, même hors des pages lues (FD-03).
        return { commentId: created.commentId }
      }),

    editComment: (commentId, body) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.engagement.engagement.editComment, {
          networkId: await diasporaGa(),
          commentId: commentId as Id<"postComments">,
          body,
        })
        return null
      }),

    removeComment: (commentId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.engagement.engagement.removeComment, {
          networkId: await diasporaGa(),
          commentId: commentId as Id<"postComments">,
        })
        return null
      }),

    dismissSuggestion: (handle) =>
      attempt(async () => {
        // Le masquage GÉNÉRIQUE du moteur, par réseau : la tranche le relit pour écarter la personne.
        await deps.convex.mutation(api.modules.suggestions.suggestions.dismiss, { networkId: await diasporaGa(), handle })
        return null
      }),

    toggleBookmark: (postId) =>
      attempt(async () => {
        const result = await deps.convex.mutation(api.modules.marks.marks.toggleMark, {
          networkId: await diasporaGa(),
          postId: postId as Id<"posts">,
          kind: "bookmark",
        })
        return { bookmarked: result.marked }
      }),

    hidePost: (postId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.marks.marks.hidePost, { networkId: await diasporaGa(), postId: postId as Id<"posts"> })
        return null
      }),

    // Le thème du compte, commun aux réseaux du moteur (ADR-0026) : seul un thème du contrat commun s'y enregistre.
    saveAccountTheme: (theme) =>
      attempt(async () => {
        if (!isMemberThemeId(theme)) throw new Refusal("feature_unavailable")
        await deps.convex.mutation(api.modules.people.preferences.setMyPreferences, { theme })
        return null
      }),

    saveAccountLocale: (locale) =>
      attempt(async () => {
        if (!isSupportedLocale(locale)) throw new Refusal("feature_unavailable")
        await deps.convex.mutation(api.modules.people.preferences.setMyPreferences, { locale })
        return null
      }),

    muteAuthor: (personId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.marks.marks.muteAuthor, { networkId: await diasporaGa(), targetPersonId: personId as Id<"persons"> })
        return null
      }),

    reportPost: (input) =>
      attempt(async () => {
        const note = input.note?.trim()
        await deps.convex.mutation(api.modules.moderation.moderation.reportPost, {
          networkId: await diasporaGa(),
          postId: input.postId as Id<"posts">,
          reason: input.reason,
          ...(note ? { note } : {}),
        })
        return null
      }),

    editPost: (postId, body) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.posts.posts.edit, { networkId: await diasporaGa(), postId: postId as Id<"posts">, body })
        return null
      }),

    // FD-10 : les gestes de l'auteur que le moteur sert déjà ; il garde ses règles (ma publication,
    // personnelle, hors groupe, publiée) et rend le même « introuvable » pour tout le reste.
    pinOnMyWall: (postId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.posts.posts.pinOnMyWall, { networkId: await diasporaGa(), postId: postId as Id<"posts"> })
        return null
      }),

    unpinMyWall: () =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.posts.posts.unpinMyWall, { networkId: await diasporaGa() })
        return null
      }),

    // La lecture dans ANTSIA seulement : la publication reste dans DIASPORA.GA, pour la même audience.
    withdrawFromRoot: (postId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.posts.posts.withdrawFromRoot, { networkId: await diasporaGa(), postId: postId as Id<"posts"> })
        return null
      }),

    // La marque `notify` du moteur : une bascule privée, que l'auteur n'apprend pas.
    toggleCommentNotifications: (postId) =>
      attempt(async () => {
        const result = await deps.convex.mutation(api.modules.marks.marks.toggleMark, {
          networkId: await diasporaGa(),
          postId: postId as Id<"posts">,
          kind: "notify",
        })
        return { notifying: result.marked }
      }),

    removePost: (postId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.posts.posts.remove, { networkId: await diasporaGa(), postId: postId as Id<"posts"> })
        return null
      }),

    react: (postId, kind) =>
      attempt(async () => {
        // Le moteur bascule une réaction : la rejouer la retire.
        const toggle = kind ?? myReactions.get(postId) ?? null
        if (toggle === null) return null
        const result = await deps.convex.mutation(api.modules.engagement.engagement.toggleReaction, {
          networkId: await diasporaGa(),
          postId: postId as Id<"posts">,
          kind: toggle,
        })
        myReactions.set(postId, result.mine)
        return null
      }),

    connect: (personId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.connections.requestConnection, { networkId: await diasporaGa(), targetPersonId: personId as Id<"persons"> })
        return null
      }),

    respondToConnection: (connectionId, accept) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.connections.respondToConnection, {
          networkId: await diasporaGa(),
          connectionId: connectionId as Id<"connections">,
          accept,
        })
        return null
      }),

    follow: (handle) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.follows.follow, { networkId: await diasporaGa(), handle: handle.trim().replace(/^@/, "") })
        return null
      }),

    unfollow: (personId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.follows.unfollow, { networkId: await diasporaGa(), targetPersonId: personId as Id<"persons"> })
        return null
      }),

    block: (personId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.connections.blockPerson, { networkId: await diasporaGa(), targetPersonId: personId as Id<"persons"> })
        return null
      }),

    unblock: (personId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.graph.connections.unblockPerson, { networkId: await diasporaGa(), targetPersonId: personId as Id<"persons"> })
        return null
      }),

    markNotificationRead: (notificationId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.notifications.bell.markRead, {
          networkId: await diasporaGa(),
          notificationId: notificationId as Id<"notifications">,
        })
        return null
      }),

    markAllNotificationsRead: () =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.notifications.bell.markAllRead, { networkId: await diasporaGa() })
        return null
      }),

    sponsor: (handle) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.diaspora.membership.sponsor, { networkId: await diasporaGa(), handle })
        return null
      }),

    redeemSponsorCode: (code) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.diaspora.membership.redeemSponsorCode, { networkId: await diasporaGa(), code })
        return null
      }),

    revokeSponsorship: (sponsorshipId) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.diaspora.membership.revokeSponsorship, {
          networkId: await diasporaGa(),
          sponsorshipId: sponsorshipId as Id<"sponsorships">,
        })
        return null
      }),

    // L'attestation consulaire (DIASPORA-ATTESTATION-V1) : le geste vaut consentement (écran de
    // consentement explicite) ; la réponse de consulat.ga arrive par une action planifiée.
    requestAttestation: () =>
      attempt(async () => {
        const id = await diasporaGa()
        const { attestationId } = await deps.convex.mutation(api.modules.diaspora.attestation.requestConsularAttestation, {
          networkId: id,
          consent: true,
        })
        for (let poll = 0; poll < ATTESTATION_POLLS; poll += 1) {
          const { result } = await deps.convex.query(api.modules.diaspora.attestation.myAttestationRequest, { networkId: id, attestationId })
          if (result === "verified") return { outcome: "verified" as const }
          if (result === "not_confirmed") return { outcome: "not_confirmed" as const }
          if (result === "failed") throw new Refusal("attestation_unavailable")
          await (deps.sleep ?? realSleep)(ATTESTATION_POLL_MS)
        }
        throw new Refusal("attestation_unavailable")
      }),

    setConsent: (purpose, granted, origin = "settings") =>
      attempt(async () => {
        const id = await diasporaGa()
        // Même portée à l'accord et au retrait : celle que le moteur relit (NP-01).
        const scope = consentScopeArgs(purpose, id)
        if (granted) {
          // L'origine du geste : les réglages, ou l'invite de première visite (`prompt`).
          await deps.convex.mutation(api.modules.people.consents.recordConsent, { purpose, origin, ...scope })
          return null
        }
        await deps.convex.mutation(api.modules.people.consents.revokeConsent, { purpose, ...scope })
        // Une finalité de réseau a pu être posée sans réseau avant NP-01 (les notifications de
        // l'accueil) : cette ancienne ligne se retire aussi, sinon le registre la compterait encore.
        if (scope.networkId !== undefined) await deps.convex.mutation(api.modules.people.consents.revokeConsent, { purpose })
        // Sans consentement, l'annuaire se referme aussi dans les réglages (il ne compte déjà plus).
        if (purpose === "directory") {
          await deps.convex.mutation(api.modules.diaspora.facet.setDirectoryVisibility, { networkId: id, level: "hidden" })
        }
        return null
      }),

    leaveDiasporaGa: () => attempt(async () => {
      const expected = await deps.convex.query(api.modules.people.persons.getMyPerson, {})
      if (!expected) throw new Refusal("not_signed_in")
      const id = await diasporaGa()
      const current = await deps.convex.query(api.modules.people.persons.getMyPerson, {})
      if (!current || current._id !== expected._id) throw new Refusal("not_found")
      await deps.convex.mutation(api.modules.diaspora.membership.leaveDiasporaGa, { networkId: id })
      return null
    }),

    // EA-03 : la tranche relit les faits et applique la règle ; elle n'écrit rien sans écart.
    refreshMembership: () =>
      attempt(async () => {
        const { changed } = await deps.convex.mutation(api.modules.diaspora.membership.refreshMyMembership, { networkId: await diasporaGa() })
        return { changed }
      }),

    updateFacet: (input) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.diaspora.facet.updateMyFacet, { networkId: await diasporaGa(), facet: toFacetArgs(input) })
        return null
      }),

    setDirectoryVisibility: (level) =>
      attempt(async () => {
        await deps.convex.mutation(api.modules.diaspora.facet.setDirectoryVisibility, { networkId: await diasporaGa(), level })
        return null
      }),

    // Export et effacement : exécutés par le moteur (PA5).
    exportMyData: () => createEngineDataRights(deps).exportMyData(),
    deleteMyAccount: () => createEngineDataRights(deps).deleteMyAccount(),
  }
}
