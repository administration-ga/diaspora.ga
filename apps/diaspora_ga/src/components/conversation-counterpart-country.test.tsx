// @vitest-environment jsdom
/**
 * IM-09 — l'emplacement d'en-tête d'une conversation à deux, rempli par DIASPORA.GA : l'étiquette
 * du pays du correspondant quand le lecteur a le droit de la voir ; rien quand le pays est masqué,
 * quand la personne ne se lit pas (inconnue, hors réseau, bloquée : la même réponse), pendant le
 * chargement, en panne, ou sans fournisseur qui serve la capacité (démonstration).
 */
import type { Id } from "@convex/_generated/dataModel"
import type { CountryCode } from "@diaspora-ga/domain"
import { DataSourceProvider, type CounterpartPlaceCapability, type DiasporaGaDataSource, type Loadable } from "@diaspora-ga/features/data"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ConversationCounterpartCountry } from "./conversation-counterpart-country"

const NETWORK = "network-diaspora-ga" as Id<"networks">

function mount(answer: Loadable<CountryCode | null> | null) {
  const useCountryOf = vi.fn((_handle: string) => answer ?? { status: "loading" as const })
  const capability: CounterpartPlaceCapability = { useCountryOf }
  const source = { kind: "engine", ...(answer === null ? {} : { counterpartPlace: capability }) } as unknown as DiasporaGaDataSource
  const view = render(
    <I18nProvider locale="fr">
      <DataSourceProvider source={source}>
        <ConversationCounterpartCountry networkId={NETWORK} handle="ada.fixture" />
      </DataSourceProvider>
    </I18nProvider>,
  )
  return { ...view, useCountryOf }
}

afterEach(cleanup)

describe("IM-09 — le pays du correspondant dans l'en-tête", () => {
  it("un pays visible du lecteur : l'étiquette pays de la charte, nommée en entier", () => {
    const { container, useCountryOf } = mount({ status: "ready", data: "FR" })
    expect(useCountryOf).toHaveBeenCalledWith("ada.fixture")
    const tag = container.querySelector("[data-slot='country-tag']")
    expect(tag).not.toBeNull()
    expect(tag?.textContent).toContain("France")
    expect(screen.getByText("FR")).toHaveAttribute("aria-hidden")
  })

  it("un pays masqué, ou une personne qui ne se lit pas : rien, sans place réservée", () => {
    const { container } = mount({ status: "ready", data: null })
    expect(container.innerHTML).toBe("")
  })

  it("en chargement ou en panne : rien, l'en-tête reste entier", () => {
    expect(mount({ status: "loading" }).container.innerHTML).toBe("")
    cleanup()
    expect(mount({ status: "error", code: "network_unavailable" }).container.innerHTML).toBe("")
  })

  it("sans fournisseur qui serve la capacité (démonstration) : rien, et aucune lecture", () => {
    const { container, useCountryOf } = mount(null)
    expect(container.innerHTML).toBe("")
    expect(useCountryOf).not.toHaveBeenCalled()
  })
})
