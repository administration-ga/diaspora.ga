/**
 * Projections de lecture de DIASPORA.GA — ce que le moteur RENDRA (projections
 * allowlistées, cahier §12.5) et ce que le fournisseur de démonstration rend
 * en attendant. Aucun enregistrement source, aucun identifiant interne exposé
 * au-delà de l'identifiant opaque de la ligne ; aucune coordonnée, jamais.
 */
export { DISPLAY_NAME_MAX_LENGTH, HEADLINE_MAX_LENGTH } from "@antsia/social-domain/content"
import type { MediaWithheld } from "@antsia/social-contracts/media"
import type { PersonalEventParticipationStatus, PersonalEventStatus } from "@antsia/social-domain/events"
import type { DirectStatus } from "@antsia/social-domain/live/domain"
import type { PageTeamRole } from "@antsia/social-domain/pages"
import { CONTENT_REPORT_REASONS } from "@antsia/social-domain/moderation"
import { PAGE_ASSOCIATION_TYPES, PAGE_COMPANY_SECTORS } from "@antsia/social-domain/pagePresentation"
import type { PageAssociationType, PageCompanySector } from "@antsia/social-domain/pagePresentation"

import type {
  AttestationOutcome,
  ConsentPurpose,
  ContentModerationState,
  ContentScope,
  CountryCode,
  DiasporaFacet,
  DirectoryVisibility,
  FacetProjection,
  FeedScope,
  HubCountersPresentation,
  MembershipStatus,
  PageOwnerKind,
  PageTrustLevel,
  PostAudience,
  SponsorshipRefusal,
  SuggestionReasons,
  TrustBadge,
  Visibility,
  WriteRateTier,
} from "@diaspora-ga/domain"

import type { ActionErrorCode } from "./errors"

export type Loadable<T> =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly data: T }
  | { readonly status: "error"; readonly code: string }

export const REACTION_KINDS = ["like", "bravo", "soutien", "instructif"] as const
export type ReactionKind = (typeof REACTION_KINDS)[number]

export interface AuthorView {
  readonly kind: "person" | "page"
  readonly id: string
  readonly handle: string
  readonly displayName: string
  readonly badges: readonly TrustBadge[]
}

/**
 * Pourquoi la garde des fichiers retient un média (A1, 25/11/2026) : analyse en cours,
 * analyse impossible pour le moment (antivirus injoignable : ni verdict, ni délivrance),
 * ou bloqué par un verdict. Chaque cause se dit telle quelle, jamais aplatie.
 */
export type PostMediaWithheld = "scan_pending" | "scan_unavailable" | "quarantined"

/**
 * Un média d'une publication (EXF-DG-10). Le moteur ne délivre un fichier qu'une
 * fois analysé : tant que la garde le retient, l'URL manque et la raison se dit
 * (analyse en cours, analyse impossible, bloqué), le média garde sa place dans
 * la publication.
 */
export interface PostMediaView {
  readonly kind: "image" | "video"
  readonly url: string | null
  readonly withheld: PostMediaWithheld | null
  readonly altText: string | null
  readonly width: number | null
  readonly height: number | null
}

/**
 * L'original d'un PARTAGE cité (EXF-DG-10), tel que le lecteur a le droit de le
 * voir À CET INSTANT : retiré ou hors de sa portée, la carte le dit et ne dit
 * que cela. Partager un partage cite l'original.
 */
export type SharedPostView =
  | { readonly available: false }
  | {
      readonly available: true
      readonly postId: string
      readonly author: { readonly kind: "person" | "page"; readonly handle: string | null; readonly displayName: string | null }
      readonly body: string
      readonly media: readonly PostMediaView[]
      readonly publishedAt: number
    }

/**
 * Le DIRECT annoncé par une publication (lot A5), tel que le moteur le relit À CHAQUE LECTURE : une
 * référence, son statut (programmé, en direct, terminé) et son titre, rien d'autre. L'audience de la
 * session est celle de la publication, dans le même réseau : voir l'annonce, c'est avoir le droit de
 * savoir que le direct existe — la page du direct rejoue ses propres gardes.
 */
export interface PostLiveView {
  readonly sessionId: string
  readonly status: DirectStatus
  readonly title: string
}

/**
 * L'ÉVÈNEMENT annoncé par une publication (lot A5), relu à chaque lecture : annulé après l'annonce,
 * la carte le dit. Les heures sont des instants ; la carte les affiche dans la langue et le fuseau
 * du lecteur. `myParticipation` est MA réponse (`null` pour l'organisateur ou un non-invité).
 */
export interface PostEventView {
  readonly eventId: string
  readonly title: string
  readonly startAt: number
  readonly endAt: number
  /** Le fuseau de l'évènement, tel que l'organisateur l'a posé ; l'affichage suit celui du lecteur. */
  readonly timeZone: string
  readonly status: PersonalEventStatus
  readonly myParticipation: PersonalEventParticipationStatus | null
}

