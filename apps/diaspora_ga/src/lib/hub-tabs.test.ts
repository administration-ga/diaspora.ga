import { NETWORK_FEATURES, type NetworkFeature } from "@diaspora-ga/features/data"
import { describe, expect, it } from "vitest"

import { HUB_TAB_FEATURES, HUB_TABS, hubTabFeatures, hubTabsOffered } from "./hub-tabs"

/** N-01 : les volets du hub d'un pays et leurs modules (ADR-0041 du moteur). */
describe("volets du hub d'un pays", () => {
  const servedOnly = (open: readonly NetworkFeature[]) => (feature: NetworkFeature) => open.includes(feature)

  it("complétude : un module (ou le socle) par volet, dans l'ordre du rendu", () => {
    expect(Object.keys(HUB_TAB_FEATURES)).toEqual([...HUB_TABS])
    // N-02 : les structures du pays d'abord, les actualités en dernier.
    expect(HUB_TABS).toEqual(["associations", "entreprises", "evenements", "emploi", "actus"])
  })

  it("les actus du pays sont du socle : seules, modules tous fermés", () => {
    expect(hubTabsOffered(servedOnly([]))).toEqual(["actus"])
  })

  it.each([
    [["pages"], ["associations", "entreprises", "actus"]],
    [["pages", "groupsAndEvents"], ["associations", "entreprises", "evenements", "actus"]],
    [["pages", "jobs"], ["associations", "entreprises", "emploi", "actus"]],
    [[...NETWORK_FEATURES], ["associations", "entreprises", "evenements", "emploi", "actus"]],
    [["services", "mutualAid", "mentoring", "arrivalKit", "pilotMetrics", "consulateGateway"], ["actus"]],
  ] as const)("ouverts %j : volets %j", (open, tabs) => {
    expect(hubTabsOffered(servedOnly(open))).toEqual(tabs)
  })

  it("les modules qui ajoutent un volet, dans l'ordre des clés du moteur", () => {
    expect(hubTabFeatures()).toEqual(["pages", "groupsAndEvents", "jobs"])
  })
})
