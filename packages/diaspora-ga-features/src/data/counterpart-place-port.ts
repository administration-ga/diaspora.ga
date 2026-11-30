/**
 * Capacité « le pays du correspondant » (IM-09, plan 04 ; décision « Messages dans la coque » du
 * 30/11/2026, lot 3) — PORT de données.
 *
 * Dans Messages, l'en-tête d'une conversation à deux porte l'étiquette du pays de l'autre :
 * l'emplacement que le moteur ouvre à l'application (`ConversationCounterpartRenderer`), désigné par
 * l'identifiant PUBLIC du correspondant. Le pays se lit sous la visibilité PAR CHAMP de sa facette,
 * pour le lecteur de la session (moi seul, mes relations, les membres de mon pays, tout le réseau) :
 * un pays masqué par son titulaire, un identifiant inconnu, un non-membre ou un blocage dans la
 * paire se lisent tous `null` — la même réponse, et rien à l'écran.
 *
 * Aucune donnée personnelle nouvelle : la projection d'un champ déjà visible sur le profil.
 *
 * Facultative : la démonstration ne la sert pas (iCom y est fermé) ; absente, l'emplacement reste vide.
 */
import type { CountryCode } from "@diaspora-ga/domain"

import type { Loadable } from "./types"

export interface CounterpartPlaceCapability {
  /** Le pays de résidence que le lecteur a le droit de voir ; `null` s'il est masqué, ou si la personne ne se lit pas. */
  useCountryOf(handle: string): Loadable<CountryCode | null>
}