export interface PostView {
  readonly id: string
  /** Galerie collective événementielle ; l'éditeur des posts de page ordinaires ne s'applique pas. */
  readonly eventGalleryId?: string
  readonly author: AuthorView
  readonly body: string
  /** `POST_MEDIA_MAX_COUNT` photos au plus (dix, lot M3 du moteur), ou une vidéo seule (règle du moteur). */
  readonly media: readonly PostMediaView[]
  /** L'original cité, si cette publication en partage une ; `null` sinon. */
  readonly share: SharedPostView | null
  /** Combien de fois elle a été partagée. */
  readonly shareCount: number
  readonly scope: ContentScope
  readonly audience: PostAudience
  readonly visibility: Visibility
  readonly moderation: ContentModerationState
  readonly createdAt: number
  readonly reactionCount: number
  readonly commentCount: number
  readonly myReaction: ReactionKind | null
  readonly isMine: boolean
  /** Enregistrée par le lecteur (signet, visible de lui seul). */
  readonly bookmarked: boolean
  /** Modifiée après sa publication : la carte le dit. */
  readonly edited: boolean
  /** Version d'édition pour les gestes collectifs de page ; absente des anciens fournisseurs. */
  readonly editedAt?: number | null
  /**
   * FD-10 : l'épinglée de son auteur, en tête de SON mur dans ce réseau. Seule la lecture du mur
   * le sait (vrai ou faux) ; absent ailleurs, où le fil ne le dit pas.
   */
  readonly pinned?: boolean
  /** FD-10 : le lecteur reçoit un avis à chaque nouveau commentaire (bascule privée) ; absent des anciens fournisseurs. */
  readonly notifying?: boolean
  /** Lot A5 : le direct que la publication annonce ; absent sinon (la démonstration n'en sert jamais). */
  readonly live?: PostLiveView
  /** Lot A5 : l'évènement que la publication annonce ; absent sinon, ou s'il ne mène plus nulle part. */
  readonly event?: PostEventView
}

/** Curseur opaque du fil : l'instant seul ne départage pas deux publications. */
export interface FeedCursorView {
  readonly publishedAt: number
  readonly postId: string
}

export interface FeedPageRequest {
  readonly scope: FeedScope
  readonly hubCountry?: CountryCode
  /** Jeton canonique du moteur ; restreint les publications déjà lisibles. */
  readonly tag?: string
  /** Absent ou nul pour la première page ; les suivantes reprennent le curseur reçu. */
  readonly cursor?: FeedCursorView | null
}

export interface ProfilePostsPageRequest {
  readonly handle: string
  readonly cursor?: FeedCursorView | null
}

export interface FeedPageView {
  readonly items: readonly PostView[]
  readonly nextCursor: FeedCursorView | null
  /** Fenêtre bornée par le moteur, distincte de la fin du fil. */
  readonly lacunar: boolean
}

/** Une page réactive : une panne après données conserve celles-ci pendant la reprise. */
export interface FeedPageQuery {
  readonly data: FeedPageView | undefined
  readonly isLoading: boolean
  readonly error: ActionErrorCode | null
  readonly retry: () => void
}

/** Un signet (EXF-DG-12) : de quoi reconnaître la publication et l'ouvrir. */
export interface BookmarkView {
  readonly postId: string
  readonly author: { readonly kind: "person" | "page"; readonly handle: string | null; readonly displayName: string | null }
  readonly body: string
  readonly publishedAt: number
  readonly markedAt: number
}

export const BOOKMARKS_PAGE_SIZE = 50

/** Curseur opaque du fournisseur : jamais converti en curseur de fil. */
export interface BookmarksPageRequest {
  readonly cursor?: string | null
}

export interface BookmarksPageView {
  readonly items: readonly BookmarkView[]
  readonly continueCursor: string
  readonly isDone: boolean
}

export interface BookmarksPageQuery {
  readonly data: BookmarksPageView | undefined
  readonly isLoading: boolean
  readonly error: ActionErrorCode | null
  /** Une page rendue par cette tentative est fraîche ; undefined ne réautorise aucun cache. */
  readonly retry: () => Promise<BookmarksPageView | undefined> | BookmarksPageView | undefined
}

/**
 * Les motifs de signalement (EXF-DG-12) : ceux du moteur (`CONTENT_REPORT_REASONS`), dans son
 * ordre — les six de l'ordonnance n° 0011/PR/2026 compris (SU01d), « autre » en dernier.
 */
export const REPORT_REASONS = CONTENT_REPORT_REASONS
export type ReportReason = (typeof REPORT_REASONS)[number]
/** Longueur de la précision d'un signalement, règle du moteur (`CONTENT_REPORT_NOTE_MAX`). */
export const REPORT_NOTE_MAX = 1000

/** Un commentaire (EXF-DG-12) : l'auteur par son profil PUBLIÉ (`null` : nom neutre, profil retiré). */
export interface CommentView {
  readonly id: string
  readonly author: { readonly personId: string; readonly handle: string | null; readonly displayName: string | null }
  readonly body: string
  readonly createdAt: number
  readonly edited: boolean
  readonly isMine: boolean
  /**
   * AS-10 : le lecteur peut retirer ce commentaire, dit par le fournisseur (le sien,
   * l'auteur d'une publication personnelle, un membre VIVANT de l'équipe pour une
   * publication de page). Absent : seuls `isMine` et l'auteur de la publication valent.
   */
  readonly canRemove?: boolean
}

/** Un commentaire racine et ses premières réponses ; la suite se lit à la demande (un seul niveau). */
export interface CommentThreadView extends CommentView {
  readonly replyCount: number
  readonly replies: readonly CommentView[]
}

/** Longueur d'un commentaire, règle du moteur (`PERSONAL_COMMENT_MAX_LENGTH`). */
export const COMMENT_MAX_LENGTH = 1000
/** Réponses montrées sous une racine avant « voir les réponses », comme le moteur. */
export const COMMENT_REPLIES_PREVIEW = 3
/** Racines lues par page ; « Voir les commentaires suivants » lit la page d'après (FD-03). */
export const COMMENTS_PAGE = 20
/** Réponses d'une racine lues par page, à la demande ; la suite se lit de même (FD-03). */
export const COMMENT_REPLIES_PAGE = 50

/** Une page des commentaires racines d'une publication (FD-03) : curseur opaque du fournisseur. */
export interface CommentsPageRequest {
  readonly postId: string
  readonly cursor?: string | null
}

