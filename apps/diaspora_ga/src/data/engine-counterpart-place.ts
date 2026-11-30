"use client"

/**
 * Adaptateur moteur de la capacité « le pays du correspondant » (IM-09, `counterpart-place-port.ts`).
 *
 * Fonction du moteur EXISTANTE : `diaspora.profile.memberFacet` (`networkQuery` de la tranche) — la
 * facette d'un membre, désigné par son identifiant public, telle que le LECTEUR a le droit de la voir,
 * champ par champ (`projectFacet` du domaine). `null` indistinct pour un identifiant inconnu, un profil
 * non publié, un non-membre ou un blocage dans la paire.
 *
 * Seul le pays de résidence en sort, relu par le domaine : un champ absent (masqué par son titulaire)
 * ou illisible se lit `null`, comme un refus indistinct (`not_found`). Rien d'autre de la facette ne
 * quitte cet adaptateur.
 */
import { api } from "@convex/_generated/api"
import { type CountryCode, parseResidenceCountry } from "@diaspora-ga/domain"
import type { CounterpartPlaceCapability } from "@diaspora-ga/features/data"
import type { FunctionReturnType } from "convex/server"

import { failed, LOADING, memberReadError, ready, useEngineMember, useLoaded } from "./engine-kit"

const MEMBER_FACET = api.modules.diaspora.profile.memberFacet

type MemberFacet = FunctionReturnType<typeof MEMBER_FACET>

/** L'identifiant public tel que le moteur le cherche : sans blancs ni `@` de tête. */
export function counterpartHandle(raw: string): string {
  return raw.trim().replace(/^@/, "")
}

/** Le pays visible du lecteur, relu par le domaine ; `null` s'il est masqué, absent ou illisible. */
export function toCounterpartCountry(member: MemberFacet): CountryCode | null {
  const country = parseResidenceCountry(member?.facet.countryOfResidence)
  return country.ok ? country.value : null
}

export function createEngineCounterpartPlace(): CounterpartPlaceCapability {
  return {
    useCountryOf(rawHandle) {
      const member = useEngineMember()
      const refusal = memberReadError(member)
      const networkId = member.networkId.state === "ready" ? member.networkId.value : null
      const handle = counterpartHandle(rawHandle)
      const canRead = refusal === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null && networkId !== null && handle.length > 0
      const facet = useLoaded(MEMBER_FACET, canRead && networkId !== null ? { networkId, handle } : "skip")
      if (refusal !== null) return failed(refusal)
      if (handle.length === 0) return ready(null)
      if (!canRead || facet.state === "loading") return LOADING
      if (facet.state === "error") return facet.code === "not_found" ? ready(null) : failed(facet.code)
      return ready(toCounterpartCountry(facet.value))
    },
  }
}
