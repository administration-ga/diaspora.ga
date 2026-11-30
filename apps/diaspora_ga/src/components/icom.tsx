"use client"

/**
 * iCom dans diaspora.ga (PD7, point 3) : la messagerie, les appels et la
 * présence du MOTEUR, montés tels quels — aucune surface n'est recopiée ici.
 *
 * - `EngineIcom` (mode moteur seulement) dit si la session y a droit : un membre
 *   de DIASPORA.GA qui peut écrire (`canPublish`) ; il monte UNE fois, à la racine,
 *   la couche de communication du moteur (hôte d'appel, présence, stockage par
 *   réseau), qui persiste d'une page à l'autre : un appel ne se coupe pas en
 *   naviguant.
 * - `IcomIsland` pose, autour de chaque surface du moteur (dock, messagerie,
 *   statuts, boutons d'appel), l'adaptateur de routage et le réseau courant
 *   (`NetworkProvider`, simple contexte) : l'arbre des pages n'est jamais
 *   remonté quand la session se résout. Il y déclare aussi si DIASPORA.GA propose
 *   des appels (`callsAvailable`, interrupteur d'IM-01) : fermés, les surfaces du
 *   moteur retirent tous leurs gestes qui LANCENT un appel ; la couche qui en
 *   REÇOIT un reste montée.
 * - En démonstration, iCom est fermé (`useIcomState()` : `off`, raison `demo`).
 * - Messages dans la coque (décision du 30/11/2026) : chaque îlot déclare au moteur la présentation
 *   `"workspace"` de Messages — la page Messages en vues (Discussions, Appels quand ils sont
 *   ouverts), hébergée par notre coque, sans barre iCom ni lien de sortie, sans Statuts ni
 *   Contacts ; la carte ne se rend pas sous `/messages` et part rétractée. Retour arrière : retirer
 *   cette déclaration.
 * - IM-09 (lot 3 de la même décision) : chaque îlot remplit l'emplacement d'en-tête d'une conversation
 *   à deux (`ConversationCounterpartRenderer`) par l'étiquette du pays du correspondant, lue par le
 *   port de données sous la visibilité par champ de sa facette (pays masqué : rien). Les badges de
 *   confiance, eux, viennent du moteur, calculés à la lecture.
 */
import { NetworkProvider } from "@antsia/api/network"
import { NextRouterAdapter } from "@antsia/api/routing/next"
import { IcomContactToolsProvider, type IcomContactTools } from "@antsia/social-features/messagerie/contact-tools"
import { conversationHref, dockStore, draftKey, IcomListSessionBoundary } from "@antsia/social-features/messagerie"
import { CommunicationShell } from "@antsia/social-features/shell"
import { useOptionalAppearance } from "@antsia/social-features/shell/appearance"
import { useIsReseauMobile } from "@antsia/ui/overlay"
import { api } from "@convex/_generated/api"
import { DIASPORA_GA_NETWORK_SLUG } from "@diaspora-ga/domain"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { useSession } from "@diaspora-ga/features/data"
import { useQuery } from "convex/react"
import NextLink from "next/link"
import { useRouter } from "next/navigation"
import { createContext, type ReactNode, useCallback, useContext, useMemo } from "react"

import { ConversationCounterpartCountry } from "./conversation-counterpart-country"
import { MemberInviteButton } from "./member-share-actions"
import { shareDiasporaLink } from "@/lib/share-diaspora-link"
import { DEFAULT_CHARTE } from "@/lib/appearance"
import { callsAreOpen } from "@/lib/calls"
import { engineRoutes } from "@/lib/engine-routes"
import { ICOM_DEMO, resolveIcomState, type IcomNetwork, type IcomState } from "@/lib/icom-state"
import { liveIsOpen } from "@/lib/live"
import { routes } from "@/lib/routes"

export type { IcomNetwork, IcomOffReason, IcomState } from "@/lib/icom-state"

/** Le palier `xl` où la coque montre son rail droit, donc la carte iCom ancrée (`xl:flex` d'`AppShell`). */
/** Le rail droit est affiché (dès 1 280 px) : la carte iCom y vit ancrée. */
export const RAIL_VISIBLE_QUERY = "(min-width: 80rem)"

function CarrierSmsEntry() {
  const { t } = useDiasporaGaT()
  const available = useQuery(api.modules.diaspora.sms.available, {})
  return available ? <NextLink className="msg-group-btn" href={routes.smsMessages()}>{t("sms.title")}</NextLink> : null
}

const contactTools: IcomContactTools = {
  smsEntry: process.env.NEXT_PUBLIC_DIASPORA_SMS_ENABLED === "1" ? <CarrierSmsEntry /> : null,
  findMembers: (origin) => routes.membersFromIcom(origin),
  inviteButton: <MemberInviteButton />,
  shareLink: shareDiasporaLink,
}

const IcomStateContext = createContext<IcomState>(ICOM_DEMO)
const EngineNetworkContext = createContext<IcomNetwork | null>(null)