/** Une page des réponses d'une racine (FD-03) : curseur opaque du fournisseur. */
export interface RepliesPageRequest {
  readonly postId: string
  readonly commentId: string
  readonly cursor?: string | null
}

/**
 * Une page native de commentaires : ses lignes gardées pour ce lecteur, sa suite et sa fin.
 * Une page filtrée (auteur bloqué, contenu retiré) peut être courte sans être la dernière.
 */
export interface CommentPageView<Row> {
  readonly items: readonly Row[]
  readonly continueCursor: string
  readonly isDone: boolean
}

/** Une page réactive de commentaires : une panne après données conserve celles-ci pendant la reprise. */
export interface CommentPageQuery<Row> {
  readonly data: CommentPageView<Row> | undefined
  readonly isLoading: boolean
  readonly error: ActionErrorCode | null
  readonly retry: () => void
}

export const EVENT_CATEGORIES = ["celebration", "culture", "sport", "charity", "diplomacy"] as const
export type EventCategory = (typeof EVENT_CATEGORIES)[number]

export interface EventView {
  readonly id: string
  readonly title: string
  readonly startsAt: number
  readonly city: string
  readonly scope: ContentScope
  readonly category: EventCategory
  readonly organizer: AuthorView
  readonly capacity: number | null
  readonly registered: number
  readonly moderation: ContentModerationState
}

export const ASSOCIATION_TYPES = PAGE_ASSOCIATION_TYPES
export type AssociationType = PageAssociationType

export const COMPANY_SECTORS = PAGE_COMPANY_SECTORS
export type CompanySector = PageCompanySector

export interface PageView {
  readonly id: string
  readonly handle: string
  readonly name: string
  readonly ownerKind: PageOwnerKind
  readonly trust: PageTrustLevel
  /** Calculé côté serveur à partir de la confiance de la page, jamais déclaré. */
  readonly badge: TrustBadge
  readonly country: CountryCode | null
  readonly city: string | null
  /** Vide quand la page n'en a pas. */
  readonly description: string
  /** Abonnés comptés (agrégat du moteur, état local en démonstration) — un zéro reste un zéro. */
  readonly followers: number
  /** Revendicable par CE lecteur ; `false` quand le fournisseur ne le sait pas (annuaire). */
  readonly claimable: boolean
  readonly associationType?: AssociationType
  readonly sector?: CompanySector
  /** Sigle de la page, quand elle en a un. */
  readonly shortName?: string | null
  /** Logo délivré par la garde des fichiers ; `null` : sans logo, ou retenu par la garde. */
  readonly logoUrl?: string | null
}

export interface CountryHubView {
  readonly country: CountryCode
  readonly open: boolean
  /** Membres, associations, entreprises : MATÉRIALISÉS par le passage nocturne, jamais comptés à la lecture. */
  readonly counters: HubCountersPresentation
  /** `materialized` : compteurs du moteur ; `demo` : jeu de démonstration (toujours signalé). */
  readonly countersSource: "materialized" | "demo"
  /**
   * Date du dernier passage qui a compté les compteurs du hub (HB-05) ; `null` tant
   * qu'aucun passage n'a compté. Sans elle, un compteur « matérialisé » n'est pas
   * mesuré : l'écran ne l'affiche pas, et ne dit aucune date. La démonstration ne
   * passe jamais (elle compte ses données fictives à la lecture, et le dit) : `null`.
   */
  readonly countersComputedAt: number | null
  /**
   * Les pages du pays, quand le fournisseur les joint au hub (démonstration).
   * Avec le moteur, elles se lisent par la capacité « pages » (`useHubPages`,
   * bornées par nature) : ces listes restent vides plutôt qu'inventées.
   */
  readonly officialPages: readonly PageView[]
  readonly associations: readonly PageView[]
  readonly companies: readonly PageView[]
  readonly events: readonly EventView[]
  /**
   * D'où vient le compteur des évènements du hub : `demo` (jeu de démonstration,
   * liste et compteur sur les données fictives jointes au hub) ; `materialized`
   * (moteur : compté par le passage nocturne, comptage exact daté) ; `unmeasured`
   * (aucun comptage exact : le nombre ne s'affiche pas, jamais un zéro de façade).
   * Hors démonstration, la LISTE se lit par `associationEvents.useCountryEvents`
   * (HB-02) quand le fournisseur la sert.
   */
  readonly eventsSource: "demo" | "materialized" | "unmeasured"
}

export interface AccountView {
  readonly id: string
  /** Porte d'entrée : IDN (niveau de garantie) ou compte léger (adresse masquée). */
  readonly idn: { readonly loa: number; readonly gaboneseNationality?: boolean | null } | null
  readonly phoneVerified?: boolean
  readonly local: { readonly kind: "email" | "phone"; readonly masked: string } | null
  /** Prénom et nom reçus d'IDN — servent aux propositions de nom et d'identifiant de l'accueil (25/11/2026), publiés seulement au geste de la personne, jamais d'office. */
  readonly nameHints: { readonly firstName?: string; readonly lastName?: string }
  /**
   * Le thème enregistré sur le compte, absent tant que la personne n'en a choisi aucun. Le
   * compte est commun aux réseaux du moteur : un thème qu'antsia.ga propose et que DIASPORA.GA
   * n'a pas laisse ici le choix de l'appareil.
   */
  readonly theme?: string
  /**
   * La langue enregistrée sur le compte (`fr`, `en`), absente tant que la personne n'en a
   * choisi aucune. Commune aux réseaux du moteur : elle sert aussi aux avis poussés.
   */
  readonly locale?: string
}

