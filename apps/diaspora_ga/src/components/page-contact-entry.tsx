"use client"

/**
 * « Écrire » sur la fiche d'une page (IM-06 du plan 04, AS-07 du plan 07) : la prise de contact
 * acceptée par l'équipe. PROPRIÉTAIRE : ce lot.
 *
 * Le bouton n'existe que si la page accueille les prises de contact (réglage de ses
 * administrateurs, page vérifiée ou officielle) et que le lecteur n'est pas de son équipe. La
 * feuille demande un motif fermé, un premier message en texte seul et le consentement à montrer
 * son nom publié à l'équipe ; aucune coordonnée n'est échangée. Ensuite, l'entrée dit l'état de
 * la dernière prise de contact : en attente (retirer), acceptée (la conversation, où la page répond
 * d'une seule voix ; clore), déclinée (le motif fermé, sans nom de signataire), close.
 *
 * Idempotence : une clé STABLE pendant la vie de la feuille ; un double clic rend la même prise de
 * contact.
 */
import { normalizePageContactDraft, PAGE_CONTACT_MESSAGE_MAX, PAGE_CONTACT_REASONS, type PageContactReason } from "@diaspora-ga/domain"
import { Button, Checkbox, Field, Label, Sheet, SheetContent, Textarea } from "@diaspora-ga/features"
import { usePageContacts, type ActionErrorCode, type PageContactsCapability, type PageContactView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircle2Icon, MailIcon } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"
import { Controller, useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { ObjectConversationEntry } from "@/components/contextual-conversations"

const selectClass = "h-11 w-full rounded-field border border-input bg-card px-3 text-[15px] focus-visible:shadow-focus aria-invalid:border-destructive"

const contactSchema = z.object({
  reason: z.enum(PAGE_CONTACT_REASONS, { message: "page_contact_reason_invalid" }),
  message: z.string().trim().min(1, "page_contact_message_empty").max(PAGE_CONTACT_MESSAGE_MAX, "page_contact_message_too_long"),
  consent: z.boolean().refine((value) => value, { message: "page_contact_consent_required" }),
})

type ContactValues = z.infer<typeof contactSchema>

/** Une clé d'idempotence neuve, pour une nouvelle feuille. */
function newIdempotencyKey(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `contact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  }
}

/** L'entrée de la fiche ; rien sans fournisseur, ni pour l'équipe de la page. */
export function PageContactEntry(props: { readonly pageId: string; readonly pageName: string; readonly canWrite: boolean }) {
  const capability = usePageContacts()
  if (capability === null) return null
  return <PageContactEntryLoaded capability={capability} {...props} />
}

function PageContactEntryLoaded(props: { readonly capability: PageContactsCapability; readonly pageId: string; readonly pageName: string; readonly canWrite: boolean }) {
  const { t } = useDiasporaGaT()
  const entry = props.capability.useEntry(props.pageId)
  const [open, setOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)
  // L'entrée est secondaire : en chargement ou en panne, la fiche reste entière, sans elle.
  if (entry.status !== "ready" || entry.data === null || entry.data.ownTeam) return null
  const { accepts, contact } = entry.data
  if (contact !== null && (contact.status === "requested" || contact.status === "accepted")) return <PageContactState capability={props.capability} contact={contact} />
  if (!accepts) return contact === null ? null : <PageContactState capability={props.capability} contact={contact} />
  return (
    <div className="flex flex-col items-start gap-2">
      <Sheet open={open} onOpenChange={setOpen}>
        <Button
          variant="message"
          disabled={!props.canWrite}
          aria-haspopup="dialog"
          onClick={() => {
            setSheetKey((value) => value + 1)
            setOpen(true)
          }}
        >
          <MailIcon aria-hidden />
          {t(contact === null ? "pageContacts.entry.write" : "pageContacts.entry.writeAgain")}
        </Button>
        {open ? (
          <SheetContent title={t("pageContacts.sheet.title", { name: props.pageName })} description={t("pageContacts.sheet.lead")} closeLabel={t("pageContacts.sheet.cancel")}>
            <PageContactForm key={sheetKey} capability={props.capability} pageId={props.pageId} onClose={() => setOpen(false)} />
          </SheetContent>
        ) : null}
      </Sheet>
      {contact !== null ? <PageContactState capability={props.capability} contact={contact} /> : null}
      {!props.canWrite ? <p className="text-sm text-muted-foreground">{t("pageContacts.entry.statusInsufficient")}</p> : null}
    </div>
  )
}

/** L'état de ma dernière prise de contact, et ses gestes ouverts (retirer, clore). */
function PageContactState(props: { readonly capability: PageContactsCapability; readonly contact: PageContactView }) {
  const { t } = useDiasporaGaT()
  const [busy, setBusy] = useState(false)
  const { contact } = props
  const act = async (gesture: "withdraw" | "close") => {
    if (busy) return
    setBusy(true)
    try {
      const result = gesture === "withdraw" ? await props.capability.withdraw(contact.id) : await props.capability.close(contact.id)
      if (result.ok) toast.success(t(gesture === "withdraw" ? "pageContacts.entry.withdrawn" : "pageContacts.entry.closedDone"))
      else toast.error(t(`errors.${result.code}`))
    } catch {
      toast.error(t("errors.unknown"))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div role="status" className="flex min-w-0 flex-col items-start gap-2 rounded-lg bg-muted px-3 py-2 text-[13px]">
      <p className="font-semibold">{t(`pageContacts.entry.state.${contact.status}`)}</p>
      {contact.status === "requested" ? <p>{t("pageContacts.entry.pendingHint")}</p> : null}
      {contact.status === "accepted" ? <p>{t("pageContacts.entry.acceptedHint")}</p> : null}
      {contact.status === "declined" && contact.declineReason !== null ? <p>{t("pageContacts.declinedWith", { reason: t(`pageContacts.declineReason.${contact.declineReason}`) })}</p> : null}
      <div className="flex flex-wrap gap-2">
        {/* La conversation, où la page répond d'une seule voix ; le moteur relit la partie et la phase. */}
        <ObjectConversationEntry object={{ kind: "diasporaPageContact", id: contact.id }} phase={contact.status === "accepted" ? "open" : contact.acceptedAt !== null ? "closed" : "not_open"} />
        {contact.actions.includes("withdraw") ? <Button variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void act("withdraw")}>{t("pageContacts.entry.withdraw")}</Button> : null}
        {contact.actions.includes("close") ? <Button variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void act("close")}>{t("pageContacts.entry.close")}</Button> : null}
      </div>
    </div>
  )
}

function PageContactForm(props: { readonly capability: PageContactsCapability; readonly pageId: string; readonly onClose: () => void }) {
  const { t } = useDiasporaGaT()
  const id = useId()
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey)
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<ActionErrorCode | null>(null)
  const form = useForm<ContactValues>({ resolver: zodResolver(contactSchema), defaultValues: { reason: "question", message: "", consent: false } })
  const locked = useRef(false)
  const errors = form.formState.errors
  const message = (code: string | undefined) => (code ? t(`errors.${code}`) : undefined)

  const validatedSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    // Les règles du domaine avant l'envoi : sans coordonnée ni adresse exacte.
    const draft = normalizePageContactDraft(values)
    if (!draft.ok) return form.setError("message", { message: draft.code })
    try {
      const result = await props.capability.send({ pageId: props.pageId, reason: draft.value.reason, message: draft.value.message, shareIdentityWithPage: values.consent, idempotencyKey })
      if (result.ok) {
        setSent(true)
        toast.success(t("pageContacts.sheet.sent"))
        return
      }
      // Un autre corps sous la même clé : la feuille repart d'une clé neuve, sans rien deviner.
      if (result.code === "page_contact_idempotency_conflict") setIdempotencyKey(newIdempotencyKey())
      setFormError(result.code)
    } catch {
      setFormError("unknown")
    }
  })

  /** Un envoi à la fois ; un renvoi rejoue la même clé, donc la même prise de contact. */
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (locked.current) return
    locked.current = true
    try {
      await validatedSubmit(event)
    } finally {
      locked.current = false
    }
  }

  if (sent) {
    return (
      <div role="status" className="flex flex-col items-start gap-3">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2Icon aria-hidden className="size-5 text-primary" />
          {t("pageContacts.sheet.sent")}
        </p>
        <p className="text-sm">{t("pageContacts.entry.pendingHint")}</p>
        <Button variant="ghost" onClick={props.onClose}>{t("pageContacts.sheet.done")}</Button>
      </div>
    )
  }

  const busy = form.formState.isSubmitting
  return (
    <form noValidate className="flex min-w-0 flex-col gap-4" onSubmit={submit}>
      <Field id={`${id}-motif`} label={t("pageContacts.sheet.reason")} error={message(errors.reason?.message)}>
        {(field) => (
          <select id={field.id} aria-describedby={field.describedBy} aria-invalid={field.invalid || undefined} className={selectClass} disabled={busy} {...form.register("reason")}>
            {PAGE_CONTACT_REASONS.map((reason: PageContactReason) => <option key={reason} value={reason}>{t(`pageContacts.reason.${reason}`)}</option>)}
          </select>
        )}
      </Field>
      <Field id={`${id}-message`} label={t("pageContacts.sheet.message")} hint={t("pageContacts.sheet.messageHint", { max: PAGE_CONTACT_MESSAGE_MAX })} error={message(errors.message?.message)}>
        {(field) => (
          <Textarea id={field.id} rows={5} maxLength={PAGE_CONTACT_MESSAGE_MAX} aria-describedby={field.describedBy} aria-invalid={field.invalid || undefined} disabled={busy} {...form.register("message")} />
        )}
      </Field>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-start gap-3">
          <Controller
            control={form.control}
            name="consent"
            render={({ field }) => (
              <Checkbox
                id={`${id}-consentement`}
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
                aria-invalid={errors.consent ? true : undefined}
                aria-describedby={errors.consent ? `${id}-consentement-erreur` : undefined}
                disabled={busy}
              />
            )}
          />
          <Label htmlFor={`${id}-consentement`} className="font-normal leading-snug">{t("pageContacts.sheet.consent")}</Label>
        </div>
        {errors.consent?.message ? <p id={`${id}-consentement-erreur`} role="alert" className="text-[13px] font-medium text-destructive">{message(errors.consent.message)}</p> : null}
      </div>
      {formError ? <p role="alert" className="text-sm font-medium text-destructive">{t(`errors.${formError}`)}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="message" type="submit" disabled={busy} aria-busy={busy}>{t(busy ? "pageContacts.sheet.sending" : "pageContacts.sheet.submit")}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={props.onClose}>{t("pageContacts.sheet.cancel")}</Button>
      </div>
    </form>
  )
}
