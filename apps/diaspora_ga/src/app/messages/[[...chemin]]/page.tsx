import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { getAppT } from "@/i18n/server"
import { parseMessagesSegments } from "@/lib/messages-route"
import { MessagesScreen } from "@/screens/icom-screens"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("messages.title") }
}

/**
 * La messagerie (iCom, PD7) en pages : liste, conversation, composeurs. Depuis la
 * vague 1 bis (30/11/2026), la page Messages du moteur DANS la coque, en vue :
 * liste et détail selon la largeur ; au téléphone, conversation et composeurs immersifs.
 */
export default async function MessagesPage(props: { params: Promise<{ chemin?: string[] }> }) {
  const { chemin = [] } = await props.params
  const route = parseMessagesSegments(chemin)
  if (route === null) notFound()
  return <MessagesScreen route={route} />
}
