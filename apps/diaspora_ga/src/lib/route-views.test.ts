import { describe, expect, it } from "vitest"

import { routeViewOf } from "./route-views"

/** C-03 : de l'adresse à la nature de la page qu'elle affiche. */
describe("routeViewOf", () => {
  it.each([
    ["/", "reference"],
    ["/fil", "stream"],
    ["/fil/", "stream"],
    ["/parametres?rubrique=compte#langue", "view"],
    ["/pays/FR", "stream"],
    ["/pages/amicale-lyon", "stream"],
    ["/pages/amicale-lyon/gerer", "pending"],
    ["/mon-activite", "stream"],
    ["/mon-activite/demandes/r1", "pending"],
    // Vague 1 bis : Messages dans la coque, une vue.
    ["/messages", "view"],
    ["/messages/groupe/abc/infos", "view"],
    ["/actus", "reference"],
    ["/profil/ada/albums/a1", "stream"],
    // SD-12 : la page d'un mot-dièse est un fil.
    ["/tags/num%C3%A9rique", "stream"],
  ])("%s → %s", (pathname, view) => {
    expect(routeViewOf(pathname)).toBe(view)
  })

  it("une adresse qu'aucune page ne sert n'a pas de nature", () => {
    expect(routeViewOf("/inconnue")).toBeNull()
    expect(routeViewOf("/pays")).toBeNull()
  })
})