export interface MembershipView {
  readonly personId: string
  readonly handle: string
  readonly displayName: string
  readonly status: MembershipStatus
  readonly badges: readonly TrustBadge[]
  readonly facet: DiasporaFacet
  readonly joinedAt: number
  readonly verifiedSince: number | null
  readonly sponsoredBy: { readonly handle: string; readonly displayName: string } | null
  readonly attestation: {
    readonly outcome: AttestationOutcome | "none"
    readonly postSlug: string | null
    readonly requestedAt: number | null
  }
  /** L'adhésion dérivée au réseau racine (invariant 3) — elle existe sans geste. */
  readonly root: { readonly network: "antsia"; readonly status: MembershipStatus; readonly derivedFrom: "diaspora-ga" }
  readonly canPublish: boolean
  readonly rateTier: WriteRateTier
  readonly directoryVisibility: DirectoryVisibility
  /**
   * EA-03 : le statut enregistré n'est plus celui que les faits justifient (IDN liée,
   * niveau relevé, lien révoqué hors de DIASPORA.GA) ; l'application le fait relire
   * (action `refreshMembership`). Absent ou `false` : rien à relire — la démonstration
   * dérive le statut à chaque lecture.
   */
  readonly statusOutdated?: boolean
}

export type SessionView =
  | { readonly status: "anonymous" }
  | { readonly status: "signed_in"; readonly account: AccountView; readonly membership: MembershipView | null }

/** État du profil commun, réservé à la personne authentifiée, même après retrait. */
export interface OwnProfileView {
  readonly personId: string
  readonly handle: string | null
  readonly displayName: string | null
  readonly headline: string | null
  readonly published: boolean
  readonly private: boolean
}

/** Un identifiant proposé à l'entrée d'après IDN, et s'il est libre pour la personne de la session. */
export interface EntryPrefillHandle {
  readonly handle: string
  readonly available: boolean
}

/**
 * Le pré-remplissage de l'accueil en un écran (décision du 25/11/2026, lot A4) : ce que le moteur
 * propose d'après le retour d'IDN, pour la seule personne de la session, gardé 24 heures au plus
 * et effacé dès que son profil naît (lot M1 du moteur). Rien n'y est écrit d'office : l'écran le
 * MONTRE, modifiable, et le profil ne naît qu'au geste « Créer mon profil et entrer ».
 *
 *  · `displayName` : le nom civil déjà composé côté serveur (« NOM Prénoms »), ou `null` ;
 *  · `handles` : six propositions au plus, dans l'ordre de préférence ; l'écran présélectionne la
 *    première libre ;
 *  · `residence` : le pays (ISO 3166-1 alpha-2) et la ville de résidence, ou `null` — toujours
 *    `null` avant le lot M2 du moteur. Ni rue, ni code postal, ni position.
 *
 * Aucune donnée consulaire, aucune date de naissance, aucun NIP n'y figure.
 */
export interface EntryPrefillView {
  readonly displayName: string | null
  readonly handles: readonly EntryPrefillHandle[]
  readonly residence: { readonly country: string; readonly city: string | null } | null
}

/** Une image de profil déjà jugée par la garde des fichiers du moteur. */
export interface ProfileImageView {
  readonly url: string | null
  readonly withheld: MediaWithheld | null
}

export interface ProfileView {
  readonly fanCount?: number
  readonly personId: string
  readonly handle: string
  readonly displayName: string
  readonly headline: string | null
  readonly avatar: ProfileImageView | null
  readonly cover: ProfileImageView | null
  readonly badges: readonly TrustBadge[]
  readonly facet: FacetProjection
  /** Ce qu'un membre ordinaire d'un autre pays voit de la facette (`?apercu=1`). */
  readonly publicFacet: FacetProjection
  /** Nom de la page du poste de rattachement, quand la facette le montre. */
  readonly postName: string | null
  readonly isSelf: boolean
  /** Champ historique : la fiche est indépendante des pages de son mur. */
  readonly posts: readonly PostView[]
}

/** Rôle VIVANT d'un signataire : `admin` publie et gère, `signatory` publie. */
export type PageViewerRole = "admin" | "signatory"

/** Le lecteur face à la page : son rôle vivant (relu à chaque lecture) et son abonnement. */
export interface PageViewerView {
  /** `null` : simple lecteur (une invitation en attente ne donne aucun rôle). */
  readonly role: PageViewerRole | null
  readonly following: boolean
}

export interface PageDetailView {
  readonly page: PageView
  /** Bannière délivrée par la garde des fichiers ; `null` : sans bannière, ou retenue. */
  readonly bannerUrl: string | null
  /** Publications de la page, comptées par le moteur (un zéro reste un zéro). */
  readonly postCount: number
  /** La première fenêtre du mur, chaque publication repassée par la garde du fil. */
  readonly posts: readonly PostView[]
  /** Des publications plus anciennes existent au-delà de cette première fenêtre. */
  readonly morePosts: boolean
  /** Le moteur n'a pas encore d'organisateur « page » : vide plutôt qu'inventé. */
  readonly events: readonly EventView[]
  readonly viewer: PageViewerView
  /**
   * AS-11a — la page n'a plus de responsable : aucun administrateur vivant, page
   * native, hors institution (`pageStanding.orphan` du moteur). Un booléen, jamais
   * l'identité de l'équipe ; la fiche le dit à tout lecteur. Absent : fournisseur
   * antérieur, rien n'est dit.
   */
  readonly orphan?: boolean
}

/**
 * Ma relation avec une personne, dans DIASPORA.GA (EXF-DG-11, EXF-DG-12) : la
 * connexion (demande, réponse, lien établi), l'abonnement, et MON blocage. Un
 * blocage posé par l'AUTRE ne se voit pas : pour le bloqué, il n'y a « rien ».
 */
