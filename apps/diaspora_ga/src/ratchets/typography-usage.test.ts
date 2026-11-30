import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * La typographie de la charte (docs/03 § 3), cas douteux tranchés le 30/11/2026 (ADR « cas douteux de la
 * charte ») : un seul titre display par écran, `h2` en Inter dans la couche de DIASPORA.GA et non dans la
 * base du moteur (D1) ; interligne 1,5, la vitrine comprise (D2) ; les codes en DM Mono 500, la plus forte
 * graisse que le moteur embarque, pour que le navigateur ne fabrique pas le gras (D4). Le lot de balayage
 * du 30/11 a résorbé la dette des écrans : la règle vaut désormais pour tout le produit.
 */
const styles = productSources([".css"], ["packages/diaspora-ga-features/src/styles"])
const sources = productSources([".ts", ".tsx"])
/** L'application, la console et le paquet de surfaces : tout ce qui s'affiche. */
const product = productSources([".ts", ".tsx"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])
const read = (path: string) => {
  const file = [...styles, ...sources].find((candidate) => candidate.path === path)
  if (!file) throw new Error(`source introuvable : ${path}`)
  return file.text
}

/** La classe `font-display` (pas la variable `--font-display`). */
const DISPLAY_CLASS = /(?<![-\w])font-display\b/g
/** Une graisse que DM Mono n'embarque pas (400 et 500 seulement) : le navigateur la fabriquerait. */
const HEAVY_WEIGHT = /\bfont-(semibold|bold|extrabold|black)\b/

/**
 * Les `font-display` qui restent hors d'un titre d'écran, chacun motivé : aucun n'est un titre de
 * section, de carte ou de feuille. `marker` est un extrait de la ligne qui porte la classe.
 */
const DISPLAY_OUTSIDE_PAGE_TITLES = [
  {
    path: "apps/diaspora_ga/src/screens/charte-screen.tsx",
    marker: 'sample: "charte.type.display.sample"',
    why: "la vitrine montre l'échantillon display de son échelle",
  },
  {
    path: "apps/diaspora_ga/src/screens/charte-screen.tsx",
    marker: '{t("charte.monumentCaption")}',
    why: "la vitrine reproduit le monument du hub à côté de son titre display (§ 5)",
  },
  {
    path: "apps/diaspora_ga/src/components/entry-door.tsx",
    marker: "font-display text-[38px] font-bold leading-none",
    why: "lien d'accueil de la porte d'entrée : il ne porte que le logo de la marque, aucun texte",
  },
  {
    path: "apps/admin_diaspora_ga/src/components/admin-shell.tsx",
    marker: "{networkDisplayName(props.admin.networkName)}",
    why: "nom du réseau à côté du symbole, dans l'en-tête de la console : la marque, pas un titre",
  },
  {
    path: "packages/diaspora-ga-features/src/components/post-media.tsx",
    marker: "bg-media-scrim font-display",
    why: "chiffre « +N » posé sur un média, caché aux lecteurs d'écran : ni titre ni texte lu",
  },
] as const

/** La balise ouvrante qui porte la classe trouvée à `index`, ou `null` si la classe n'est pas dans une balise. */
function openingTagAt(text: string, index: number): string | null {
  const before = text.slice(0, index)
  const opener = [...before.matchAll(/<([A-Za-z][\w.]*)/g)].pop()
  if (!opener) return null
  // La balise est refermée avant la classe (hors des flèches `=>`) : la classe n'est pas à elle.
  return before.slice(opener.index).replaceAll("=>", "").includes(">") ? null : (opener[1] ?? null)
}

