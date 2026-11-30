"use client"

/**
 * Adaptateur moteur de la capacité « prise de contact avec une page » (IM-06).
 * PROPRIÉTAIRE : ce lot.
 *
 * Fonctions du moteur (`diaspora/pageContacts`, ADR-0046 d'ANTSIA) :
 *   · `pageContactEntry`, `pageContactsForPage`, `pageContactSettings` (`networkQuery`) : l'entrée de
 *     la fiche, les prises de contact reçues et le réglage d'accueil, relus pour le lecteur ;
 *   · `createPageContact`, `acceptPageContact`, `declinePageContact`, `withdrawPageContact`,
 *     `closePageContact`, `setPageContactSettings` (`networkMutation`, seaux `diaspora.pageContact.*`).
 *
 * Un refus indistinct (`not_found`) se lit `null` : la page ne se lit pas d'ici, ou je ne signe
 * pas, ou plus, pour elle. Un refus de la tranche garde son code fermé (`errors.<code>`).
 */
import { api } from "@convex/_generated/api"
import type { Id } from "@convex/_generated/dataModel"
import type { PageContactsCapability, PageContactView } from "@diaspora-ga/features/data"
import { PAGE_CONTACTS_WINDOW } from "@diaspora-ga/features/data"
import type { FunctionReturnType } from "convex/server"

import { attemptAction, failed, LOADING, memberReadError, ready, Refusal, resolveDiasporaGaNetworkId, useEngineMember, useLoaded, type EngineSourceDeps } from "./engine-kit"

const PC = api.modules.diaspora.pageContacts

type ContactRow = NonNullable<NonNullable<FunctionReturnType<typeof PC.pageContactEntry>>["contact"]>

/** Une prise de contact dans le vocabulaire du port : jamais le nom de qui a décidé pour la page. */
export function toPageContactView(row: ContactRow): PageContactView {
  return {
    id: row.contactId,
    pageId: row.pageId,
    status: row.status,
    reason: row.reason,
    message: row.message,
    requester: row.requester,
    declineReason: row.declineReason,
    closedBy: row.closedBy,
    actions: row.actions,
    acceptedAt: row.acceptedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function contactId(value: string): Id<"pageContacts"> {
  const id = value.trim()
  if (id.length === 0) throw new Refusal("not_found")
  return id as Id<"pageContacts">
}

function pageId(value: string): Id<"pages"> {
  const id = value.trim()
  if (id.length === 0) throw new Refusal("not_found")
  return id as Id<"pages">
}

/** Le lecteur et le réseau, prêts pour une lecture de membre ; sinon `null`. */
function useReader() {
  const member = useEngineMember()
  const refusal = memberReadError(member)
  const networkId = member.networkId.state === "ready" ? member.networkId.value : null
  const canRead = refusal === null && member.auth.isAuthenticated && member.membership.state === "ready" && member.membership.value !== null && networkId !== null
  return { refusal, networkId: canRead ? networkId : null }
}

export function createEnginePageContacts(deps: EngineSourceDeps): PageContactsCapability {
  return {
    useEntry(page) {
      const reader = useReader()
      const valid = page.trim().length > 0
      const entry = useLoaded(PC.pageContactEntry, reader.networkId !== null && valid ? { networkId: reader.networkId, pageId: page as Id<"pages"> } : "skip")
      if (reader.refusal !== null) return failed(reader.refusal)
      if (!valid) return ready(null)
      if (reader.networkId === null || entry.state === "loading") return LOADING
      if (entry.state === "error") return entry.code === "not_found" ? ready(null) : failed(entry.code)
      if (entry.value === null) return ready(null)
      return ready({ accepts: entry.value.accepts, ownTeam: entry.value.ownTeam, contact: entry.value.contact === null ? null : toPageContactView(entry.value.contact) })
    },

    useTeamContacts({ pageId: page, cursor }) {
      const reader = useReader()
      const valid = page.trim().length > 0
      const contacts = useLoaded(PC.pageContactsForPage, reader.networkId !== null && valid
        ? { networkId: reader.networkId, pageId: page as Id<"pages">, paginationOpts: { cursor, numItems: PAGE_CONTACTS_WINDOW } }
        : "skip")
      if (reader.refusal !== null) return failed(reader.refusal)
      if (!valid) return ready(null)
      if (reader.networkId === null || contacts.state === "loading") return LOADING
      // Le refus indistinct du moteur : je ne signe pas, ou plus, pour cette page.
      if (contacts.state === "error") return contacts.code === "not_found" ? ready(null) : failed(contacts.code)
      return ready({ items: contacts.value.page.map(toPageContactView), continueCursor: contacts.value.isDone ? null : contacts.value.continueCursor, isDone: contacts.value.isDone })
    },

    useSettings(page) {
      const reader = useReader()
      const valid = page.trim().length > 0
      const settings = useLoaded(PC.pageContactSettings, reader.networkId !== null && valid ? { networkId: reader.networkId, pageId: page as Id<"pages"> } : "skip")
      if (reader.refusal !== null) return failed(reader.refusal)
      if (!valid) return ready(null)
      if (reader.networkId === null || settings.state === "loading") return LOADING
      if (settings.state === "error") return settings.code === "not_found" ? ready(null) : failed(settings.code)
      return ready(settings.value)
    },

    send: (input) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      const result = await deps.convex.mutation(PC.createPageContact, {
        networkId,
        pageId: pageId(input.pageId),
        reason: input.reason,
        message: input.message,
        shareIdentityWithPage: input.shareIdentityWithPage,
        idempotencyKey: input.idempotencyKey,
      })
      return { contactId: result.contactId, created: result.created }
    }),

    accept: (id) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      const result = await deps.convex.mutation(PC.acceptPageContact, { networkId, contactId: contactId(id) })
      return { threadId: result.threadId }
    }),

    decline: (id, reason) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      await deps.convex.mutation(PC.declinePageContact, { networkId, contactId: contactId(id), ...(reason !== null ? { reason } : {}) })
      return null
    }),

    withdraw: (id) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      await deps.convex.mutation(PC.withdrawPageContact, { networkId, contactId: contactId(id) })
      return null
    }),

    close: (id) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      await deps.convex.mutation(PC.closePageContact, { networkId, contactId: contactId(id) })
      return null
    }),

    setAccepts: (page, acceptsContacts) => attemptAction(async () => {
      const networkId = await resolveDiasporaGaNetworkId(deps.convex)
      await deps.convex.mutation(PC.setPageContactSettings, { networkId, pageId: pageId(page), acceptsContacts })
      return null
    }),
  }
}
