import type { Metadata } from "next"

import { getAppT } from "@/i18n/server"
import { HelpScreen } from "@/screens/help-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("help.title"), description: t("help.lead") }
}

/** `/aide` — l'aide (UX-04), lisible sans session ; ses thèmes se choisissent par l'ancre. */
export default function HelpPage() {
  return <HelpScreen />
}
