"use client"

/**
 * `/groupes` — les groupes thématiques du réseau (DS-09 du plan 07), rangés sous Communautés.
 * PROPRIÉTAIRE : ce lot.
 *
 * Le volet du moteur (`GroupsPanel`) monté dans l'îlot iCom, comme l'agenda monte `EvenementsPanel` :
 * l'annuaire (invitations, mes groupes, création, découverte), puis la page d'un groupe, ouverte par
 * l'adresse (`?groupe=<id>`) — elle se partage, se recharge, et « Retour » la referme. La règle de
 * création suit le réseau (membres vérifiés au pilote, antsia#177) ; le serveur garde ses gardes.
 * La coque ferme la page si le module des groupes et évènements n'est pas ouvert sur le réseau.
 *
 * Démonstration : elle ne sert pas les groupes thématiques (aucun îlot du moteur) ; la page le dit,
 * sans rien promettre, et mène aux communautés.
 */
import { GroupsPanel } from "@antsia/social-features/reseau-personnel"
import { Button, Card, EmptyState } from "@diaspora-ga/features"
import { useOptionalDataSource, type MembershipView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { UsersIcon } from "lucide-react"
import NextLink from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { Gate, GateSkeleton } from "@/components/gate"
import { IcomIsland, useEngineNetwork, useIcomState } from "@/components/icom"
import { useNow } from "@/components/service-request-ui"
import { routes } from "@/lib/routes"

export function GroupsScreen() {
  return <Gate require="member">{(session) => session.membership ? <AppShell membership={session.membership}><Groups key={session.membership.personId} membership={session.membership} /></AppShell> : null}</Gate>
}

function Groups(props: { readonly membership: MembershipView }) {
  const { t } = useDiasporaGaT()
  const network = useEngineNetwork()
  const icom = useIcomState()
  const source = useOptionalDataSource()
  const router = useRouter()
  const search = useSearchParams()
  const now = useNow(60_000)
  const member = props.membership
  const blocked = member.status === "suspendue" || member.status === "partie" || member.root.status === "suspendue" || member.root.status === "partie"
  const groupId = search.get("groupe")
  return <>
    <header><h1 className="font-display text-3xl font-bold">{t("groupsPage.title")}</h1><p className="mt-2 text-sm text-muted-foreground">{t("groupsPage.lead")}</p></header>
    {blocked ? <Card role="alert" className="p-4">{t("errors.suspended")}</Card>
      : network && network.personId === member.personId ? (
        <IcomIsland key={`${network.networkId}:${network.personId}`} network={network}>
          <GroupsPanel
            groupId={groupId && groupId.length > 0 ? groupId : null}
            now={now}
            onOpenGroup={(id) => router.push(routes.groups(id))}
            onBack={() => router.replace(routes.groups())}
          />
        </IcomIsland>
      )
      : network || icom.status === "loading" ? <GateSkeleton />
      : source?.kind === "demo" ? (
        <EmptyState
          icon={<UsersIcon />}
          title={t("groupsPage.demoTitle")}
          description={t("groupsPage.demoBody")}
          action={<Button asChild variant="outline"><NextLink href={routes.communities()}>{t("groupsPage.toCommunities")}</NextLink></Button>}
        />
      )
      : <Card className="p-4">{t("errors.feature_unavailable")}</Card>}
  </>
}
