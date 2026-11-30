/**
 * Les textes de l'espace de noms `diaspora-ga`, assemblés depuis plusieurs
 * fichiers par langue : le fichier principal (diaspora-ga, en JSON) et un fragment
 * par chantier (pages, services…). Chaque chantier écrit SON fragment, sans
 * toucher celui des autres. Les noms de fichiers ne s'écrivent jamais entre
 * guillemets ou accents graves ici : le cliquet des clés lirait « pages » ou
 * « services » suivi de l'extension comme une clé citée.
 *
 * L'assemblage est une fusion profonde STRICTE : un fragment peut ajouter des
 * clés sous un espace existant (`nav`, `errors`…), jamais redéfinir une phrase
 * déjà posée ailleurs ni remplacer un groupe par une phrase. Toute collision
 * lève une erreur à l'import, donc au premier test.
 */
import enAppearanceThemes from "./locales/en/appearance-themes.json"
import enAccountMenu from "./locales/en/account-menu.json"
import enAppErrors from "./locales/en/app-errors.json"
import enAssociations from "./locales/en/associations.json"
import enAssociationActivities from "./locales/en/association-activities.json"
import enEventReminderNotices from "./locales/en/event-reminder-notices.json"
import enAssociationAttendance from "./locales/en/association-attendance.json"
import enEventGallery from "./locales/en/event-gallery.json"
import enEventCalendar from "./locales/en/event-calendar.json"
import enDataRights from "./locales/en/data-rights.json"
import enDemoAccounts from "./locales/en/demo-accounts.json"
import enDiasporaGa from "./locales/en/diaspora-ga.json"
import enDiscovery from "./locales/en/discovery.json"
import enDoorVision from "./locales/en/door-vision.json"
import enHubNotices from "./locales/en/hub-notices.json"
import enHubEvents from "./locales/en/hub-events.json"
import enNavigation from "./locales/en/navigation.json"
import enThematicGroups from "./locales/en/thematic-groups.json"
import enPageAdmin from "./locales/en/page-admin.json"
import enPageSleep from "./locales/en/page-sleep.json"
import enPageBrowsing from "./locales/en/page-browsing.json"
import enPageSharing from "./locales/en/page-sharing.json"
import enPageContentLinks from "./locales/en/page-content-links.json"
import enPagePublications from "./locales/en/page-publications.json"
import enPagePostEditing from "./locales/en/page-post-editing.json"
import enPagePinning from "./locales/en/page-pinning.json"
import enPagePresentation from "./locales/en/page-presentation.json"
import enPageMedia from "./locales/en/page-media.json"
import enPageDirectoryCategories from "./locales/en/page-directory-categories.json"
import enPageServices from "./locales/en/page-services.json"
import enPageManagedServices from "./locales/en/page-managed-services.json"
import enPageServiceFilters from "./locales/en/page-service-filters.json"
import enPageReviews from "./locales/en/page-reviews.json"
import enPages from "./locales/en/pages.json"
import enServiceRequests from "./locales/en/service-requests.json"
import enPageContacts from "./locales/en/page-contacts.json"
import enServiceNotifications from "./locales/en/service-notifications.json"
import enServiceReviews from "./locales/en/service-reviews.json"
import enServices from "./locales/en/services.json"
import enContentReports from "./locales/en/content-reports.json"
import enMutualAid from "./locales/en/mutual-aid.json"
import enArrivalKit from "./locales/en/arrival-kit.json"
import enMentoring from "./locales/en/mentoring.json"
import enJobs from "./locales/en/jobs.json"
import enModerationDesk from "./locales/en/moderation-desk.json"
import enModerationDeadlines from "./locales/en/moderation-deadlines.json"
import enPageDecisions from "./locales/en/page-decisions.json"
import enContextualConversations from "./locales/en/contextual-conversations.json"
import enCommunityNotifications from "./locales/en/community-notifications.json"
import enPostExplanation from "./locales/en/post-explanation.json"
import enReporterNotices from "./locales/en/reporter-notices.json"
import enFunctionalHealth from "./locales/en/functional-health.json"
import enServiceProposalSettings from "./locales/en/service-proposal-settings.json"
import enServiceReschedule from "./locales/en/service-reschedule.json"
import enMediaPreparation from "./locales/en/media-preparation.json"
import enProfileImages from "./locales/en/profile-images.json"
import enLegalTexts from "./locales/en/legal-texts.json"
import enCallSettings from "./locales/en/call-settings.json"
import enDeviceNotifications from "./locales/en/device-notifications.json"
import enSettingsViews from "./locales/en/settings-views.json"
import enWelcomeProfile from "./locales/en/welcome-profile.json"
import enPostPublicationState from "./locales/en/post-publication-state.json"
import enCommentPages from "./locales/en/comment-pages.json"
import enObjectReports from "./locales/en/object-reports.json"
import enHubShortcuts from "./locales/en/hub-shortcuts.json"
import enHubAbout from "./locales/en/hub-about.json"
import enHelp from "./locales/en/help.json"
import enCommunityRules from "./locales/en/community-rules.json"
import enReportEmergency from "./locales/en/report-emergency.json"
import enMessagesUnread from "./locales/en/messages-unread.json"
import enIdnEntry from "./locales/en/idn-entry.json"
import enPostVideos from "./locales/en/post-videos.json"
import enFeedMedia from "./locales/en/feed-media.json"
import enEntryReliability from "./locales/en/entry-reliability.json"
import enWelcomeOneScreen from "./locales/en/welcome-one-screen.json"
import enSponsorshipRequest from "./locales/en/sponsorship-request.json"
import enMissionVolunteerNotices from "./locales/en/mission-volunteer-notices.json"
import enEventOutcomeNotices from "./locales/en/event-outcome-notices.json"
import enNetworkFeatures from "./locales/en/network-features.json"
import enPageClaimsDesk from "./locales/en/page-claims-desk.json"
import enAidFinding from "./locales/en/aid-finding.json"
import enAidOnTheWay from "./locales/en/aid-on-the-way.json"
import enInstallableApp from "./locales/en/installable-app.json"
import enNotificationsCenter from "./locales/en/notifications-center.json"
import enIcomNotices from "./locales/en/icom-notices.json"
import enPageTeamNotices from "./locales/en/page-team-notices.json"
import enAssociationAnnouncements from "./locales/en/association-announcements.json"
import enFeedRail from "./locales/en/feed-rail.json"
import enMemberBrowse from "./locales/en/member-browse.json"
import enSms from "./locales/en/sms.json"
import enLive from "./locales/en/live.json"
import enPostAuthorGestures from "./locales/en/post-author-gestures.json"
import enPostSharing from "./locales/en/post-sharing.json"
import enPostSearch from "./locales/en/post-search.json"
import enExploreSearch from "./locales/en/explore-search.json"
import enDemoGate from "./locales/en/demo-gate.json"
import enPostAnnouncements from "./locales/en/post-announcements.json"
import enConsulateGateway from "./locales/en/consulate-gateway.json"
import frAppearanceThemes from "./locales/fr/appearance-themes.json"
import frAccountMenu from "./locales/fr/account-menu.json"
import frAppErrors from "./locales/fr/app-errors.json"
import frAssociations from "./locales/fr/associations.json"
import frAssociationActivities from "./locales/fr/association-activities.json"
import frEventReminderNotices from "./locales/fr/event-reminder-notices.json"
import frAssociationAttendance from "./locales/fr/association-attendance.json"
import frEventGallery from "./locales/fr/event-gallery.json"
import frEventCalendar from "./locales/fr/event-calendar.json"
import frDataRights from "./locales/fr/data-rights.json"
import frDemoAccounts from "./locales/fr/demo-accounts.json"
import frDiasporaGa from "./locales/fr/diaspora-ga.json"
import frDiscovery from "./locales/fr/discovery.json"
import frDoorVision from "./locales/fr/door-vision.json"
import frHubNotices from "./locales/fr/hub-notices.json"
import frHubEvents from "./locales/fr/hub-events.json"
import frNavigation from "./locales/fr/navigation.json"
import frThematicGroups from "./locales/fr/thematic-groups.json"
import frPageAdmin from "./locales/fr/page-admin.json"
import frPageSleep from "./locales/fr/page-sleep.json"
import frPageBrowsing from "./locales/fr/page-browsing.json"
import frPageSharing from "./locales/fr/page-sharing.json"
import frPageContentLinks from "./locales/fr/page-content-links.json"
import frPagePublications from "./locales/fr/page-publications.json"
import frPagePostEditing from "./locales/fr/page-post-editing.json"
import frPagePinning from "./locales/fr/page-pinning.json"
import frPagePresentation from "./locales/fr/page-presentation.json"
import frPageMedia from "./locales/fr/page-media.json"
import frPageDirectoryCategories from "./locales/fr/page-directory-categories.json"
import frPageServices from "./locales/fr/page-services.json"
import frPageManagedServices from "./locales/fr/page-managed-services.json"
import frPageServiceFilters from "./locales/fr/page-service-filters.json"
import frPageReviews from "./locales/fr/page-reviews.json"
import frPages from "./locales/fr/pages.json"
import frServiceRequests from "./locales/fr/service-requests.json"
import frPageContacts from "./locales/fr/page-contacts.json"
import frServiceNotifications from "./locales/fr/service-notifications.json"
import frServiceReviews from "./locales/fr/service-reviews.json"
import frServices from "./locales/fr/services.json"
import frContentReports from "./locales/fr/content-reports.json"
import frMutualAid from "./locales/fr/mutual-aid.json"
import frArrivalKit from "./locales/fr/arrival-kit.json"
import frMentoring from "./locales/fr/mentoring.json"
import frJobs from "./locales/fr/jobs.json"
import frModerationDesk from "./locales/fr/moderation-desk.json"
import frModerationDeadlines from "./locales/fr/moderation-deadlines.json"
import frPageDecisions from "./locales/fr/page-decisions.json"
import frContextualConversations from "./locales/fr/contextual-conversations.json"
import frCommunityNotifications from "./locales/fr/community-notifications.json"
import frPostExplanation from "./locales/fr/post-explanation.json"
import frReporterNotices from "./locales/fr/reporter-notices.json"
import frFunctionalHealth from "./locales/fr/functional-health.json"
import frServiceProposalSettings from "./locales/fr/service-proposal-settings.json"
import frServiceReschedule from "./locales/fr/service-reschedule.json"
import frMediaPreparation from "./locales/fr/media-preparation.json"
import frProfileImages from "./locales/fr/profile-images.json"
import frLegalTexts from "./locales/fr/legal-texts.json"
import frCallSettings from "./locales/fr/call-settings.json"
import frDeviceNotifications from "./locales/fr/device-notifications.json"
import frSettingsViews from "./locales/fr/settings-views.json"
import frWelcomeProfile from "./locales/fr/welcome-profile.json"
import frPostPublicationState from "./locales/fr/post-publication-state.json"
import frCommentPages from "./locales/fr/comment-pages.json"
import frObjectReports from "./locales/fr/object-reports.json"
import frHubShortcuts from "./locales/fr/hub-shortcuts.json"
import frHubAbout from "./locales/fr/hub-about.json"
import frHelp from "./locales/fr/help.json"
import frCommunityRules from "./locales/fr/community-rules.json"
import frReportEmergency from "./locales/fr/report-emergency.json"
import frMessagesUnread from "./locales/fr/messages-unread.json"
import frIdnEntry from "./locales/fr/idn-entry.json"
import frPostVideos from "./locales/fr/post-videos.json"
import frFeedMedia from "./locales/fr/feed-media.json"
import frEntryReliability from "./locales/fr/entry-reliability.json"
import frWelcomeOneScreen from "./locales/fr/welcome-one-screen.json"
import frSponsorshipRequest from "./locales/fr/sponsorship-request.json"
import frMissionVolunteerNotices from "./locales/fr/mission-volunteer-notices.json"
import frEventOutcomeNotices from "./locales/fr/event-outcome-notices.json"
import frNetworkFeatures from "./locales/fr/network-features.json"
import frPageClaimsDesk from "./locales/fr/page-claims-desk.json"
import frAidFinding from "./locales/fr/aid-finding.json"
import frAidOnTheWay from "./locales/fr/aid-on-the-way.json"
import frInstallableApp from "./locales/fr/installable-app.json"
import frNotificationsCenter from "./locales/fr/notifications-center.json"
import frIcomNotices from "./locales/fr/icom-notices.json"
import frPageTeamNotices from "./locales/fr/page-team-notices.json"
import frAssociationAnnouncements from "./locales/fr/association-announcements.json"
import frFeedRail from "./locales/fr/feed-rail.json"
import frMemberBrowse from "./locales/fr/member-browse.json"
import frSms from "./locales/fr/sms.json"
import frLive from "./locales/fr/live.json"
import frPostAuthorGestures from "./locales/fr/post-author-gestures.json"
import frPostSharing from "./locales/fr/post-sharing.json"
import frPostSearch from "./locales/fr/post-search.json"
import frExploreSearch from "./locales/fr/explore-search.json"
import frDemoGate from "./locales/fr/demo-gate.json"
import frPostAnnouncements from "./locales/fr/post-announcements.json"
import frConsulateGateway from "./locales/fr/consulate-gateway.json"