export const CONNECTION_STATES = ["none", "requested_by_me", "requested_by_them", "connected", "blocked_by_me"] as const
export type ConnectionState = (typeof CONNECTION_STATES)[number]

export interface RelationView {
  readonly connection: ConnectionState
  /** La demande ou le lien en cours, pour y répondre ou le défaire ; `null` sans relation. */
  readonly connectionId: string | null
  readonly following: boolean
}

/**
 * Un membre trouvé dans l'annuaire opt-in (EXF-DG-19, EXF-DG-46) : seulement
 * la facette PROJETÉE pour le lecteur, aucune coordonnée — le contact passe par
 * la messagerie.
 */
export interface MemberHitView {
  readonly personId: string
  readonly handle: string
  readonly displayName: string
  readonly headline: string | null
  readonly badges: readonly TrustBadge[]
  readonly facet: FacetProjection
}

/** Une requête plus courte ne cherche pas : « chercher sans chercher » viderait l'annuaire. */
export const MEMBER_SEARCH_MIN_LENGTH = 2

/**
 * Une suggestion de relation (EXF-DG-18) : un membre de l'annuaire opt-in et ce
 * qui le rapproche du lecteur — lu sur ce que le lecteur a le droit de voir.
 */
export interface SuggestionView extends MemberHitView {
  readonly reasons: SuggestionReasons
}

/**
 * Les avis de MISE EN RELATION (DG-010, DG-015, DG-016) : des phrases du système,
 * neutres — ni besoin, ni montant, ni créneau, ni nom —, que le moteur relit avec
 * les droits du lecteur (mêmes genres que la tranche `diaspora` du moteur).
 */
export const SERVICE_NOTIFICATION_KINDS = [
  "service_request_received",
  "service_proposal_received",
  "service_request_declined",
  "service_proposal_accepted",
  "service_request_cancelled",
  "service_request_expired",
  "service_booking_completed",
  "service_booking_no_show",
  "service_no_show_contested",
  // SV-03 : un nouvel horaire proposé à l'autre partie, puis accepté pour le proposant.
  "service_booking_reschedule_proposed",
  "service_booking_rescheduled",
  "association_membership_requested",
  "association_membership_accepted",
  "association_membership_declined",
  "association_membership_removed",
  "service_review_replied",
  // IM-06 suite du moteur : la prise de contact avec une page — arrivée (équipe), acceptation et refus (demandeur).
  "page_contact_received",
  "page_contact_accepted",
  "page_contact_declined",
] as const
export type ServiceNotificationKind = (typeof SERVICE_NOTIFICATION_KINDS)[number]

/**
 * Les avis de la VIE COMMUNAUTAIRE (vague H : entraide, mentorat, emploi, kit d'arrivée) :
 * des phrases du système, neutres, sans contenu ni nom ni motif, relues par le moteur avec
 * les droits du lecteur (mêmes genres que `diaspora/communityNotifications.ts` du moteur).
 */
export const COMMUNITY_NOTIFICATION_KINDS = [
  "aid_answer_received",
  "aid_answer_retained",
  "aid_mission_signup",
  // ET-01 : au bénévole inscrit, la mission annulée ou son horaire changé (ni motif ni horaire dans l'avis).
  "aid_mission_cancelled",
  "aid_mission_rescheduled",
  "mentoring_request_received",
  "mentoring_request_accepted",
  "mentoring_request_declined",
  "mentoring_closed",
  "job_application_received",
  "job_application_shortlisted",
  "job_application_not_selected",
  "kit_resource_reviewed",
] as const
export type CommunityNotificationKind = (typeof COMMUNITY_NOTIFICATION_KINDS)[number]

/**
 * À qui parle un avis communautaire : l'auteur d'un contenu, l'équipe d'une page, le mentor, le
 * mentoré, la personne qui candidate, le bénévole inscrit à une mission (ET-01).
 */
export const COMMUNITY_NOTICE_AUDIENCES = ["author", "team", "mentor", "mentee", "candidate", "volunteer"] as const
export type CommunityNoticeAudience = (typeof COMMUNITY_NOTICE_AUDIENCES)[number]

/** L'objet qu'un avis communautaire ouvre, par une route de l'application. */
export const COMMUNITY_NOTICE_OPENS = ["aidQuestion", "aidMission", "mentoringRequest", "jobApplication", "kitResource"] as const
export type CommunityNoticeOpens = (typeof COMMUNITY_NOTICE_OPENS)[number]

/** Ce qu'un avis communautaire DÉSIGNE, relu par le moteur avec les droits du lecteur : jamais un contenu. */
export interface CommunityNoticeView {
  readonly audience: CommunityNoticeAudience
  readonly opens: CommunityNoticeOpens
  /** L'identifiant de l'objet ouvert (la question, pour une réponse retenue). */
  readonly objectId: string
  /** L'adresse publique de la page concernée, si elle se lit encore ; `null` sinon. */
  readonly pageHandle: string | null
}

/**
 * Les avis d'une CONVERSATION DE MISE EN RELATION (CC-2b du moteur) : un message reçu, un fil
 * clos. Neutres : ni contenu, ni nom ; le fil est relu avec les droits du lecteur.
 */
export const CONTEXTUAL_NOTIFICATION_KINDS = ["contextual_message", "contextual_closed"] as const
export type ContextualNotificationKind = (typeof CONTEXTUAL_NOTIFICATION_KINDS)[number]

/**
 * SU01d du moteur (ordonnance n° 0011/PR/2026, art. 24) : l'accusé de réception d'un signalement
 * et l'avis de décision, au seul DÉCLARANT, dans la cloche du réseau où il a signalé ; ils mènent
 * à « Mes signalements ».
 */
export const REPORTER_NOTIFICATION_KINDS = ["report_received", "report_decided"] as const
export type ReporterNotificationKind = (typeof REPORTER_NOTIFICATION_KINDS)[number]

