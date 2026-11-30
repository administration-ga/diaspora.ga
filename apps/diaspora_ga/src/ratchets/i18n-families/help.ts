/**
 * Familles de clés DYNAMIQUES de l'aide (UX-04) : le titre de chaque thème, la question, la réponse
 * et le lien de chaque question, énumérés depuis la table `HELP_TOPICS`. PROPRIÉTAIRE : ce chantier.
 */
import { HELP_TOPICS } from "@/lib/help-topics"

export const FAMILIES: readonly string[] = HELP_TOPICS.flatMap((topic) => [
  `help.topics.${topic.id}.title`,
  ...topic.questions.flatMap((question) => ["q", "a", "link"].map((part) => `help.topics.${topic.id}.questions.${question.id}.${part}`)),
])
