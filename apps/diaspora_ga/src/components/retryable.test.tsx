// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { useEffect } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Retryable } from "./retryable"

afterEach(cleanup)

/** UX-09 : « Réessayer » remonte la partie qui lit, sans toucher le reste de la page. */
describe("Retryable", () => {
  it("remonte seulement la partie qui lit ; ce qui l'entoure reste en place", () => {
    const mounted = vi.fn()
    function Reader(props: { readonly retry: () => void }) {
      useEffect(() => mounted(), [])
      return <button type="button" onClick={props.retry}>Réessayer</button>
    }
    render(
      <div>
        <input aria-label="saisie" defaultValue="gardé" />
        <Retryable>{(retry) => <Reader retry={retry} />}</Retryable>
      </div>,
    )
    expect(mounted).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }))
    expect(mounted).toHaveBeenCalledTimes(2)
    expect((screen.getByLabelText("saisie") as HTMLInputElement).value).toBe("gardé")
  })
})
