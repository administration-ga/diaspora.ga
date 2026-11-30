"use client"

import { Button, FolderTabsNav, Input } from "@diaspora-ga/features"
import {
  exploreNatures,
  exploreQueryOf,
  offeredExploreTab,
  useFeatureGate,
  useGroupSearchCapability,
  usePagesCapability,
  usePostSearchCapability,
  useTagCapability,
  useServices,
  useJobs,
  withRecentSearch,
  withoutRecentSearch,
  type ExploreTab,
  type MembershipView,
} from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { SearchIcon, XIcon } from "lucide-react"
import NextLink from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useId, useState } from "react"

import { AppShell } from "@/components/app-shell"
import { EXPLORE_TAB_LABELS, ExploreResults } from "@/components/explore-results"
import { Gate } from "@/components/gate"
import { hrefServed } from "@/lib/network-features"
import { readRecentSearches, writeRecentSearches } from "@/lib/recent-searches"
import { exploreTabOfSlug, routes } from "@/lib/routes"
import { MemberDirectory } from "./members-screen"

/** Attente après la dernière frappe : une recherche par intention, pas par lettre (comme l'annuaire). */
const SEARCH_DEBOUNCE_MS = 250

function useSettled<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return settled
}

/**
 * `/explorer` — chercher dans le réseau, par NATURE (SD-11) : un champ, puis des onglets (Tout ·
 * Membres · Pages · Groupes · Publications · Mots-dièse), chacun la recherche de sa nature ; un
 * onglet n'est offert que si son module est ouvert et sa capacité servie. L'onglet vit dans
 * l'adresse (`?onglet=`), les MOTS jamais : ils restent à l'écran, et parmi les recherches
 * récentes de ce navigateur (huit au plus, effacées à la déconnexion). Sans mots, la page
 * d'avant revient : l'annuaire des membres, les pages, les autres espaces du réseau.
 */
export function ExploreScreen() {
  return (
    <Gate require="member">
      {(session) => session.membership ? (
        <AppShell membership={session.membership}>
          <Explore key={session.membership.personId} membership={session.membership} />
        </AppShell>
      ) : null}
    </Gate>
  )
}

