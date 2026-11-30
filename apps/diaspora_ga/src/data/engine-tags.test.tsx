// @vitest-environment jsdom
import type { EngineAuthClient } from "@antsia/api/auth-client"
import { cleanup, renderHook } from "@testing-library/react"
import type { ConvexReactClient } from "convex/react"
import { getFunctionName } from "convex/server"
import { ConvexError } from "convex/values"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createEngineGroupSearch } from "./engine-group-search"
import { createEngineTags } from "./engine-tags"

/**
 * SD-12 et SD-11 côté moteur, sans moteur : la page d'un mot-dièse part à `discovery.tagFeed`
 * (mot ramené à sa clé, curseur), la suggestion à `discovery.tagSuggest` (huit au plus), la
 * recherche de groupes à `thematicGroups.discover` ; un mot hors de la forme d'un mot-dièse, des
 * mots trop courts ou un compte qui ne lit pas le réseau n'appellent rien ; un refus du moteur
 * se lit comme un code fermé. Aucun nombre ne sort de ces lectures.
 */
type Reference = Parameters<typeof getFunctionName>[0]

const mocks = vi.hoisted(() => ({
  auth: { isAuthenticated: true, isPending: false, isUnauthenticated: false },
  respond: (() => undefined) as (name: string, args: unknown) => unknown,
  read: vi.fn(),
}))
vi.mock("@antsia/api/hooks", () => ({ useStableConvexAuth: () => mocks.auth, useAuthenticatedConvexQuery: () => ({}) }))
vi.mock("convex/react", () => ({
  useQueries: (queries: Record<string, { query: Reference; args?: unknown }>) => {
    if (!queries.value) return {}
    const name = getFunctionName(queries.value.query)
    mocks.read(name, queries.value.args)
    return { value: mocks.respond(name, queries.value.args) }
  },
}))

const FEED = "modules/discovery/discovery:tagFeed"
const SUGGEST = "modules/discovery/discovery:tagSuggest"
const GROUPS = "modules/thematicGroups/thematicGroups:discover"
const NETWORK = { _id: "network-diaspora" }
const MEMBER = { status: "declaree", capabilities: ["read_network", "publish"] }

const item = (id: string) => ({
  _id: id,
  body: "Publication fictive #recette",
  audience: "public",
  visibility: "network",
  publishedAt: 1,
  editedAt: null,
  isMine: false,
  author: { personId: "p2", handle: "ada", displayName: "Ada EXEMPLE", badges: [] },
  reactions: { counts: { like: 0, bravo: 0, soutien: 0, instructif: 0 }, total: 0, mine: null },
  commentCount: 0,
  shareCount: 0,
  media: [],
  share: null,
  page: null,
  reach: "diaspora",
  country: null,
  reason: "public",
  tags: ["recette"],
  viewer: { bookmarked: false, notifying: false },
})

const card = { groupId: "g-1", name: "Cuisine du pays", description: null, country: "FR", associationPage: null, memberCount: 12, state: "open", rulesVersion: 1, myRole: null, invited: false, createdAt: 1 }

function respondWith(overrides: Record<string, unknown> = {}) {
  mocks.respond = (name) => {
    if (name in overrides) return overrides[name]
    if (name === "modules/networks/networks:getBySlug") return NETWORK
    if (name === "modules/diaspora/membership:myMembership") return MEMBER
    if (name === FEED) return { page: [item("post-1")], isDone: false, continueCursor: "suite" }
    if (name === SUGGEST) return [{ tag: "recette" }, { tag: "recettes" }]
    if (name === GROUPS) return [card]
    throw new Error(`Unexpected read: ${name}`)
  }
}

const DEPS = { convex: {} as ConvexReactClient, authClient: {} as EngineAuthClient }

beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth = { isAuthenticated: true, isPending: false, isUnauthenticated: false }
  respondWith()
})
afterEach(cleanup)

describe("mots-dièse — discovery:tagFeed et discovery:tagSuggest", () => {
  it("la page d'un mot part avec sa clé et son curseur, bornée par le réseau", () => {
    const tags = createEngineTags(DEPS)
    const { result } = renderHook(() => tags.useTagFeed({ tag: "#Recette", cursor: null }))
    expect(mocks.read).toHaveBeenCalledWith(FEED, { networkId: NETWORK._id, tag: "recette", paginationOpts: { cursor: null, numItems: 20 } })
    expect(result.current).toMatchObject({ status: "ready", data: { isDone: false, continueCursor: "suite" } })
    expect(result.current.status === "ready" ? result.current.data.items.map((post) => post.id) : []).toEqual(["post-1"])
  })

  it("un mot qui n'en est pas un rend une page vide et close, sans appel", () => {
    const tags = createEngineTags(DEPS)
    expect(renderHook(() => tags.useTagFeed({ tag: "deux mots", cursor: null })).result.current).toEqual({ status: "ready", data: { items: [], continueCursor: null, isDone: true } })
    expect(mocks.read).not.toHaveBeenCalledWith(FEED, expect.anything())
  })

  it("la suggestion part dès deux lettres, huit au plus ; en deçà, rien sans appel", () => {
    const tags = createEngineTags(DEPS)
    expect(renderHook(() => tags.useTagSuggest({ prefix: "#Rec" })).result.current).toEqual({ status: "ready", data: [{ tag: "recette" }, { tag: "recettes" }] })
    expect(mocks.read).toHaveBeenCalledWith(SUGGEST, { networkId: NETWORK._id, prefix: "rec", limit: 8 })
    mocks.read.mockClear()
    expect(renderHook(() => tags.useTagSuggest({ prefix: "r" })).result.current).toEqual({ status: "ready", data: [] })
    expect(renderHook(() => tags.useTagSuggest({ prefix: "deux mots" })).result.current).toEqual({ status: "ready", data: [] })
    expect(mocks.read).not.toHaveBeenCalledWith(SUGGEST, expect.anything())
  })

  it("hors adhésion : le refus standard, sans appel ; un refus du moteur se lit comme un code fermé", () => {
    respondWith({ "modules/diaspora/membership:myMembership": null })
    const tags = createEngineTags(DEPS)
    expect(renderHook(() => tags.useTagFeed({ tag: "recette", cursor: null })).result.current).toEqual({ status: "error", code: "not_member" })
    expect(mocks.read).not.toHaveBeenCalledWith(FEED, expect.anything())
    respondWith({ [SUGGEST]: new ConvexError({ code: "rateLimited", retryAfterMs: 1000 }) })
    expect(renderHook(() => tags.useTagSuggest({ prefix: "recette" })).result.current).toEqual({ status: "error", code: "rate_limited" })
  })
})

describe("groupes — thematicGroups:discover", () => {
  it("les mots partent au moteur ; l'écran ne garde que le nom, la description et le pays", () => {
    const groups = createEngineGroupSearch(DEPS)
    const { result } = renderHook(() => groups.useGroupSearch({ query: "  cuisine   pays " }))
    expect(mocks.read).toHaveBeenCalledWith(GROUPS, { networkId: NETWORK._id, query: "cuisine pays" })
    expect(result.current).toEqual({ status: "ready", data: [{ id: "g-1", name: "Cuisine du pays", description: null, country: "FR" }] })
  })

  it("des mots trop courts ne cherchent rien, sans appel", () => {
    const groups = createEngineGroupSearch(DEPS)
    expect(renderHook(() => groups.useGroupSearch({ query: " c " })).result.current).toEqual({ status: "ready", data: [] })
    expect(mocks.read).not.toHaveBeenCalledWith(GROUPS, expect.anything())
  })
})
