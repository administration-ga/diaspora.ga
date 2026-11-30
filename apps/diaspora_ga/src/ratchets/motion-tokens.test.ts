import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * C-02 (vague 1) : le mouvement lit les jetons de la charte (§9), jamais une durée écrite en dur.
 * Entrées et micro-interactions 160 ms (`duration-fast`), feuilles et curseur des volets 220 ms
 * (`duration-base`), cascade de 30 ms dans le hub (`stagger-rise`) ; le mouvement réduit ramène les
 * trois jetons à zéro. Seuls les fichiers de jetons écrivent des millisecondes.
 */
const ROOTS = ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"] as const
const TOKEN_FILES = new Set(["packages/diaspora-ga-features/src/styles/extras.css"])

// Une durée ou un délai écrits à la main : utilitaire numérique ou arbitraire, ou milliseconde en CSS.
const HARD_CODED = /\b(?:duration|delay)-(?:\d+|\[[^\]]+\])|(?:transition|animation)(?:-duration|-delay)?\s*:[^;]*\b\d+(?:\.\d+)?m?s\b/

describe("mouvement par jetons (C-02)", () => {
  it("aucune durée ni aucun délai écrits en dur hors des fichiers de jetons", () => {
    const offenders = productSources([".ts", ".tsx", ".css"], ROOTS)
      .filter((file) => !TOKEN_FILES.has(file.path))
      .flatMap((file) =>
        file.text
          .split("\n")
          .map((line, index) => ({ line, at: `${file.path}:${index + 1}` }))
          // La règle du mouvement réduit du moteur (0,01 ms) n'est pas une durée de la charte.
          .filter(({ line }) => HARD_CODED.test(line) && !line.includes("0.01ms")),
      )
      .map(({ at }) => at)
    expect(offenders).toEqual([])
  })

  it("les jetons existent, et le mouvement réduit les ramène à zéro", () => {
    const tokens = productSources([".css"], ["packages/diaspora-ga-features/src/styles"])
    const extras = tokens.find((file) => file.path.endsWith("extras.css"))?.text ?? ""
    expect(extras).toContain("--dg-duration-fast: 160ms;")
    expect(extras).toContain("--dg-duration-base: 220ms;")
    expect(extras).toContain("--dg-stagger-step: 30ms;")
    const reduced = extras.slice(extras.indexOf("@media (prefers-reduced-motion: reduce)"))
    for (const token of ["--dg-duration-fast: 0ms;", "--dg-duration-base: 0ms;", "--dg-stagger-step: 0ms;"]) expect(reduced).toContain(token)
    const theme = tokens.find((file) => file.path.endsWith("tailwind-theme.css"))?.text ?? ""
    for (const utility of ["@utility duration-fast", "@utility duration-base", "@utility stagger-rise", "@utility animate-sheet"]) expect(theme).toContain(utility)
  })

  it("le curseur des volets glisse en 220 ms, les contrôles en 160 ms, le hub entre en cascade", () => {
    const sources = productSources([".tsx"])
    const read = (suffix: string) => sources.find((file) => file.path.endsWith(suffix))?.text ?? ""
    expect(read("primitives/folder-tabs.tsx")).toContain("duration-base ease-charte")
    expect(read("primitives/button.tsx")).toContain("duration-fast ease-charte")
    // Le panneau d'une feuille entre en 220 ms, comme son voile (cas D11 de la réécriture de docs/03).
    expect(read("primitives/sheet.tsx")).toContain("data-[state=open]:animate-sheet")
    expect(read("primitives/sheet.tsx")).toContain("data-[state=open]:animate-fade")
    expect(read("screens/hub-screen.tsx").match(/stagger-rise/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
  })

  it("aucune animation sur une action au clavier (D6) : l'anneau de focus apparaît d'un coup, aucune transition ne porte l'ombre", () => {
    // L'anneau de focus est une ombre (`--shadow-focus`) : la faire transiter animerait chaque Tab.
    const ANIMATED_SHADOW = /\btransition-(?:all|shadow)\b|\btransition-\[[^\]]*box-shadow|transition(?:-property)?\s*:[^;]*\b(?:all|box-shadow)\b/
    const offenders = productSources([".ts", ".tsx", ".css"], ROOTS)
      .flatMap((file) =>
        file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` })).filter(({ line }) => ANIMATED_SHADOW.test(line)),
      )
      .map(({ at }) => at)
    expect(offenders).toEqual([])
  })
})
