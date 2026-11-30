import { describe, expect, it } from "vitest"

import { EMPTY_POST_SEARCH, POST_SEARCH_MAX_LENGTH, isPostSearchable, postSearchTerm } from "./post-search-port"

/** DS-11 puis SD-11 : les mots d'une recherche, bornés comme le moteur (`posts.searchPage`). */
describe("recherche dans les publications — mots bornés", () => {
  it("retire les espaces autour et coupe à la longueur que lit le moteur, sans couper un caractère", () => {
    expect(postSearchTerm("  valise bleue  ")).toBe("valise bleue")
    expect([...postSearchTerm("é".repeat(120))]).toHaveLength(POST_SEARCH_MAX_LENGTH)
    const emoji = postSearchTerm(`${"a".repeat(79)}🧳🧳`)
    expect([...emoji]).toHaveLength(POST_SEARCH_MAX_LENGTH)
    expect(emoji.endsWith("🧳")).toBe(true)
  })

  it("en deçà de deux caractères, on ne cherche pas", () => {
    expect(isPostSearchable(" a ")).toBe(false)
    expect(isPostSearchable("")).toBe(false)
    expect(isPostSearchable("ab")).toBe(true)
    expect(isPostSearchable(" é ")).toBe(false)
  })

  it("la page d'une recherche trop courte est vide et close", () => {
    expect(EMPTY_POST_SEARCH).toEqual({ items: [], continueCursor: null, isDone: true })
  })
})
