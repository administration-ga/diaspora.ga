// @vitest-environment jsdom
import { getFixedT } from "@diaspora-ga/features/i18n"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { HELP_PROBLEM_VIEW, HELP_TOPICS, helpTopicAnchor, offeredHelpTopics } from "@/lib/help-topics"
import { routes } from "@/lib/routes"

import { HelpScreen } from "./help-screen"

/**
 * UX-04 — l'aide : chaque réponse renvoie à l'écran réel, un thème d'un module fermé n'apparaît pas,
 * « Signaler un problème technique » mène à la page Contact avec la version servie.
 */
const gate = vi.hoisted(() => ({ open: new Set<string>() }))
vi.mock("@diaspora-ga/features/data", async (original) => ({
  ...(await original<typeof import("@diaspora-ga/features/data")>()),
  useFeatureGate: () => ({ ready: true, isOpen: (feature: string) => gate.open.has(feature) }),
}))
// La coque publique a ses propres tests : ici, le contenu seul.
vi.mock("@/components/site-chrome", () => ({ PublicShell: (props: { children: ReactNode }) => <main>{props.children}</main> }))

afterEach(() => {
  cleanup()
  gate.open = new Set()
})

const normalized = (value: string) => value.replace(/\s+/g, " ")

function renderHelp(locale: "fr" | "en" = "fr") {
  return render(<I18nProvider locale={locale}><HelpScreen /></I18nProvider>)
}

describe("l'aide (UX-04)", () => {
  it("chaque question a sa réponse et son lien vers l'écran réel ; les thèmes des modules fermés n'apparaissent pas", () => {
    const t = getFixedT("fr")
    renderHelp()
    const offered = offeredHelpTopics(() => false)
    expect(offered.map((topic) => topic.id)).not.toContain("pages")
    expect(offered.map((topic) => topic.id)).not.toContain("services")
    expect(document.getElementById(helpTopicAnchor("pages"))).toBeNull()
    for (const topic of offered) {
      const section = within(document.getElementById(helpTopicAnchor(topic.id))!)
      for (const question of topic.questions) {
        const base = `help.topics.${topic.id}.questions.${question.id}`
        expect(section.getAllByRole("heading", { level: 3, hidden: true }).map((heading) => normalized(heading.textContent ?? ""))).toContain(normalized(t(`${base}.q`)))
        // Deux questions peuvent mener au même écran sous le même libellé : chaque lien de ce nom y mène.
        const links = section.getAllByRole("link", { name: normalized(t(`${base}.link`)), hidden: true })
        expect(links.map((link) => link.getAttribute("href"))).toContain(routes[question.route]())
      }
    }
  })

  it("un module ouvert montre son thème, et la question qui en dépend", () => {
    gate.open = new Set(["pages", "services"])
    renderHelp()
    expect(document.getElementById(helpTopicAnchor("pages"))).not.toBeNull()
    expect(document.getElementById(helpTopicAnchor("services"))).not.toBeNull()
    expect(offeredHelpTopics(() => false).find((topic) => topic.id === "messages")?.questions.map((question) => question.id)).not.toContain("mise_en_relation")
    expect(offeredHelpTopics(() => true).find((topic) => topic.id === "messages")?.questions.map((question) => question.id)).toContain("mise_en_relation")
  })

  it("« Signaler un problème technique » mène à la page Contact et dit la version servie, sans adresse écrite", () => {
    const t = getFixedT("fr")
    renderHelp()
    const problem = within(document.getElementById(helpTopicAnchor(HELP_PROBLEM_VIEW))!)
    expect(problem.getByRole("link", { name: t("help.problem.contact"), hidden: true }).getAttribute("href")).toBe(routes.contact())
    expect(problem.getByText(/^Version servie/)).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/@|https?:\/\//)
  })

  it("parle anglais avec les mêmes thèmes", () => {
    const t = getFixedT("en")
    renderHelp("en")
    expect(screen.getByRole("heading", { level: 1, name: t("help.title") })).toBeTruthy()
    expect(within(document.getElementById(helpTopicAnchor("entrer"))!).getByRole("heading", { level: 2, name: t("help.topics.entrer.title"), hidden: true })).toBeTruthy()
  })

  it("chaque route citée existe et ne prend aucun paramètre", () => {
    for (const topic of HELP_TOPICS) for (const question of topic.questions) expect(routes[question.route]()).toMatch(/^\//)
  })
})
