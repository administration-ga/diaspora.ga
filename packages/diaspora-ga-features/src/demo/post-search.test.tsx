import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { EMPTY_POST_SEARCH } from "../data/post-search-port"
import { createDemoDataSource } from "./source"
import { createDemoSeed, type DemoPost, type DemoState } from "./state"
import { DemoStore } from "./store"

/**
 * DS-11 (volet recherche) puis SD-11 au fournisseur de démonstration, comme `posts.searchPage` du
 * moteur : les seules publications lisibles, mots repliés, blocage écarté, masquage non, groupe
 * d'autrui jamais, par pertinence, par fenêtres sur un curseur. Données fictives seulement.
 */
const NOW = Date.UTC(2026, 10, 20, 12)
const READER = "p-mireille"

function post(id: string, body: string, overrides: Partial<DemoPost> = {}): DemoPost {
  return {
    id, author: { kind: "person", id: "p-steeve" }, body,
    scope: { reach: "diaspora" }, audience: "public", visibility: "network", moderation: "published",
    createdAt: NOW - Number(id.replace(/\D/g, "") || 0) * 1_000, reactions: {}, baseReactions: 0, editedAt: null, ...overrides,
  }
}

function source(posts: readonly DemoPost[], overrides: Partial<DemoState> = {}, personId: string | null = READER) {
  const state: DemoState = { ...createDemoSeed(NOW), posts: [...posts], session: { personId }, ...overrides }
  const store = new DemoStore({ getItem: () => JSON.stringify(state), setItem: () => undefined, removeItem: () => undefined }, () => NOW, 0)
  const capability = createDemoDataSource(store).postSearch
  if (!capability) throw new Error("la démonstration doit servir la recherche dans les publications")
  return capability
}

const ids = (result: { current: ReturnType<ReturnType<typeof source>["usePostSearch"]> }) =>
  result.current.status === "ready" ? result.current.data.items.map((item) => item.id) : result.current.status

describe("démonstration — chercher dans les publications (DS-11)", () => {
  it("trouve sans accents ni majuscules, dans le texte et les mots-dièse ; à pertinence égale, la plus récente d'abord", () => {
    const search = source([
      post("p1", "Des médicaments à envoyer à Libreville"),
      post("p2", "Rien à voir"),
      post("p3", "Soirée #Culture à Lyon"),
      post("p4", "MÉDICAMENTS disponibles"),
    ])
    expect(ids(renderHook(() => search.usePostSearch({ query: "medicaments", cursor: null })).result)).toEqual(["p1", "p4"])
    expect(ids(renderHook(() => search.usePostSearch({ query: "#culture", cursor: null })).result)).toEqual(["p3"])
    expect(ids(renderHook(() => search.usePostSearch({ query: "lyon soiree", cursor: null })).result)).toEqual(["p3"])
  })

  it("des mots trop courts ne cherchent rien, sans erreur", () => {
    const search = source([post("p1", "a b c")])
    expect(renderHook(() => search.usePostSearch({ query: " a ", cursor: null })).result.current).toEqual({ status: "ready", data: EMPTY_POST_SEARCH })
  })

  it("seules les publications lisibles : ni le cercle d'autrui, ni le groupe d'autrui, ni un auteur bloqué ; une publication masquée se retrouve", () => {
    const search = source(
      [
        post("p1", "Recette fictive publique"),
        post("p2", "Recette fictive du cercle", { audience: "connections" }),
        post("p3", "Recette fictive du groupe", { audience: "group" }),
        post("p4", "Recette fictive bloquée", { author: { kind: "person", id: "p-nadia" } }),
        post("p5", "Recette fictive masquée"),
      ],
      {
        connections: [],
        blocks: [{ id: "b1", byId: "p-nadia", targetId: READER, createdAt: NOW }],
        marks: [{ personId: READER, postId: "p5", kind: "hidden", createdAt: NOW }],
      },
    )
    expect(ids(renderHook(() => search.usePostSearch({ query: "recette", cursor: null })).result)).toEqual(["p1", "p5"])
  })

  it("range par pertinence : les mots qui reviennent le plus d'abord", () => {
    const search = source([post("p1", "Une valise"), post("p2", "Valise, valise et encore #valise"), post("p3", "Deux valises : valise")])
    expect(ids(renderHook(() => search.usePostSearch({ query: "valise", cursor: null })).result)).toEqual(["p2", "p3", "p1"])
  })

  it("une fenêtre, puis la suivante par son curseur, jusqu'à la fin ; un curseur étranger rend une page close", () => {
    const search = source(Array.from({ length: 45 }, (_, index) => post(`p${index + 1}`, "Annonce fictive")))
    const first = renderHook(() => search.usePostSearch({ query: "annonce", cursor: null })).result.current
    expect(first).toMatchObject({ status: "ready", data: { isDone: false, continueCursor: "20" } })
    expect(first.status === "ready" ? first.data.items : []).toHaveLength(20)
    const last = renderHook(() => search.usePostSearch({ query: "annonce", cursor: "40" })).result.current
    expect(last).toMatchObject({ status: "ready", data: { isDone: true, continueCursor: null } })
    expect(last.status === "ready" ? last.data.items : []).toHaveLength(5)
    expect(renderHook(() => search.usePostSearch({ query: "annonce", cursor: "étranger" })).result.current).toEqual({ status: "ready", data: EMPTY_POST_SEARCH })
  })

  it("hors session ou hors adhésion : le refus standard", () => {
    expect(renderHook(() => source([], {}, null).usePostSearch({ query: "annonce", cursor: null })).result.current).toEqual({ status: "error", code: "not_signed_in" })
    const seed = createDemoSeed(NOW)
    const { [READER]: _absent, ...others } = seed.memberships
    void _absent
    expect(renderHook(() => source([], { memberships: others }).usePostSearch({ query: "annonce", cursor: null })).result.current).toEqual({ status: "error", code: "not_member" })
  })
})
