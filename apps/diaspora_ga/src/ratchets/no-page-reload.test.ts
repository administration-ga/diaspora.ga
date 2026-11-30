import { describe, expect, it } from "vitest"

import { productSources } from "./sources"

/**
 * UX-09 : une erreur de lecture se relance sans recharger la page (`Retryable`). Une seule
 * exception, voulue : la page d'erreur quand une NOUVELLE version est en ligne, qui doit recharger
 * pour demander les fichiers de cette version (`app-error.tsx`, cas « stale »).
 */
const ALLOWED = new Set(["apps/diaspora_ga/src/components/app-error.tsx"])

describe("aucun rechargement complet de la page (UX-09)", () => {
  it("plus aucun window.location.reload dans les écrans", () => {
    const offenders = productSources([".ts", ".tsx"], ["apps/diaspora_ga/src", "apps/admin_diaspora_ga/src", "packages/diaspora-ga-features/src"])
      .filter((file) => !ALLOWED.has(file.path) && /\blocation\.reload\s*\(/.test(file.text))
      .map((file) => file.path)
    expect(offenders).toEqual([])
  })
})
