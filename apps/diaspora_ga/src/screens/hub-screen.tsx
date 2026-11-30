"use client"

import { parseResidenceCountry, type CountryCode } from "@diaspora-ga/domain"
import {
  AssociationCard,
  Button,
  Card,
  CommunityTabSwitcher,
  CompanyCard,
  CountryMonument,
  CountrySwitch,
  EmptyState,
  EventCard,
  FloatingNotice,
  FolderTabs,
  FolderTabsContent,
  OfficialPageCard,
  Skeleton,
  StatCounter,
  cn,
  countryName,
} from "@diaspora-ga/features"
import {
  useCountryHub,
  useFeatureGate,
  useOptionalDataSource,
  type CountryHubView,
  type HubPagesQuery,
  type HubPagesView,
  type MembershipView,
  type PagesCapability,
  type PagesRetry,
  type PageView,
} from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { ArrowLeftRightIcon, ArrowRightIcon, CalendarDaysIcon, CompassIcon, GlobeIcon, HourglassIcon, NewspaperIcon, StoreIcon, UsersRoundIcon } from "lucide-react"
import NextLink from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { type ReactNode, useLayoutEffect, useRef, useState } from "react"

import { HubMutualAidBlock } from "@/components/aid-on-the-way"
import { AppShell, useComposer } from "@/components/app-shell"
import { CommunityShortcuts, communityShortcutsOffered } from "@/components/community-shortcuts"
import { FeedPages } from "@/components/feed-pages"
import { ArrivalCard } from "@/components/arrival-card"
import { Gate } from "@/components/gate"
import { HubAbout, HubCountersNote, hubCountersMeasured } from "@/components/hub-about"
import { Retryable } from "@/components/retryable"
import { countryEventsReader, HubEventsTab } from "@/components/hub-events"
import { HubJobsTab } from "@/components/job-hub-tab"
import { StatusBanner } from "@/components/status-banner"
import { hubTabsOffered } from "@/lib/hub-tabs"
import { routes } from "@/lib/routes"

/**
 * `/pays/[iso]` — le hub d'un pays (EXF-DG-15/16, E02, l'écran le plus important du projet).
 * Sur tout hub, celui de la résidence comme celui d'un pays consulté, les rubriques
 * de la vie communautaire s'ouvrent sur le pays du hub (HB-04).
 */
export function HubScreen(props: { iso: string }) {
  return (
    <Gate require="member">
      {(session) =>
        session.membership ? (
          <AppShell membership={session.membership}>
            <Hub iso={props.iso} membership={session.membership} />
          </AppShell>
        ) : null
      }
    </Gate>
  )
}

function Hub(props: { iso: string; membership: MembershipView }) {
  const { t, locale } = useDiasporaGaT()
  const parsed = parseResidenceCountry(props.iso)
  if (!parsed.ok) {
    return (
      <EmptyState
        icon={<CompassIcon />}
        title={t("hub.notFoundTitle")}
        description={t("hub.notFoundBody")}
        action={<CountryJump membership={props.membership} label={t("hub.chooseCountry")} />}
      />
    )
  }
  // UX-09 : « Recharger » relance la lecture du hub, sans recharger la page.
  return <Retryable>{(retry) => <HubContent country={parsed.value} membership={props.membership} locale={locale} retry={retry} />}</Retryable>
}

function CountryJump(props: { membership: MembershipView; label: string; current?: CountryCode; compact?: boolean }) {
  const { t } = useDiasporaGaT()
  const router = useRouter()
  return (
    <CountrySwitch
      value={props.current ?? null}
      onChange={(code) => router.push(routes.hub(code))}
      title={t("hub.switchTitle")}
      description={t("hub.switchDescription")}
      rememberKey="diaspora-ga:hubs:recents"
      home={props.membership.facet.countryOfResidence}
      trigger={
        <Button variant="outline" className={props.compact ? "max-[419px]:size-11 max-[419px]:px-0" : undefined}>
          <ArrowLeftRightIcon aria-hidden />
          <span className={props.compact ? "max-[419px]:sr-only" : undefined}>{props.label}</span>
        </Button>
      }
    />
  )
}

interface HubContentProps {
  readonly country: CountryCode
  readonly retry: () => void
  readonly membership: MembershipView
  readonly locale: string
}

