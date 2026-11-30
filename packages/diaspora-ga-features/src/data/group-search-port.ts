/**
 * Capacité « chercher un groupe » (SD-11) — PORT de données. PROPRIÉTAIRE : SD-11.
 *
 * Les groupes thématiques du réseau que le lecteur peut découvrir, cherchés par leur nom et leur
 * description (`thematicGroups.discover` du moteur) : une liste BORNÉE par le moteur, sans
 * curseur ; un groupe privé d'une association ne sort pas hors de ses adhérents. Ni nombre de
 * membres ni nombre de publications à l'écran : le nom, la description et le pays seulement.
 *
 * Gouvernée par le module des groupes et évènements (`groupsAndEvents`) : fermé, la capacité est
 * retirée de la source (`gateSource`) et l'onglet n'est pas offert. Facultative : la
 * démonstration ne sert pas les groupes thématiques, elle la laisse absente.
 */
import type { CountryCode } from "@diaspora-ga/domain"

import type { Loadable } from "./types"

/** En deçà, on ne cherche pas (règle du moteur). */
export const GROUP_SEARCH_MIN_LENGTH = 2

/** Un groupe trouvé : de quoi le reconnaître et l'ouvrir, rien d'autre. */
export interface GroupHitView {
  readonly id: string
  readonly name: string
  readonly description: string | null
  /** Le pays du groupe ; `null` : tout le réseau. */
  readonly country: CountryCode | null
}

export type GroupSearchQuery = Loadable<readonly GroupHitView[]>

export interface GroupSearchCapability {
  /** Les groupes trouvés pour ces mots ; trop courts : rien, sans appel. */
  useGroupSearch(args: { readonly query: string }): GroupSearchQuery
}
