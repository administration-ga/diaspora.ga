"use client"

/**
 * SD-12 — les mots-dièse par le moteur : la page d'un mot (`tagFeed`) et la suggestion
 * (`tagSuggest`), lues dans l'index des mots-dièse, bornées par le réseau diaspora-ga.
 *
 * Le moteur relit chaque publication et sa garde (refus indistinct : une page vide, une
 * suggestion absente) ; une fenêtre filtrée peut être vide et annoncer sa suite. Aucun nombre.
 * Un mot ou un début de mot hors de la forme d'un mot-dièse n'appelle rien. Réservé aux membres
 * qui lisent le réseau : sinon le refus standard, sans appel.
 */
import { api } from "@convex/_generated/api"
import {
  EMPTY_TAG_FEED,
  NO_TAG_SUGGESTIONS,
  TAG_FEED_PAGE_SIZE,
  TAG_SUGGEST_MAX,
  tagOf,
  tagPrefixOf,
  type PostView,
  type TagCapability,
  type TagFeedPage,
  type TagFeedQuery,
  type TagHitView,
  type TagSuggestQuery,
} from "@diaspora-ga/features/data"
import { useMemo } from "react"

import { type EngineSourceDeps, failed, LOADING, memberReadError, ready, useEngineMember, useLoaded } from "./engine-kit"
import { toPostView } from "./engine-views"

/** Le lecteur du réseau : son réseau s'il peut lire, sinon le refus standard. */
function useReader() {
  const member = useEngineMember()
  const error = memberReadError(member)
  const networkId = member.networkId.state === "ready" ? member.networkId.value : null
  const canRead = error === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null
  return { error, networkId: canRead ? networkId : null }
}

export function createEngineTags(deps: EngineSourceDeps, hooks: { readonly onPosts?: (posts: readonly PostView[]) => void } = {}): TagCapability {
  // Des lectures réactives seulement : aucune écriture.
  void deps
  return {
    useTagFeed(args): TagFeedQuery {
      const reader = useReader()
      const tag = tagOf(args.tag)
      const loaded = useLoaded(
        api.modules.discovery.discovery.tagFeed,
        reader.networkId && tag !== null ? { networkId: reader.networkId, tag, paginationOpts: { cursor: args.cursor, numItems: TAG_FEED_PAGE_SIZE } } : "skip",
      )
      const value = loaded.state === "ready" ? loaded.value : undefined
      const code = loaded.state === "error" ? loaded.code : null
      const page = useMemo(
        (): TagFeedPage | undefined => (value === undefined ? undefined : { items: value.page.map(toPostView), continueCursor: value.isDone ? null : value.continueCursor, isDone: value.isDone }),
        [value],
      )
      // Les publications lues alimentent « retirer ma réaction », comme le fil.
      if (page) hooks.onPosts?.(page.items)
      return useMemo((): TagFeedQuery => {
        if (reader.error !== null) return failed<TagFeedPage>(reader.error)
        if (tag === null) return ready(EMPTY_TAG_FEED)
        if (code !== null) return failed<TagFeedPage>(code)
        return page === undefined ? LOADING : ready(page)
      }, [reader.error, tag, code, page])
    },

    useTagSuggest(args): TagSuggestQuery {
      const reader = useReader()
      const prefix = tagPrefixOf(args.prefix)
      const loaded = useLoaded(
        api.modules.discovery.discovery.tagSuggest,
        reader.networkId && prefix !== null ? { networkId: reader.networkId, prefix, limit: TAG_SUGGEST_MAX } : "skip",
      )
      const value = loaded.state === "ready" ? loaded.value : undefined
      const code = loaded.state === "error" ? loaded.code : null
      return useMemo((): TagSuggestQuery => {
        if (reader.error !== null) return failed<readonly TagHitView[]>(reader.error)
        if (prefix === null) return ready(NO_TAG_SUGGESTIONS)
        if (code !== null) return failed<readonly TagHitView[]>(code)
        return value === undefined ? LOADING : ready(value.map((hit) => ({ tag: hit.tag })))
      }, [reader.error, prefix, code, value])
    },
  }
}
