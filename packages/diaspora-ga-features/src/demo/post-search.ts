/**
 * Démonstration de la recherche dans les publications (DS-11, volet recherche ; SD-11).
 * PROPRIÉTAIRE : ce chantier (CH-817), puis SD-11.
 *
 * Les publications FICTIVES du jeu de démonstration, dans ce seul navigateur, jugées comme le
 * moteur (`posts.searchPage`) : chaque candidate passe la garde du fil (`canRead`) ; une
 * publication de groupe d'autrui ne remonte pas ; le blocage écarte, le masquage et la sourdine
 * non (acte de découverte). Les mots sont repliés comme l'index du moteur (accents, casse) ;
 * chacun doit paraître dans le texte ou les mots-dièse. Rangées par PERTINENCE, comme l'index
 * plein texte : les mots qui reviennent le plus d'abord, puis les plus récentes à égalité. Par
 * fenêtres sur un curseur (une position dans la liste).
 */
import { extractHashtags } from "@antsia/social-domain/richText"
import { foldDiacritics, foldSearchQuery } from "@antsia/social-domain/searchText"
import { hasCapability } from "@diaspora-ga/domain"
import { useMemo, useSyncExternalStore } from "react"

import {
  EMPTY_POST_SEARCH,
  POST_SEARCH_MIN_LENGTH,
  POST_SEARCH_PAGE_SIZE,
  postSearchTerm,
  type PostSearchCapability,
  type PostSearchPage,
  type PostSearchQuery,
} from "../data/post-search-port"
import type { PostView } from "../data/types"
import { blockedBetween, canRead, postView, statusOf } from "./selectors"
import type { DemoPost, DemoState } from "./state"
import type { DemoStore } from "./store"

const LOADING = { status: "loading" } as const

/** Le texte cherché d'une publication : son corps et ses mots-dièse, repliés. */
function searchableText(post: DemoPost): string {
  return foldDiacritics(`${post.body} ${extractHashtags(post.body).join(" ")}`)
}

/** Combien de fois un mot paraît dans un texte (la pertinence fictive de l'index). */
function occurrences(text: string, word: string): number {
  let count = 0
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) count += 1
  return count
}

/** La position d'une fenêtre : un entier positif ou nul ; `null` pour un curseur étranger. */
function startOf(cursor: string | null): number | null {
  if (cursor === null) return 0
  const start = Number(cursor)
  return Number.isInteger(start) && start >= 0 ? start : null
}

/**
 * Toutes les publications trouvées pour ce lecteur, par pertinence. Des mots trop courts ne
 * cherchent rien. Un « # » en tête d'un mot cherche le mot-dièse sans son signe.
 */
export function postSearchView(state: DemoState, viewerId: string, query: string, now: number): PostView[] {
  const folded = foldSearchQuery(postSearchTerm(query))
  if (folded.length < POST_SEARCH_MIN_LENGTH) return []
  const words = folded.split(/\s+/).map((word) => word.replace(/^#+/, "")).filter((word) => word.length > 0)
  if (words.length === 0) return []
  return state.posts
    .filter((post) => !(post.audience === "group" && !(post.author.kind === "person" && post.author.id === viewerId)))
    .filter((post) => !(post.author.kind === "person" && post.author.id !== viewerId && blockedBetween(state, viewerId, post.author.id)))
    .filter((post) => canRead(state, post, viewerId, now))
    .map((post) => {
      const text = searchableText(post)
      return { post, score: words.every((word) => text.includes(word)) ? words.reduce((sum, word) => sum + occurrences(text, word), 0) : 0 }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.post.createdAt - a.post.createdAt || (a.post.id < b.post.id ? 1 : a.post.id > b.post.id ? -1 : 0))
    .map(({ post }) => postView(state, post, viewerId, now))
}

/** Une fenêtre de la recherche ; un curseur étranger rend une page vide et close, comme au moteur. */
export function postSearchPageView(state: DemoState, viewerId: string, query: string, cursor: string | null, now: number, pageSize = POST_SEARCH_PAGE_SIZE): PostSearchPage {
  const start = startOf(cursor)
  if (start === null) return EMPTY_POST_SEARCH
  const found = postSearchView(state, viewerId, query, now)
  const end = start + Math.max(1, pageSize)
  const isDone = end >= found.length
  return { items: found.slice(start, end), continueCursor: isDone ? null : String(end), isDone }
}

/** Le lecteur du réseau, ou le refus standard : hors session, hors adhésion, ou sans lecture (suspendu). */
export function demoNetworkReader(state: DemoState, now: number): { readonly ok: true; readonly viewerId: string } | { readonly ok: false; readonly code: "not_signed_in" | "not_member" | "suspended" } {
  const viewerId = state.session.personId
  if (!viewerId) return { ok: false, code: "not_signed_in" }
  const membership = state.memberships[viewerId]
  if (!membership) return { ok: false, code: "not_member" }
  const status = statusOf(state, viewerId, now)
  if (status === null || !hasCapability(status, "read_network", { suspensionReadAccess: membership.grounds.suspension?.readAccess ?? "none" })) {
    return { ok: false, code: status === "suspendue" ? "suspended" : "not_member" }
  }
  return { ok: true, viewerId }
}

/** La capacité de démonstration : réservée aux membres qui lisent le réseau, comme le moteur. */
export function createDemoPostSearch(store: DemoStore, options: { readonly pageSize?: number } = {}): PostSearchCapability {
  const useVersion = () => useSyncExternalStore(store.subscribe, store.getVersion, () => -1)
  const pageSize = options.pageSize ?? POST_SEARCH_PAGE_SIZE
  return {
    usePostSearch(args) {
      const version = useVersion()
      const { query, cursor } = args
      return useMemo((): PostSearchQuery => {
        if (version < 0) return LOADING
        const state = store.getState()
        const reader = demoNetworkReader(state, store.now())
        if (!reader.ok) return { status: "error", code: reader.code }
        if (foldSearchQuery(postSearchTerm(query)).length < POST_SEARCH_MIN_LENGTH) return { status: "ready", data: EMPTY_POST_SEARCH }
        return { status: "ready", data: postSearchPageView(state, reader.viewerId, query, cursor, store.now(), pageSize) }
      }, [version, query, cursor])
    },
  }
}
