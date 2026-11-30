"use client"

import { createContext, useContext } from "react"

import type { InformationTarget } from "./information-sheet"

/**
 * Le lecteur « Informations » de la coque, dans un module à part (CH-832 lot 4) : un lien vers un
 * texte (`LegalTextLink`) le lit sans importer la coque entière.
 */
export interface InformationReader {
  /** La coque offre la page flottante « Informations » ; hors de la coque, non : un lien reste un lien. */
  readonly available: boolean
  /**
   * Ouvre la page flottante, sur l'index ou sur un texte (CH-832 lot 4) ; à sa fermeture, le focus
   * revient à `returnFocus` (le lien qui l'a ouverte).
   */
  readonly open: (returnFocus: HTMLElement | null, target?: InformationTarget) => void
}

export const InformationReaderContext = createContext<InformationReader>({ available: false, open: () => {} })

/**
 * Ouvre la page flottante « Informations » de la coque depuis un écran (la ligne « Informations »
 * des réglages, une page = une vue, lot 2a) : la même feuille que le menu du compte.
 */
export function useInformationReader(): InformationReader {
  return useContext(InformationReaderContext)
}