/**
 * Les avis d'un ÉVÈNEMENT D'ASSOCIATION (mêmes genres que le moteur) : le rappel, et EV-03 —
 * l'évènement est annulé, la personne en attente obtient sa place. Avis du système, sans acteur
 * ni titre, lieu, date, nom de page ou motif ; ils mènent à la fiche de l'évènement.
 */
export const ASSOCIATION_EVENT_NOTIFICATION_KINDS = ["association_event_reminder", "association_event_cancelled", "association_event_seat_confirmed"] as const
export type AssociationEventNotificationKind = (typeof ASSOCIATION_EVENT_NOTIFICATION_KINDS)[number]

/**
 * NP-04 : les genres COMMUNS du moteur que DIASPORA.GA disait « nouvelle activité » et qu'elle
 * nomme désormais — une page suivie a publié, un album publié, un fichier retenu par l'analyse,
 * une invitation à un groupe ou à un évènement, le statut ou les badges changés. Mêmes noms que
 * `NOTIFICATION_KINDS` du domaine du moteur ; aucun contenu dans l'avis.
 */
export const ACTIVITY_NOTIFICATION_KINDS = [
  "page_post",
  "album_published",
  "file_withheld",
  "thematic_group_invite",
  "event_invite",
  "membership_changed",
  "badge_changed",
] as const
export type ActivityNotificationKind = (typeof ACTIVITY_NOTIFICATION_KINDS)[number]

/**
 * NP-04 · PG-01 du moteur (PR antsia 144) : les avis de GOUVERNANCE d'une page — invitation à
 * signer pour elle, revendication tranchée. Avis du système, sans acteur, sans nom de page, rôle,
 * sens de la décision ni motif ; ils mènent à la page, relue pour le lecteur. Nommés dès
 * maintenant : tant que le moteur ne les émet pas, ces phrases ne s'affichent jamais.
 */
export const PAGE_GOVERNANCE_NOTIFICATION_KINDS = ["page_signatory_invite", "page_claim_decided"] as const
export type PageGovernanceNotificationKind = (typeof PAGE_GOVERNANCE_NOTIFICATION_KINDS)[number]

/**
 * AS-10 du moteur (antsia#184) : le rôle de la personne, membre accepté de l'équipe d'une page, a
 * changé (promotion, rétrogradation, transmission). Le moteur relit la page (sa carte publique) et le
 * rôle ACTUEL de la personne ; l'administrateur de la page qui a fait le geste est nommé, la console
 * et la modération jamais. L'avis mène à l'onglet « Équipe » de la gestion de la page.
 */
export const PAGE_TEAM_NOTIFICATION_KINDS = ["page_role_changed"] as const
export type PageTeamNotificationKind = (typeof PAGE_TEAM_NOTIFICATION_KINDS)[number]

/**
 * AS-09 du moteur (antsia#179) : le bureau d'une association a publié une annonce dans son groupe ;
 * chaque adhérent entré dans le groupe en est prévenu. Avis du système : sans acteur, sans titre ni
 * contenu. Le moteur relit la carte publique de l'association et le groupe pour le lecteur ; l'avis
 * mène au groupe de l'association.
 */
export const ASSOCIATION_ANNOUNCEMENT_NOTIFICATION_KINDS = ["association_announcement"] as const

/**
 * IM-04 : les avis d'iCom que le moteur émet déjà — un message dans un groupe de discussion, une
 * invitation dans un groupe, un appel manqué, un message vocal. Le sujet est le FIL ou l'APPEL,
 * jamais un message ; l'auteur est nommé par son profil publié. Aucun ne propose d'appel (IM-01) :
 * l'appel manqué et le message vocal mènent au journal d'appels d'iCom.
 *
 * IC-09 du moteur (antsia#204) : `personal_message`, une relation m'a écrit dans notre conversation
 * à deux. L'expéditeur est nommé par son profil publié, comme l'auteur d'un message de groupe ;
 * jamais le texte, une pièce ni un aperçu. Il mène à la conversation, relue pour le lecteur.
 */
export const ICOM_NOTIFICATION_KINDS = ["group_message", "group_added", "personal_message", "call_missed", "voicemail_left"] as const
export type IcomNotificationKind = (typeof ICOM_NOTIFICATION_KINDS)[number]

/**
 * Les avis d'un LIVE que le moteur émet (lot `live`, mêmes noms que son domaine) : l'hôte est en
 * direct (au démarrage, jamais à la préparation), il m'invite à son live, il m'invite à prendre la
 * parole, il a publié le replay. Le sujet est la SESSION, relue avec sa garde à l'ouverture ; l'hôte
 * est nommé par son profil publié. Jamais le titre du live : le moteur ne le recopie pas dans
 * l'avis (« la cloche ne recopie pas le titre »), ni n'en sert un.
 */
export const LIVE_NOTIFICATION_KINDS = ["live_started", "live_invite", "live_antenna_invite", "live_replay_published"] as const
export type LiveNotificationKind = (typeof LIVE_NOTIFICATION_KINDS)[number]

/**
 * Les avis de la cloche que DIASPORA.GA sait dire. Tout autre genre du moteur se
 * dit « nouvelle activité » (`other`) : jamais un libellé inventé.
 */
