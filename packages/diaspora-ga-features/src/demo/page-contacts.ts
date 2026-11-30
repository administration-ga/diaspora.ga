/**
 * Démonstration de la capacité « prise de contact avec une page » (IM-06). PROPRIÉTAIRE : ce lot.
 *
 * Les mêmes règles que le moteur (`diaspora/pageContacts`) : réglage d'accueil fermé par défaut,
 * ouvert par un administrateur d'une page vérifiée ou officielle ; motif fermé et premier message
 * en texte seul, sans coordonnée ; une seule prise de contact en cours par personne et par page ;
 * pas à sa propre page ; idempotence par clé et empreinte ; l'équipe accepte ou décline par un
 * motif fermé ; le demandeur retire ; chacun clôt une prise acceptée. Un tiers ne lit rien.
 *
 * Prises de contact FICTIVES, gardées le temps de la page : aucune conversation n'existe en
 * démonstration (iCom y est fermé), l'acceptation rend donc toujours un fil `null`.
 */
import {
  availablePageContactActions,
  checkPageContactTransition,
  isPageContactIdempotencyKey,
  isPageContactOpen,
  normalizePageContactDraft,
  pageContactFingerprint,
  pageContactsAllowedForTrust,
  type PageContactActor,
  type PageContactDeclineReason,
  type PageContactStatus,
} from "@diaspora-ga/domain"
import { useSyncExternalStore } from "react"

import type { ActionErrorCode } from "../data/errors"
import type { PageContactEntryView, PageContactSettingsView, PageContactsCapability, PageContactsWindow, PageContactView } from "../data/page-contacts-port"
import type { ActionResult } from "../data/port"
import type { Loadable } from "../data/types"
import { demoManagedPage, demoPageAdminContext } from "./page-admin"
import type { DemoStore } from "./store"

interface DemoPageContact {
  readonly id: string
  readonly pageId: string
  readonly requesterId: string
  readonly reason: PageContactView["reason"]
  readonly message: string
  readonly status: PageContactStatus
  readonly idempotencyKey: string
  readonly fingerprint: string
  readonly acceptedAt: number | null
  readonly declineReason: PageContactDeclineReason | null
  readonly closedBy: PageContactView["closedBy"]
  readonly createdAt: number
  readonly updatedAt: number
}

const LOADING = { status: "loading" } as const

function fail<T>(code: ActionErrorCode): ActionResult<T> {
  return { ok: false, code }
}

