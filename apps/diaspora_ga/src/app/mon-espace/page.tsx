import type { Metadata } from "next"

import { getAppT } from "@/i18n/server"
import { MySpaceScreen } from "@/screens/my-space-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("mySpace.title") }
}

/** `/mon-espace` — les espaces personnels réunis en cartes (C-01, vague 1). */
export default function MySpacePage() {
  return <MySpaceScreen />
}
