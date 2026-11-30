"use client"

/**
 * NP-14 (sourdine par association, suite d'AS-09) — la ligne des réglages des avis : les
 * associations dont j'ai coupé les annonces, et « Rétablir ». Une préférence de la personne, bornée
 * au réseau par le fournisseur ; l'adhésion au groupe et les autres avis ne changent pas. La section
 * ne se montre que s'il y a quelque chose à rétablir (le geste de couper vit dans le groupe).
 * Une association qui ne se lit plus d'ici garde sa ligne, sans nom, et se rétablit quand même.
 */
import { Button, Card, formatDate } from "@diaspora-ga/features"
import { useAssociationGroups, type AssociationActivityPage, type AssociationAnnouncementsCapability, type Loadable, type MutedAssociationView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { BellRingIcon } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import { toast } from "sonner"

/** L'ancre de la section, dans la sous-vue « Affichage et notifications ». */
export const ANNOUNCEMENT_MUTES_ANCHOR = "annonces-associations"

type MutedReader = (cursor: string | null) => Loadable<AssociationActivityPage<MutedAssociationView>>
type MuteWriter = NonNullable<AssociationAnnouncementsCapability["setMute"]>

export function AssociationAnnouncementMutesSettings() {
  const announcements = useAssociationGroups()?.announcements
  const useMuted = announcements?.useMutedAssociations
  const setMute = announcements?.setMute
  if (!useMuted || !setMute) return null
  return <MutesSection useMuted={useMuted} setMute={setMute} />
}

function MutesSection(props: { readonly useMuted: MutedReader; readonly setMute: MuteWriter }) {
  const { t } = useDiasporaGaT()
  const titleId = useId()
  // La première fenêtre décide si la section a quelque chose à dire ; les suivantes s'ajoutent sous elle.
  const first = props.useMuted(null)
  const [cursors, setCursors] = useState<readonly string[]>([])
  if (first.status !== "ready" || first.data.items.length === 0) return null
  return (
    <section id={ANNOUNCEMENT_MUTES_ANCHOR} aria-labelledby={titleId} className="scroll-mt-20">
      <Card className="flex min-w-0 flex-col gap-4 p-5">
        <div>
          <h2 id={titleId} className="text-xl font-bold">{t("settings.announcementMutes.title")}</h2>
          <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t("settings.announcementMutes.lead")}</p>
        </div>
        <ul className="flex flex-col gap-2">
          <MutedRows page={first.data} setMute={props.setMute} />
          {cursors.map((cursor) => <MutedWindow key={cursor} cursor={cursor} useMuted={props.useMuted} setMute={props.setMute} />)}
        </ul>
        <MoreMuted first={first.data} cursors={cursors} useMuted={props.useMuted} onMore={(cursor) => setCursors((current) => [...current, cursor])} />
      </Card>
    </section>
  )
}

/** Une fenêtre suivante, lue à son curseur. */
function MutedWindow(props: { readonly cursor: string; readonly useMuted: MutedReader; readonly setMute: MuteWriter }) {
  const window = props.useMuted(props.cursor)
  if (window.status !== "ready") return null
  return <MutedRows page={window.data} setMute={props.setMute} />
}

/** « Afficher plus » tant que la dernière fenêtre lue n'est pas la dernière. */
function MoreMuted(props: { readonly first: AssociationActivityPage<MutedAssociationView>; readonly cursors: readonly string[]; readonly useMuted: MutedReader; readonly onMore: (cursor: string) => void }) {
  const { t } = useDiasporaGaT()
  const last = props.cursors[props.cursors.length - 1] ?? null
  const lastWindow = props.useMuted(last)
  const page = last === null ? props.first : lastWindow.status === "ready" ? lastWindow.data : null
  if (page === null || page.continueCursor === null) return null
  const next = page.continueCursor
  return <Button variant="outline" className="self-start" onClick={() => props.onMore(next)}>{t("settings.announcementMutes.more")}</Button>
}

function MutedRows(props: { readonly page: AssociationActivityPage<MutedAssociationView>; readonly setMute: MuteWriter }) {
  return <>{props.page.items.map((row) => <MutedRow key={row.pageId} row={row} setMute={props.setMute} />)}</>
}

function MutedRow(props: { readonly row: MutedAssociationView; readonly setMute: MuteWriter }) {
  const { t, locale } = useDiasporaGaT()
  const [busy, setBusy] = useState(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const name = props.row.page?.name ?? t("settings.announcementMutes.unnamed")
  const restore = async () => {
    if (busy) return
    setBusy(true)
    try {
      const result = await props.setMute({ pageId: props.row.pageId, muted: false })
      if (!mounted.current) return
      if (result.ok) toast.success(t("settings.announcementMutes.restored"))
      else toast.error(t(`errors.${result.code}`))
    } catch {
      if (mounted.current) toast.error(t("errors.unknown"))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2">
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold">{name}</p>
        <p className="text-[13px] text-muted-foreground">{t("settings.announcementMutes.since", { date: formatDate(props.row.mutedAt, locale) })}</p>
      </div>
      <Button variant="outline" size="sm" className="min-h-11" disabled={busy} aria-busy={busy} aria-label={t("settings.announcementMutes.restoreOf", { name })} onClick={() => void restore()}>
        <BellRingIcon aria-hidden />
        {t("settings.announcementMutes.restore")}
      </Button>
    </li>
  )
}
