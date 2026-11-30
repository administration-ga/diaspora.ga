/**
 * Explorer (SD-11) — modèle PUR de la recherche par nature. PROPRIÉTAIRE : SD-11.
 *
 * Chaque onglet d'Explorer appelle la recherche de SA nature, et elle seule : membres (l'annuaire
 * du port principal), pages (l'annuaire des pages), groupes thématiques, publications, mots-dièse.
 * « Tout » en montre quelques-uns par nature, rangés par nature, sans score mêlé : aucune requête
 * unifiée n'existe au moteur. Une nature n'est offerte que si son MODULE est ouvert sur le réseau
 * et que la source sert sa CAPACITÉ ; sinon son onglet est absent, jamais vide par défaut.
 *
 * Les recherches récentes : huit au plus, dans ce navigateur seulement, rangées par personne et
 * purgées à la déconnexion. Jamais dans l'adresse, jamais au serveur.
 */
import { foldSearchQuery } from "@antsia/social-domain/searchText"

import type { FeatureGate, NetworkFeature } from "./network-features-port"

/** Les onglets, dans l'ordre de l'écran. */
export const EXPLORE_TABS = ["all", "members", "pages", "groups", "posts", "tags", "services", "jobs"] as const
export type ExploreTab = (typeof EXPLORE_TABS)[number]
/** Une nature : un onglet autre que « Tout ». */
export type ExploreNature = Exclude<ExploreTab, "all">
export const EXPLORE_NATURES = ["members", "pages", "groups", "posts", "tags", "services", "jobs"] as const satisfies readonly ExploreNature[]

/** Le module qui gouverne chaque nature ; `null` : le socle (toujours ouvert). */
export const EXPLORE_NATURE_FEATURES: Readonly<Record<ExploreNature, NetworkFeature | null>> = {
  members: null,
  pages: "pages",
  groups: "groupsAndEvents",
  posts: null,
  tags: null,
  services: "services",
  jobs: "jobs",
}

/** Ce que la source sert, nature par nature (l'annuaire des membres appartient au port principal). */
export type ExploreCapabilities = Readonly<Record<Exclude<ExploreNature, "members">, boolean>>

/** Les mots à partir desquels on cherche, pour toutes les natures (règle du moteur). */
export const EXPLORE_QUERY_MIN_LENGTH = 2
/** Ce que « Tout » montre au plus de chaque nature. */
export const EXPLORE_ALL_PER_NATURE = 3

/** Les natures offertes : module ouvert ET capacité servie. */
export function exploreNatures(gate: Pick<FeatureGate, "isOpen">, capabilities: ExploreCapabilities): readonly ExploreNature[] {
  return EXPLORE_NATURES.filter((nature) => {
    const feature = EXPLORE_NATURE_FEATURES[nature]
    if (feature !== null && !gate.isOpen(feature)) return false
    return nature === "members" || capabilities[nature]
  })
}

/** Les onglets offerts : « Tout », puis chaque nature offerte. */
export function exploreTabs(gate: Pick<FeatureGate, "isOpen">, capabilities: ExploreCapabilities): readonly ExploreTab[] {
  return ["all", ...exploreNatures(gate, capabilities)]
}

/** L'onglet affiché : celui demandé s'il est offert, sinon « Tout ». */
export function offeredExploreTab(asked: ExploreTab | null, offered: readonly ExploreTab[]): ExploreTab {
  return asked !== null && offered.includes(asked) ? asked : "all"
}

/** Les mots saisis, prêts à chercher : sans espaces en trop ; trop courts, `null`. */
export function exploreQueryOf(raw: string): string | null {
  const query = raw.trim().replace(/\s+/g, " ")
  return [...query].length >= EXPLORE_QUERY_MIN_LENGTH ? query : null
}

// ═══════════════════════════════════════════════════════════════
// Recherches récentes — locales, par personne, purgées à la déconnexion
// ═══════════════════════════════════════════════════════════════

/** Recherches récentes gardées au plus. */
export const RECENT_SEARCHES_MAX = 8
/** Longueur gardée d'une recherche (celle que lit le moteur). */
export const RECENT_SEARCH_MAX_LENGTH = 80
/** Préfixe des clés du stockage local ; la déconnexion purge toute clé qui le porte. */
export const RECENT_SEARCHES_KEY_PREFIX = "diaspora-ga:recherches:"

/** La clé des recherches récentes d'une personne dans ce navigateur. */
export function recentSearchesKey(personId: string): string {
  return `${RECENT_SEARCHES_KEY_PREFIX}${personId}`
}

/** Une recherche telle qu'on la garde : espaces réduits, coupée ; trop courte, `null`. */
function keptSearch(raw: string): string | null {
  const query = exploreQueryOf(raw)
  return query === null ? null : [...query].slice(0, RECENT_SEARCH_MAX_LENGTH).join("")
}

/** Deux recherches identiques aux accents et à la casse près ne font qu'une. */
function sameSearch(left: string, right: string): boolean {
  return foldSearchQuery(left) === foldSearchQuery(right)
}

/** Les recherches lues dans le stockage : une liste de textes, sinon rien (jamais une erreur). */
export function parseRecentSearches(raw: string | null): readonly string[] {
  if (raw === null) return []
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(value)) return []
  const kept: string[] = []
  for (const item of value) {
    const search = typeof item === "string" ? keptSearch(item) : null
    if (search !== null && !kept.some((other) => sameSearch(other, search))) kept.push(search)
    if (kept.length >= RECENT_SEARCHES_MAX) break
  }
  return kept
}

/** La liste après une recherche : elle passe en tête, sans doublon, huit au plus. */
export function withRecentSearch(list: readonly string[], raw: string): readonly string[] {
  const search = keptSearch(raw)
  if (search === null) return list
  return [search, ...list.filter((other) => !sameSearch(other, search))].slice(0, RECENT_SEARCHES_MAX)
}

/** La liste sans une recherche (retirée par la personne). */
export function withoutRecentSearch(list: readonly string[], raw: string): readonly string[] {
  return list.filter((other) => !sameSearch(other, raw))
}
