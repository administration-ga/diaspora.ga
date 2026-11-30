import type { Metadata, MetadataRoute } from "next"

import { LEGAL_TEXT_ROUTES } from "./legal-texts"
import { routes } from "./routes"

/**
 * UX-10 — l'indexation, page par page (recommandation de la décision 4 du plan 02) : la vitrine et
 * les textes du site deviennent indexables à l'ouverture de la PRODUCTION, pas avant ; la
 * démonstration, jamais ; aucune page de membre, ni `/charte`, ni `/demo`, jamais. La cible se lit
 * dans la version servie (`NEXT_PUBLIC_BUILD_SHA`, « …-production » ou « …-demo ») : sans version,
 * rien n'est indexé. Module pur.
 */
export const INDEXABLE_PAGES: readonly string[] = [routes.home(), ...Object.values(LEGAL_TEXT_ROUTES).map((route) => route())]

/** La version servie est-elle celle de la production ? */
export function servesProduction(version: string | undefined = process.env.NEXT_PUBLIC_BUILD_SHA): boolean {
  return typeof version === "string" && /-production$/.test(version)
}

/** Les métadonnées d'indexation d'une page : indexable seulement en production et si la page l'est. */
export function indexingMetadata(page: string, version?: string): Pick<Metadata, "robots"> {
  const indexable = servesProduction(version) && INDEXABLE_PAGES.includes(page)
  return { robots: indexable ? { index: true, follow: true } : { index: false, follow: false } }
}

/** Le fichier `robots.txt` : tout fermé, sauf, en production, la vitrine et les textes du site. */
export function robotsRules(version?: string): MetadataRoute.Robots {
  if (!servesProduction(version)) return { rules: [{ userAgent: "*", disallow: "/" }] }
  // `$` borne la vitrine à la racine seule : « / » sans lui ouvrirait tout le site.
  return { rules: [{ userAgent: "*", allow: INDEXABLE_PAGES.map((page) => (page === "/" ? "/$" : page)), disallow: "/" }] }
}
