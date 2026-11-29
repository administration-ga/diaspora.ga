import { NETWORK_FEATURES, type NetworkFeature } from "@diaspora-ga/features/data"
import { describe, expect, it } from "vitest"

import { HUB_TAB_FEATURES, HUB_TABS, hubTabFeatures, hubTabsOffered } from "./hub-tabs"

/** N-01 : les volets du hub d'un pays et leurs modules (ADR-0041 du moteur). */
describe("volets du hub d'un pays", () => {
  const servedOnly = (open: readonly NetworkFeature[]) => (feature: NetworkFeature) => open.includes(feature)

  it("complétude : un module (ou le socle) par volet, dans l'ordre du rendu", () => {
    expect(Object.keys(HUB_TAB_FEATURES)).toEqual([...HUB_TABS])
    expect(HUB_TABS).toEqual(["actus", "evenements", "associations", "entreprises", "emploi"])
  })

  it("les actus du pays sont du socle : seules, modules tous fermés", () => {
    expect(hubTabsOffered(servedOnly([]))).toEqual(["actus"])
  })

  it.each([
    [["pages"], ["actus", "associations", "entreprises"]],
    [["pages", "groupsAndEvents"], ["actus", "evenements", "associations", "entreprises"]],
    [["pages", "jobs"], ["actus", "associations", "entreprises", "emploi"]],
    [[...NETWORK_FEATURES], ["actus", "evenements", "associations", "entreprises", "emploi"]],
    [["services", "mutualAid", "mentoring", "arrivalKit", "pilotMetrics", "consulateGateway"], ["actus"]],
  ] as const)("ouverts %j : volets %j", (open, tabs) => {
    expect(hubTabsOffered(servedOnly(open))).toEqual(tabs)
  })

  it("les modules qui ajoutent un volet, dans l'ordre des clés du moteur", () => {
    expect(hubTabFeatures()).toEqual(["pages", "groupsAndEvents", "jobs"])
  })
})
