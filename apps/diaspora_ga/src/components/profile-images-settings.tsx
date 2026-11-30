"use client"

import { Button, Card, Skeleton } from "@diaspora-ga/features"
import { useDataSource, useProfile, type MembershipView, type ProfileImagesActions } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"

import { ProfileImagesEditor } from "./profile-images-editor"
import { Retryable } from "./retryable"

/** Les images appartiennent au profil commun ; aucune commande globale de retrait ou de confidentialité. */
export function ProfileImagesSettings(props: { membership: MembershipView }) {
  const source = useDataSource()
  const { t } = useDiasporaGaT()
  const actions = source.profileImages
  if (source.kind !== "engine" || !actions) return null

  return (
    <section id="images" aria-labelledby="images-titre" className="scroll-mt-20">
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 id="images-titre" className="font-display text-xl font-bold">{t("profile.images.title")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("profile.images.shared")}</p>
        </div>
        {props.membership.canPublish ? (
          <Retryable>{(retry) => <OwnProfileImages key={props.membership.personId} membership={props.membership} actions={actions} retry={retry} />}</Retryable>
        ) : <p className="text-sm text-muted-foreground">{t("profile.images.readOnly")}</p>}
      </Card>
    </section>
  )
}

function OwnProfileImages(props: { membership: MembershipView; actions: ProfileImagesActions; retry: () => void }) {
  const { t } = useDiasporaGaT()
  const profile = useProfile(props.membership.handle)
  if (profile.status === "loading") return (
    <div role="status"><span className="sr-only">{t("common.pleaseWait")}</span><Skeleton className="h-32 w-full rounded-xl" /></div>
  )
  if (profile.status === "error") return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>{t("profile.errorBody")}</p>
      <Button variant="outline" onClick={props.retry}>{t("profile.reload")}</Button>
    </div>
  )
  if (!profile.data?.isSelf || profile.data.personId !== props.membership.personId) {
    return <p className="text-sm text-muted-foreground">{t("profile.images.unavailable")}</p>
  }
  return <ProfileImagesEditor avatar={profile.data.avatar} cover={profile.data.cover} actions={props.actions} />
}
