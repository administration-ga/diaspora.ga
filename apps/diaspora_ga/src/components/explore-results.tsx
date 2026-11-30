"use client"

/**
 * SD-11 — les résultats d'Explorer, nature par nature. Chaque nature appelle SA recherche et
 * elle seule (aucune requête unifiée au moteur) : membres (l'annuaire du port principal), pages
 * (l'annuaire des pages), groupes thématiques, publications (`posts.searchPage`, par pertinence),
 * mots-dièse (`tagSuggest`). « Tout » en montre quelques-uns par nature, chacune dans
 * sa rubrique, sans score mêlé ; « Voir tout » ouvre l'onglet de la nature. Aucun nombre de
 * publications. Les mots cherchés ne quittent pas l'écran (ni adresse, ni serveur hors requête).
 */
import type { CountryCode } from "@diaspora-ga/domain"
import { Avatar, CountryTag, EmptyState, FilterBar, Skeleton, TrustBadge, countryName } from "@diaspora-ga/features"
import {
  EXPLORE_ALL_PER_NATURE,
  useGroupSearchCapability,
  usePagesCapability,
  usePostSearchCapability,
  useTagCapability,
  useServices,
  useJobs,
  type ExploreNature,
  type ExploreTab,
  type GroupHitView,
  type GroupSearchCapability,
  type Loadable,
  type MembershipView,
  type PageView,
  type PagesCapability,
  type PostSearchCapability,
  type TagCapability,
  type TagHitView,
} from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { ArrowRightIcon, HashIcon, SearchIcon, UsersIcon } from "lucide-react"
import NextLink from "next/link"
import { useId, useState, type ReactNode } from "react"

import { routes } from "@/lib/routes"
import { MemberSearchResults } from "@/screens/members-screen"

import { PostCardList, PostSearchResults } from "./post-search"
import { ServicePager } from "./service-pager"

/** Le libellé de chaque onglet : une clé par nature, citée en toutes lettres. */
export const EXPLORE_TAB_LABELS: Readonly<Record<ExploreTab, string>> = {
  all: "exploreSearch.tab.all",
  members: "exploreSearch.tab.members",
  pages: "exploreSearch.tab.pages",
  groups: "exploreSearch.tab.groups",
  posts: "exploreSearch.tab.posts",
  tags: "exploreSearch.tab.tags",
  services: "nav.services",
  jobs: "nav.community.jobs",
}

/** Une ligne de résultat menant à sa page : la même forme pour une page, un groupe, un mot. */
const rowClass = "flex items-center gap-3 rounded-xl bg-card p-4 text-card-foreground shadow-card transition-colors hover:bg-muted focus-visible:shadow-focus"

/** Le retour d'une lecture bornée, dit sans inventer : chargement, refus, liste vide, ou les lignes. */
function LoadedList<Row>(props: { result: Loadable<readonly Row[]>; empty: ReactNode; children: (rows: readonly Row[]) => ReactNode }) {
  const { t } = useDiasporaGaT()
  const { result } = props
  if (result.status === "loading") return <Skeleton className="h-[72px] w-full rounded-xl" />
  if (result.status === "error") return <p role="alert" className="rounded-xl bg-card p-4 text-[15px] shadow-card">{t(`errors.${result.code}`)}</p>
  return result.data.length === 0 ? <>{props.empty}</> : <>{props.children(result.data)}</>
}

// ═══════════════════════════════════════════════════════════════
// Pages
// ═══════════════════════════════════════════════════════════════

