"use client"

import { Fragment, useState, type ReactNode } from "react"

/**
 * UX-09 — relancer une lecture sans recharger la page : « Réessayer » remonte seulement la partie
 * de l'écran qui lit (une nouvelle clé), qui s'abonne de nouveau à sa source. Le reste de la
 * coque, la saisie en cours ailleurs et la position dans la page sont gardés. Un refus d'accès ne
 * se relance pas : seule une erreur de lecture passe par ici.
 */
export function Retryable(props: { readonly children: (retry: () => void) => ReactNode }) {
  const [attempt, setAttempt] = useState(0)
  return <Fragment key={attempt}>{props.children(() => setAttempt((value) => value + 1))}</Fragment>
}
