import { describe, expect, it } from "vitest"

import { LEGAL_TEXT_ROUTES } from "./legal-texts"
import { indexingMetadata, INDEXABLE_PAGES, robotsRules, servesProduction } from "./indexing"
import { ROUTE_VIEWS } from "./route-views"
import { routes } from "./routes"

const DEMO = "diaspora-ga-2764059b1bc1-antsia-c98746692cdf-demo"
const PRODUCTION = "diaspora-ga-2764059b1bc1-antsia-c98746692cdf-production"

/** UX-10 : la démonstration n'est jamais indexée ; en production, la vitrine et les textes seuls. */
describe("indexation page par page", () => {
  it("lit la cible dans la version servie ; sans version, rien n'est indexé", () => {
    expect(servesProduction(PRODUCTION)).toBe(true)
    expect(servesProduction(DEMO)).toBe(false)
    expect(servesProduction(undefined)).toBe(false)
    expect(servesProduction("dev")).toBe(false)
  })

  it("en démonstration, aucune page n'est indexable, la vitrine comprise", () => {
    for (const page of Object.keys(ROUTE_VIEWS)) expect(indexingMetadata(page, DEMO).robots).toEqual({ index: false, follow: false })
    expect(robotsRules(DEMO)).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] })
  })

  it("en production, la vitrine et les cinq textes seuls ; jamais une page de membre, ni /charte, ni /demo", () => {
    expect(INDEXABLE_PAGES).toEqual([routes.home(), ...Object.values(LEGAL_TEXT_ROUTES).map((route) => route())])
    for (const page of Object.keys(ROUTE_VIEWS)) {
      const expected = INDEXABLE_PAGES.includes(page)
      expect(indexingMetadata(page, PRODUCTION).robots, page).toEqual(expected ? { index: true, follow: true } : { index: false, follow: false })
    }
    for (const page of ["/charte", "/demo", "/fil", "/parametres", "/mon-espace", "/membres"]) expect(INDEXABLE_PAGES).not.toContain(page)
    const rules = robotsRules(PRODUCTION).rules
    expect(rules).toEqual([{ userAgent: "*", allow: ["/$", ...INDEXABLE_PAGES.slice(1)], disallow: "/" }])
  })
})
