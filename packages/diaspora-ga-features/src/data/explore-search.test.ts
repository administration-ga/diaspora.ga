import { describe, expect, it } from "vitest"

import {
  EXPLORE_NATURE_FEATURES,
  EXPLORE_TABS,
  RECENT_SEARCHES_KEY_PREFIX,
  RECENT_SEARCHES_MAX,
  RECENT_SEARCH_MAX_LENGTH,
  exploreNatures,
  exploreQueryOf,
  exploreTabs,
  offeredExploreTab,
  parseRecentSearches,
  recentSearchesKey,
  withRecentSearch,
  withoutRecentSearch,
  type ExploreCapabilities,
} from "./explore-search"
import { featureGateOf } from "./network-features-port"

/** SD-11 : les onglets d'Explorer, chacun la recherche de sa nature, et les recherches récentes. */
const ALL: ExploreCapabilities = { pages: true, groups: true, posts: true, tags: true, services: true, jobs: true }
const allOpen = featureGateOf({})

describe("Explorer — onglets par nature", () => {
  it("dans l'ordre de l'écran : Tout, puis chaque nature servie", () => {
    expect(EXPLORE_TABS).toEqual(["all", "members", "pages", "groups", "posts", "tags", "services", "jobs"])
    expect(exploreTabs(allOpen, ALL)).toEqual(["all", "members", "pages", "groups", "posts", "tags", "services", "jobs"])
  })

  it("un onglet est absent quand son module est fermé, même si la source porte sa capacité", () => {
    const gate = featureGateOf({ openFeatures: [] })
    expect(exploreNatures(gate, ALL)).toEqual(["members", "posts", "tags"])
    expect(exploreNatures(featureGateOf({ openFeatures: ["pages"] }), ALL)).toEqual(["members", "pages", "posts", "tags"])
    expect(EXPLORE_NATURE_FEATURES).toEqual({ members: null, pages: "pages", groups: "groupsAndEvents", posts: null, tags: null, services: "services", jobs: "jobs" })
  })

  it("un onglet est absent quand la source ne sert pas sa capacité ; les membres restent", () => {
    expect(exploreNatures(allOpen, { pages: false, groups: false, posts: false, tags: false, services: false, jobs: false })).toEqual(["members"])
    expect(exploreTabs(allOpen, { pages: true, groups: false, posts: true, tags: false, services: false, jobs: false })).toEqual(["all", "members", "pages", "posts"])
  })

  it("l'onglet demandé s'il est offert, sinon « Tout »", () => {
    const offered = exploreTabs(allOpen, { ...ALL, groups: false })
    expect(offeredExploreTab("posts", offered)).toBe("posts")
    expect(offeredExploreTab("groups", offered)).toBe("all")
    expect(offeredExploreTab(null, offered)).toBe("all")
  })

  it("on cherche dès deux caractères, espaces réduits", () => {
    expect(exploreQueryOf("  valise   bleue ")).toBe("valise bleue")
    expect(exploreQueryOf(" a ")).toBeNull()
    expect(exploreQueryOf("")).toBeNull()
  })
})

describe("Explorer — recherches récentes", () => {
  it("une clé par personne, sous le préfixe que purge la déconnexion", () => {
    expect(recentSearchesKey("p-1")).toBe(`${RECENT_SEARCHES_KEY_PREFIX}p-1`)
  })

  it("la dernière en tête, sans doublon aux accents et à la casse près, huit au plus", () => {
    let list: readonly string[] = []
    for (const search of ["valise", "Lyon", "  médicaments  ", "VALISE", "a"]) list = withRecentSearch(list, search)
    expect(list).toEqual(["VALISE", "médicaments", "Lyon"])
    expect(withRecentSearch(list, "Medicaments")).toEqual(["Medicaments", "VALISE", "Lyon"])
    for (let index = 0; index < 12; index++) list = withRecentSearch(list, `recherche ${index}`)
    expect(list).toHaveLength(RECENT_SEARCHES_MAX)
    expect(list[0]).toBe("recherche 11")
  })

  it("une recherche trop longue est coupée ; une recherche retirée disparaît", () => {
    const [long] = withRecentSearch([], "x".repeat(200))
    expect(long).toHaveLength(RECENT_SEARCH_MAX_LENGTH)
    expect(withoutRecentSearch(["Lyon", "valise"], "lyon")).toEqual(["valise"])
  })

  it("un stockage illisible ou étranger ne rend rien ; une liste lue est nettoyée et bornée", () => {
    for (const raw of [null, "", "pas du json", "{}", "42"]) expect(parseRecentSearches(raw)).toEqual([])
    expect(parseRecentSearches(JSON.stringify(["Lyon", 3, "lyon", "a", "  valise  "]))).toEqual(["Lyon", "valise"])
    expect(parseRecentSearches(JSON.stringify(Array.from({ length: 20 }, (_, index) => `mot ${index}`)))).toHaveLength(RECENT_SEARCHES_MAX)
  })
})
