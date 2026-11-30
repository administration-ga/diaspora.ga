import { GuestEntry } from "@/components/guest-reader"
import { normalizeHashtag } from "@antsia/social-domain/richText"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"

import { GateSkeleton } from "@/components/gate"
import { getAppT } from "@/i18n/server"
import { routes } from "@/lib/routes"
import { FeedScreen } from "@/screens/feed-screen"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAppT()
  return { title: t("feed.title") }
}

/** SD-12 : un mot-dièse a sa page (`/tags/<mot>`) ; l'ancienne adresse du fil filtré (`?tag=`) y mène. */
function tagOf(raw: string | string[] | undefined): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw
  return value === undefined ? null : normalizeHashtag(value)
}

export default async function FeedPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const tag = tagOf((await props.searchParams).tag)
  if (tag !== null) redirect(routes.tag(tag))
  return (
    <Suspense fallback={<GateSkeleton />}>
      <GuestEntry screen="feed"><FeedScreen /></GuestEntry>
    </Suspense>
  )
}
