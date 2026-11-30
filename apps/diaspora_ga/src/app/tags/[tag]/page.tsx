import type { Metadata } from "next"
import { Suspense } from "react"

import { GateSkeleton } from "@/components/gate"
import { getAppT } from "@/i18n/server"
import { TagScreen } from "@/screens/tag-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("tagPage.metaTitle") }
}

/** Le segment de l'adresse, décodé une fois ; un encodage illisible se lit tel quel (l'écran dira que ce n'est pas un mot). */
function segmentOf(raw: string): string {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

/** `/tags/<mot>` — la page d'un mot-dièse (SD-12), une page de flux sous « Fil ». L'écran ramène le mot à sa clé. */
export default async function TagPage(props: { params: Promise<{ tag: string }> }) {
  const { tag } = await props.params
  return (
    <Suspense fallback={<GateSkeleton />}>
      <TagScreen rawTag={segmentOf(tag)} />
    </Suspense>
  )
}
