"use client"

/**
 * L'onglet « Prises de contact » de la gestion d'une page (IM-06 du plan 04). PROPRIÉTAIRE : ce lot.
 *
 * Le réglage d'accueil (un administrateur l'ouvre, sur une page vérifiée ou officielle ; tout
 * signataire le lit), puis les prises de contact reçues : motif, premier message, nom publié du
 * membre (il y a consenti), et les gestes que le serveur ouvre — accepter (la conversation s'ouvre,
 * la page y répond d'une seule voix), décliner par un motif fermé, clore. Le moteur relit le
 * signataire vivant à chaque lecture : qui ne signe plus pour la page lit l'onglet fermé.
 * IM-06 suite : l'équipe signale un premier message abusif par le circuit de modération du réseau
 * (nature `diasporaPageContact`) ; il est aussitôt masqué pour qui l'a signalé, et la modération
 * décide (un message retiré décline la prise de contact encore en attente).
 */
import { PAGE_CONTACT_DECLINE_REASONS, type PageContactDeclineReason } from "@diaspora-ga/domain"
import { Button, Card, EmptyState, Skeleton } from "@diaspora-ga/features"
import { usePageContacts, type ContentReportTarget, type PageContactsCapability, type PageContactView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { InboxIcon, UnplugIcon } from "lucide-react"
import { useId, useState } from "react"
import { toast } from "sonner"

import { ObjectConversationEntry } from "@/components/contextual-conversations"
import { ReportContentAction, ReportedContent } from "@/components/report-content-sheet"

const selectClass = "h-11 w-full rounded-field border border-input bg-card px-3 text-[15px] focus-visible:shadow-focus"

export function PageContactsPanel(props: { readonly pageId: string }) {
  const capability = usePageContacts()
  const { t } = useDiasporaGaT()
  if (capability === null) return <EmptyState icon={<UnplugIcon />} title={t("pageContacts.team.unavailable")} />
  return (
    <div className="flex flex-col gap-4">
      <PageContactSettings capability={capability} pageId={props.pageId} />
      <PageContactsList capability={capability} pageId={props.pageId} />
    </div>
  )
}

function PageContactSettings(props: { readonly capability: PageContactsCapability; readonly pageId: string }) {
  const { t } = useDiasporaGaT()
  const settings = props.capability.useSettings(props.pageId)
  const [busy, setBusy] = useState(false)
  if (settings.status === "loading") return <Skeleton className="h-24 w-full rounded-xl" />
  if (settings.status === "error") return <p role="alert" className="text-sm text-destructive">{t(`errors.${settings.code}`)}</p>
  if (settings.data === null) return null
  const { acceptsContacts, trustAllows, canManage } = settings.data
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      const result = await props.capability.setAccepts(props.pageId, !acceptsContacts)
      if (result.ok) toast.success(t("pageContacts.team.settings.saved"))
      else toast.error(t(`errors.${result.code}`))
    } catch {
      toast.error(t("errors.unknown"))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card className="flex flex-col items-start gap-2 p-5">
      <h2 className="text-lg font-bold">{t("pageContacts.team.settings.title")}</h2>
      <p className="text-sm">{t(acceptsContacts ? "pageContacts.team.settings.on" : "pageContacts.team.settings.off")}</p>
      {!trustAllows ? <p className="text-[13px] text-muted-foreground">{t("pageContacts.team.settings.trustRequired")}</p> : null}
      {canManage ? (
        trustAllows || acceptsContacts ? (
          <Button variant="outline" size="sm" className="min-h-11" disabled={busy} aria-busy={busy} onClick={() => void toggle()}>
            {t(acceptsContacts ? "pageContacts.team.settings.disable" : "pageContacts.team.settings.enable")}
          </Button>
        ) : null
      ) : (
        <p className="text-[13px] text-muted-foreground">{t("pageContacts.team.settings.adminOnly")}</p>
      )}
    </Card>
  )
}

