"use client"

import { Button, Card } from "@diaspora-ga/features"
import { useActions, useDataSource } from "@diaspora-ga/features/data"
import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { LogOutIcon } from "lucide-react"
import { useRef, useState } from "react"

import { rememberExplicitSignOut } from "@/lib/explicit-sign-out"
import { forgetPendingCode } from "@/lib/pending-code"
import { forgetRecentSearches } from "@/lib/recent-searches"
import { forgetReturnPath } from "@/lib/return-path"
import { routes } from "@/lib/routes"
import { clearOfflineReserves, offlineReservesSupported } from "@/lib/service-worker"

/**
 * Se déconnecter partout, un seul geste à la fois. La source moteur conserve sa
 * navigation complète et son éventuel avis de révocation ; la démonstration
 * recharge l'accueil. Partagé par les réglages et l'accueil des comptes sans
 * adhésion.
 */
export function useSignOutEverywhere() {
  const actions = useActions()
  const { kind } = useDataSource()
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const signOutEverywhere = async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setFailed(false)
    // La page demandée avant la connexion ne survit pas à la sortie (UX-02), ni l'adresse en attente
    // d'un code (EA-08), quelle que soit la source.
    forgetReturnPath()
    forgetPendingCode()
    // SD-11 : les recherches récentes d'Explorer ne survivent pas à la sortie, quelle que soit la source.
    forgetRecentSearches()
    // CH-863 D2 : une sortie voulue par la personne. La porte d'arrivée ne demandera plus l'entrée
    // sans ressaisie jusqu'à la prochaine entrée réussie. Écrit AVANT la sortie de la source, sous une
    // clé que ni la purge du moteur ni celle des brouillons ne retirent (`lib/explicit-sign-out.ts`).
    rememberExplicitSignOut()
    // Les réserves du script de fond sont vidées AVANT la navigation de la source (MO-05) : bornée,
    // la purge ne retient jamais la sortie, et son échec ne l'empêche pas. Sans réserves possibles
    // (navigateur sans stockage de script de fond), rien à attendre.
    if (offlineReservesSupported()) await clearOfflineReserves()
    try {
      await actions.signOutEverywhere()
      if (kind === "demo") window.location.assign(routes.home())
      // La navigation est engagée : le bouton reste fermé jusqu'au démontage.
    } catch {
      setFailed(true)
      running.current = false
      setBusy(false)
    }
  }

  return { busy, failed, signOutEverywhere }
}

export function SignOutSettings() {
  const { t } = useDiasporaGaT()
  const { busy, failed, signOutEverywhere } = useSignOutEverywhere()

  return (
    <section id="session" aria-labelledby="session-titre" aria-busy={busy} className="scroll-mt-20">
      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 id="session-titre" className="text-xl font-bold">{t("settings.session")}</h2>
          <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{t("settings.sessionLead")}</p>
        </div>
        {failed ? <p role="alert" className="text-sm text-destructive">{t("errors.unknown")}</p> : null}
        <Button type="button" variant="outline" disabled={busy} onClick={() => void signOutEverywhere()} className="self-start">
          <LogOutIcon aria-hidden className="size-4" />
          {t(busy ? "settings.signingOut" : "settings.signOutEverywhere")}
        </Button>
      </Card>
    </section>
  )
}
