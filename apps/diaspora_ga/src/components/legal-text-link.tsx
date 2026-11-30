"use client"

import type { LegalTextKind } from "@diaspora-ga/domain"
import NextLink from "next/link"
import type { ComponentProps } from "react"

import { LEGAL_TEXT_ROUTES, legalSectionHref } from "@/lib/legal-texts"
import { isPlainClick } from "@/lib/plain-click"

import { useInformationReader } from "./information-reader"

/**
 * Un lien interne vers un texte du site (CH-832 lot 4, « une page, une vue ») : dans la coque du
 * membre, le clic simple ouvre la page flottante « Informations » sur ce texte, voire sur sa rubrique,
 * et lui rend le focus à la fermeture ; le membre ne quitte pas sa coque pour la page publique. Le
 * lien reste un vrai lien (`href`) : un clic modifié, ou hors de la coque, ouvre la page du texte.
 */
export function LegalTextLink({ kind, section = null, onClick, ...rest }: Omit<ComponentProps<typeof NextLink>, "href"> & {
  readonly kind: LegalTextKind
  readonly section?: string | null
}) {
  const reader = useInformationReader()
  return (
    <NextLink
      {...rest}
      href={section === null ? LEGAL_TEXT_ROUTES[kind]() : legalSectionHref(kind, section)}
      aria-haspopup={reader.available ? "dialog" : undefined}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || !reader.available || !isPlainClick(event)) return
        event.preventDefault()
        reader.open(event.currentTarget, { kind, section })
      }}
    />
  )
}
