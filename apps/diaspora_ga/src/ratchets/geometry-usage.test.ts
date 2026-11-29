import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * Les angles de la charte en vigueur (encadré « Version 4 » de `docs/03`, décision du propriétaire du
 * 30/11/2026 : « 24 px, la charte », puis « Oui, toute la charte » ; lot N-08 de la vague 1). Le thème
 * déclare les jetons et le cliquet `engine-theme-contrast` les garde ; celui-ci garde leur USAGE : chaque
 * primitive lit l'utilitaire de son élément, et aucun contrôle de formulaire ne reprend un angle à la main.
 *
 * carte 24 (`rounded-card`) · champ 14 (`rounded-field`) · page 12 (`rounded-page`) · média 16
 * (`rounded-media`) · badge 6 (`rounded-badge`) · barre basse du téléphone 28 (`rounded-dock`).
 */
const sources = productSources([".ts", ".tsx"]).filter((file) => !/\.test\.tsx?$/.test(file.path))
const read = (path: string) => {
  const file = sources.find((candidate) => candidate.path === path)
  if (!file) throw new Error(`source introuvable : ${path}`)
  return file.text
}

describe("angles de la charte v4 — usage dans les primitives", () => {
  it("la carte lit l'angle des cartes (24)", () => {
    expect(read("packages/diaspora-ga-features/src/primitives/surface.tsx")).toContain('cn("rounded-card bg-card')
  })

  it("l'avatar d'une page lit l'angle des pages (12), celui d'une personne reste rond", () => {
    expect(read("packages/diaspora-ga-features/src/primitives/surface.tsx")).toContain('props.shape === "square" ? "rounded-page" : "rounded-full"')
  })

  it("les champs (Input et Textarea) lisent l'angle des champs (14)", () => {
    expect(read("packages/diaspora-ga-features/src/primitives/field.tsx")).toContain('"w-full rounded-field border border-input')
  })

  it("un média dans une carte lit l'angle des médias (16)", () => {
    const media = read("packages/diaspora-ga-features/src/components/post-media.tsx")
    expect(media).toContain('!props.bleed && "rounded-media"')
    expect(media).not.toContain('"rounded-md"')
  })

  it("les badges de confiance et l'encart étiqueté lisent l'angle des badges (6)", () => {
    const badges = read("packages/diaspora-ga-features/src/components/trust-badge.tsx")
    expect(badges.match(/rounded-badge/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(badges).not.toContain("rounded-[var(--radius-xs)]")
  })

  it("la barre basse du téléphone lit l'angle de la barre (28)", () => {
    const shell = read("apps/diaspora_ga/src/components/app-shell.tsx")
    expect(shell).toContain("z-40 rounded-dock bg-[var(--esp-mobilebar-bg)]")
    expect(shell).not.toContain("rounded-4xl")
  })

  // La case à cocher (4 px) et l'échantillon de la page charte gardent leur angle propre : hors du motif des champs.
  it("aucun contrôle de formulaire (sélecteur natif, champ à la main) ne reprend un angle à la main", () => {
    const offenders = sources.flatMap((file) =>
      [...file.text.matchAll(/rounded-(?:none|sm|md|lg|xl|2xl|3xl)\s+border\s+border-input\b/g)].map((match) => `${file.path} : ${match[0]}`),
    )
    expect(offenders).toEqual([])
  })
})