/** La chaîne de classes (entre guillemets droits ou obliques) qui contient `index`. */
function classStringAt(text: string, index: number): string {
  const start = Math.max(text.lastIndexOf('"', index), text.lastIndexOf("`", index))
  if (start < 0) return ""
  const end = text.indexOf(text[start] ?? '"', index)
  return text.slice(start, end < 0 ? index : end + 1)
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

  it("seul le titre de l'écran (h1) demande `font-display` : aucun intertitre, titre de section, de carte ou de feuille, dans l'application, la console et le paquet de surfaces (D1)", () => {
    const offenders: string[] = []
    const used = new Set<string>()
    let pageTitles = 0
    for (const file of product) {
      const lines = file.text.split("\n")
      for (const match of file.text.matchAll(DISPLAY_CLASS)) {
        const lineNumber = file.text.slice(0, match.index).split("\n").length
        const line = lines[lineNumber - 1] ?? ""
        const tag = openingTagAt(file.text, match.index)
        if (tag === "h1") {
          pageTitles += 1
          continue
        }
        // Un titre dont le niveau suit le montage (`h1` quand la section est la page) : display au seul `h1`.
        if (/=== "h1" \? "[^"]*$/.test(file.text.slice(Math.max(0, match.index - 80), match.index))) {
          pageTitles += 1
          continue
        }
        const exception = DISPLAY_OUTSIDE_PAGE_TITLES.find((entry) => entry.path === file.path && line.includes(entry.marker))
        if (exception) {
          used.add(`${exception.path} ${exception.marker}`)
          continue
        }
        offenders.push(`${file.path}:${lineNumber} <${tag ?? "hors balise"}>`)
      }
    }
    expect(offenders).toEqual([])
    // Le cliquet ne passe pas à vide ; une exception qui ne sert plus se retire de la liste.
    expect(pageTitles).toBeGreaterThanOrEqual(50)
    expect(DISPLAY_OUTSIDE_PAGE_TITLES.filter((entry) => !used.has(`${entry.path} ${entry.marker}`)).map((entry) => entry.path)).toEqual([])
  })

  it("le titre du panneau d'une feuille est un intertitre : la primitive ne le met pas en display (D1)", () => {
    const sheet = read("packages/diaspora-ga-features/src/primitives/sheet.tsx")
    expect(sheet).toContain('className="text-xl font-bold leading-tight outline-none focus-visible:shadow-none"')
  })

  it("aucun interligne de 1,55 : le corps garde l'interligne 1,5 de la base, la vitrine comprise (D2)", () => {
    const offenders = [...styles, ...sources].filter((file) => /leading-\[1\.55\]|line-height:\s*1\.55/.test(file.text)).map((file) => file.path)
    expect(offenders).toEqual([])
    expect(read("apps/diaspora_ga/src/screens/charte-screen.tsx")).toContain('className: "max-w-prose text-[15px] leading-normal"')
  })

  it("aucun code en DM Mono ne demande un gras fabriqué : jamais `font-mono` avec `font-semibold` ou `font-bold`, dans l'application, la console et le paquet de surfaces (D4)", () => {
    expect(read("packages/diaspora-ga-features/src/styles/tailwind-theme.css")).toMatch(/:where\(\[data-charte="diaspora-ga"\], \[data-charte="diaspora-ga-gaboma"\]\) \.font-mono \{\s*font-weight: 500;/)
    const offenders = new Set<string>()
    let codes = 0
    for (const file of product) {
      const lines = file.text.split("\n")
      for (const match of file.text.matchAll(/(?<![-\w])font-mono\b/g)) {
        codes += 1
        const lineNumber = file.text.slice(0, match.index).split("\n").length
        // La ligne, et la chaîne de classes quand elle court sur plusieurs lignes.
        if (HEAVY_WEIGHT.test(lines[lineNumber - 1] ?? "") || HEAVY_WEIGHT.test(classStringAt(file.text, match.index))) {
          offenders.add(`${file.path}:${lineNumber}`)
        }
      }
    }
    expect([...offenders]).toEqual([])
    expect(codes).toBeGreaterThanOrEqual(30)
    // Les codes que la charte nomme : étiquette pays, tampon « Officiel », dates des cartes d'évènement, prix.
    expect(read("packages/diaspora-ga-features/src/components/trust-badge.tsx")).toContain('"bg-official text-official-foreground font-mono font-medium')
    expect(read("packages/diaspora-ga-features/src/components/cards/event-card.tsx")).toContain('"font-mono text-xl font-medium leading-none"')
    expect(read("packages/diaspora-ga-features/src/components/cards/community-cards.tsx")).toContain('"font-mono text-base font-medium"')
  })
})
