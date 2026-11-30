import type { Metadata } from "next"

import { getAppT } from "@/i18n/server"
import { indexingMetadata } from "@/lib/indexing"
import { routes } from "@/lib/routes"
import { LegalScreen } from "@/screens/legal-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  // UX-10 : indexable en production seulement, jamais en démonstration.
  return { title: t("legal.notice.title"), ...indexingMetadata(routes.legalNotice()) }
}

export default function LegalNoticePage() {
  return <LegalScreen kind="notice" />
}
