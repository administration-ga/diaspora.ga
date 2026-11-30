"use client"

import { EmptyState, PostCard } from "@diaspora-ga/features"
import { useActions, type MembershipView, type PostSearchCapability, type PostView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { SearchIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { ServicePager } from "./service-pager"

/**
 * Une liste de publications sous forme de cartes (recherche, page d'un mot-dièse) : réagir passe
 * par les gestes de la source, et un refus se dit par un toast, comme au fil.
 */
export function PostCardList(props: { posts: readonly PostView[]; membership: MembershipView; label: string }) {
  const { t } = useDiasporaGaT()
  const actions = useActions()
  const [now] = useState(() => Date.now())
  return (
    <ul aria-label={props.label} className="flex flex-col gap-3">
      {props.posts.map((post) => (
        <li key={post.id} className="min-w-0">
          <PostCard
            post={post}
            now={now}
            canReact={props.membership.canPublish}
            onReact={async (kind) => {
              const result = await actions.react(post.id, kind)
              if (!result.ok) toast.error(t(`errors.${result.code}`))
            }}
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * DS-11 puis SD-11 — les publications trouvées pour des mots (`posts.searchPage` au moteur), dans
 * l'ORDRE DE PERTINENCE de l'index, par fenêtres sur le curseur du fournisseur : « Voir plus »
 * lit la suivante. Les mots viennent de l'écran (Explorer) : ni l'adresse ni le serveur ne les
 * gardent. Une fenêtre écartée par la garde peut être vide et annoncer sa suite.
 */
export function PostSearchResults(props: { capability: PostSearchCapability; membership: MembershipView; query: string }) {
  const { t } = useDiasporaGaT()
  const { capability, query } = props
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-[13px] leading-snug text-muted-foreground">{t("postSearch.lead")}</p>
      <ServicePager
        read={(cursor) => capability.usePostSearch({ query, cursor })}
        keyOf={(post) => post.id}
        loadMoreLabel={t("postSearch.loadMore")}
        empty={<EmptyState icon={<SearchIcon />} title={t("postSearch.emptyTitle", { query })} description={t("postSearch.emptyBody")} />}
      >
        {(posts) => <PostCardList posts={posts} membership={props.membership} label={t("postSearch.resultsLabel")} />}
      </ServicePager>
    </div>
  )
}
