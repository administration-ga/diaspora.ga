import type { Metadata } from "next"

import { GuestEntry } from "@/components/guest-reader"
import { indexingMetadata } from "@/lib/indexing"
import { routes } from "@/lib/routes"
import { LandingScreen } from "@/screens/landing-screen"

/** UX-10 : la vitrine est indexable en production seulement, jamais en démonstration. */
export function generateMetadata(): Metadata {
  return indexingMetadata(routes.home())
}

export default function HomePage() {
  return <GuestEntry screen="feed"><LandingScreen /></GuestEntry>
}
