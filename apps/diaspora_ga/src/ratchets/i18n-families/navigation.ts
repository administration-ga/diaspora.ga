/**
 * Familles de clés DYNAMIQUES du chantier « navigation (DG-005/006) » (ex. `services.category.${slug}`),
 * énumérées depuis les constantes qui les pilotent. PROPRIÉTAIRE : ce chantier.
 * Une clé citée en toutes lettres n'a rien à faire ici.
 */
import { MEMBER_PERSONAL_ENTRIES, MEMBER_RESPONSIBLE_ENTRIES } from "@diaspora-ga/features/navigation"

export const FAMILIES: readonly string[] = [
  // C-01 : une carte de « Mon espace » par entrée personnelle ou de responsable du menu partagé.
  ...[...MEMBER_PERSONAL_ENTRIES, ...MEMBER_RESPONSIBLE_ENTRIES].map((id) => `mySpace.cards.${id}`),
]
