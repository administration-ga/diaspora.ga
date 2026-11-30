/**
 * Capacité « mots-dièse » (SD-12) — PORT de données. PROPRIÉTAIRE : SD-12 (index des mots-dièse).
 *
 * Deux lectures de l'index des mots-dièse du moteur (`tagFeed`, `tagSuggest`) :
 *  · la PAGE d'un mot : les publications publiques du réseau qui le portent, des plus récentes aux
 *    plus anciennes, par fenêtres sur un curseur opaque ; chaque publication repasse la garde du
 *    fil (audience, blocage, adhésion, réseau), puis le masquage et la sourdine (c'est un fil) ;
 *  · la SUGGESTION : les mots qui commencent par un début saisi, huit au plus, dans l'ordre
 *    alphabétique ; un mot n'est suggéré que si sa publication la plus récente est lisible.
 * Aucun nombre (ni publications, ni lecteurs) : l'index ne compte rien. Aucun mot n'est gardé
 * au serveur hors de la requête.
 *
 * Le mot saisi ou lu dans l'adresse se ramène à la clé de l'index par LA règle du moteur
 * (`normalizeHashtag` : « # » de tête, espaces, casse, 2 à 30 lettres, chiffres ou « _ »).
 *
 * Facultative : un fournisseur qui ne la sert pas la laisse absente ; l'écran n'offre alors ni
 * l'onglet des mots-dièse ni la page d'un mot.
 */
import { normalizeHashtag, normalizeHashtagPrefix } from "@antsia/social-domain/richText"

import type { Loadable, PostView } from "./types"

/** En deçà, aucune suggestion (règle du moteur). */
export const TAG_SUGGEST_MIN_LENGTH = 2
/** Suggestions rendues au plus (règle du moteur). */
export const TAG_SUGGEST_MAX = 8
/** Publications lues par fenêtre de la page d'un mot (le moteur lit trente lignes au plus). */
export const TAG_FEED_PAGE_SIZE = 20

export interface TagFeedRequest {
  /** Le mot, déjà ramené à la clé de l'index (`tagOf`). */
  readonly tag: string
  /** Curseur opaque du fournisseur ; `null` pour la première fenêtre. */
  readonly cursor: string | null
}

export interface TagFeedPage {
  readonly items: readonly PostView[]
  /** `null` à la fin ; une fenêtre filtrée peut être vide et annoncer une suite. */
  readonly continueCursor: string | null
  readonly isDone: boolean
}

export type TagFeedQuery = Loadable<TagFeedPage>

/** Un mot suggéré : le mot seul, jamais un compte. */
export interface TagHitView {
  readonly tag: string
}

export type TagSuggestQuery = Loadable<readonly TagHitView[]>

export interface TagCapability {
  /** Une fenêtre de la page d'un mot, réservée aux membres qui lisent le réseau (le refus standard sinon). */
  useTagFeed(args: TagFeedRequest): TagFeedQuery
  /** Les mots qui commencent par `prefix` ; trop court ou hors de la forme d'un mot : rien, sans appel. */
  useTagSuggest(args: { readonly prefix: string }): TagSuggestQuery
}

/** La page close d'un mot illisible. */
export const EMPTY_TAG_FEED: TagFeedPage = Object.freeze({ items: [], continueCursor: null, isDone: true })
/** Aucune suggestion. */
export const NO_TAG_SUGGESTIONS: readonly TagHitView[] = Object.freeze([])

/** Le mot d'une adresse ou d'un champ, ramené à la clé de l'index ; `null` s'il n'en est pas un. */
export function tagOf(raw: string | null | undefined): string | null {
  return raw === null || raw === undefined ? null : normalizeHashtag(raw)
}

/** Le début de mot d'un champ, prêt pour la suggestion ; `null` s'il est trop court ou hors de la forme d'un mot. */
export function tagPrefixOf(raw: string): string | null {
  const prefix = normalizeHashtagPrefix(raw)
  return prefix !== null && [...prefix].length >= TAG_SUGGEST_MIN_LENGTH ? prefix : null
}
