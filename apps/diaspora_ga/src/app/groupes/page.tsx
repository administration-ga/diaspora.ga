import type { Metadata } from "next"
import { Suspense } from "react"

import { GateSkeleton } from "@/components/gate"
import { getAppT } from "@/i18n/server"
import { GroupsScreen } from "@/screens/groups-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("groupsPage.title") }
}

/** DS-09 : les groupes thématiques du réseau ; `?groupe=<id>` ouvre la page d'un groupe. */
export default function GroupsPage() {
  return <Suspense fallback={<GateSkeleton />}><GroupsScreen /></Suspense>
}