function PageRow(props: { page: PageView; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const { page } = props
  const kind =
    page.ownerKind === "association" && page.associationType
      ? t(`association.type.${page.associationType}`)
      : page.ownerKind === "company" && page.sector
        ? t(`company.sector.${page.sector}`)
        : t(`page.kind.${page.ownerKind}`)
  return (
    <li>
      <NextLink href={routes.page(page.handle)} className={rowClass} onClick={props.onOpen}>
        <Avatar id={page.id} name={page.name} shape={page.ownerKind === "association" ? "round" : "square"} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-words font-semibold">{page.name}</span>
            <TrustBadge badge={page.badge} />
          </span>
          <span className="block truncate text-[13px] text-muted-foreground">{kind}</span>
        </span>
        {page.country ? <CountryTag country={page.country} city={page.city ?? undefined} size="sm" className="hidden sm:inline-flex" /> : null}
      </NextLink>
    </li>
  )
}

function PagesFull(props: { capability: PagesCapability; query: string; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const { capability, query } = props
  return (
    <ServicePager
      read={(cursor) => capability.useDirectory({ query, cursor })}
      keyOf={(page) => page.id}
      loadMoreLabel={t("exploreSearch.pages.loadMore")}
      empty={<EmptyState icon={<SearchIcon />} title={t("exploreSearch.pages.emptyTitle", { query })} description={t("exploreSearch.pages.emptyBody")} />}
    >
      {(pages) => <ul aria-label={t("exploreSearch.tab.pages")} className="flex flex-col gap-2">{pages.map((page) => <PageRow key={page.id} page={page} onOpen={props.onOpen} />)}</ul>}
    </ServicePager>
  )
}

function PagesPreview(props: { capability: PagesCapability; query: string; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const read = props.capability.useDirectory({ query: props.query, cursor: null })
  const result: Loadable<readonly PageView[]> = read.status === "ready" ? { status: "ready", data: read.data.items.slice(0, EXPLORE_ALL_PER_NATURE) } : read
  return (
    <LoadedList result={result} empty={<p className="text-[15px] text-muted-foreground">{t("exploreSearch.pages.emptyTitle", { query: props.query })}</p>}>
      {(pages) => <ul aria-label={t("exploreSearch.tab.pages")} className="flex flex-col gap-2">{pages.map((page) => <PageRow key={page.id} page={page} onOpen={props.onOpen} />)}</ul>}
    </LoadedList>
  )
}

// ═══════════════════════════════════════════════════════════════
// Groupes
// ═══════════════════════════════════════════════════════════════

function GroupRow(props: { group: GroupHitView; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const { group } = props
  return (
    <li>
      <NextLink href={routes.groups(group.id)} className={rowClass} onClick={props.onOpen}>
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-muted text-muted-foreground"><UsersIcon className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold">{group.name}</span>
          {group.description ? <span className="line-clamp-2 block break-words text-[13px] leading-snug text-muted-foreground">{group.description}</span> : null}
        </span>
        {group.country ? (
          <CountryTag country={group.country} size="sm" className="hidden sm:inline-flex" />
        ) : (
          <span className="hidden rounded-pill bg-muted px-2 py-0.5 text-[12px] font-medium text-muted-foreground sm:inline">{t("exploreSearch.groups.wholeNetwork")}</span>
        )}
      </NextLink>
    </li>
  )
}

function GroupsResults(props: { capability: GroupSearchCapability; query: string; limit?: number; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const read = props.capability.useGroupSearch({ query: props.query })
  const result: Loadable<readonly GroupHitView[]> = read.status === "ready" && props.limit !== undefined ? { status: "ready", data: read.data.slice(0, props.limit) } : read
  const empty = props.limit === undefined
    ? <EmptyState icon={<SearchIcon />} title={t("exploreSearch.groups.emptyTitle", { query: props.query })} description={t("exploreSearch.groups.emptyBody")} />
    : <p className="text-[15px] text-muted-foreground">{t("exploreSearch.groups.emptyTitle", { query: props.query })}</p>
  return (
    <LoadedList result={result} empty={empty}>
      {(groups) => <ul aria-label={t("exploreSearch.tab.groups")} className="flex flex-col gap-2">{groups.map((group) => <GroupRow key={group.id} group={group} onOpen={props.onOpen} />)}</ul>}
    </LoadedList>
  )
}

// ═══════════════════════════════════════════════════════════════
// Mots-dièse
// ═══════════════════════════════════════════════════════════════

function TagsResults(props: { capability: TagCapability; query: string; limit?: number; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const read = props.capability.useTagSuggest({ prefix: props.query })
  const result: Loadable<readonly TagHitView[]> = read.status === "ready" && props.limit !== undefined ? { status: "ready", data: read.data.slice(0, props.limit) } : read
  const empty = props.limit === undefined
    ? <EmptyState icon={<HashIcon />} title={t("exploreSearch.tags.emptyTitle", { query: props.query })} description={t("exploreSearch.tags.emptyBody")} />
    : <p className="text-[15px] text-muted-foreground">{t("exploreSearch.tags.emptyTitle", { query: props.query })}</p>
  return (
    <LoadedList result={result} empty={empty}>
      {(hits) => (
        <ul aria-label={t("exploreSearch.tab.tags")} className="flex flex-col gap-2">
          {hits.map((hit) => (
            <li key={hit.tag}>
              <NextLink href={routes.tag(hit.tag)} className={rowClass} onClick={props.onOpen}>
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-pill bg-muted text-muted-foreground"><HashIcon className="size-5" /></span>
                <span className="min-w-0 flex-1 break-all font-semibold">{t("exploreSearch.tags.label", { tag: hit.tag })}</span>
                <ArrowRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              </NextLink>
            </li>
          ))}
        </ul>
      )}
    </LoadedList>
  )
}

// ═══════════════════════════════════════════════════════════════
// Membres
// ═══════════════════════════════════════════════════════════════

const MEMBER_REACHES = ["network", "country"] as const
type MemberReach = (typeof MEMBER_REACHES)[number]

function MembersFull(props: { query: string; country: CountryCode }) {
  const { t, locale } = useDiasporaGaT()
  const [reach, setReach] = useState<MemberReach>("network")
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <FilterBar
        label={t("members.reachLabel")}
        options={MEMBER_REACHES.map((id) => ({ id, label: id === "network" ? t("members.reachNetwork") : countryName(props.country, locale) }))}
        selected={[reach]}
        onToggle={setReach}
      />
      <MemberSearchResults query={props.query} {...(reach === "country" ? { country: props.country } : {})} />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════
// L'onglet affiché
// ═══════════════════════════════════════════════════════════════

/** Les capacités servies, lues une fois : une nature offerte a toujours la sienne. */
function useNatureCapabilities() {
  return { pages: usePagesCapability(), groups: useGroupSearchCapability(), posts: usePostSearchCapability(), tags: useTagCapability(), services: useServices(), jobs: useJobs() }
}

type OfferHit = { readonly id: string; readonly title: string }
type OfferPage = { readonly items: readonly OfferHit[]; readonly isDone: boolean; readonly continueCursor: string }

function OfferResults({ useSearch, query, href, onOpen, preview }: {
  useSearch: (filter: { query: string; cursor: string | null }) => Loadable<OfferPage>
  query: string
  href: (id: string) => string
  onOpen: () => void
  preview?: boolean
}) {
  const { t } = useDiasporaGaT()
  const empty = <p className="text-muted-foreground">{t("exploreSearch.noOffers")}</p>
  const rows = (offers: readonly OfferHit[]) => <ul className="grid gap-2">{offers.map((offer) =>
    <li key={offer.id}><NextLink href={href(offer.id)} className={rowClass} onClick={onOpen}>{offer.title}</NextLink></li>
  )}</ul>
  function useOfferPage(cursor: string | null) { return useSearch({ query, cursor }) }
  if (preview) return <OfferPreview useSearch={useSearch} query={query} empty={empty}>{rows}</OfferPreview>
  return <ServicePager key={query} read={useOfferPage} keyOf={(offer) => offer.id} empty={empty}>{rows}</ServicePager>
}

function OfferPreview(props: {
  useSearch: (filter: { query: string; cursor: string | null }) => Loadable<OfferPage>
  query: string
  empty: ReactNode
  children: (rows: readonly OfferHit[]) => ReactNode
}) {
  const page = props.useSearch({ query: props.query, cursor: null })
  const rows = page.status === "ready" ? { status: "ready" as const, data: page.data.items.slice(0, EXPLORE_ALL_PER_NATURE) } : page
  return <LoadedList result={rows} empty={props.empty}>{props.children}</LoadedList>
}

function NatureFull(props: { nature: ExploreNature; query: string; membership: MembershipView; onOpen: () => void }) {
  const capabilities = useNatureCapabilities()
  const { nature, query } = props
  if (nature === "services") return capabilities.services ? <OfferResults useSearch={capabilities.services.useSearch} query={query} href={routes.serviceOffer} onOpen={props.onOpen} /> : null
  if (nature === "jobs") return capabilities.jobs ? <OfferResults useSearch={capabilities.jobs.useSearch} query={query} href={routes.jobOffer} onOpen={props.onOpen} /> : null
  if (nature === "members") return <MembersFull query={query} country={props.membership.facet.countryOfResidence} />
  if (nature === "pages") return capabilities.pages ? <PagesFull capability={capabilities.pages} query={query} onOpen={props.onOpen} /> : null
  if (nature === "groups") return capabilities.groups ? <GroupsResults capability={capabilities.groups} query={query} onOpen={props.onOpen} /> : null
  if (nature === "posts") return capabilities.posts ? <PostSearchResults capability={capabilities.posts} membership={props.membership} query={query} /> : null
  return capabilities.tags ? <TagsResults capability={capabilities.tags} query={query} onOpen={props.onOpen} /> : null
}

function PostsPreview(props: { capability: PostSearchCapability; query: string; membership: MembershipView }) {
  const { t } = useDiasporaGaT()
  const read = props.capability.usePostSearch({ query: props.query, cursor: null })
  if (read.status === "loading") return <Skeleton className="h-32 w-full rounded-xl" />
  if (read.status === "error") return <p role="alert" className="rounded-xl bg-card p-4 text-[15px] shadow-card">{t(`errors.${read.code}`)}</p>
  if (read.data.items.length === 0) return <p className="text-[15px] text-muted-foreground">{t("postSearch.emptyTitle", { query: props.query })}</p>
  return <PostCardList posts={read.data.items.slice(0, EXPLORE_ALL_PER_NATURE)} membership={props.membership} label={t("postSearch.resultsLabel")} />
}

function NaturePreview(props: { nature: ExploreNature; query: string; membership: MembershipView; onOpen: () => void }) {
  const capabilities = useNatureCapabilities()
  const { nature, query } = props
  if (nature === "services") return capabilities.services ? <OfferResults preview useSearch={capabilities.services.useSearch} query={query} href={routes.serviceOffer} onOpen={props.onOpen} /> : null
  if (nature === "jobs") return capabilities.jobs ? <OfferResults preview useSearch={capabilities.jobs.useSearch} query={query} href={routes.jobOffer} onOpen={props.onOpen} /> : null
  if (nature === "members") return <MemberSearchResults query={query} limit={EXPLORE_ALL_PER_NATURE} />
  if (nature === "pages") return capabilities.pages ? <PagesPreview capability={capabilities.pages} query={query} onOpen={props.onOpen} /> : null
  if (nature === "groups") return capabilities.groups ? <GroupsResults capability={capabilities.groups} query={query} limit={EXPLORE_ALL_PER_NATURE} onOpen={props.onOpen} /> : null
  if (nature === "posts") return capabilities.posts ? <PostsPreview capability={capabilities.posts} query={query} membership={props.membership} /> : null
  return capabilities.tags ? <TagsResults capability={capabilities.tags} query={query} limit={EXPLORE_ALL_PER_NATURE} onOpen={props.onOpen} /> : null
}

/** Une rubrique de « Tout » : son titre, ses premiers résultats, et l'onglet de la nature. */
function AllSection(props: { nature: ExploreNature; query: string; membership: MembershipView; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  const id = useId()
  const label = t(EXPLORE_TAB_LABELS[props.nature])
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h2 id={id} className="text-lg font-semibold">{label}</h2>
      <NaturePreview {...props} />
      <NextLink
        href={routes.explore(props.nature)}
        replace
        scroll={false}
        onClick={props.onOpen}
        className="inline-flex min-h-10 items-center gap-1 self-start rounded-pill px-2 text-sm font-semibold text-primary hover:bg-muted focus-visible:shadow-focus"
      >
        {t("exploreSearch.seeAll", { nature: label })}
        <ArrowRightIcon className="size-4" aria-hidden />
      </NextLink>
    </section>
  )
}

/**
 * Les résultats de l'onglet affiché. `onOpen` : la personne ouvre un résultat ou une nature —
 * l'écran garde alors la recherche parmi les récentes de ce navigateur.
 */
export function ExploreResults(props: { tab: ExploreTab; natures: readonly ExploreNature[]; query: string; membership: MembershipView; onOpen: () => void }) {
  const { t } = useDiasporaGaT()
  if (props.tab !== "all") {
    return (
      <section aria-label={t(EXPLORE_TAB_LABELS[props.tab])} className="flex min-w-0 flex-col gap-3">
        <NatureFull nature={props.tab} query={props.query} membership={props.membership} onOpen={props.onOpen} />
      </section>
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {props.natures.map((nature) => <AllSection key={nature} nature={nature} query={props.query} membership={props.membership} onOpen={props.onOpen} />)}
    </div>
  )
}
