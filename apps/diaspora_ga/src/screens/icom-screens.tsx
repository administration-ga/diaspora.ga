"use client"

import type { Id } from "@antsia/api/engine"
import { DirectPage } from "@antsia/social-features/direct"
import { dockStore, MessagesRoute } from "@antsia/social-features/messagerie"
import { StoriesViewerPage } from "@antsia/social-features/stories"
import { EmptyState } from "@diaspora-ga/features"
import type { MembershipView } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { MessageCircleOffIcon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react"

import { AppShell } from "@/components/app-shell"
import { useDiasporaGaContextualMessages } from "@/components/contextual-conversations"
import { Gate, GateSkeleton } from "@/components/gate"
import { IcomIsland, RAIL_VISIBLE_QUERY, useEngineNetwork, useIcomState, type IcomOffReason } from "@/components/icom"
import { anchoredIcomIntent, type AnchoredIcomIntent, type MessagesRouteTarget } from "@/lib/messages-route"
import { routes } from "@/lib/routes"

// ═══════════════════════════════════════════════════════════════
// iCom en pages (PD7) — la messagerie, les statuts et le direct du moteur
// ═══════════════════════════════════════════════════════════════

/**
 * `/messages/…` — au téléphone, la messagerie plein écran du moteur (liste,
 * conversation, composeurs) ; au bureau, l'adresse ouvre la carte iCom
 * détachée sur le fil (`MessagesRoute` choisit).
 */
export function MessagesScreen(props: { route: MessagesRouteTarget }) {
  return (
    <IcomPage titleKey="messages.title">
      <main id="contenu" className="min-h-dvh bg-background">
        <Suspense fallback={null}>
          <ContextualMessagesRoute route={props.route} />
        </Suspense>
      </main>
    </IcomPage>
  )
}

/** CC-6 : la messagerie du moteur avec nos conversations de mise en relation (filtre « Mises en relation », conversation en page). */
function ContextualMessagesRoute(props: { route: MessagesRouteTarget }) {
  const contextual = useDiasporaGaContextualMessages()
  const search = useSearchParams()
  const railVisible = useRailVisible()
  const intent = anchoredIcomIntent(props.route, new URLSearchParams(search.toString()))
  // Avant la mesure de la fenêtre, rien : ni l'aiguillage du moteur (qui détacherait la carte), ni la carte ancrée.
  if (railVisible === null) return null
  if (railVisible && intent !== null) return <AnchoredIcomEntry intent={intent} />
  return <MessagesRoute {...props.route} contextual={contextual} />
}

/** Sans `matchMedia` (environnement sans mise en page), aucun rail : l'aiguillage du moteur décide. */
const hasMatchMedia = () => typeof window.matchMedia === "function"

function subscribeRail(onChange: () => void): () => void {
  if (!hasMatchMedia()) return () => {}
  const query = window.matchMedia(RAIL_VISIBLE_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/** Le rail droit est-il affiché ? `null` tant que la page n'est pas mesurée (rendu serveur). */
function useRailVisible(): boolean | null {
  return useSyncExternalStore(subscribeRail, () => hasMatchMedia() && window.matchMedia(RAIL_VISIBLE_QUERY).matches, () => null)
}

/**
 * C-04 (vague 1, 30/11/2026) : au bureau, rail affiché, l'adresse ouvre la carte iCom ANCRÉE dans le rail,
 * sur la conversation ou le composeur demandé, puis rend le fil — la fenêtre détachée du moteur
 * recouvrait le rail droit (constaté le 29/11 à 1 440 px). Les brouillons restent dans le magasin du moteur.
 */
function AnchoredIcomEntry(props: { intent: AnchoredIcomIntent }) {
  const { t } = useDiasporaGaT()
  const router = useRouter()
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    openAnchoredIcom(props.intent)
    router.replace(routes.feed(), { scroll: false })
  }, [props.intent, router])
  return <p role="status" className="sr-only">{t("messages.openingDock")}</p>
}

function openAnchoredIcom(intent: AnchoredIcomIntent): void {
  dockStore.reattach()
  switch (intent.op) {
    case "list":
      dockStore.back()
      break
    case "compose":
      dockStore.openCompose()
      break
    case "composeGroup":
      dockStore.openComposeGroupe()
      break
    case "chat":
      dockStore.openChat(intent.id)
      break
    case "group":
      dockStore.openGroupe(intent.id)
      break
    case "draft":
      dockStore.openDraft(intent.handle)
      break
  }
  dockStore.setOpen(true)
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

/** Le passage commun des pages iCom : l'adhésion d'abord, puis iCom ouvert — sinon la page dit pourquoi. */
function IcomPage(props: { titleKey: string; children: ReactNode }) {
  return (
    <Gate require="member">
      {(session) =>
        session.membership ? (
          <IcomPageBody membership={session.membership} titleKey={props.titleKey}>
            {props.children}
          </IcomPageBody>
        ) : null
      }
    </Gate>
  )
}

function IcomPageBody(props: { membership: MembershipView; titleKey: string; children: ReactNode }) {
  const icom = useIcomState()
  if (icom.status === "loading") return <GateSkeleton />
  if (icom.status === "off") {
    return (
      <AppShell membership={props.membership}>
        <IcomUnavailable titleKey={props.titleKey} reason={icom.reason} />
      </AppShell>
    )
  }
  return <IcomIsland network={icom.network}>{props.children}</IcomIsland>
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