export const NOTIFICATION_KINDS = [
  "connection_request",
  "connection_accepted",
  "new_follower",
  "post_reaction",
  "post_comment",
  "post_share",
  "mention",
  "sponsorship_received",
  "sponsorship_withdrawn",
  "attestation_verified",
  "attestation_not_confirmed",
  ...ASSOCIATION_EVENT_NOTIFICATION_KINDS,
  ...SERVICE_NOTIFICATION_KINDS,
  ...COMMUNITY_NOTIFICATION_KINDS,
  ...CONTEXTUAL_NOTIFICATION_KINDS,
  // P16 · G9 : une décision de modération qui me concerne, ou qui concerne une page dont je signe.
  "moderation_decision",
  ...REPORTER_NOTIFICATION_KINDS,
  ...ACTIVITY_NOTIFICATION_KINDS,
  ...PAGE_GOVERNANCE_NOTIFICATION_KINDS,
  ...PAGE_TEAM_NOTIFICATION_KINDS,
  ...ASSOCIATION_ANNOUNCEMENT_NOTIFICATION_KINDS,
  ...ICOM_NOTIFICATION_KINDS,
  ...LIVE_NOTIFICATION_KINDS,
  "other",
] as const
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

/** À qui parle un avis de mise en relation — d'où son lien : le demandeur, l'équipe de la page, les responsables, la personne. */
export const SERVICE_NOTICE_AUDIENCES = ["requester", "provider", "responsible", "member"] as const
export type ServiceNoticeAudience = (typeof SERVICE_NOTICE_AUDIENCES)[number]

/** Ce qu'un avis de mise en relation DÉSIGNE, relu par le moteur avec les droits du lecteur : jamais un contenu. */
export interface ServiceNoticeView {
  readonly audience: ServiceNoticeAudience
  /** La demande concernée (demandeur, équipe de la page, auteur d'un avis) ; `null` pour une adhésion. */
  readonly requestId: string | null
  /** L'adresse publique de la page concernée, si elle se lit encore ; `null` sinon. */
  readonly pageHandle: string | null
}

/**
 * Ce qu'est DEVENUE une invitation reçue (relu à l'instant) : une demande de relation, ou
 * (NP-04) une invitation à un groupe ou à un évènement, d'après la résolution que le serveur
 * pose — « peut-être » n'existe que pour un évènement ; annulée ou expirée se dit « disparue ».
 */
export const INVITE_OUTCOMES = ["accepted", "declined", "gone", "maybe"] as const
export type InviteOutcome = (typeof INVITE_OUTCOMES)[number]

export interface NotificationView {
  readonly id: string
  readonly kind: NotificationKind
  /** Qui a agi, par son profil PUBLIÉ ; `null` pour un avis du système ou un profil retiré. */
  readonly actor: { readonly handle: string; readonly displayName: string } | null
  readonly createdAt: number
  readonly read: boolean
  /** Une demande de relation encore à trancher PAR MOI : de quoi l'accepter ou la refuser d'ici. */
  readonly pendingConnectionId: string | null
  readonly inviteOutcome: InviteOutcome | null
  /** La publication dont parle l'avis (réaction, commentaire, citation) : de quoi l'ouvrir. */
  readonly postId: string | null
  /** Lien vers l'événement de page (rappel, annulation, place obtenue), relu avec les droits du destinataire. */
  readonly associationEvent?: { readonly eventId: string; readonly pageHandle: string } | null
  /** Avis de mise en relation : sa cible relue (demande ou page) ; `null` si elle ne se lit plus. */
  readonly serviceNotice?: ServiceNoticeView | null
  /** Avis de la vie communautaire : l'objet qu'il ouvre, relu ; `null` s'il ne se lit plus. */
  readonly communityNotice?: CommunityNoticeView | null
  /**
   * Avis de décision de modération : la page porteuse quand le dossier est celui d'une
   * page dont je signe à la lecture (ses décisions), sinon `null` (« Mes données »).
   * Ni contenu, ni motif, ni modérateur.
   */
  readonly moderationDecision?: { readonly pageHandle: string | null }
  /** Avis d'une conversation de mise en relation : le fil, relu pour moi ; `null` s'il ne se lit plus. */
  readonly contextualThreadId?: string | null
  /**
   * NP-04 · `page_post` : la page qui a publié, par sa carte PUBLIQUE relue à l'instant (son nom
   * dit qui parle) ; `null` quand elle n'est plus active. Aucun contenu de la publication.
   * AS-10 · `page_role_changed` : la page de l'équipe, tant que le lecteur en est membre.
   * AS-09 · `association_announcement` : l'association qui annonce, tant que le lecteur lit son groupe.
   */
  readonly page?: { readonly handle: string; readonly name: string } | null
  /**
   * AS-10 · `page_role_changed` : le rôle ACTUEL du lecteur dans l'équipe de la page, relu par le
   * moteur à l'instant (la ligne dit le dernier changement) ; `null` quand il n'y est plus.
   */
  readonly pageRole?: PageTeamRole | null
  /** NP-04 · `album_published` : l'album publié, sur le profil de son auteur ; `null` sans sujet. */
  readonly albumId?: string | null
  /** NP-04 · `file_withheld` : l'analyse a depuis libéré le fichier (statut vivant relu par le serveur). */
  readonly fileReleased?: boolean
  /**
   * NP-04 · avis de gouvernance d'une page (PG-01 du moteur) : l'adresse de la page, lisible par
   * le destinataire à l'instant ; `null` sinon. Jamais son nom dans l'avis.
   * AS-10 · changement de rôle : l'adresse de la page dont le lecteur est encore dans l'équipe.
   * AS-09 · annonce : l'adresse de l'association dont le lecteur lit encore le groupe.
   */
  readonly governancePageHandle?: string | null
  /** IM-04 · message ou invitation de groupe : le fil de groupe d'iCom, relu à l'ouverture ; `null` sans sujet. */
  readonly groupThreadId?: string | null
  /**
   * IC-09 · message à deux : la conversation de la paire, relue par le moteur pour le lecteur
   * (active, sans blocage) ; `null` quand elle ne se lit plus. Jamais le message.
   */
  readonly personalThreadId?: string | null
  /**
   * Avis d'un live : la session désignée (sa page sert le direct ou son replay, et relit la garde à
   * l'ouverture) ; `null` sans sujet. Jamais son titre.
   */
  readonly liveSessionId?: string | null
}

