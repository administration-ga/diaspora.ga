// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { LEGAL_TEXT_ROUTES, legalSectionHref } from "@/lib/legal-texts"

import { InformationReaderContext } from "./information-reader"
import { LegalTextLink } from "./legal-text-link"

/**
 * CH-832 lot 4 : un lien vers un texte du site ouvre, dans la coque, la page flottante
 * « Informations » sur ce texte ; hors de la coque, ou par un clic modifié, il reste un lien.
 */
afterEach(cleanup)

describe("LegalTextLink", () => {
  it("dans la coque, le clic simple ouvre la page flottante sur le texte et sa rubrique", () => {
    const open = vi.fn()
    render(
      <InformationReaderContext.Provider value={{ available: true, open }}>
        <LegalTextLink kind="community" section="harassment">Lire la règle</LegalTextLink>
      </InformationReaderContext.Provider>,
    )
    const link = screen.getByRole("link", { name: "Lire la règle" })
    expect(link.getAttribute("href")).toBe(legalSectionHref("community", "harassment"))
    expect(link.getAttribute("aria-haspopup")).toBe("dialog")
    fireEvent.click(link)
    expect(open).toHaveBeenCalledWith(link, { kind: "community", section: "harassment" })
  })

  it("un clic modifié suit le lien, sans ouvrir la page flottante", () => {
    const open = vi.fn()
    render(
      <InformationReaderContext.Provider value={{ available: true, open }}>
        <LegalTextLink kind="contact">Contact</LegalTextLink>
      </InformationReaderContext.Provider>,
    )
    fireEvent.click(screen.getByRole("link", { name: "Contact" }), { metaKey: true })
    expect(open).not.toHaveBeenCalled()
  })

  it("hors de la coque, c'est un lien vers la page du texte", () => {
    render(<LegalTextLink kind="contact">Contact</LegalTextLink>)
    const link = screen.getByRole("link", { name: "Contact" })
    expect(link.getAttribute("href")).toBe(LEGAL_TEXT_ROUTES.contact())
    expect(link.hasAttribute("aria-haspopup")).toBe(false)
  })
})
