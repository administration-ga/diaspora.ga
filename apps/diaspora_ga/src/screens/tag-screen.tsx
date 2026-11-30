"use client"

import { Button, EmptyState } from "@diaspora-ga/features"
import { tagOf, useTagCapability, type MembershipView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { HashIcon, SearchIcon } from "lucide-react"
import NextLink from "next/link"

import { AppShell } from "@/components/app-shell"
import { Gate } from "@/components/gate"
import { PostCardList } from "@/components/post-search"
import { ServicePager } from "@/components/service-pager"
import { routes } from "@/lib/routes"

/**
 * `/tags/<mot>` — la page d'un mot-dièse (SD-12), une page de flux rangée sous « Fil » : les
 * publications publiques du réseau qui portent ce mot, les plus récentes d'abord, lues dans
 * l'index des mots-dièse du moteur (`tagFeed`). Chaque publication repasse la garde du
 * fil, le masquage et la sourdine. Aucun nombre : l'index ne compte rien. Un mot qui n'en est pas
 * un le dit, sans appel au moteur.
 */
export function TagScreen(props: { rawTag: string }) {
  return (
    <Gate require="member">
      {(session) => session.membership ? (
        <AppShell membership={session.membership}>
          <TagPage key={`${session.membership.personId}:${props.rawTag}`} membership={session.membership} rawTag={props.rawTag} />
        </AppShell>
      ) : null}
    </Gate>
  )
}

function TagPage(props: { membership: MembershipView; rawTag: string }) {
  const { t } = useDiasporaGaT()
  const capability = useTagCapability()
  const tag = tagOf(props.rawTag)

  let body
  if (tag === null) {
    body = (
      <EmptyState
        icon={<HashIcon />}
        title={t("tagPage.invalidTitle")}
        description={t("tagPage.invalidBody")}
        action={<Button asChild variant="outline"><NextLink href={routes.explore("tags")}>{t("tagPage.searchOther")}</NextLink></Button>}
      />
    )
  } else if (capability === null) {
    body = <EmptyState icon={<HashIcon />} title={t("tagPage.unavailableTitle")} description={t("tagPage.unavailableBody")} />
  } else {
    body = (
      <ServicePager
        read={(cursor) => capability.useTagFeed({ tag, cursor })}
        keyOf={(post) => post.id}
        loadMoreLabel={t("tagPage.loadMore")}
        empty={<EmptyState icon={<SearchIcon />} title={t("tagPage.emptyTitle", { tag })} description={t("tagPage.emptyBody")} />}
      >
        {(posts) => <PostCardList posts={posts} membership={props.membership} label={t("tagPage.resultsLabel", { tag })} />}
      </ServicePager>
    )
  }

  return (
    <>
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="break-all font-display text-3xl font-bold">{tag === null ? t("tagPage.invalidHeading") : t("tagPage.title", { tag })}</h1>
        <p className="text-[15px] leading-relaxed text-muted-foreground">{t("tagPage.lead")}</p>
      </header>
      <nav aria-label={t("tagPage.navLabel")} className="flex flex-wrap gap-2">
        <Button asChild variant="secondary" size="sm"><NextLink href={routes.feed()}>{t("tagPage.backToFeed")}</NextLink></Button>
        {tag !== null ? <Button asChild variant="ghost" size="sm"><NextLink href={routes.explore("tags")}>{t("tagPage.searchOther")}</NextLink></Button> : null}
      </nav>
      {body}
    </>
  )
}