/**
 * Ce qu'un lien d'avis lit (`noticeLink`) : le genre et les références relues de son objet, sans
 * l'identité de l'avis, sa date ni le nom de qui a agi. Une ligne de la cloche en est une ; l'ouverture
 * d'une notification poussée (DS-14) en compose une à partir de la destination relue par le moteur.
 */
export type NoticeTarget = Pick<
  NotificationView,
  | "kind"
  | "postId"
  | "associationEvent"
  | "serviceNotice"
  | "communityNotice"
  | "moderationDecision"
  | "contextualThreadId"
  | "albumId"
  | "governancePageHandle"
  | "groupThreadId"
  | "personalThreadId"
  | "liveSessionId"
> & {
  /** Qui a agi, par l'adresse de son profil PUBLIÉ seulement ; `null` sans profil publié. */
  readonly actor: { readonly handle: string } | null
}

/** NP-04 : les avis lus par page sur la page des notifications ; « Afficher plus » lit la suivante. */
export const NOTIFICATIONS_PAGE_SIZE = 20

/** Une page de la cloche : curseur opaque du fournisseur (`null` ou absent : la première). */
export interface NotificationsPageRequest {
  readonly cursor?: string | null
}

/**
 * Une page native des avis : ses lignes déjà relues pour ce lecteur, sa suite et sa fin. Une page
 * peut être courte sans être la dernière (le serveur écarte un avis devenu illisible).
 */
export interface NotificationsPageView {
  readonly items: readonly NotificationView[]
  readonly continueCursor: string
  readonly isDone: boolean
}

/** Une page réactive des avis : une panne après données conserve celles-ci pendant la reprise. */
export interface NotificationsPageQuery {
  readonly data: NotificationsPageView | undefined
  readonly isLoading: boolean
  readonly error: ActionErrorCode | null
  readonly retry: () => void
}

/** Les non-lues, bornées : au-delà de 99, la cloche dit « 99+ ». */
export interface UnreadCountView {
  readonly count: number
  readonly capped: boolean
  readonly truncated?: boolean
}

export interface SponsorshipView {
  readonly id: string
  readonly sponsored: { readonly handle: string; readonly displayName: string }
  readonly createdAt: number
  readonly revokedAt: number | null
}

export interface SponsorDashboardView {
  readonly code?: string | null
  readonly eligible: boolean
  readonly refusal: SponsorshipRefusal | null
  readonly remaining: number
  readonly windowDays: number
  readonly seniorityReachedAt: number | null
  readonly given: readonly SponsorshipView[]
}

export interface ConsentView {
  readonly purpose: ConsentPurpose
  readonly granted: boolean
  readonly recordedAt: number | null
  readonly textVersion: string
}

export interface OpenCountryView {
  readonly country: CountryCode
  readonly counters: HubCountersPresentation
  readonly countersSource: "materialized" | "demo"
}

// ═══════════════════════════════════════════════════════════════
// Projections des cartes du lot D2 (emploi, annonces, talents, groupes,
// entraide) — formes stables dès maintenant pour les cartes C4–C9 ; leurs
// données arrivent avec la tranche `diaspora` du moteur (PD8).
// ═══════════════════════════════════════════════════════════════

export const JOB_CONTRACTS = ["cdi", "cdd", "internship", "part_time", "freelance"] as const
export type JobContract = (typeof JOB_CONTRACTS)[number]

export interface JobView {
  readonly id: string
  readonly title: string
  readonly employer: { readonly name: string; readonly id: string; readonly badge: TrustBadge }
  readonly contract: JobContract
  readonly city: string
  readonly scope: ContentScope
  readonly salary: string | null
  readonly publishedAt: number
  readonly sponsored: boolean
  readonly filled: boolean
}

export const CLASSIFIED_CATEGORIES = ["housing", "goods", "services", "parcel", "other"] as const
export type ClassifiedCategory = (typeof CLASSIFIED_CATEGORIES)[number]

export interface ClassifiedView {
  readonly id: string
  readonly title: string
  readonly category: ClassifiedCategory
  /** Montant déjà formaté avec sa devise par le serveur — aucun calcul de prix côté interface. */
  readonly price: string | null
  readonly city: string
  readonly country: CountryCode
  readonly seller: { readonly displayName: string; readonly badges: readonly TrustBadge[] }
  readonly publishedAt: number
}

export interface TalentView {
  readonly personId: string
  /** Prénom et initiale du nom — jamais le nom complet en liste (spec C6). */
  readonly shortName: string
  readonly title: string
  readonly skills: readonly string[]
  /** Langues en codes ISO 639-1 (« fr », « en ») : le nom se calcule par `Intl.DisplayNames`. */
  readonly languages: readonly string[]
  readonly city: string | null
  readonly country: CountryCode
  readonly badges: readonly TrustBadge[]
}

export interface GroupView {
  readonly id: string
  readonly name: string
  readonly scope: ContentScope
  readonly memberCount: number
  readonly lastMessage: string | null
  readonly unread: number
  readonly private: boolean
}

export const MENTOR_DOMAINS = ["housing", "studies", "work", "family", "admin"] as const
export type MentorDomain = (typeof MENTOR_DOMAINS)[number]

export interface MentorView {
  readonly personId: string
  readonly shortName: string
  readonly city: string | null
  readonly country: CountryCode
  readonly domains: readonly MentorDomain[]
  readonly arrivedAt: number | null
}
