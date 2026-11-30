import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * La typographie de la charte (docs/03 § 3), cas douteux tranchés le 30/11/2026 (ADR « cas douteux de la
 * charte ») : un seul titre display par écran, `h2` en Inter dans la couche de DIASPORA.GA et non dans la
 * base du moteur (D1) ; interligne 1,5, la vitrine comprise (D2) ; les codes en DM Mono 500, la plus forte
 * graisse que le moteur embarque, pour que le navigateur ne fabrique pas le gras (D4).
 */
const styles = productSources([".css"], ["packages/diaspora-ga-features/src/styles"])
const sources = productSources([".ts", ".tsx"])
const read = (path: string) => {
  const file = [...styles, ...sources].find((candidate) => candidate.path === path)
  if (!file) throw new Error(`source introuvable : ${path}`)
  return file.text
}

describe("typographie de la charte — usage", () => {
  it("les intertitres h2 à h6 sont en Inter 700 dans la couche de DIASPORA.GA, bornés au nœud de la charte (D1)", () => {
    const layer = read("packages/diaspora-ga-features/src/styles/tailwind-theme.css")
    const rule = /:is\(\[data-charte="diaspora-ga"\], \[data-charte="diaspora-ga-gaboma"\]\) :is\(h2, h3, h4, h5, h6\) \{\s*font-family: var\(--font-sans\);\s*font-weight: 700;/
    expect(layer).toMatch(rule)
  })

  it("la vitrine n'a qu'un titre display : son h1 ; ses intertitres n'en demandent pas (D1)", () => {
    const vitrine = read("apps/diaspora_ga/src/screens/charte-screen.tsx")
    const headings = [...vitrine.matchAll(/<h([1-6])\b[^>]*className="([^"]*)"/g)]
    expect(headings.filter(([, level, classes]) => level !== "1" && /\bfont-display\b/.test(classes ?? ""))).toEqual([])
    expect(headings.some(([, level, classes]) => level === "1" && /\bfont-display\b/.test(classes ?? ""))).toBe(true)
  })

  it("aucun interligne de 1,55 : le corps garde l'interligne 1,5 de la base, la vitrine comprise (D2)", () => {
    const offenders = [...styles, ...sources].filter((file) => /leading-\[1\.55\]|line-height:\s*1\.55/.test(file.text)).map((file) => file.path)
    expect(offenders).toEqual([])
    expect(read("apps/diaspora_ga/src/screens/charte-screen.tsx")).toContain('className: "max-w-prose text-[15px] leading-normal"')
  })

  it("les codes de l'étiquette pays, du monument, du tampon « Officiel », du choix du pays, des compteurs et de la vitrine sont en DM Mono 500 (D4)", () => {
    const files = [
      "packages/diaspora-ga-features/src/components/country-tag.tsx",
      "packages/diaspora-ga-features/src/components/trust-badge.tsx",
      "packages/diaspora-ga-features/src/components/country-switch.tsx",
      "packages/diaspora-ga-features/src/components/stat-counter.tsx",
      "apps/diaspora_ga/src/screens/charte-screen.tsx",
    ]
    const offenders = files.flatMap((path) =>
      read(path).split("\n").map((line, index) => ({ line, at: `${path}:${index + 1}` }))
        .filter(({ line }) => /\bfont-mono\b/.test(line) && /\bfont-(semibold|bold|extrabold|black)\b/.test(line)),
    ).map(({ at }) => at)
    expect(offenders).toEqual([])
    expect(read("packages/diaspora-ga-features/src/components/trust-badge.tsx")).toContain('"bg-official text-official-foreground font-mono font-medium')
  })
})
