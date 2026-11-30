"use client"

/**
 * IM-09 (plan 04 ; décision « Messages dans la coque » du 30/11/2026, lot 3) : l'emplacement que le
 * moteur ouvre dans la liste et l’en-tête d’une conversation à deux (`ConversationCounterpartRenderer`), rempli
 * par DIASPORA.GA avec l'ÉTIQUETTE DU PAYS du correspondant — la signature de la charte, comme sur
 * toute carte de contenu.
 *
 * Le pays est lu par le port de données (`counterpartPlace`), sous la visibilité PAR CHAMP de la
 * facette du correspondant, pour le lecteur de la session : masqué par son titulaire, inconnu,
 * hors réseau ou bloqué, il ne se lit pas, et rien n'est rendu — ni place réservée, ni libellé.
 * En chargement ou en panne, rien non plus : l'en-tête reste entier, sans l'étiquette.
 *
 * Le rendu accompagne le nom du correspondant dans chaque bouton. C’est une présentation seule, sans
 * élément interactif ; le moteur l'annonce en description du bouton.
 */
import type { EngineConversationCounterpartRenderer } from "@antsia/api/network"
import { CountryTag } from "@diaspora-ga/features"
import { type CounterpartPlaceCapability, useCounterpartPlace } from "@diaspora-ga/features/data"

export const ConversationCounterpartCountry: EngineConversationCounterpartRenderer = ({ handle }) => {
  const capability = useCounterpartPlace()
  if (capability === null) return null
  return <CounterpartCountryTag capability={capability} handle={handle} />
}

function CounterpartCountryTag(props: { readonly capability: CounterpartPlaceCapability; readonly handle: string }) {
  const country = props.capability.useCountryOf(props.handle)
  if (country.status !== "ready" || country.data === null) return null
  // Dans la rangée de l'en-tête, l'étiquette cède sa largeur avant le nom : le nom du pays se tronque.
  return <CountryTag country={country.data} size="sm" className="min-w-0 shrink" />
}
