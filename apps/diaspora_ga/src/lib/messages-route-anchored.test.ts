import { describe, expect, it } from "vitest"

import { anchoredIcomIntent, ENGINE_ONLY_ICOM_PARAMS } from "./messages-route"

/** C-04 : au bureau, rail affiché, une adresse de messagerie ouvre la carte iCom ancrée. */
describe("intention d'une adresse de messagerie, carte ancrée au rail", () => {
  const none = new URLSearchParams()

  it.each([
    [{}, { op: "list" }],
    [{ compose: "personne" }, { op: "compose" }],
    [{ compose: "groupe" }, { op: "composeGroup" }],
    [{ kind: "chat", id: "c-1" }, { op: "chat", id: "c-1" }],
    [{ kind: "groupe", id: "g-1" }, { op: "group", id: "g-1" }],
    [{ kind: "a", id: "awa.demo" }, { op: "draft", handle: "awa.demo" }],
  ] as const)("%j → %j", (route, intent) => {
    expect(anchoredIcomIntent(route, none)).toEqual(intent)
  })

  it("une mise en relation, un fil de commerce ou un genre inconnu gardent l'aiguillage du moteur", () => {
    expect(anchoredIcomIntent({ kind: "mise-en-relation", id: "t-1" }, none)).toBeNull()
    expect(anchoredIcomIntent({ kind: "commerce", id: "t-1" }, none)).toBeNull()
    expect(anchoredIcomIntent({ kind: "inconnu", id: "x" }, none)).toBeNull()
    expect(anchoredIcomIntent({ kind: "chat", id: "" }, none)).toBeNull()
  })

  it("une brique, une fiche ou une invitation de groupe restent au moteur", () => {
    for (const param of ENGINE_ONLY_ICOM_PARAMS) {
      expect(anchoredIcomIntent({}, new URLSearchParams({ [param]: "x" })), param).toBeNull()
    }
  })
})
