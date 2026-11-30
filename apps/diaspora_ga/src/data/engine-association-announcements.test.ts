import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { isWeeklyAnnouncementLimit } from "./engine-association-activities"

/**
 * AS-09 (administration-ga/antsia#179) : le refus de débit du plafond de l'association (deux annonces
 * par semaine, un délai de plusieurs jours) se dit à part ; le débit d'une personne (minutes, ou un
 * peu plus de deux heures pour un compte léger) garde son refus ordinaire.
 */
const HOUR = 3_600_000

describe("annonce aux adhérents — refus du plafond hebdomadaire", () => {
  it("reconnaît le délai de plusieurs jours du seau de l'association", () => {
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "rateLimited", retryAfterMs: 84 * HOUR }))).toBe(true)
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "rateLimited", retryAfterMs: 6 * HOUR }))).toBe(true)
  })

  it("laisse le débit d'une personne, les autres refus et les erreurs sans délai au refus ordinaire", () => {
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "rateLimited", retryAfterMs: 2 * 60_000 }))).toBe(false)
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "rateLimited", retryAfterMs: 2.4 * HOUR }))).toBe(false)
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "rateLimited" }))).toBe(false)
    expect(isWeeklyAnnouncementLimit(new ConvexError({ code: "notFound", retryAfterMs: 84 * HOUR }))).toBe(false)
    expect(isWeeklyAnnouncementLimit(new Error("réseau"))).toBe(false)
    expect(isWeeklyAnnouncementLimit(null)).toBe(false)
  })
})
