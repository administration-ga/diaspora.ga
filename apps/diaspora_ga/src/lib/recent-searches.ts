/**
 * SD-11 — les recherches récentes d'Explorer, dans le stockage LOCAL de ce navigateur, rangées
 * par personne (`recentSearchesKey`). Jamais dans l'adresse, jamais au serveur. La porte unique
 * de la sortie (`useSignOutEverywhere`) et la purge locale du moteur (`clearDiasporaGaDrafts`) les
 * effacent toutes : une clé qui porte leur préfixe ne survit pas à la déconnexion.
 *
 * Un stockage refusé (navigation privée stricte, données bloquées) ne garde rien et ne lève
 * jamais : Explorer cherche sans recherches récentes.
 */
import { RECENT_SEARCHES_KEY_PREFIX, parseRecentSearches, recentSearchesKey } from "@diaspora-ga/features/data"

type ReadStorage = Pick<Storage, "getItem">
type WriteStorage = Pick<Storage, "setItem" | "removeItem">
type PurgeStorage = Pick<Storage, "length" | "key" | "removeItem">

/** Le stockage local de ce navigateur, ou `null` (rendu serveur, stockage refusé). */
function deviceStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage
  } catch {
    return null
  }
}

/** Les recherches récentes de cette personne ; illisibles : aucune. */
export function readRecentSearches(personId: string, storage: ReadStorage | null = deviceStorage()): readonly string[] {
  try {
    return parseRecentSearches(storage?.getItem(recentSearchesKey(personId)) ?? null)
  } catch {
    return []
  }
}

/** Garde la liste de cette personne ; vide, la clé disparaît. Un stockage refusé ne garde rien. */
export function writeRecentSearches(personId: string, list: readonly string[], storage: WriteStorage | null = deviceStorage()): void {
  try {
    if (list.length === 0) storage?.removeItem(recentSearchesKey(personId))
    else storage?.setItem(recentSearchesKey(personId), JSON.stringify(list))
  } catch {
    // Stockage refusé : rien n'est gardé.
  }
}

/** Efface les recherches récentes de TOUTES les personnes de ce navigateur (sortie). Ne lève jamais. */
export function forgetRecentSearches(storage: PurgeStorage | null = deviceStorage()): void {
  if (storage === null) return
  const keys: string[] = []
  try {
    // La suppression décale les indices : figer les clés avant tout retrait.
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(RECENT_SEARCHES_KEY_PREFIX)) keys.push(key)
    }
  } catch {
    return
  }
  for (const key of keys) {
    try {
      storage.removeItem(key)
    } catch {
      // Clé illisible : les autres sont tout de même retirées.
    }
  }
}
