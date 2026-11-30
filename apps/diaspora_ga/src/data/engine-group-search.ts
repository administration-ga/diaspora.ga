"use client"

/**
 * SD-11 — chercher un groupe thématique par le moteur (`thematicGroups.discover`, module des
 * groupes et évènements), borné par le réseau diaspora-ga : une liste BORNÉE par le moteur, sans
 * curseur ; un groupe d'association ne sort pas hors de ses adhérents. L'écran n'en garde que le
 * nom, la description et le pays : ni nombre de membres, ni nombre de publications. Réservé aux
 * membres qui lisent le réseau : sinon le refus standard, sans appel ; des mots trop courts
 * n'appellent rien.
 */
import { api } from "@convex/_generated/api"
import { parseResidenceCountry } from "@diaspora-ga/domain"
import { GROUP_SEARCH_MIN_LENGTH, type GroupHitView, type GroupSearchCapability, type GroupSearchQuery } from "@diaspora-ga/features/data"
import { useMemo } from "react"

import { type EngineSourceDeps, failed, LOADING, memberReadError, ready, useEngineMember, useLoaded } from "./engine-kit"

const NONE: readonly GroupHitView[] = Object.freeze([])

export function createEngineGroupSearch(deps: EngineSourceDeps): GroupSearchCapability {
  // Une lecture réactive seulement : aucune écriture.
  void deps
  return {
    useGroupSearch(args): GroupSearchQuery {
      const member = useEngineMember()
      const error = memberReadError(member)
      const networkId = member.networkId.state === "ready" ? member.networkId.value : null
      const canRead = error === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null
      const query = args.query.trim().replace(/\s+/g, " ")
      const searching = [...query].length >= GROUP_SEARCH_MIN_LENGTH
      const loaded = useLoaded(api.modules.thematicGroups.thematicGroups.discover, canRead && networkId && searching ? { networkId, query } : "skip")
      const value = loaded.state === "ready" ? loaded.value : undefined
      const code = loaded.state === "error" ? loaded.code : null
      return useMemo((): GroupSearchQuery => {
        if (error !== null) return failed<readonly GroupHitView[]>(error)
        if (!searching) return ready(NONE)
        if (code !== null) return failed<readonly GroupHitView[]>(code)
        if (value === undefined) return LOADING
        return ready(value.map((card): GroupHitView => {
          const country = card.country === null ? null : parseResidenceCountry(card.country)
          return { id: card.groupId, name: card.name, description: card.description, country: country?.ok ? country.value : null }
        }))
      }, [error, searching, code, value])
    },
  }
}