export function createDemoPageContacts(store: DemoStore): PageContactsCapability {
  const contacts = new Map<string, DemoPageContact>()
  const accepting = new Set<string>()
  const listeners = new Set<() => void>()
  let version = 0
  let sequence = 0
  const teams = demoPageAdminContext(store)
  const snapshots = new Map<string, { readonly stamp: string; readonly value: unknown }>()

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    const unsubscribeStore = store.subscribe(listener)
    const unsubscribeTeams = teams.subscribe(listener)
    return () => {
      listeners.delete(listener)
      unsubscribeStore()
      unsubscribeTeams()
    }
  }

  function commit(): void {
    version += 1
    for (const listener of listeners) listener()
  }

  /** Une lecture stable pour React : la même valeur tant que rien n'a changé. */
  function memo<T>(key: string, compute: () => T): T {
    const stamp = `${store.getVersion()}:${teams.getVersion()}:${version}`
    const known = snapshots.get(key)
    if (known?.stamp === stamp) return known.value as T
    const value = compute()
    snapshots.set(key, { stamp, value })
    return value
  }

  const viewer = (): string | null => store.getState().session.personId ?? null
  const pageOf = (pageId: string) => Object.values(store.getState().pages).find((page) => page.id === pageId) ?? null
  const managedOf = (pageId: string) => {
    const page = pageOf(pageId)
    return page ? demoManagedPage(store, page.handle) : null
  }
  const acceptsNow = (pageId: string): boolean => {
    const managed = managedOf(pageId)
    return managed !== null && pageContactsAllowedForTrust(managed.badge) && accepting.has(pageId)
  }

  function view(row: DemoPageContact, actor: PageContactActor): PageContactView {
    const profile = actor === "page" ? (store.getState().persons[row.requesterId]?.profile ?? null) : null
    return {
      id: row.id,
      pageId: row.pageId,
      status: row.status,
      reason: row.reason,
      message: row.message,
      requester: actor === "page" ? { displayName: profile?.displayName ?? null, handle: profile?.handle ?? null } : null,
      declineReason: row.declineReason,
      closedBy: row.closedBy,
      actions: availablePageContactActions(row.status, actor),
      acceptedAt: row.acceptedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }
  }

  /** Le lecteur participe-t-il (demandeur, ou signataire de la page) ? Sinon : introuvable. */
  function actorOf(row: DemoPageContact, personId: string): PageContactActor | null {
    if (row.requesterId === personId) return "requester"
    return teams.isSignatory(row.pageId, personId) ? "page" : null
  }

  function gesture(contactId: string, action: "accept" | "decline" | "withdraw" | "close", patch: (row: DemoPageContact, actor: PageContactActor, now: number) => DemoPageContact): ActionResult<DemoPageContact> {
    const personId = viewer()
    if (!personId) return fail("not_signed_in")
    const row = contacts.get(contactId)
    const actor = row ? actorOf(row, personId) : null
    if (!row || actor === null) return fail("not_found")
    const next = checkPageContactTransition({ action, actor, status: row.status })
    if (!next.ok) return fail(next.code)
    const updated = patch({ ...row, status: next.value }, actor, store.now())
    contacts.set(contactId, updated)
    commit()
    return { ok: true, value: updated }
  }

  return {
    useEntry(pageId) {
      return useSyncExternalStore(subscribe, () => memo(`entry:${pageId}`, (): Loadable<PageContactEntryView | null> => {
        const personId = viewer()
        if (!personId) return { status: "error", code: "not_signed_in" }
        if (pageOf(pageId) === null) return { status: "ready", data: null }
        const latest = [...contacts.values()].filter((row) => row.pageId === pageId && row.requesterId === personId).sort((left, right) => right.updatedAt - left.updatedAt)[0]
        return { status: "ready", data: { accepts: acceptsNow(pageId), ownTeam: teams.isTeamMember(pageId, personId), contact: latest ? view(latest, "requester") : null } }
      }), () => LOADING)
    },

    useTeamContacts({ pageId }) {
      return useSyncExternalStore(subscribe, () => memo(`team:${pageId}`, (): Loadable<PageContactsWindow | null> => {
        const personId = viewer()
        if (!personId) return { status: "error", code: "not_signed_in" }
        if (!teams.isSignatory(pageId, personId)) return { status: "ready", data: null }
        const items = [...contacts.values()].filter((row) => row.pageId === pageId).sort((left, right) => right.updatedAt - left.updatedAt).map((row) => view(row, "page"))
        return { status: "ready", data: { items, continueCursor: null, isDone: true } }
      }), () => LOADING)
    },

    useSettings(pageId) {
      return useSyncExternalStore(subscribe, () => memo(`settings:${pageId}`, (): Loadable<PageContactSettingsView | null> => {
        const personId = viewer()
        if (!personId) return { status: "error", code: "not_signed_in" }
        const managed = managedOf(pageId)
        if (managed === null || !teams.isSignatory(pageId, personId)) return { status: "ready", data: null }
        return { status: "ready", data: { acceptsContacts: accepting.has(pageId), trustAllows: pageContactsAllowedForTrust(managed.badge), canManage: managed.myRole === "admin" } }
      }), () => LOADING)
    },

    async send(input) {
      const personId = viewer()
      if (!personId) return fail("not_signed_in")
      if (!isPageContactIdempotencyKey(input.idempotencyKey)) return fail("unknown")
      const draft = normalizePageContactDraft(input)
      if (!draft.ok) return fail(draft.code)
      const fingerprint = pageContactFingerprint({ pageId: input.pageId, ...draft.value })
      const replay = [...contacts.values()].find((row) => row.requesterId === personId && row.idempotencyKey === input.idempotencyKey)
      if (replay) return replay.fingerprint === fingerprint ? { ok: true, value: { contactId: replay.id, created: false } } : fail("page_contact_idempotency_conflict")
      if (!input.shareIdentityWithPage) return fail("page_contact_consent_required")
      if (pageOf(input.pageId) === null) return fail("not_found")
      if (teams.isTeamMember(input.pageId, personId)) return fail("page_contact_own_page")
      if (!acceptsNow(input.pageId)) return fail("page_contact_closed")
      if ([...contacts.values()].some((row) => row.pageId === input.pageId && row.requesterId === personId && isPageContactOpen(row.status))) return fail("page_contact_already_open")
      sequence += 1
      const now = store.now()
      const row: DemoPageContact = {
        id: `demo-contact-${sequence}`,
        pageId: input.pageId,
        requesterId: personId,
        reason: draft.value.reason,
        message: draft.value.message,
        status: "requested",
        idempotencyKey: input.idempotencyKey,
        fingerprint,
        acceptedAt: null,
        declineReason: null,
        closedBy: null,
        createdAt: now,
        updatedAt: now,
      }
      contacts.set(row.id, row)
      commit()
      return { ok: true, value: { contactId: row.id, created: true } }
    },

    async accept(contactId) {
      const result = gesture(contactId, "accept", (row, _actor, now) => ({ ...row, acceptedAt: now, updatedAt: now }))
      // iCom est fermé en démonstration : aucune conversation ne s'ouvre.
      return result.ok ? { ok: true, value: { threadId: null } } : result
    },

    async decline(contactId, reason) {
      const result = gesture(contactId, "decline", (row, _actor, now) => ({ ...row, declineReason: reason, updatedAt: now }))
      return result.ok ? { ok: true, value: null } : result
    },

    async withdraw(contactId) {
      const result = gesture(contactId, "withdraw", (row, _actor, now) => ({ ...row, closedBy: "requester", updatedAt: now }))
      return result.ok ? { ok: true, value: null } : result
    },

    async close(contactId) {
      const result = gesture(contactId, "close", (row, actor, now) => ({ ...row, closedBy: actor, updatedAt: now }))
      return result.ok ? { ok: true, value: null } : result
    },

    async setAccepts(pageId, acceptsContacts) {
      const personId = viewer()
      if (!personId) return fail("not_signed_in")
      const managed = managedOf(pageId)
      if (managed === null || !teams.isSignatory(pageId, personId)) return fail("not_found")
      if (managed.myRole !== "admin") return fail("page_role_required")
      if (acceptsContacts && !pageContactsAllowedForTrust(managed.badge)) return fail("page_contact_trust_required")
      if (acceptsContacts) accepting.add(pageId)
      else accepting.delete(pageId)
      commit()
      return { ok: true, value: null }
    },
  }
}
