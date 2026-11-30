import { RECENT_SEARCHES_KEY_PREFIX } from "@diaspora-ga/features/data"

/** Les brouillons du composeur, par personne. */
const DRAFT_KEY_PREFIX = "diaspora-ga:brouillon:"
/** L'état personnel local que la déconnexion efface : brouillons et recherches récentes d'Explorer (SD-11). */
const PERSONAL_KEY_PREFIXES = [DRAFT_KEY_PREFIX, RECENT_SEARCHES_KEY_PREFIX] as const

type DraftStorage = Pick<Storage, "length" | "key" | "removeItem">

/**
 * Nettoyage local de DIASPORA.GA après déconnexion (brouillons, recherches récentes). Les valeurs ne sont jamais
 * lues. Une panne n'empêche pas les autres clés et stockages d'être traités,
 * puis remonte sans détail pour signaler un nettoyage incomplet au moteur.
 */
export function clearDiasporaGaDrafts(storages?: readonly DraftStorage[]): void {
  if (typeof window === "undefined") return
  let failed = false
  const targets: DraftStorage[] = []
  if (storages !== undefined) targets.push(...storages)
  else {
    for (const name of ["localStorage", "sessionStorage"] as const) {
      try {
        targets.push(window[name])
      } catch {
        failed = true
      }
    }
  }

  for (const storage of targets) {
    let length: number
    try {
      length = storage.length
    } catch {
      failed = true
      continue
    }
    // La suppression décale les indices : figer les clés avant tout retrait.
    const keys: string[] = []
    for (let index = 0; index < length; index += 1) {
      try {
        const key = storage.key(index)
        if (key !== null && PERSONAL_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key)
      } catch {
        failed = true
      }
    }
    for (const key of keys) {
      try {
        storage.removeItem(key)
      } catch {
        failed = true
      }
    }
  }

  if (failed) throw new Error("Le nettoyage local des brouillons est incomplet.")
}