/**
 * Les pages du hub se lisent par la capacité « pages » quand le fournisseur la
 * sert (pages réellement publiées et lisibles du pays, bornées par nature) ;
 * sinon, celles que le hub joint lui-même. La source ne change pas pendant la vie
 * de l'arbre : chaque branche garde l'ordre de ses hooks.
 */
function HubContent(props: HubContentProps) {
  const source = useOptionalDataSource()
  const capability = source?.pages ?? null
  return capability ? <HubWithPages {...props} capability={capability} /> : <HubBody {...props} pages={null} />
}

function HubWithPages(props: HubContentProps & { readonly capability: PagesCapability }) {
  const pages = props.capability.useHubPages(props.country)
  return <HubBody {...props} pages={pages} />
}

const NOTHING_MORE: HubPagesView["more"] = { officialPages: false, associations: false, companies: false }

/** Sans capacité : les listes que le hub joint (démonstration), sans suite annoncée. */
function pagesOfHub(hub: CountryHubView): HubPagesQuery {
  return {
    status: "ready",
    data: { country: hub.country, officialPages: hub.officialPages, associations: hub.associations, companies: hub.companies, more: NOTHING_MORE },
  }
}

function HubBody(props: HubContentProps & { readonly pages: HubPagesQuery | null }) {
  const { t } = useDiasporaGaT()
  const searchParams = useSearchParams()
  const hub = useCountryHub(props.country)
  const composer = useComposer()
  const name = countryName(props.country, props.locale)
  const isHome = props.country === props.membership.facet.countryOfResidence
  const now = Date.now()
  // ADR-0041 du moteur : les compteurs des modules fermés sur le réseau ne s'affichent pas.
  const features = useFeatureGate()
  const pagesOpen = features.isOpen("pages")
  const eventsCounted = hub.status === "ready" && hub.data.eventsSource !== "unmeasured" && features.isOpen("groupsAndEvents")
  const counterColumns = 1 + (pagesOpen ? 2 : 0) + (eventsCounted ? 1 : 0)

  return (
    <>
      <header className="overflow-hidden rounded-2xl bg-card shadow-card">
        {/* CH-832 lot 6 : au téléphone, l'en-tête se resserre pour laisser le contenu dans le premier écran. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3 p-4 min-[420px]:grid-cols-[auto_minmax(0,1fr)] md:flex md:flex-row md:items-end md:gap-4 md:p-6">
          <CountryMonument country={props.country} className="text-[48px] min-[420px]:text-[64px]" />
          <div className="min-w-0 pb-1">
            <h1 className="font-display text-xl font-bold leading-tight min-[360px]:text-2xl min-[420px]:text-3xl md:text-4xl">{t("hub.title", { country: name })}</h1>
            {hub.status === "ready" ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold">
                <span aria-hidden className={hub.data.open ? "size-2 rounded-full bg-[var(--success)]" : "size-2 rounded-full bg-[var(--warning)]"} />
                {hub.data.open ? t("hub.open") : t("hub.notOpen")}
              </p>
            ) : null}
          </div>
          {/* Sous 420 px, le bouton se replie en icône à côté du titre ; son nom reste « Changer de pays ». */}
          <div className="flex flex-wrap gap-2 self-start min-[420px]:col-span-2 min-[420px]:self-auto md:ml-auto md:self-end">
            <CountryJump membership={props.membership} label={t("hub.switch")} current={props.country} compact />
          </div>
        </div>
        {/* HB-05 : un compteur du moteur sans date de passage n'est pas mesuré ; il ne s'affiche pas. */}
        {hub.status === "ready" && !hub.data.counters.dormant && hubCountersMeasured(hub.data) ? (
          <div className={cn("grid gap-x-4 gap-y-3 border-t border-border bg-[var(--ink-50)] px-4 py-3 md:gap-4 md:px-6 md:py-4", counterColumns === 1 ? "grid-cols-1" : "grid-cols-2", counterColumns === 4 ? "sm:grid-cols-4" : counterColumns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            <StatCounter value={hub.data.counters.members} label={t("hub.counters.members")} />
            {pagesOpen ? <StatCounter value={hub.data.counters.associations} label={t("hub.counters.associations")} /> : null}
            {pagesOpen ? <StatCounter value={hub.data.counters.companies} label={t("hub.counters.companies")} /> : null}
            {/* Non mesurés (EV-02), les évènements n'ont pas de nombre : jamais un zéro de façade. */}
            {eventsCounted ? <StatCounter value={hub.data.counters.upcomingEvents} label={t("hub.counters.events")} /> : null}
          </div>
        ) : null}
        {/* HB-04 : les rubriques du pays du hub, le pays consulté compris ; la résidence ne change pas.
            ADR-0041 du moteur : seulement celles des modules ouverts ; aucune, aucun bandeau. */}
        {communityShortcutsOffered(features) ? (
          <div className="border-t border-border px-2 py-1 md:px-3">
            <CommunityShortcuts country={props.country} />
          </div>
        ) : null}
        {/* CH-832 lot 6 : « À propos » ferme l'en-tête ; la date et la portée des compteurs s'y lisent. */}
        {hub.status === "ready" ? (
          <HubAbout
            inHeader
            open={hub.data.open}
            countryLabel={name}
            countersNote={
              !hub.data.counters.dormant && hubCountersMeasured(hub.data) ? (
                <div className="flex flex-col gap-0.5">
                  {hub.data.countersSource === "demo" ? <p className="text-[11px] text-muted-foreground">{t("hub.countersDemo")}</p> : null}
                  <HubCountersNote computedAt={hub.data.countersComputedAt} />
                </div>
              ) : null
            }
          />
        ) : null}
      </header>

      {searchParams.get("bienvenue") === "1" && isHome ? (
        <FloatingNotice
          role="status"
          tone="info"
          icon={<GlobeIcon />}
          heading={t("hub.welcomeTitle", { name: props.membership.displayName })}
          dismissLabel={t("notice.dismiss")}
        >
          {t("hub.welcomeBody")}
        </FloatingNotice>
      ) : null}

      {isHome ? <StatusBanner membership={props.membership} /> : null}
      {/* CH-863 : un nouveau membre venu de consulat.ga arrive sur le hub de son pays, pas sur le fil. */}
      {isHome ? <ArrivalCard membership={props.membership} /> : null}

      {hub.status === "ready" && !hub.data.open ? (
        <FloatingNotice role="note" tone="pending" icon={<HourglassIcon />} heading={t("hub.notOpen")} dismissLabel={t("notice.dismiss")}>
          {t("hub.notOpenNotice", { country: name })}
        </FloatingNotice>
      ) : null}

      {/* ET-09 : l'entraide du pays du hub — ses dernières questions ouvertes, quand il y en a. */}
      <HubMutualAidBlock country={props.country} countryLabel={name} />

      {hub.status === "loading" ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : hub.status === "error" ? (
        <Card role="alert" className="flex flex-col items-start gap-3 p-4">
          <div>
            <h2 className="font-semibold">{t("hub.errorTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("hub.errorBody")}</p>
          </div>
          <Button variant="outline" onClick={props.retry}>{t("hub.reload")}</Button>
        </Card>
      ) : (
        <HubSections
          hub={hub.data}
          pages={props.pages ?? pagesOfHub(hub.data)}
          country={props.country}
          countryLabel={name}
          membership={props.membership}
          isHome={isHome}
          now={now}
          composer={composer}
        />
      )}
    </>
  )
}

function HubSections(props: {
  hub: CountryHubView
  pages: HubPagesQuery
  country: CountryCode
  countryLabel: string
  membership: MembershipView
  isHome: boolean
  now: number
  composer: ReturnType<typeof useComposer>
}) {
  const { t } = useDiasporaGaT()
  const { hub, pages, composer } = props
  const name = props.countryLabel
  const source = useOptionalDataSource()
  // L'onglet « Emploi » n'apparaît que si le fournisseur sert la capacité (DG-025).
  const jobs = source?.jobs ?? null
  // HB-02 : les évènements du pays se lisent par la capacité des évènements d'association, quand le fournisseur la sert.
  const countryEvents = countryEventsReader(source?.associationEvents ?? null)
  // ADR-0041 du moteur : les onglets des modules fermés sur le réseau ne s'offrent pas ; les actus restent.
  // La table des volets (`lib/hub-tabs`) est celle que lit aussi l'offre de « Communautés » (N-01).
  const features = useFeatureGate()
  const pagesOpen = features.isOpen("pages")
  const eventsOpen = features.isOpen("groupsAndEvents")
  const tabs = hubTabsOffered((feature) => (feature === "jobs" ? jobs !== null : features.isOpen(feature)))
  return (
    <>
      {pagesOpen && pages.status === "ready" && pages.data.officialPages.length > 0 ? (
        <section aria-labelledby="hub-officiel" className="stagger-rise flex flex-col gap-3">
          <h2 id="hub-officiel" className="font-display text-xl font-bold">
            {t("hub.official")}
          </h2>
          {pages.data.officialPages.map((page) => (
            <OfficialPageCard key={page.id} page={page} />
          ))}
          {pages.data.more.officialPages ? <MorePagesLink /> : null}
        </section>
      ) : null}

      {/* N-02 : le premier volet offert s'ouvre d'emblée — les structures du pays quand les pages sont ouvertes. */}
      <FolderTabs defaultValue={tabs[0] ?? "actus"}>
        {/* Les actus seules : pas d'onglet unique à choisir. */}
        {tabs.length > 1 ? <CommunityTabSwitcher tabs={tabs} label={t("hub.tabsLabel", { country: name })} /> : null}
        <FolderTabsContent value="actus" className="flex flex-col gap-4">
          <FeedPages
            membership={props.membership}
            scope="mon_pays"
            hubCountry={props.country}
            now={props.now}
            emptyFallback={hub.counters.dormant ? (
              <EmptyState icon={<CompassIcon />} title={t("hub.dormantTitle", { country: name })} description={t("hub.dormantBody")} />
            ) : (
              <EmptyState
                icon={<NewspaperIcon />}
                title={t("hub.emptyPosts", { country: name })}
                description={t("hub.emptyPostsBody")}
                action={composer.canPublish && props.isHome ? <Button onClick={composer.open}>{t("feed.empty.action")}</Button> : undefined}
              />
            )}
          />
        </FolderTabsContent>
        {eventsOpen ? (
        <FolderTabsContent value="evenements" className="stagger-rise flex flex-col gap-3">
          {/* La démonstration joint au hub ses évènements fictifs, d'un autre modèle (catégorie, ville, portée) que EV-05 réunira. */}
          {hub.eventsSource === "demo" ? (
            hub.events.length === 0 ? (
              <EmptyState icon={<CalendarDaysIcon />} title={t("hub.emptyEvents", { country: name })} description={t("hub.emptyEventsBody")} />
            ) : (
              hub.events.map((event, index) => (
                <EventCard key={event.id} event={event} now={props.now} hubCountry={props.country} variant={index === 0 ? "wide" : "compact"} />
              ))
            )
          ) : countryEvents ? (
            <HubEventsTab read={countryEvents} country={props.country} countryLabel={name} />
          ) : (
            <HubEventsUnlisted country={props.country} />
          )}
        </FolderTabsContent>
        ) : null}
        {pagesOpen ? (
        <>
        <FolderTabsContent value="associations" className="stagger-rise grid gap-3 sm:grid-cols-2">
          <HubPageList
            pages={pages}
            pick={(data) => ({ rows: data.associations, more: data.more.associations })}
            directoryHref={routes.pages({ ownerKind: "association", country: props.country })}
            card={(page) => <AssociationCard key={page.id} page={page} />}
            empty={
              <EmptyState
                className="sm:col-span-2"
                icon={<UsersRoundIcon />}
                title={t("hub.emptyAssociations", { country: name })}
                description={t("hub.emptyAssociationsBody")}
              />
            }
          />
        </FolderTabsContent>
        <FolderTabsContent value="entreprises" className="stagger-rise grid gap-3 sm:grid-cols-2">
          <HubPageList
            pages={pages}
            pick={(data) => ({ rows: data.companies, more: data.more.companies })}
            directoryHref={routes.pages({ ownerKind: "company", country: props.country })}
            card={(page) => <CompanyCard key={page.id} page={page} />}
            empty={
              <EmptyState
                className="sm:col-span-2"
                icon={<StoreIcon />}
                title={t("hub.emptyCompanies", { country: name })}
                description={t("hub.emptyCompaniesBody")}
              />
            }
          />
        </FolderTabsContent>
        </>
        ) : null}
        {jobs ? (
          <FolderTabsContent value="emploi" className="flex flex-col gap-3">
            <HubJobsTab jobs={jobs} country={props.country} countryLabel={name} />
          </FolderTabsContent>
        ) : null}
      </FolderTabs>
    </>
  )
}

/**
 * Un fournisseur qui ne lit pas les évènements d'un pays : l'onglet ne prétend
 * pas qu'il n'y en a aucun. Il dit où ils se trouvent : sur la page de chaque
 * association du pays, et dans l'agenda de qui s'y est inscrit (EV-02).
 */
function HubEventsUnlisted(props: { country: CountryCode }) {
  const { t } = useDiasporaGaT()
  return (
    <EmptyState
      icon={<CalendarDaysIcon />}
      title={t("hub.eventsUnlistedTitle")}
      description={t("hub.eventsUnlistedBody")}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <NextLink href={routes.pages({ ownerKind: "association", country: props.country })}>
              <UsersRoundIcon aria-hidden />
              {t("hub.eventsUnlistedAssociations")}
            </NextLink>
          </Button>
          <Button asChild variant="ghost">
            <NextLink href={routes.agenda()}>
              <CalendarDaysIcon aria-hidden />
              {t("eventCalendar.agendaTitle")}
            </NextLink>
          </Button>
        </div>
      }
    />
  )
}

/**
 * Une liste de pages du hub, dans ses quatre états : chargement, erreur traduite
 * (avec reprise si le fournisseur en a une), vide réel, pages lues. Une liste
 * vide dont la fenêtre bornée n'a pas tout vu ne se dit pas « vide » : elle
 * renvoie à l'annuaire.
 */
function HubPageList(props: {
  pages: HubPagesQuery
  pick: (data: HubPagesView) => { rows: readonly PageView[]; more: boolean }
  card: (page: PageView) => ReactNode
  empty: ReactNode
  directoryHref?: string
}) {
  const { t } = useDiasporaGaT()
  const { pages } = props
  if (pages.status === "loading") {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-3 sm:col-span-2">
        <span className="sr-only">{t("common.pleaseWait")}</span>
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    )
  }
  if (pages.status === "error") return <HubPagesError {...(pages.retry ? { retry: pages.retry } : {})} />
  const { rows, more } = props.pick(pages.data)
  if (rows.length === 0 && !more) return <>{props.empty}</>
  if (rows.length === 0) {
    return (
      <Card className="flex flex-col items-start gap-3 p-4 sm:col-span-2">
        <p className="text-sm text-muted-foreground">{t("hub.pagesElsewhere")}</p>
        <MorePagesLink {...(props.directoryHref ? { href: props.directoryHref } : {})} />
      </Card>
    )
  }
  return (
    <>
      {rows.map((page) => props.card(page))}
      {more ? <MorePagesLink className="sm:col-span-2" {...(props.directoryHref ? { href: props.directoryHref } : {})} /> : null}
    </>
  )
}

function MorePagesLink(props: { className?: string; href?: string }) {
  const { t } = useDiasporaGaT()
  return (
    <NextLink
      href={props.href ?? routes.pages()}
      className={cn("inline-flex min-h-10 items-center gap-1 self-start rounded-pill px-2 text-sm font-semibold text-primary hover:bg-muted focus-visible:shadow-focus", props.className)}
    >
      {t("hub.morePages")}
      <ArrowRightIcon className="size-4" aria-hidden />
    </NextLink>
  )
}

function HubPagesError(props: { retry?: PagesRetry }) {
  const { t } = useDiasporaGaT()
  const [retrying, setRetrying] = useState(false)
  const active = useRef(false)
  useLayoutEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const retry = props.retry
  const again = async () => {
    if (!retry || retrying) return
    setRetrying(true)
    try {
      await retry()
    } catch {
      // La lecture garde son erreur traduite.
    } finally {
      if (active.current) setRetrying(false)
    }
  }
  return (
    <Card role="alert" className="flex flex-col items-start gap-3 p-4 sm:col-span-2">
      <p className="text-sm">{t("hub.pagesError")}</p>
      {retry ? (
        <Button variant="outline" disabled={retrying} aria-busy={retrying} onClick={() => void again()}>
          {t("hub.pagesRetry")}
        </Button>
      ) : null}
    </Card>
  )
}
