"use client"

/**
 * AS-09 (administration-ga/antsia#179) : « Annoncer aux adhérents ». Le bureau de l'association
 * (signataire vivant de la page, membre du groupe) écrit une fois : l'annonce est publiée dans le
 * groupe et chaque adhérent entré dans le groupe est prévenu dans sa cloche, sans le texte. Deux
 * annonces par semaine et par association au plus ; une annonce que la relecture retient ne prévient
 * personne, et l'écran le dit. Le geste n'apparaît qu'aux responsables que le fournisseur admet.
 *
 * NP-14 (sourdine par association) : un adhérent coupe les annonces de CETTE association, sans
 * quitter le groupe ni couper ses autres avis (« Couper les annonces », « Rétablir les annonces ») ;
 * la liste de ses sourdines vit dans les réglages des avis.
 */
import { Button, Card, Field, Textarea } from "@diaspora-ga/features"
import type { ActionErrorCode, AssociationAnnouncementMuteView, AssociationAnnouncementsCapability, AssociationGroupView, Loadable } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { zodResolver } from "@hookform/resolvers/zod"
import { BellOffIcon, BellRingIcon, MegaphoneIcon } from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

/** La longueur d'une publication du groupe (celle du composeur en texte). */
const ANNOUNCEMENT_MAX_LENGTH = 2000

const announcementSchema = z.object({ body: z.string().trim().min(1, "post_empty").max(ANNOUNCEMENT_MAX_LENGTH, "post_too_long") })
type AnnouncementValues = z.infer<typeof announcementSchema>

export function AssociationAnnouncement(props: { readonly group: AssociationGroupView; readonly announcements: AssociationAnnouncementsCapability }) {
  const standing = props.announcements.useStanding(props.group.groupId)
  if (standing.status !== "ready" || !standing.data.canAnnounce) return null
  return <AnnouncementForm group={props.group} announcements={props.announcements} />
}

function AnnouncementForm(props: { readonly group: AssociationGroupView; readonly announcements: AssociationAnnouncementsCapability }) {
  const { t } = useDiasporaGaT()
  const titleId = useId()
  const bodyId = useId()
  const [key, setKey] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ActionErrorCode | null>(null)
  const form = useForm<AnnouncementValues>({ resolver: zodResolver(announcementSchema), defaultValues: { body: "" } })

  async function submit(values: AnnouncementValues) {
    setBusy(true)
    setError(null)
    try {
      const result = await props.announcements.announce({ groupId: props.group.groupId, body: values.body, idempotencyKey: key })
      if (!result.ok) {
        setError(result.code)
        return
      }
      form.reset()
      setKey(crypto.randomUUID())
      toast.success(t(result.value.announced ? "associationActivities.announce.sent" : "associationActivities.announce.pending"))
    } catch {
      setError("unknown")
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4" aria-labelledby={titleId}>
      <h2 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
        <MegaphoneIcon aria-hidden className="size-5" />
        {t("associationActivities.announce.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("associationActivities.announce.lead")}</p>
      <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit(submit)}>
        <Field
          id={bodyId}
          label={t("associationActivities.announce.body")}
          hint={t("associationActivities.announce.hint")}
          error={form.formState.errors.body?.message ? t(`errors.${form.formState.errors.body.message}`) : undefined}
        >
          {(field) => <Textarea id={bodyId} rows={4} maxLength={ANNOUNCEMENT_MAX_LENGTH} disabled={busy} aria-invalid={field.invalid || undefined} aria-describedby={field.describedBy} {...form.register("body")} />}
        </Field>
        {error ? <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p> : null}
        <Button type="submit" className="self-start" disabled={busy} aria-busy={busy}>
          {t(busy ? "associationActivities.working" : "associationActivities.announce.submit")}
        </Button>
      </form>
    </Card>
  )
}

/**
 * NP-14 : « Couper les annonces » de l'association de ce groupe, pour soi, ou les rétablir. Visible de
 * l'adhérent que les annonces préviennent ; absent quand le fournisseur ne sert pas la sourdine.
 */
export function AssociationAnnouncementMuteToggle(props: { readonly group: AssociationGroupView; readonly announcements: AssociationAnnouncementsCapability }) {
  const { useMute, setMute } = props.announcements
  if (!useMute || !setMute) return null
  return <MuteToggle group={props.group} useMute={useMute} setMute={setMute} />
}

function MuteToggle(props: {
  readonly group: AssociationGroupView
  readonly useMute: (groupId: string) => Loadable<AssociationAnnouncementMuteView>
  readonly setMute: NonNullable<AssociationAnnouncementsCapability["setMute"]>
}) {
  const { t } = useDiasporaGaT()
  const mute = props.useMute(props.group.groupId)
  const [busy, setBusy] = useState(false)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  if (mute.status !== "ready" || !mute.data.canMute) return null
  const muted = mute.data.muted
  const toggle = async () => {
    if (busy) return
    setBusy(true)
    try {
      const result = await props.setMute({ pageId: props.group.pageId, muted: !muted })
      if (!mounted.current) return
      if (!result.ok) toast.error(t(`errors.${result.code}`))
      else toast.success(t(result.value.muted ? "associationActivities.mute.mutedToast" : "associationActivities.mute.unmutedToast"))
    } catch {
      if (mounted.current) toast.error(t("errors.unknown"))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  const Icon = muted ? BellRingIcon : BellOffIcon
  return (
    <Button variant="ghost" aria-pressed={muted} disabled={busy} aria-busy={busy} onClick={() => void toggle()} className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-left">
      <Icon aria-hidden />
      <span className="min-w-0 break-words">{t(muted ? "associationActivities.mute.unmute" : "associationActivities.mute.mute")}</span>
    </Button>
  )
}