export interface LocaleTree {
  readonly [key: string]: string | LocaleTree
}

/** Les fichiers d'une langue, nommés comme sur le disque (sans `.json`). */
export const LOCALE_PARTS = {
  fr: {
    "diaspora-ga": frDiasporaGa,
    associations: frAssociations,
    "association-activities": frAssociationActivities,
    "event-reminder-notices": frEventReminderNotices,
    "association-attendance": frAssociationAttendance,
    "event-gallery": frEventGallery,
    "event-calendar": frEventCalendar,
    "data-rights": frDataRights,
    "demo-accounts": frDemoAccounts,
    discovery: frDiscovery,
    "door-vision": frDoorVision,
    "hub-notices": frHubNotices,
    "hub-events": frHubEvents,
    navigation: frNavigation,
    "thematic-groups": frThematicGroups,
    "page-admin": frPageAdmin,
    "page-sleep": frPageSleep,
    "page-browsing": frPageBrowsing,
    "page-sharing": frPageSharing,
    "page-content-links": frPageContentLinks,
    "page-publications": frPagePublications,
    "page-post-editing": frPagePostEditing,
    "page-pinning": frPagePinning,
    "page-presentation": frPagePresentation,
    "page-media": frPageMedia,
    "page-directory-categories": frPageDirectoryCategories,
    "page-services": frPageServices,
    "page-managed-services": frPageManagedServices,
    "page-service-filters": frPageServiceFilters,
    "page-reviews": frPageReviews,
    pages: frPages,
    "service-requests": frServiceRequests,
    "page-contacts": frPageContacts,
    "service-notifications": frServiceNotifications,
    "service-reviews": frServiceReviews,
    services: frServices,
    "content-reports": frContentReports,
    "mutual-aid": frMutualAid,
    "arrival-kit": frArrivalKit,
    mentoring: frMentoring,
    jobs: frJobs,
    "moderation-desk": frModerationDesk,
    "moderation-deadlines": frModerationDeadlines,
    "page-decisions": frPageDecisions,
    "contextual-conversations": frContextualConversations,
    "community-notifications": frCommunityNotifications,
    "post-explanation": frPostExplanation,
    "reporter-notices": frReporterNotices,
    "appearance-themes": frAppearanceThemes,
    "functional-health": frFunctionalHealth,
    "post-publication-state": frPostPublicationState,
    "comment-pages": frCommentPages,
    "app-errors": frAppErrors,
    "account-menu": frAccountMenu,
    "service-proposal-settings": frServiceProposalSettings,
    "service-reschedule": frServiceReschedule,
    "media-preparation": frMediaPreparation,
    "profile-images": frProfileImages,
    "legal-texts": frLegalTexts,
    "call-settings": frCallSettings,
    // DS-14 (volet push) : les notifications de cet appareil.
    "device-notifications": frDeviceNotifications,
    // Une page = une vue, lot 2a : les sous-vues des réglages.
    "settings-views": frSettingsViews,
    "welcome-profile": frWelcomeProfile,
    "object-reports": frObjectReports,
    "hub-shortcuts": frHubShortcuts,
    "hub-about": frHubAbout,
    help: frHelp,
    "community-rules": frCommunityRules,
    "report-emergency": frReportEmergency,
    "messages-unread": frMessagesUnread,
    "idn-entry": frIdnEntry,
    "post-videos": frPostVideos,
    // Médias du fil (lots A1, A6, A2, A3 du 25/11) : états vrais, grille, visionneuse, vidéo, entrée Photo et Vidéo.
    "feed-media": frFeedMedia,
    "entry-reliability": frEntryReliability,
    "welcome-one-screen": frWelcomeOneScreen,
    "sponsorship-request": frSponsorshipRequest,
    "mission-volunteer-notices": frMissionVolunteerNotices,
    "event-outcome-notices": frEventOutcomeNotices,
    "network-features": frNetworkFeatures,
    "page-claims-desk": frPageClaimsDesk,
    "aid-finding": frAidFinding,
    "aid-on-the-way": frAidOnTheWay,
    "installable-app": frInstallableApp,
    "notifications-center": frNotificationsCenter,
    "icom-notices": frIcomNotices,
    // AS-10 du moteur : l’avis d’un changement de rôle dans l’équipe d’une page.
    "page-team-notices": frPageTeamNotices,
    // AS-09 du moteur : « Annoncer aux adhérents » et l’avis de l’annonce.
    "association-announcements": frAssociationAnnouncements,
    // CH-816 (P2) : le rappel du parrainage en fin de rail du fil.
    "feed-rail": frFeedRail,
    // CH-816 (P3) : parcourir l’annuaire par pays, ville et confiance.
    "member-browse": frMemberBrowse,
    // CH-817 : la page du direct (conférences du moteur), ouverte par le code le 26/11/2026.
    live: frLive,
    sms: frSms,
    // CH-817 (FD-10) : épingler sur son mur, retirer d’ANTSIA, suivre les commentaires.
    "post-author-gestures": frPostAuthorGestures,
    // CH-817 (FD-06) : la feuille de partage du téléphone pour une publication.
    "post-sharing": frPostSharing,
    // CH-817 (DS-11, volet recherche) : chercher dans les publications depuis « Membres ».
    "post-search": frPostSearch,
    "explore-search": frExploreSearch,
    // CH-817 (lot A1) : la pastille « Compte démo » et la porte des comptes de démonstration (numéro, code, acteurs).
    "demo-gate": frDemoGate,
    // Lot A5 : le direct et l’évènement annoncés dans la carte de publication.
    "post-announcements": frPostAnnouncements,
    // CH-863 (lot D1) : la passerelle consulat.ga et la porte d’arrivée.
    "consulate-gateway": frConsulateGateway,
  },
  en: {
    "diaspora-ga": enDiasporaGa,
    associations: enAssociations,
    "association-activities": enAssociationActivities,
    "event-reminder-notices": enEventReminderNotices,
    "association-attendance": enAssociationAttendance,
    "event-gallery": enEventGallery,
    "event-calendar": enEventCalendar,
    "data-rights": enDataRights,
    "demo-accounts": enDemoAccounts,
    discovery: enDiscovery,
    "door-vision": enDoorVision,
    "hub-notices": enHubNotices,
    "hub-events": enHubEvents,
    navigation: enNavigation,
    "thematic-groups": enThematicGroups,
    "page-admin": enPageAdmin,
    "page-sleep": enPageSleep,
    "page-browsing": enPageBrowsing,
    "page-sharing": enPageSharing,
    "page-content-links": enPageContentLinks,
    "page-publications": enPagePublications,
    "page-post-editing": enPagePostEditing,
    "page-pinning": enPagePinning,
    "page-presentation": enPagePresentation,
    "page-media": enPageMedia,
    "page-directory-categories": enPageDirectoryCategories,
    "page-services": enPageServices,
    "page-managed-services": enPageManagedServices,
    "page-service-filters": enPageServiceFilters,
    "page-reviews": enPageReviews,
    pages: enPages,
    "service-requests": enServiceRequests,
    "page-contacts": enPageContacts,
    "service-notifications": enServiceNotifications,
    "service-reviews": enServiceReviews,
    services: enServices,
    "content-reports": enContentReports,
    "mutual-aid": enMutualAid,
    "arrival-kit": enArrivalKit,
    mentoring: enMentoring,
    jobs: enJobs,
    "moderation-desk": enModerationDesk,
    "moderation-deadlines": enModerationDeadlines,
    "page-decisions": enPageDecisions,
    "contextual-conversations": enContextualConversations,
    "community-notifications": enCommunityNotifications,
    "post-explanation": enPostExplanation,
    "reporter-notices": enReporterNotices,
    "appearance-themes": enAppearanceThemes,
    "functional-health": enFunctionalHealth,
    "post-publication-state": enPostPublicationState,
    "comment-pages": enCommentPages,
    "app-errors": enAppErrors,
    "account-menu": enAccountMenu,
    "service-proposal-settings": enServiceProposalSettings,
    "service-reschedule": enServiceReschedule,
    "media-preparation": enMediaPreparation,
    "profile-images": enProfileImages,
    "legal-texts": enLegalTexts,
    "call-settings": enCallSettings,
    // DS-14 (volet push) : les notifications de cet appareil.
    "device-notifications": enDeviceNotifications,
    // Une page = une vue, lot 2a : les sous-vues des réglages.
    "settings-views": enSettingsViews,
    "welcome-profile": enWelcomeProfile,
    "object-reports": enObjectReports,
    "hub-shortcuts": enHubShortcuts,
    "hub-about": enHubAbout,
    help: enHelp,
    "community-rules": enCommunityRules,
    "report-emergency": enReportEmergency,
    "messages-unread": enMessagesUnread,
    "idn-entry": enIdnEntry,
    "post-videos": enPostVideos,
    "feed-media": enFeedMedia,
    "entry-reliability": enEntryReliability,
    "welcome-one-screen": enWelcomeOneScreen,
    "sponsorship-request": enSponsorshipRequest,
    "mission-volunteer-notices": enMissionVolunteerNotices,
    "event-outcome-notices": enEventOutcomeNotices,
    "network-features": enNetworkFeatures,
    "page-claims-desk": enPageClaimsDesk,
    "aid-finding": enAidFinding,
    "aid-on-the-way": enAidOnTheWay,
    "installable-app": enInstallableApp,
    "notifications-center": enNotificationsCenter,
    "icom-notices": enIcomNotices,
    // AS-10 du moteur : l’avis d’un changement de rôle dans l’équipe d’une page.
    "page-team-notices": enPageTeamNotices,
    // AS-09 du moteur : « Annoncer aux adhérents » et l’avis de l’annonce.
    "association-announcements": enAssociationAnnouncements,
    "feed-rail": enFeedRail,
    // CH-816 (P3) : parcourir l’annuaire par pays, ville et confiance.
    "member-browse": enMemberBrowse,
    live: enLive,
    sms: enSms,
    // CH-817 (FD-10) : épingler sur son mur, retirer d’ANTSIA, suivre les commentaires.
    "post-author-gestures": enPostAuthorGestures,
    // CH-817 (FD-06) : la feuille de partage du téléphone pour une publication.
    "post-sharing": enPostSharing,
    // CH-817 (DS-11, volet recherche) : chercher dans les publications depuis « Membres ».
    "post-search": enPostSearch,
    "explore-search": enExploreSearch,
    // CH-817 (lot A1) : la pastille « Compte démo » et la porte des comptes de démonstration (numéro, code, acteurs).
    "demo-gate": enDemoGate,
    // Lot A5 : le direct et l’évènement annoncés dans la carte de publication.
    "post-announcements": enPostAnnouncements,
    // CH-863 (lot D1) : la passerelle consulat.ga et la porte d’arrivée.
    "consulate-gateway": enConsulateGateway,
  },
} as const satisfies Record<"fr" | "en", Record<string, LocaleTree>>

