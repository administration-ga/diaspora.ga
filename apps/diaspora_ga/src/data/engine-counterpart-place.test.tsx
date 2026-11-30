// @vitest-environment jsdom
/**
 * IM-09 — l'adaptateur moteur du pays du correspondant : la facette PROJETÉE pour le lecteur
 * (`diaspora.profile.memberFacet`), dont seul le pays de résidence sort, relu par le domaine.
 * Pays masqué, personne inconnue, hors réseau ou bloquée (`null` du moteur), refus indistinct :
 * la même réponse, `null`. Hors session : le refus de la session, sans lecture.
 */
import type { EngineAuthClient } from "@antsia/api/auth-client"
import { cleanup, renderHook } from "@testing-library/react"
import type { ConvexReactClient } from "convex/react"
import { getFunctionName } from "convex/server"
import { ConvexError } from "convex/values"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { counterpartHandle, toCounterpartCountry } from "./engine-counterpart-place"
import { createEngineDataSource } from "./engine-source"

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isPending: false, isUnauthenticated: false },
  membership: null as unknown,
  facet: null as unknown,
  loaded: vi.fn(),
}))

vi.mock("@antsia/api/hooks", () => ({
  useStableConvexAuth: () => mocks.auth,
  useAuthenticatedConvexQuery: () => ({ data: undefined, isLoading: true, isError: false, isSuccess: false, isFetching: true, dataUpdatedAt: 0, error: null, refetch: vi.fn() }),
}))

vi.mock("convex/react", () => ({
  useQueries: (queries: Record<string, { query: Parameters<typeof getFunctionName>[0]; args?: unknown }>) => {
    const query = queries.value
    if (!query) return {}
    const name = getFunctionName(query.query)
    mocks.loaded(name, query.args)
    switch (name) {
      case "modules/networks/networks:getBySlug": return { value: { _id: "network-diaspora-ga" } }
      case "modules/diaspora/membership:myMembership": return { value: mocks.membership }
      case "modules/diaspora/profile:memberFacet": return { value: mocks.facet }
      default: throw new Error(`Lecture inattendue pour le pays du correspondant : ${name}`)
    }
  },
}))

type Facet = Parameters<typeof toCounterpartCountry>[0]

function capability() {
  const convex = { query: vi.fn(), mutation: vi.fn() }
  const data = createEngineDataSource({ convex: convex as unknown as ConvexReactClient, authClient: {} as EngineAuthClient })
  expect(data.counterpartPlace).toBeDefined()
  return data.counterpartPlace!
}

/** Les lectures de la facette faites par l'adaptateur. */
function facetReads() {
  return mocks.loaded.mock.calls.filter(([name]) => name === "modules/diaspora/profile:memberFacet").map(([, args]) => args)
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth = { isAuthenticated: true, isPending: false, isUnauthenticated: false }
  mocks.membership = { status: "declaree", capabilities: ["read_network"], facet: { countryOfResidence: "BE" } }
  mocks.facet = { facet: { countryOfResidence: "FR", helpAvailable: true }, fanCount: 3, preview: null }
})

afterEach(cleanup)

describe("IM-09 — pays du correspondant, adaptateur moteur", () => {
  it("le pays visible du lecteur, lu dans DIASPORA.GA par l'identifiant public sans `@`", () => {
    const place = capability()
    const { result } = renderHook(() => place.useCountryOf(" @ada.fixture "))
    expect(result.current).toEqual({ status: "ready", data: "FR" })
    expect(facetReads()).toContainEqual({ networkId: "network-diaspora-ga", handle: "ada.fixture" })
  })

  it("un pays masqué par son titulaire : `null`, et rien d'autre de la facette ne sort", () => {
    mocks.facet = { facet: { helpAvailable: true, city: "Lyon" }, fanCount: 3, preview: null }
    const place = capability()
    const { result } = renderHook(() => place.useCountryOf("ada.fixture"))
    expect(result.current).toEqual({ status: "ready", data: null })
  })

  it("inconnu, hors réseau ou bloqué (`null` du moteur) et refus indistinct : la même réponse", () => {
    mocks.facet = null
    const place = capability()
    expect(renderHook(() => place.useCountryOf("ada.fixture")).result.current).toEqual({ status: "ready", data: null })
    cleanup()
    mocks.facet = new ConvexError({ code: "notFound" })
    expect(renderHook(() => place.useCountryOf("ada.fixture")).result.current).toEqual({ status: "ready", data: null })
  })

  it("hors session : le refus de la session, sans lecture de la facette ; identifiant vide : rien à lire", () => {
    mocks.auth = { isAuthenticated: false, isPending: false, isUnauthenticated: true }
    const place = capability()
    expect(renderHook(() => place.useCountryOf("ada.fixture")).result.current).toEqual({ status: "error", code: "not_signed_in" })
    cleanup()
    mocks.auth = { isAuthenticated: true, isPending: false, isUnauthenticated: false }
    expect(renderHook(() => place.useCountryOf("  @ ")).result.current).toEqual({ status: "ready", data: null })
    expect(facetReads()).toEqual([])
  })

  it("le pays relu par le domaine : un code illisible ne s'affiche jamais", () => {
    expect(toCounterpartCountry({ facet: { countryOfResidence: "fr" }, preview: null } as unknown as Facet)).toBe("FR")
    expect(toCounterpartCountry({ facet: { countryOfResidence: "ZZ" }, preview: null } as unknown as Facet)).toBeNull()
    expect(toCounterpartCountry({ facet: {}, preview: null } as unknown as Facet)).toBeNull()
    expect(toCounterpartCountry(null)).toBeNull()
    expect(counterpartHandle(" @awa ")).toBe("awa")
  })
})
