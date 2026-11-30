import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { EMPTY_TAG_FEED, TAG_SUGGEST_MAX } from "../data/tag-port"
import { createDemoDataSource } from "./source"
import { createDemoSeed, type DemoPost, type DemoState } from "./state"
import { DemoStore } from "./store"

/**
 * SD-12 au fournisseur de démonstration, comme l'index des mots-dièse du moteur : seules les
 * publications publiques y entrent ; la page d'un mot passe la garde, le masquage, la sourdine et
 * le blocage, des plus récentes aux plus anciennes, par fenêtres ; la suggestion ne dit un mot
 * que si sa publication la plus récente est lisible. Données fictives seulement.
 */
const NOW = Date.UTC(2026, 10, 30, 12)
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
  const capability = createDemoDataSource(store).tags
  if (!capability) throw new Error("la démonstration doit servir les mots-dièse")
  return capability
}

const feed = (tags: ReturnType<typeof source>, tag: string, cursor: string | null = null) => renderHook(() => tags.useTagFeed({ tag, cursor })).result.current
const feedIds = (result: ReturnType<typeof feed>) => (result.status === "ready" ? result.data.items.map((item) => item.id) : result.status)
const suggest = (tags: ReturnType<typeof source>, prefix: string) => {
  const result = renderHook(() => tags.useTagSuggest({ prefix })).result.current
  return result.status === "ready" ? result.data.map((hit) => hit.tag) : result.status
}

describe("démonstration — la page d'un mot-dièse (SD-12)", () => {
  it("les publications publiques qui portent le mot, des plus récentes aux plus anciennes ; le mot saisi avec son signe", () => {
    const tags = source([post("p3", "Avant #Culture"), post("p1", "Ce soir #culture à Lyon"), post("p2", "Sans le mot"), post("p4", "Entre nous #culture", { audience: "connections" })])
    expect(feedIds(feed(tags, "#CULTURE"))).toEqual(["p1", "p3"])
    expect(feed(tags, "deux mots")).toEqual({ status: "ready", data: EMPTY_TAG_FEED })
  })

  it("le masquage, la sourdine et le blocage écartent ; c'est un fil", () => {
    const tags = source(
      [post("p1", "Publique #recette"), post("p2", "Masquée #recette"), post("p3", "En sourdine #recette", { author: { kind: "person", id: "p-prisca" } }), post("p4", "Bloquée #recette", { author: { kind: "person", id: "p-nadia" } })],
      {
        marks: [{ personId: READER, postId: "p2", kind: "hidden", createdAt: NOW }],
        mutes: [[READER, "p-prisca"]],
        blocks: [{ id: "b1", byId: "p-nadia", targetId: READER, createdAt: NOW }],
      },
    )
    expect(feedIds(feed(tags, "recette"))).toEqual(["p1"])
  })

  it("une fenêtre, puis la suivante par son curseur", () => {
    const tags = source(Array.from({ length: 25 }, (_, index) => post(`p${index + 1}`, "Annonce #emploi")))
    const first = feed(tags, "emploi")
    expect(first).toMatchObject({ status: "ready", data: { isDone: false, continueCursor: "20" } })
    expect(feedIds(first)).toHaveLength(20)
    const next = feed(tags, "emploi", "20")
    expect(next).toMatchObject({ status: "ready", data: { isDone: true, continueCursor: null } })
    expect(feedIds(next)).toEqual(["p21", "p22", "p23", "p24", "p25"])
  })

  it("hors session : le refus standard", () => {
    expect(feed(source([], {}, null), "emploi")).toEqual({ status: "error", code: "not_signed_in" })
  })
})

describe("démonstration — la suggestion de mots-dièse (SD-12)", () => {
  it("dans l'ordre de l'index, accents distincts, dès deux lettres", () => {
    const tags = source([post("p1", "#numerique #numérique #nutrition #autre"), post("p2", "Encore #numerique")])
    expect(suggest(tags, "#Nu")).toEqual(["numerique", "numérique", "nutrition"])
    expect(suggest(tags, "numé")).toEqual(["numérique"])
    expect(suggest(tags, "n")).toEqual([])
    expect(suggest(tags, "nu mé")).toEqual([])
  })

  it("un mot n'est dit que si sa publication la plus récente est lisible ; une audience réservée n'y entre pas", () => {
    const tags = source(
      [post("p1", "Ancienne #quartier"), post("p0", "Récente et bloquée #quartier", { author: { kind: "person", id: "p-nadia" } }), post("p5", "Réservé #secretdefamille", { audience: "connections" })],
      { blocks: [{ id: "b1", byId: "p-nadia", targetId: READER, createdAt: NOW }] },
    )
    expect(suggest(tags, "quar")).toEqual([])
    expect(suggest(tags, "secret")).toEqual([])
  })

  it("huit au plus", () => {
    const tags = source([post("p1", Array.from({ length: 10 }, (_, index) => `#mot${String.fromCharCode(97 + index)}`).join(" "))])
    expect(suggest(tags, "mot")).toHaveLength(TAG_SUGGEST_MAX)
  })
})
