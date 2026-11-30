"use client"

import { Card, ViewFrame, ViewPane } from "@diaspora-ga/features"
import type { MembershipView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { MEMBER_MENU_ICONS } from "@diaspora-ga/features/navigation"
import { ChevronRightIcon } from "lucide-react"
import NextLink from "next/link"

import { AppShell, useMemberMenuOf } from "@/components/app-shell"
import { Gate } from "@/components/gate"
import { memberMenuHref } from "@/lib/member-menu"

/**
 * `/mon-espace` — « Mon espace » (C-01, vague 1, 30/11/2026), sur le modèle d'iProfil de l'espace agent
 * (une grille de cartes) : les entrées personnelles et celles des responsables du menu partagé, chacune
 * en carte vers son adresse, qui reste la même. Une carte n'existe que si le menu partagé l'offre (module
 * ouvert, contenu ou rôle) : l'aperçu d'admin.diaspora.ga dit donc vrai. Une vue : la page tient l'écran,
 * la grille défile seule dans son volet.
 */
export function MySpaceScreen() {
  return (
    <Gate require="member">
      {(session) => (session.membership ? (
        <AppShell membership={session.membership} layout="view">
          <MySpaceCards membership={session.membership} />
        </AppShell>
      ) : null)}
    </Gate>
  )
}

/** Le corps de « Mon espace » : l'en-tête et la grille des cartes (la coque le monte ; les tests de la coque aussi). */
export function MySpaceCards(props: { readonly membership: MembershipView }) {
  const { t } = useDiasporaGaT()
  const menu = useMemberMenuOf(props.membership)
  return (
    <ViewFrame
      className="gap-4"
      header={
        <header className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold">{t("mySpace.title")}</h1>
          <p className="text-[15px] leading-relaxed text-muted-foreground">{t("mySpace.lead")}</p>
        </header>
      }
    >
      <ViewPane label={t("mySpace.paneLabel")}>
        {menu.personal.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("mySpace.empty")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {menu.personal.map((entry) => {
              const Icon = MEMBER_MENU_ICONS[entry.id]
              return (
                <li key={entry.id}>
                  <Card className="h-full">
                    <NextLink
                      href={memberMenuHref(entry, props.membership.handle)}
                      aria-label={t(entry.labelKey)}
                      aria-describedby={`mon-espace-${entry.id}`}
                      className="flex h-full min-h-20 items-start gap-3 rounded-card p-4 transition-colors hover:bg-muted focus-visible:shadow-focus"
                    >
                      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-chip bg-primary-soft text-primary">
                        <Icon className="size-5" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="font-semibold text-foreground">{t(entry.labelKey)}</span>
                        <span id={`mon-espace-${entry.id}`} className="text-sm leading-snug text-muted-foreground">{t(`mySpace.cards.${entry.id}`)}</span>
                      </span>
                      <ChevronRightIcon aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />
                    </NextLink>
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </ViewPane>
    </ViewFrame>
  )
}
