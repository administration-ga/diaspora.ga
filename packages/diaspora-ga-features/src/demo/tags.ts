/**
 * Démonstration des mots-dièse (SD-12). PROPRIÉTAIRE : SD-12.
 *
 * Les publications FICTIVES du jeu de démonstration, dans ce seul navigateur, lues comme l'index
 * des mots-dièse du moteur (`postTags`) : seules les publications d'audience publique y entrent ;
 * leurs mots sont ceux qu'en extrait le moteur (`extractHashtags`).
 *  · La page d'un mot (`tagFeed`) : chaque publication passe la garde du fil (`canRead`),
 *    puis le masquage, la sourdine et le blocage (c'est un fil) ; des plus récentes aux plus
 *    anciennes, par fenêtres sur un curseur (une position dans la liste).
 *  · La suggestion (`tagSuggest`) : les mots qui commencent par le début saisi, dans
 *    l'ordre de l'index, huit au plus ; un mot n'est suggéré que si sa publication la plus
 *    récente est lisible pour ce lecteur (garde et blocage). Aucun nombre.
 */
import { extractHashtags, hashtagPrefixBounds } from "@antsia/social-domain/richText"
import { useMemo, useSyncExternalStore } from "react"

import {
  EMPTY_TAG_FEED,
  NO_TAG_SUGGESTIONS,
  TAG_FEED_PAGE_SIZE,
  TAG_SUGGEST_MAX,
  tagOf,
  tagPrefixOf,
  type TagCapability,
  type TagFeedPage,
  type TagFeedQuery,
  type TagHitView,
  type TagSuggestQuery,
} from "../data/tag-port"
import { demoNetworkReader } from "./post-search"
import { blockedBetween, canRead, postView, setAside } from "./selectors"
import type { DemoPost, DemoState } from "./state"
import type { DemoStore } from "./store"

const LOADING = { status: "loading" } as const

/** L'index fictif : les publications publiques, chacune avec ses mots. */
function indexedPosts(state: DemoState): { post: DemoPost; tags: string[] }[] {
  return state.posts.filter((post) => post.audience === "public").map((post) => ({ post, tags: extractHashtags(post.body) }))
}

/** La position d'une fenêtre : un entier positif ou nul ; `null` pour un curseur étranger. */
function startOf(cursor: string | null): number | null {
  if (cursor === null) return 0
  const start = Number(cursor)
  return Number.isInteger(start) && start >= 0 ? start : null
}

/** Lisible par ce lecteur, hors de ce qu'il a écarté (masquage, sourdine, blocage). */
function servedInTagFeed(state: DemoState, post: DemoPost, viewerId: string, now: number): boolean {
  return canRead(state, post, viewerId, now) && !setAside(state, post, viewerId, true)
}

/** Une fenêtre de la page d'un mot ; un mot illisible ou un curseur étranger rendent une page vide et close. */
export function tagFeedView(state: DemoState, viewerId: string, rawTag: string, cursor: string | null, now: number, pageSize = TAG_FEED_PAGE_SIZE): TagFeedPage {
  const tag = tagOf(rawTag)
  const start = startOf(cursor)
  if (tag === null || start === null) return EMPTY_TAG_FEED
  const found = indexedPosts(state)
    .filter((row) => row.tags.includes(tag) && servedInTagFeed(state, row.post, viewerId, now))
    .map((row) => row.post)
    .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
  const end = start + Math.max(1, pageSize)
  const isDone = end >= found.length
  return { items: found.slice(start, end).map((post) => postView(state, post, viewerId, now)), continueCursor: isDone ? null : String(end), isDone }
}

/** Les mots suggérés pour un début saisi, dans l'ordre de l'index, huit au plus. */
export function tagSuggestView(state: DemoState, viewerId: string, rawPrefix: string, now: number): readonly TagHitView[] {
  const prefix = tagPrefixOf(rawPrefix)
  if (prefix === null) return NO_TAG_SUGGESTIONS
  const { lower, upper } = hashtagPrefixBounds(prefix)
  // La publication la plus récente de chaque mot de la plage.
  const latest = new Map<string, DemoPost>()
  for (const { post, tags } of indexedPosts(state)) {
    for (const tag of tags) {
      if (tag < lower || tag >= upper) continue
      const known = latest.get(tag)
      if (known === undefined || post.createdAt > known.createdAt) latest.set(tag, post)
    }
  }
  return [...latest.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .filter(([, post]) => canRead(state, post, viewerId, now) && !(post.author.kind === "person" && post.author.id !== viewerId && blockedBetween(state, viewerId, post.author.id)))
    .slice(0, TAG_SUGGEST_MAX)
    .map(([tag]) => ({ tag }))
}

/** La capacité de démonstration : réservée aux membres qui lisent le réseau, comme le moteur. */
export function createDemoTags(store: DemoStore, options: { readonly pageSize?: number } = {}): TagCapability {
  const useVersion = () => useSyncExternalStore(store.subscribe, store.getVersion, () => -1)
  const pageSize = options.pageSize ?? TAG_FEED_PAGE_SIZE
  return {
    useTagFeed(args) {
      const version = useVersion()
      const { tag, cursor } = args
      return useMemo((): TagFeedQuery => {
        if (version < 0) return LOADING
        const state = store.getState()
        const reader = demoNetworkReader(state, store.now())
        if (!reader.ok) return { status: "error", code: reader.code }
        return { status: "ready", data: tagFeedView(state, reader.viewerId, tag, cursor, store.now(), pageSize) }
      }, [version, tag, cursor])
    },
    useTagSuggest(args) {
      const version = useVersion()
      const { prefix } = args
      return useMemo((): TagSuggestQuery => {
        if (version < 0) return LOADING
        const state = store.getState()
        const reader = demoNetworkReader(state, store.now())
        if (!reader.ok) return { status: "error", code: reader.code }
        return { status: "ready", data: tagSuggestView(state, reader.viewerId, prefix, store.now()) }
      }, [version, prefix])
    },
  }
}
