import type { NetworkFeature } from "@diaspora-ga/features/data"

import { routes } from "./routes"

/**
 * UX-04 — les thèmes et les questions de l'aide (`/aide`), module pur. Chaque réponse renvoie à
 * l'écran réel qui en parle, par une clé de `routes` sans paramètre. Un thème ou une question qui
 * dépend d'un module activable (`feature`) n'est montré que si le module est ouvert sur le réseau :
 * une aide ne parle jamais d'une rubrique fermée. Les textes vivent dans les fragments `help`.
 */
type ParameterlessRoute = { [K in keyof typeof routes]: (typeof routes)[K] extends () => string ? K : never }[keyof typeof routes]

export interface HelpQuestion {
  readonly id: string
  readonly feature: NetworkFeature | null
  readonly route: ParameterlessRoute
}

export interface HelpTopic {
  readonly id: string
  readonly feature: NetworkFeature | null
  readonly questions: readonly HelpQuestion[]
}

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "entrer",
    feature: null,
    questions: [
      { id: "entrer", feature: null, route: "enter" },
      { id: "compte_en_attente", feature: null, route: "sponsorHelp" },
      { id: "parrainage", feature: null, route: "sponsorHelp" },
      { id: "verification_consulaire", feature: null, route: "attestation" },
    ],
  },
  {
    id: "publier",
    feature: null,
    questions: [
      { id: "publier", feature: null, route: "feed" },
      { id: "portee", feature: null, route: "feed" },
      { id: "qui_lit", feature: null, route: "feed" },
      { id: "modifier_retirer", feature: null, route: "feed" },
    ],
  },
  {
    id: "pays",
    feature: null,
    questions: [
      { id: "hub", feature: null, route: "communities" },
      { id: "autre_pays", feature: null, route: "communities" },
      { id: "changer_residence", feature: null, route: "settingsCountry" },
    ],
  },
  {
    id: "pages",
    feature: "pages",
    questions: [
      { id: "trouver_suivre", feature: "pages", route: "pages" },
      { id: "adherer", feature: "pages", route: "myAssociations" },
      { id: "inscrire", feature: "pages", route: "newPage" },
      { id: "verifier_page", feature: "pages", route: "myActivity" },
    ],
  },
  {
    id: "services",
    feature: "services",
    questions: [
      { id: "trouver_service", feature: "services", route: "services" },
      { id: "demander_service", feature: "services", route: "myServiceRequests" },
      { id: "paiement", feature: "services", route: "services" },
      { id: "proposer_services", feature: "services", route: "myActivity" },
    ],
  },
  {
    id: "messages",
    feature: null,
    questions: [
      { id: "a_qui_ecrire", feature: null, route: "relations" },
      { id: "ecrire_indisponible", feature: null, route: "sponsorHelp" },
      { id: "coordonnees", feature: null, route: "settingsDirectory" },
      { id: "mise_en_relation", feature: "services", route: "messages" },
    ],
  },
  {
    id: "donnees",
    feature: null,
    questions: [
      { id: "exporter", feature: null, route: "myData" },
      { id: "effacer", feature: null, route: "myData" },
      { id: "consentements", feature: null, route: "settingsConsents" },
      { id: "quitter", feature: null, route: "settingsConsents" },
    ],
  },
  {
    id: "signalements",
    feature: null,
    questions: [
      { id: "signaler", feature: null, route: "communityRules" },
      { id: "suivre_signalements", feature: null, route: "settingsReports" },
      { id: "recours", feature: null, route: "settingsDecisions" },
      { id: "suspension", feature: null, route: "myData" },
    ],
  },
]

/** Le volet « Signaler un problème technique », toujours offert, après les thèmes. */
export const HELP_PROBLEM_VIEW = "probleme" as const

/** Les thèmes et les questions que le réseau sert : ceux d'un module fermé disparaissent. */
export function offeredHelpTopics(isOpen: (feature: NetworkFeature) => boolean): readonly HelpTopic[] {
  const shown = (feature: NetworkFeature | null) => feature === null || isOpen(feature)
  return HELP_TOPICS.filter((topic) => shown(topic.feature))
    .map((topic) => ({ ...topic, questions: topic.questions.filter((question) => shown(question.feature)) }))
    .filter((topic) => topic.questions.length > 0)
}

/** L'ancre d'un thème dans la page de l'aide. */
export function helpTopicAnchor(id: string): string {
  return `aide-${id}`
}
