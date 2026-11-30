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
 *
 * Cas douteux tranchés le 30/11 (ADR « cas douteux de la charte ») : ce qui flotte ou se choisit en tuile
 * à 18 px (`rounded-float`, D8 ; le lot de balayage y ajoute le menu du compte, la carte de l'avatar du
 * rail et la bulle d'information de Créer, et liste la dette des autres surfaces flottantes) ; ni ombre de Créer ni ombre de curseur (D9, D10) ; une étiquette de 11 px
 * cliquable à l'angle des badges (D13) ; contrôle segmenté, bouton d'icône et bouton dans un champ en
 * pilule ou en rond (D14) ; Créer du rail et interrupteur à l'aplat d'identité (remarque 4).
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
    expect(shell).toContain('"inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-fab bg-primary-fill')
  })

  it("Créer du rail et l'interrupteur allumé prennent l'aplat d'identité, pas l'encre (remarque 4 du 30/11)", () => {
    const shell = read("apps/diaspora_ga/src/components/app-shell.tsx")
    expect(shell).toContain("rounded-fab bg-primary-fill px-3 font-semibold text-primary-on hover:bg-primary-fill-hover")
    expect(shell).not.toMatch(/rounded-fab bg-primary\s/)
    const toggle = read("packages/diaspora-ga-features/src/primitives/switch.tsx")
    expect(toggle).toContain("data-[state=checked]:border-primary-fill data-[state=checked]:bg-primary-fill")
    expect(toggle).not.toMatch(/data-\[state=checked\]:bg-primary(?!-)/)
  })

  it("ce qui flotte ou se choisit en tuile lit l'angle de Créer, 18 px (D8) : carte flottante, menu Créer, option en tuile", () => {
    expect(read("packages/diaspora-ga-features/src/primitives/floating-notice.tsx")).toContain('"relative flex w-full items-start gap-3 rounded-float bg-popover')
    expect(read("packages/diaspora-ga-features/src/primitives/radio-group.tsx")).toContain('"group flex min-h-11 w-full items-center gap-3 rounded-float bg-muted')
    const shell = read("apps/diaspora_ga/src/components/app-shell.tsx")
    const createMenu = shell.slice(shell.indexOf("function CreateMenu("), shell.indexOf("\n}\n", shell.indexOf("function CreateMenu(")))
    expect(createMenu).toContain('className="z-60 w-52 rounded-float bg-popover')
    expect(createMenu).not.toContain("rounded-xl")
  })

  it("le menu du compte, la carte de l'avatar du rail qui l'ouvre et la bulle d'information de Créer lisent aussi 18 px (D8, balayage du 30/11)", () => {
    const shell = read("apps/diaspora_ga/src/components/app-shell.tsx")
    const body = (name: string) => {
      const start = shell.indexOf(`function ${name}(`)
      expect(start, name).toBeGreaterThanOrEqual(0)
      return shell.slice(start, shell.indexOf("\n}\n", start))
    }
    const account = body("AccountMenu")
    expect(account).toContain("shrink-0 flex-col gap-2 rounded-float bg-background p-3")
    expect(account).toContain("overscroll-contain rounded-float bg-popover p-1.5")
    expect(account).not.toContain("rounded-xl")
    const publish = body("PublishAction")
    expect(publish).toContain("rounded-float bg-popover p-4")
    expect(publish).not.toContain("rounded-xl")
  })

  it("toute surface qui flotte sur la surface des menus (`bg-popover` et `shadow-float`) lit 18 px ; la dette connue est listée et ne fait que décroître (D8)", () => {
    // Hors du périmètre du lot de balayage du 30/11 (menu du compte, bulle, carte de l'avatar) : à trancher
    // ou à reprendre dans un lot suivant. Une entrée corrigée se retire de la liste, sinon le cliquet échoue.
    const debt = [
      "apps/admin_diaspora_ga/src/components/providers.tsx", // avis passagers (sonner) de la console
      "apps/diaspora_ga/src/components/providers.tsx", // avis passagers (sonner) de l'application
      "apps/diaspora_ga/src/components/object-menu.tsx", // menu « … » d'un objet
      "packages/diaspora-ga-features/src/components/cards/post-card.tsx", // barre des réactions
      "packages/diaspora-ga-features/src/components/post-menu.tsx", // menu « … » d'une publication
    ]
    const floating = productSources([".ts", ".tsx"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])
      .flatMap((file) => file.text.split("\n").map((line, index) => ({ line, path: file.path, at: `${file.path}:${index + 1}` })))
      .filter(({ line }) => /\bbg-popover\b/.test(line) && /\bshadow-float\b/.test(line))
    expect(floating.filter(({ line }) => /\brounded-float\b/.test(line)).length).toBeGreaterThanOrEqual(4)
    const offenders = floating.filter(({ line }) => !/\brounded-float\b/.test(line))
    expect(offenders.filter(({ path }) => !debt.includes(path)).map(({ at }) => at)).toEqual([])
    expect(debt.filter((path) => !offenders.some((offender) => offender.path === path))).toEqual([])
  })

  it("seul ce qui flotte porte une ombre : ni `shadow-fab` (Créer ne flotte plus, D9) ni `shadow-thumb` (curseur, D10)", () => {
    const offenders = productSources([".ts", ".tsx", ".css"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])
      .filter((file) => /\bshadow-(fab|thumb)\b|--dg-shadow-thumb/.test(file.text))
      .map((file) => file.path)
    expect(offenders).toEqual([])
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

  it("une étiquette de 11 px, cliquable ou non, garde l'angle des badges (6) : aucune en pilule (D13) ; les compteurs ronds n'en sont pas", () => {
    const offenders = sources.flatMap((file) =>
      file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` }))
        // Un compteur (« 3 », « 99+ ») est une pastille ronde à largeur minimale ou à chiffres tabulaires.
        .filter(({ line }) => line.includes("text-[11px]") && /\brounded-(full|pill|\[var\(--esp-r-chrome\)\])/.test(line) && !/\b(min-w-\d+|tabular-nums)\b/.test(line)),
    ).map(({ at }) => at)
    expect(offenders).toEqual([])
    expect(read("packages/diaspora-ga-features/src/components/demo-banner.tsx")).toContain('"inline-flex h-7 shrink-0 items-center gap-1 rounded-badge bg-demo')
  })

  it("un contrôle segmenté a sa piste et ses segments en pilule (D14)", () => {
    const pill = /\brounded-(pill|\[var\(--esp-r-chrome\)\])/
    // La piste : le creux des puces avec sa marge intérieure ; le segment : le voisin du curseur `bg-thumb`.
    const tracks = sources.flatMap((file) => file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` })))
      .filter(({ line }) => line.includes("bg-[var(--esp-neutral-chip)] p-1"))
    const segments = sources.filter((file) => file.text.includes("bg-thumb"))
      .flatMap((file) => file.text.split("\n").map((line, index) => ({ line, at: `${file.path}:${index + 1}` })))
      .filter(({ line }) => /\bmin-h-10\b/.test(line) && line.includes("focus-visible:shadow-focus"))
    expect(tracks.length).toBeGreaterThanOrEqual(3)
    expect(segments.length).toBeGreaterThanOrEqual(3)
    expect([...tracks, ...segments].filter(({ line }) => !pill.test(line)).map(({ at }) => at)).toEqual([])
  })

  it("un bouton d'icône fait à la main est rond (D14) ; le symbole de la marque, lien d'accueil, n'en est pas un", () => {
    const tags = /<(button|a|Link|NextLink|DropdownMenu\.Trigger)\b/g
    const offenders: string[] = []
    for (const file of productSources([".tsx"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])) {
      for (const match of file.text.matchAll(tags)) {
        const classAt = file.text.indexOf("className", match.index)
        const nextTag = file.text.indexOf("<", match.index + 1)
        if (classAt < 0 || (nextTag >= 0 && nextTag < classAt)) continue
        const end = file.text.indexOf(">", classAt) + 1
        const opening = file.text.slice(match.index, end)
        if (!/\bsize-(7|8|9|10|11|12)\b/.test(opening) || !/\b(place-items-center|justify-center)\b/.test(opening)) continue
        if (/\brounded-(full|pill|fab|\[var\(--esp-r-chrome\)\])/.test(opening)) continue
        if (/^\s*<(BrandLogo|Wordmark)\b/.test(file.text.slice(end, end + 200))) continue
        offenders.push(`${file.path}:${file.text.slice(0, match.index).split("\n").length}`)
      }
    }
    expect(offenders).toEqual([])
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
