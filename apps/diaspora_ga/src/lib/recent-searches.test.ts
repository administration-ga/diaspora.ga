// @vitest-environment jsdom
import { RECENT_SEARCHES_KEY_PREFIX, recentSearchesKey } from "@diaspora-ga/features/data"
import { describe, expect, it } from "vitest"

import { forgetRecentSearches, readRecentSearches, writeRecentSearches } from "./recent-searches"
import { clearDiasporaGaDrafts } from "./sign-out-state"

/** SD-11 : les recherches récentes, locales, par personne, effacées à la sortie. */
function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    get length() {
      return values.size
    },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

const REFUSED = {
  get length(): number {
    throw new Error("refusé")
  },
  key: () => {
    throw new Error("refusé")
  },
  getItem: () => {
    throw new Error("refusé")
  },
  setItem: () => {
    throw new Error("refusé")
  },
  removeItem: () => {
    throw new Error("refusé")
  },
}

describe("recherches récentes d'Explorer", () => {
  it("se gardent et se relisent par personne ; une liste vide retire la clé", () => {
    const storage = memoryStorage()
    writeRecentSearches("p-1", ["valise", "Lyon"], storage)
    writeRecentSearches("p-2", ["emploi"], storage)
    expect(readRecentSearches("p-1", storage)).toEqual(["valise", "Lyon"])
    expect(readRecentSearches("p-2", storage)).toEqual(["emploi"])
    writeRecentSearches("p-1", [], storage)
    expect(storage.values.has(recentSearchesKey("p-1"))).toBe(false)
  })

  it("la sortie efface celles de toutes les personnes, et rien d'autre", () => {
    const storage = memoryStorage({ [recentSearchesKey("p-1")]: "[\"valise\"]", [recentSearchesKey("p-2")]: "[\"emploi\"]", "diaspora-ga:sortie-explicite": "1", "autre:cle": "x" })
    forgetRecentSearches(storage)
    expect([...storage.values.keys()].sort()).toEqual(["autre:cle", "diaspora-ga:sortie-explicite"])
  })

  it("la purge locale du moteur à la déconnexion les efface aussi", () => {
    const storage = memoryStorage({ [`${RECENT_SEARCHES_KEY_PREFIX}p-1`]: "[\"valise\"]", "diaspora-ga:brouillon:p-1": "brouillon", "autre:cle": "x" })
    clearDiasporaGaDrafts([storage])
    expect([...storage.values.keys()]).toEqual(["autre:cle"])
  })

  it("un stockage refusé ne garde rien et ne lève jamais", () => {
    expect(readRecentSearches("p-1", REFUSED)).toEqual([])
    expect(() => writeRecentSearches("p-1", ["valise"], REFUSED)).not.toThrow()
    expect(() => forgetRecentSearches(REFUSED)).not.toThrow()
    expect(readRecentSearches("p-1", null)).toEqual([])
  })
})