/** Réseau de lecture du membre, y compris en attente ; la démonstration n'en fournit pas. */
export function useEngineNetwork(): IcomNetwork | null {
  return useContext(EngineNetworkContext)
}

export function useIcomState(): IcomState {
  return useContext(IcomStateContext)
}

/** Le réseau iCom de la session, ou `null` tant qu'iCom n'est pas ouvert. */
export function useIcomNetwork(): IcomNetwork | null {
  const state = useIcomState()
  return state.status === "on" ? state.network : null
}

/**
 * Un îlot des surfaces du moteur : routage de Next et réseau courant, là où la surface est montée.
 * Les surfaces portalisées du moteur (carte iCom, appel, statuts) redéclarent la charte du
 * réseau : celle du thème choisi (Sable ou Gaboma), Sable hors du fournisseur d'apparence.
 *
 * `callsAvailable` (IM-01, déclaration du moteur livrée par IC-04, antsia#138) : l'interrupteur
 * des appels de DIASPORA.GA, transmis à chaque îlot. Fermé, le moteur retire l'appel audio, vidéo
 * et de groupe de l'en-tête d'une conversation et de la fiche d'un groupe, le rappel du journal,
 * les boutons d'appel des relations et la vue « Nouvel appel », le panneau d'appels et l'accord
 * d'une mise en relation. Une capacité de présentation, jamais un droit : le serveur garde ses gardes.
 *
 * `liveAvailable` (CH-817) : l'interrupteur du direct (`lib/live.ts`), transmis de même. Ouvert, la
 * couche de communication monte l'hôte du direct (salle, carte flottante, création d'une
 * conférence), le lecteur des actus place les directs en cours en tête, un appel de groupe propose
 * de lancer une conférence. Fermé, rien de tout cela n'est monté.
 */
export function IcomIsland(props: { network: IcomNetwork; children: ReactNode }) {
  const appearance = useOptionalAppearance()
  return (
    <NextRouterAdapter>
      <NetworkProvider
        networkId={props.network.networkId}
        slug={props.network.slug}
        personId={props.network.personId}
        charte={appearance?.charte ?? DEFAULT_CHARTE}
        routes={engineRoutes}
        callsAvailable={callsAreOpen()}
        liveAvailable={liveIsOpen()}
        liveStudioPreview
        messagesPresentation="workspace"
        ConversationCounterpartRenderer={ConversationCounterpartCountry}
      >
        <IcomContactToolsProvider value={contactTools}>{props.children}</IcomContactToolsProvider>
      </NetworkProvider>
    </NextRouterAdapter>
  )
}

/**
 * Mode moteur : le droit à iCom, et la couche de communication montée une fois, à côté de l'arbre
 * des pages, avec la frontière de session de la liste des Messages (vue, filtre et recherche
 * retenus d'une page à l'autre, purgés au changement de personne et à la sortie).
 */
export function EngineIcom(props: { children: ReactNode }) {
  const session = useSession()
  const network = useQuery(api.modules.networks.networks.getBySlug, { slug: DIASPORA_GA_NETWORK_SLUG })
  const membership = session.status === "ready" && session.data.status === "signed_in" ? session.data.membership : null
  const sessionReady = session.status !== "loading"
  const personId = membership?.canPublish ? membership.personId : null
  const networkId = network === undefined ? undefined : (network?._id ?? null)
  const state = useMemo(() => resolveIcomState({ sessionReady, personId, networkId }), [sessionReady, personId, networkId])
  const readablePersonId = membership && membership.status !== "partie" && membership.status !== "suspendue" ? membership.personId : null
  const readableNetwork = useMemo<IcomNetwork | null>(
    () => networkId && readablePersonId
      ? { networkId, slug: DIASPORA_GA_NETWORK_SLUG, personId: readablePersonId as IcomNetwork["personId"] }
      : null,
    [networkId, readablePersonId],
  )
  return (
    <EngineNetworkContext.Provider value={readableNetwork}>
      <IcomStateContext.Provider value={state}>
        {props.children}
        {state.status === "on" ? (
          <IcomIsland network={state.network}>
            <CommunicationShell />
            <IcomListSessionBoundary />
          </IcomIsland>
        ) : null}
      </IcomStateContext.Provider>
    </EngineNetworkContext.Provider>
  )
}

/**
 * « Écrire » à une personne (même geste que la fiche profil du moteur) : un
 * BROUILLON par identifiant, dans le magasin du moteur — le fil naît au premier
 * envoi. Au téléphone, la page de conversation s'ouvre sur lui ; au bureau, la
 * carte iCom le montre, détachée quand le rail droit est retiré (sous 1 280 px).
 */
export function useWriteTo(): (handle: string) => void {
  const router = useRouter()
  const isMobile = useIsReseauMobile()
  return useCallback(
    (handle: string) => {
      dockStore.openDraft(handle)
      if (isMobile === true) {
        const href = conversationHref(draftKey(handle), routes.messages())
        if (href !== null) router.push(href)
        return
      }
      if (!window.matchMedia(RAIL_VISIBLE_QUERY).matches) dockStore.detach()
    },
    [isMobile, router],
  )
}
