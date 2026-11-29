/**
 * Les volets du hub d'un pays (`/pays/<iso>`, et `/communautes` pour le pays de résidence) — module PUR.
 *
 * Chaque volet relève du SOCLE (`null` : les actus du pays, toujours servies) ou d'UN module du réseau
 * (ADR-0041 du moteur) : fermé, le volet ne s'offre pas. Le hub les monte dans cet ordre.
 *
 * Cette table sert aussi la barre (lot N-01 de la vague 1, décision D-1 du 29/11/2026) : « Communautés »
 * s'offre dès qu'un module a de quoi y montrer, une adresse rangée sous elle (`featuresUnderDestination`)
 * OU un volet de ce hub. Le menu partagé (`@diaspora-ga/features/navigation`, lu aussi par l'aperçu
 * d'admin.diaspora.ga) déclare ces modules (`MEMBER_HUB_TAB_FEATURES`) ; un test prouve qu'ils sont ceux
 * de cette table.
 */
import { NETWORK_FEATURES, type NetworkFeature } from "@diaspora-ga/features/data"

/** Les volets du hub, dans l'ordre du rendu. */
export const HUB_TABS = ["actus", "evenements", "associations", "entreprises", "emploi"] as const
export type HubTab = (typeof HUB_TABS)[number]

/** Le module dont relève chaque volet ; `null` : le socle. */
export const HUB_TAB_FEATURES: Readonly<Record<HubTab, NetworkFeature | null>> = {
  actus: null,
  evenements: "groupsAndEvents",
  associations: "pages",
  entreprises: "pages",
  emploi: "jobs",
}

/** Les volets offerts, dans l'ordre : ceux du socle, et ceux dont le module est servi. */
export function hubTabsOffered(served: (feature: NetworkFeature) => boolean): HubTab[] {
  return HUB_TABS.filter((tab) => {
    const feature = HUB_TAB_FEATURES[tab]
    return feature === null || served(feature)
  })
}

/** Les modules qui ajoutent au moins un volet au hub, dans l'ordre des clés du moteur. */
export function hubTabFeatures(): readonly NetworkFeature[] {
  const found = new Set(Object.values(HUB_TAB_FEATURES).filter((feature): feature is NetworkFeature => feature !== null))
  return NETWORK_FEATURES.filter((feature) => found.has(feature))
}