function Explore({ membership }: { membership: MembershipView }) {
  const { t } = useDiasporaGaT()
  const ids = useId()
  const gate = useFeatureGate()
  const pages = usePagesCapability()
  const postSearch = usePostSearchCapability()
  const groupSearch = useGroupSearchCapability()
  const tags = useTagCapability()
  const services = useServices()
  const jobs = useJobs()
  const params = useSearchParams()
  const natures = exploreNatures(gate, { pages: pages !== null, groups: groupSearch !== null, posts: postSearch !== null, tags: tags !== null, services: services !== null, jobs: jobs !== null })
  const tabs: readonly ExploreTab[] = ["all", ...natures]
  const tab = offeredExploreTab(exploreTabOfSlug(params.get("onglet")), tabs)
  const [input, setInput] = useState("")
  const query = exploreQueryOf(useSettled(input, SEARCH_DEBOUNCE_MS))
  const { personId } = membership
  // L'écran ne se rend qu'une session lue (la garde des pages), jamais au rendu serveur : le
  // stockage local se lit dès le premier rendu, une fois par personne (l'écran est clé par elle).
  const [recents, setRecents] = useState<readonly string[]>(() => readRecentSearches(personId))
  const keepRecents = (next: readonly string[]) => {
    setRecents(next)
    writeRecentSearches(personId, next)
  }
  const remember = (raw: string) => {
    const next = withRecentSearch(recents, raw)
    if (next.join("\n") !== recents.join("\n")) keepRecents(next)
  }

  const country = membership.facet.countryOfResidence
  const destinations = [
    { href: routes.services(), label: t("nav.services") },
    { href: routes.mutualAid(country), label: t("nav.community.mutualAid") },
    { href: routes.arrivalKit(country), label: t("nav.community.arrivalKit") },
    { href: routes.mentoring(country), label: t("nav.community.mentoring") },
    { href: routes.jobs(country), label: t("nav.community.jobs") },
  ].filter(({ href }) => hrefServed(gate, href))

  return (
    <>
      <header>
        <h1 className="font-display text-3xl font-bold">{t("explore.title")}</h1>
        <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{t("exploreSearch.lead")}</p>
      </header>

      <form
        role="search"
        aria-label={t("exploreSearch.label")}
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          remember(input)
        }}
      >
        <div className="relative">
          <label htmlFor={`${ids}-q`} className="sr-only">{t("exploreSearch.label")}</label>
          <SearchIcon aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={`${ids}-q`}
            type="search"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            maxLength={200}
            placeholder={t("exploreSearch.placeholder")}
            aria-describedby={`${ids}-aide`}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            className="border-transparent bg-muted pl-9"
          />
        </div>
        <p id={`${ids}-aide`} className="text-[13px] text-muted-foreground">{t("exploreSearch.hint")}</p>
      </form>

      {query === null ? (
        <>
          {recents.length > 0 ? (
            <RecentSearches
              list={recents}
              onPick={(search) => {
                setInput(search)
                remember(search)
              }}
              onRemove={(search) => keepRecents(withoutRecentSearch(recents, search))}
              onClear={() => keepRecents([])}
            />
          ) : null}
          <MemberDirectory membership={membership} compact searchable={false}>
            {gate.isOpen("pages") ? (
              <nav aria-label={t("explore.title")} className="flex flex-wrap items-center gap-2">
                <Button asChild variant="secondary" size="sm"><NextLink href={routes.pages()}>{t("pageBrowsing.allKinds")}</NextLink></Button>
              </nav>
            ) : null}
            {destinations.length > 0 ? (
              <details className="rounded-xl bg-muted px-4 py-3">
                <summary className="cursor-pointer font-semibold">{t("members.more")}</summary>
                <div className="mt-2 flex flex-wrap gap-2">{destinations.map(({ href, label }) => (
                  <Button key={href} asChild variant="ghost" size="sm"><NextLink href={href}>{label}</NextLink></Button>
                ))}</div>
              </details>
            ) : null}
          </MemberDirectory>
        </>
      ) : (
        <>
          <FolderTabsNav
            label={t("exploreSearch.tabsLabel")}
            items={tabs.map((id) => ({ id, label: t(EXPLORE_TAB_LABELS[id]), href: routes.explore(id), active: id === tab }))}
            renderLink={(item, className, children) => (
              <NextLink key={item.id} href={item.href} replace scroll={false} className={className} aria-current={item.active ? "page" : undefined} onClick={() => remember(query)}>
                {children}
              </NextLink>
            )}
          />
          <ExploreResults key={`${tab}:${query}`} tab={tab} natures={natures} query={query} membership={membership} onOpen={() => remember(query)} />
        </>
      )}
    </>
  )
}

/** Les recherches récentes de ce navigateur : relancer, retirer une, tout effacer. */
function RecentSearches(props: { list: readonly string[]; onPick: (search: string) => void; onRemove: (search: string) => void; onClear: () => void }) {
  const { t } = useDiasporaGaT()
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="text-lg font-semibold">{t("exploreSearch.recent.title")}</h2>
        <Button variant="ghost" size="sm" onClick={props.onClear}>{t("exploreSearch.recent.clear")}</Button>
      </div>
      <p className="text-[13px] text-muted-foreground">{t("exploreSearch.recent.hint")}</p>
      <ul className="flex flex-wrap gap-2">
        {props.list.map((search) => (
          <li key={search} className="inline-flex min-w-0 max-w-full items-center rounded-pill bg-muted">
            <button
              type="button"
              className="min-h-10 min-w-0 truncate rounded-pill px-3 text-left text-sm font-medium focus-visible:shadow-focus"
              aria-label={t("exploreSearch.recent.search", { query: search })}
              onClick={() => props.onPick(search)}
            >
              {search}
            </button>
            <button
              type="button"
              className="grid size-10 shrink-0 place-items-center rounded-pill text-muted-foreground hover:text-foreground focus-visible:shadow-focus"
              aria-label={t("exploreSearch.recent.remove", { query: search })}
              onClick={() => props.onRemove(search)}
            >
              <XIcon aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