function isTree(value: unknown): value is LocaleTree {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Fusion profonde stricte de fragments de locale. Lève si une même phrase est
 * posée deux fois, ou si un fragment remplace un groupe par une phrase (ou
 * l'inverse) : la provenance de chaque phrase reste unique.
 */
export function mergeLocaleParts(parts: Readonly<Record<string, LocaleTree>>): LocaleTree {
  const merged: Record<string, string | LocaleTree> = {}
  const owner = new Map<string, string>()

  function place(target: Record<string, string | LocaleTree>, source: LocaleTree, part: string, prefix: string) {
    for (const [key, value] of Object.entries(source)) {
      const path = prefix ? `${prefix}.${key}` : key
      const existing = target[key]
      if (typeof value === "string") {
        if (existing !== undefined) {
          throw new Error(`Locale : « ${path} » est déjà posée par ${owner.get(path) ?? "un autre fragment"}, ${part} ne peut pas la redéfinir.`)
        }
        target[key] = value
        owner.set(path, part)
        continue
      }
      if (!isTree(value)) throw new Error(`Locale : « ${path} » (${part}) n'est ni une phrase ni un groupe.`)
      if (typeof existing === "string") throw new Error(`Locale : « ${path} » est une phrase de ${owner.get(path) ?? "un autre fragment"}, ${part} ne peut pas en faire un groupe.`)
      const branch = (existing ?? {}) as Record<string, string | LocaleTree>
      target[key] = branch
      place(branch, value, part, path)
    }
  }

  for (const [part, tree] of Object.entries(parts)) place(merged, tree, part, "")
  return merged
}

/** Les textes complets de l'espace `diaspora-ga`, par langue. */
export const DIASPORA_GA_LOCALES = {
  fr: mergeLocaleParts(LOCALE_PARTS.fr),
  en: mergeLocaleParts(LOCALE_PARTS.en),
} as const