function PageContactsList(props: { readonly capability: PageContactsCapability; readonly pageId: string }) {
  const { t } = useDiasporaGaT()
  const [cursor, setCursor] = useState<string | null>(null)
  const contacts = props.capability.useTeamContacts({ pageId: props.pageId, cursor })
  return (
    <section aria-labelledby="prises-de-contact" className="flex flex-col gap-3">
      <div>
        <h2 id="prises-de-contact" className="text-xl font-bold">{t("pageContacts.team.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("pageContacts.team.lead")}</p>
      </div>
      {contacts.status === "loading" ? (
        <Skeleton className="h-32 w-full rounded-xl" />
      ) : contacts.status === "error" ? (
        <p role="alert" className="text-sm text-destructive">{t(`errors.${contacts.code}`)}</p>
      ) : contacts.data === null || contacts.data.items.length === 0 ? (
        <EmptyState icon={<InboxIcon />} title={t("pageContacts.team.empty")} />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {contacts.data.items.map((contact) => <li key={contact.id}><PageContactCard capability={props.capability} contact={contact} /></li>)}
          </ul>
          {contacts.data.continueCursor !== null ? <MoreButton cursor={contacts.data.continueCursor} onMore={setCursor} /> : null}
        </>
      )}
    </section>
  )
}

function MoreButton(props: { readonly cursor: string; readonly onMore: (cursor: string) => void }) {
  const { t } = useDiasporaGaT()
  return <Button variant="outline" className="self-start" onClick={() => props.onMore(props.cursor)}>{t("pageContacts.team.more")}</Button>
}

function PageContactCard(props: { readonly capability: PageContactsCapability; readonly contact: PageContactView }) {
  const { t } = useDiasporaGaT()
  const id = useId()
  const { contact } = props
  const [busy, setBusy] = useState(false)
  const [declineReason, setDeclineReason] = useState<PageContactDeclineReason>("out_of_scope")
  const name = contact.requester?.displayName ?? t("pageContacts.team.anonymous")
  const act = async (gesture: "accept" | "decline" | "close") => {
    if (busy) return
    setBusy(true)
    try {
      if (gesture === "accept") {
        const result = await props.capability.accept(contact.id)
        if (result.ok) toast.success(t(result.value.threadId === null ? "pageContacts.team.acceptedNoThread" : "pageContacts.team.accepted"))
        else toast.error(t(`errors.${result.code}`))
        return
      }
      const result = gesture === "decline" ? await props.capability.decline(contact.id, declineReason) : await props.capability.close(contact.id)
      if (result.ok) toast.success(t(gesture === "decline" ? "pageContacts.team.declined" : "pageContacts.team.closed"))
      else toast.error(t(`errors.${result.code}`))
    } catch {
      toast.error(t("errors.unknown"))
    } finally {
      setBusy(false)
    }
  }
  const reportTarget: ContentReportTarget = { kind: "diasporaPageContact", id: contact.id }
  return (
    <ReportedContent target={reportTarget}>
      <Card className="flex min-w-0 flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">{t("pageContacts.team.from", { name })}</p>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[12px] font-semibold">{t(`pageContacts.entry.state.${contact.status}`)}</span>
        </div>
        <p className="text-[13px] text-muted-foreground">{t(`pageContacts.reason.${contact.reason}`)}</p>
        <p className="whitespace-pre-line break-words text-[15px]">{contact.message}</p>
        {contact.status === "declined" && contact.declineReason !== null ? <p className="text-[13px]">{t("pageContacts.declinedWith", { reason: t(`pageContacts.declineReason.${contact.declineReason}`) })}</p> : null}
        <div className="flex flex-wrap items-end gap-2">
          <ObjectConversationEntry object={{ kind: "diasporaPageContact", id: contact.id }} phase={contact.status === "accepted" ? "open" : contact.acceptedAt !== null ? "closed" : "not_open"} />
          {contact.actions.includes("accept") ? <Button size="sm" className="min-h-11" disabled={busy} onClick={() => void act("accept")}>{t("pageContacts.team.accept")}</Button> : null}
          {contact.actions.includes("decline") ? (
            <div className="flex flex-wrap items-end gap-2">
              <label htmlFor={`${id}-motif`} className="sr-only">{t("pageContacts.team.declineReasonLabel")}</label>
              <select id={`${id}-motif`} className={selectClass} value={declineReason} disabled={busy} onChange={(event) => setDeclineReason(event.target.value as PageContactDeclineReason)}>
                {PAGE_CONTACT_DECLINE_REASONS.map((reason) => <option key={reason} value={reason}>{t(`pageContacts.declineReason.${reason}`)}</option>)}
              </select>
              <Button variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void act("decline")}>{t("pageContacts.team.decline")}</Button>
            </div>
          ) : null}
          {contact.actions.includes("close") ? <Button variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void act("close")}>{t("pageContacts.team.close")}</Button> : null}
          <ReportContentAction target={reportTarget} />
        </div>
      </Card>
    </ReportedContent>
  )
}
