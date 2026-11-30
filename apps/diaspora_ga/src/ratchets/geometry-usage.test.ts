import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * Les angles de la charte en vigueur (encadré « Version 4 » de `docs/03`, décision du propriétaire du
 * 30/11/2026 : « 24 px, la charte », puis « Oui, toute la charte » ; lot N-08 de la vague 1). Le thème
 * déclare les jetons et le cliquet `engine-theme-contrast` les garde ; celui-ci garde leur USAGE : chaque
 * primitive lit l'utilitaire de son élément, et aucun contrôle de formulaire ne reprend un angle à la main.
 *
 * carte 24 (`rounded-card`) · champ 14 (`rounded-field`) · page 12 (`rounded-page`) · média 16
 * (`rounded-media`) · badge 6 (`rounded-badge`) · barre basse du téléphone 28 (`rounded-dock`) ·
 * puce 10 (`rounded-chip`) et Créer 18 (`rounded-fab`), décidés le 30/11 (« comme la charte ») ; petites
 * étiquettes de 11 px des cartes à l'angle des badges, décidé le 30/11 (« Badge, 6 px »).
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

  it("le bouton « Créer » lit l'angle de Créer (18), dans ses deux poses : le « + » du téléphone et le bouton du rail", () => {
    const shell = read("apps/diaspora_ga/src/components/app-shell.tsx")
    expect(shell).toContain('"grid size-11 shrink-0 place-items-center rounded-fab bg-primary-soft')
    expect(shell).toContain('"inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-fab bg-primary')
  })

  it("les puces lisent l'angle des puces (10) : aucune puce sur fond de puce ne reprend 4 px, les constantes « chip » lisent rounded-chip", () => {
    const offenders = sources.filter((file) => file.text.includes("rounded-[var(--radius-xs)] bg-[var(--esp-neutral-chip)]") && !file.path.endsWith("charte-screen.tsx")).map((file) => file.path)
    expect(offenders).toEqual([])
    // Les étiquettes de 11 px des cartes de communauté sont des badges (6), décision du 30/11 : hors de cette liste.
    for (const path of ["apps/diaspora_ga/src/components/job-parts.tsx", "apps/diaspora_ga/src/components/arrival-kit-parts.tsx", "apps/diaspora_ga/src/components/mutual-aid-parts.tsx"]) {
      expect(read(path), path).toMatch(/const chip(Class)? = "[^"]*\brounded-chip\b/)
    }
  })

  it("les petites étiquettes de 11 px des cartes lisent l'angle des badges (6), décision du propriétaire du 30/11 (« Badge, 6 px »)", () => {
    const offenders = sources.flatMap((file) =>
      file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` }))
        .filter(({ line }) => line.includes("text-[11px]") && (line.includes("rounded-[var(--radius-xs)]") || /\brounded-chip\b/.test(line))),
    ).map(({ at }) => at)
    expect(offenders).toEqual([])
    expect(read("packages/diaspora-ga-features/src/components/cards/community-cards.tsx")).toMatch(/const chip = "rounded-badge\b/)
    const event = read("packages/diaspora-ga-features/src/components/cards/event-card.tsx")
    expect(event.match(/rounded-badge/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
  })

  it("un bouton à libellé fait à la main a la forme des boutons de la charte : la pilule (décision du 30/11, « Boutons faits à la main : comme la charte aussi »)", () => {
    // Un bouton fait à la main : une balise de bouton ou de lien, en ligne, avec sa marge et son fond au survol.
    // Les lignes de menu et de sommaire (`flex`, pleine largeur) et les cartes cliquables n'en sont pas.
    const tags = /<(button|a|Link|NextLink|DropdownMenu\.Trigger)\b/g
    const offenders: string[] = []
    for (const file of productSources([".tsx"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])) {
      for (const match of file.text.matchAll(tags)) {
        const opening = file.text.slice(match.index, file.text.indexOf(">", file.text.indexOf("className", match.index) + 1) + 1 || undefined).slice(0, 1500)
        if (!/\binline-flex\b/.test(opening) || !/\bpx-[\d.]+\b/.test(opening) || !/\bhover:bg-/.test(opening)) continue
        if (/\b(w-full|flex-col)\b/.test(opening)) continue
        if (/\brounded-(pill|full|fab)\b/.test(opening)) continue
        offenders.push(`${file.path}:${file.text.slice(0, match.index).split("\n").length}`)
      }
    }
    expect(offenders).toEqual([])
  })

  // La case à cocher (4 px) et l'échantillon de la page charte gardent leur angle propre : hors du motif des champs.
  it("aucun contrôle de formulaire (sélecteur natif, champ à la main) ne reprend un angle à la main", () => {
    const offenders = sources.flatMap((file) =>
      [...file.text.matchAll(/rounded-(?:none|sm|md|lg|xl|2xl|3xl)\s+border\s+border-input\b/g)].map((match) => `${file.path} : ${match[0]}`),
    )
    expect(offenders).toEqual([])
  })
})
