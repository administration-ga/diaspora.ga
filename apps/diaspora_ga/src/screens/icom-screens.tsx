"use client"

import type { Id } from "@antsia/api/engine"
import { DirectPage } from "@antsia/social-features/direct"
import { MessagesRoute } from "@antsia/social-features/messagerie"
import { StoriesViewerPage } from "@antsia/social-features/stories"
import { EmptyState, ViewFrame } from "@diaspora-ga/features"
import type { MembershipView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { MessageCircleOffIcon } from "lucide-react"
import { Suspense } from "react"

import { AppShell } from "@/components/app-shell"
import { useDiasporaGaContextualMessages } from "@/components/contextual-conversations"
import { Gate, GateSkeleton } from "@/components/gate"
import { IcomIsland, useEngineNetwork, useIcomState, type IcomOffReason } from "@/components/icom"
import { messagesRouteIsDetail, type MessagesRouteTarget } from "@/lib/messages-route"

// ═══════════════════════════════════════════════════════════════
// iCom en pages (PD7) — la messagerie, les statuts et le direct du moteur
// ═══════════════════════════════════════════════════════════════

/**
 * `/messages/…` — Messages DANS la coque (décision du 30/11/2026, vague 1 bis) : la page en vues du
 * moteur (`messagesPresentation="workspace"`, déclarée par l'îlot iCom), montée comme une vue
 * (`layout="view"`) — la barre de DIASPORA.GA reste en place et « Messages » y est l'entrée
 * courante ; liste et détail selon la largeur. Au téléphone, une conversation ou un composeur
 * (`/messages/chat|groupe|a|mise-en-relation/<id>`, `/messages/nouveau`, `/messages/nouveau-groupe`)
 * est immersif : l'en-tête et la barre de la coque se masquent, l'écran est à l'échange.
 * iCom fermé : la page dit pourquoi, dans la coque, comme avant.
 */
export function MessagesScreen(props: { route: MessagesRouteTarget }) {
  return (
    <Gate require="member">
      {(session) =>
        session.membership ? <MessagesBody membership={session.membership} route={props.route} /> : null
      }
    </Gate>
  )
}

function MessagesBody(props: { membership: MembershipView; route: MessagesRouteTarget }) {
  const icom = useIcomState()
  if (icom.status === "loading") return <GateSkeleton />
  if (icom.status === "off") {
    return (
      <AppShell membership={props.membership}>
        <IcomUnavailable titleKey="messages.title" reason={icom.reason} />
      </AppShell>
    )
  }
  return (
    <AppShell membership={props.membership} layout="view" immersiveOnPhone={messagesRouteIsDetail(props.route)}>
      <IcomIsland network={icom.network}>
        {/* Le cadre de la vue : la page du moteur prend la hauteur qui reste sous les avis. */}
        <ViewFrame>
          <Suspense fallback={null}>
            <ContextualMessagesRoute route={props.route} />
          </Suspense>
        </ViewFrame>
      </IcomIsland>
    </AppShell>
  )
}

/** CC-6 : la messagerie du moteur avec nos conversations de mise en relation (filtre « Mises en relation », conversation en page). */
function ContextualMessagesRoute(props: { route: MessagesRouteTarget }) {
  const contextual = useDiasporaGaContextualMessages()
  return <MessagesRoute {...props.route} contextual={contextual} />
}

/** `/actus` — le lecteur plein écran des statuts ; sur `…/nouvelle`, le composeur ouvert. */
export function StoriesScreen(props: { openCreate: boolean }) {
  return (
    <Gate require="member">
      {(session) => session.membership ? (
        <StoriesPageBody membership={session.membership} openCreate={props.openCreate} />
      ) : null}
    </Gate>
  )
}

/** Lire les stories ne demande pas le droit de communiquer ni de publier. */
function StoriesPageBody(props: { membership: MembershipView; openCreate: boolean }) {
  const network = useEngineNetwork()
  const icom = useIcomState()
  if (network !== null && network.personId !== props.membership.personId) return <GateSkeleton />
  if (network === null || props.membership.status === "suspendue" || props.membership.status === "partie") {
    if (icom.status === "loading") return <GateSkeleton />
    return (
      <AppShell membership={props.membership}>
        <IcomUnavailable titleKey="stories.title" reason={icom.status === "off" ? icom.reason : "unavailable"} />
      </AppShell>
    )
  }
  const canCreate = props.membership.canPublish
  return (
    <IcomIsland key={`${network.networkId}:${network.personId}:${canCreate}`} network={network}>
      {/* Le lecteur mobile du moteur mesure 100 % de son parent : une hauteur
          définie est requise, sinon la story chargée a une hauteur nulle. */}
      <main id="contenu" className="h-dvh overflow-hidden bg-background">
        <StoriesViewerPage canCreate={canCreate} openCreate={props.openCreate && canCreate} />
      </main>
    </IcomIsland>
  )
}

/**
 * `/direct/<id>` — la page d'un live du moteur (CH-817), montée telle quelle, comme la page de
 * conférence d'antsia.ga (`DirectPage`) : studio et antenne pour l'hôte, salle et discussion pour le
 * spectateur, replay après la fin. La page de route ne la sert que l'interrupteur du direct ouvert
 * et le moteur branché (`conferenceRouteServed`).
 *
 * DANS la coque (26/11/2026), comme administration.ga, qui monte sa page de conférence sous le
 * gabarit de l'espace (`(app)/espace/conference/[id]`, rail de bureau gardé), et antsia.ga, sous sa
 * page de membre (rail et barre basse gardés) : la navigation reste à un geste, et quitter la page
 * garde le live dans sa carte flottante (hôte du direct de la couche de communication d'iCom, monté
 * une fois à la racine). Mise en page large (`wide`) : la scène et sa discussion se tiennent côte à
 * côte, sans rail droit ; le document défile.
 *
 * Les conditions sont celles d'iCom : une adhésion qui peut écrire, car l'hôte du direct qui tient
 * la salle vit dans la couche de communication d'iCom (`EngineIcom`) ; sinon la page dit pourquoi,
 * dans la même coque. Une session inconnue, d'un autre réseau ou hors audience reçoit du moteur le
 * même refus indistinct.
 */
export function ConferenceScreen(props: { sessionId: string }) {
  return (
    <Gate require="member">
      {(session) =>
        session.membership ? <ConferenceBody membership={session.membership} sessionId={props.sessionId} /> : null
      }
    </Gate>
  )
}

function ConferenceBody(props: { membership: MembershipView; sessionId: string }) {
  const icom = useIcomState()
  if (icom.status === "loading") return <GateSkeleton />
  return (
    <AppShell membership={props.membership} layout="wide">
      {icom.status === "off" ? (
        <IcomUnavailable titleKey="live.title" reason={icom.reason} />
      ) : (
        <IcomIsland network={icom.network}>
          <DirectPage sessionId={props.sessionId as Id<"liveSessions">} />
        </IcomIsland>
      )}
    </AppShell>
  )
}

/** Ce que la page dit quand iCom est fermé, selon la raison (clés citées en toutes lettres : cliquet i18n). */
const UNAVAILABLE_BODY: Record<IcomOffReason, string> = {
  demo: "icom.unavailable.demo",
  not_allowed: "relation.needsStatus",
  unavailable: "icom.unavailable.networkMissing",
}

function IcomUnavailable(props: { titleKey: string; reason: IcomOffReason }) {
  const { t } = useDiasporaGaT()
  return (
    <>
      <h1 className="font-display text-3xl font-bold">{t(props.titleKey)}</h1>
      <EmptyState icon={<MessageCircleOffIcon />} title={t("icom.unavailableTitle")} description={t(UNAVAILABLE_BODY[props.reason])} />
    </>
  )
}
