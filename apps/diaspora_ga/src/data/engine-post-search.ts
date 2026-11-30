"use client"

/**
 * DS-11, volet recherche (CH-817), puis SD-11 — chercher dans les publications par le moteur
 * (`posts.searchPage`, paginée ; `posts.search` reste celle d'antsia.ga et du mobile).
 *
 * Le moteur juge chaque candidate par la garde du fil, depuis le réseau diaspora-ga : il ne rend
 * que ce que le lecteur a le droit de lire, une publication de groupe d'autrui jamais, et un refus
 * indistinct. Il rend une fenêtre de son index plein texte à la fois, dans l'ordre de PERTINENCE,
 * avec un curseur : une fenêtre filtrée peut être vide sans être la dernière. Aucune recherche
 * n'est gardée. Réservé aux membres qui lisent le réseau : sinon le refus standard, sans appel.
 */
import { api } from "@convex/_generated/api"
import {
  EMPTY_POST_SEARCH,
  POST_SEARCH_PAGE_SIZE,
  isPostSearchable,
  postSearchTerm,
  type PostSearchCapability,
  type PostSearchPage,
  type PostSearchQuery,
  type PostView,
} from "@diaspora-ga/features/data"
import { useMemo } from "react"

import { type EngineSourceDeps, failed, LOADING, memberReadError, ready, useEngineMember, useLoaded } from "./engine-kit"
import { toPostView } from "./engine-views"

export function createEnginePostSearch(deps: EngineSourceDeps, hooks: { readonly onPosts?: (posts: readonly PostView[]) => void } = {}): PostSearchCapability {
  // Une lecture réactive seulement : aucune écriture.
  void deps
  return {
    usePostSearch(args): PostSearchQuery {
      const member = useEngineMember()
      const error = memberReadError(member)
      const networkId = member.networkId.state === "ready" ? member.networkId.value : null
      const canRead = error === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null
      const term = postSearchTerm(args.query)
      const searching = isPostSearchable(args.query)
      const loaded = useLoaded(
        api.modules.posts.posts.searchPage,
        canRead && networkId && searching ? { networkId, query: term, paginationOpts: { cursor: args.cursor, numItems: POST_SEARCH_PAGE_SIZE } } : "skip",
      )
      const value = loaded.state === "ready" ? loaded.value : undefined
      const code = loaded.state === "error" ? loaded.code : null
      const page = useMemo(
        (): PostSearchPage | undefined => (value === undefined ? undefined : { items: value.page.map(toPostView), continueCursor: value.isDone ? null : value.continueCursor, isDone: value.isDone }),
        [value],
      )
      // Les publications trouvées alimentent « retirer ma réaction », comme le fil.
      if (page) hooks.onPosts?.(page.items)
      return useMemo((): PostSearchQuery => {
        if (error !== null) return failed<PostSearchPage>(error)
        if (!searching) return ready(EMPTY_POST_SEARCH)
        if (code !== null) return failed<PostSearchPage>(code)
        return page === undefined ? LOADING : ready(page)
      }, [error, searching, code, page])
    },
  }
}
