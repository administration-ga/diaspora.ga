/**
 * Capacité « chercher dans les publications » (DS-11, volet recherche ; SD-11) — PORT de données.
 * PROPRIÉTAIRE : ce chantier (CH-817), puis SD-11 (recherche par nature).
 *
 * Les publications que le lecteur a le DROIT de lire dans DIASPORA.GA, et elles seules : le
 * fournisseur relit chaque candidate par la même garde que le fil (audience, blocage, adhésion,
 * réseau). Une publication de groupe d'autrui ne remonte jamais (elle se cherche sur le mur de
 * son groupe). La recherche est un acte de découverte : le masquage et la sourdine ne
 * s'appliquent pas, le blocage si (règle du moteur, `posts.searchPage`). Aucune recherche n'est
 * gardée, ni au serveur, ni dans l'adresse.
 *
 * SD-11 : paginée par un curseur OPAQUE du fournisseur, une fenêtre de l'index plein texte à la
 * fois, dans l'ORDRE DE PERTINENCE (jamais « du plus récent »). Une fenêtre filtrée par la garde
 * peut être vide et annoncer sa suite ; l'écran lit la suivante à la demande.
 *
 * Facultative : un fournisseur qui ne la sert pas la laisse absente, et l'écran n'offre pas l'onglet.
 */
import type { Loadable, PostView } from "./types"

/** En deçà, on ne cherche pas : une lettre seule rapporterait un fragment de l'index (règle du moteur). */
export const POST_SEARCH_MIN_LENGTH = 2
/** La requête lue au plus, en caractères (règle du moteur) : au-delà, le reste est coupé. */
export const POST_SEARCH_MAX_LENGTH = 80
/** Publications par fenêtre (le moteur plafonne à vingt). */
export const POST_SEARCH_PAGE_SIZE = 20

export interface PostSearchRequest {
  /** Les mots saisis ; le fournisseur les replie (accents, casse). Trop courts : aucun appel, liste vide. */
  readonly query: string
  /** Curseur opaque du fournisseur ; `null` pour la première fenêtre. */
  readonly cursor: string | null
}

export interface PostSearchPage {
  readonly items: readonly PostView[]
  /** `null` à la fin ; une fenêtre filtrée peut être vide et annoncer une suite. */
  readonly continueCursor: string | null
  readonly isDone: boolean
}

export type PostSearchQuery = Loadable<PostSearchPage>

export interface PostSearchCapability {
  /** Une fenêtre réactive de la recherche, réservée aux membres qui lisent le réseau (le refus standard sinon). */
  usePostSearch(args: PostSearchRequest): PostSearchQuery
}

/** La page d'une recherche trop courte : rien, close, sans erreur. */
export const EMPTY_POST_SEARCH: PostSearchPage = Object.freeze({ items: [], continueCursor: null, isDone: true })

/** Les mots cherchés : sans espaces autour, coupés à la longueur que lit le moteur (par caractère, jamais au milieu d'un emoji). */
export function postSearchTerm(query: string): string {
  return [...query.trim()].slice(0, POST_SEARCH_MAX_LENGTH).join("")
}

/** Assez de mots pour chercher ? En deçà, ni appel ni liste. */
export function isPostSearchable(query: string): boolean {
  return [...postSearchTerm(query)].length >= POST_SEARCH_MIN_LENGTH
}
