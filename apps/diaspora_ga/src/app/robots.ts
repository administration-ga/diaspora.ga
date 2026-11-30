import type { MetadataRoute } from "next"

import { robotsRules } from "@/lib/indexing"

/** `robots.txt` (UX-10) : tout fermé en démonstration ; en production, la vitrine et les textes du site seuls. */
export default function robots(): MetadataRoute.Robots {
  return robotsRules()
}
