"use client"

import { XIcon } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useEffect, useRef, useSyncExternalStore, type ComponentProps, type ReactNode } from "react"

import { cn } from "../lib/cn"

/**
 * Feuille — le geste de création et de choix de la charte (§8) : collée en bas
 * d'écran au téléphone, centrée au bureau. Modale (piège de focus, Échap,
 * voile) par Radix Dialog. Titre et description sont OBLIGATOIRES : un
 * lecteur d'écran annonce toujours ce que la feuille contient.
 */
export const Sheet = DialogPrimitive.Root
export const SheetTrigger = DialogPrimitive.Trigger
export const SheetClose = DialogPrimitive.Close

/* Feuilles ouvertes. Les cartes flottantes persistantes (statut, démonstration)
   s'écartent tant qu'une feuille est ouverte : sinon elles passent devant elle,
   et un clic sur leur croix compterait comme un clic hors de la feuille. */
let openSheets = 0
const sheetListeners = new Set<() => void>()

function subscribeToSheets(listener: () => void): () => void {
  sheetListeners.add(listener)
  return () => {
    sheetListeners.delete(listener)
  }
}

function notifySheets(): void {
  for (const listener of sheetListeners) listener()
}

/** Vrai tant qu'une feuille est ouverte (son contenu n'est monté qu'ouvert). */
export function useSheetOpen(): boolean {
  return useSyncExternalStore(
    subscribeToSheets,
    () => openSheets > 0,
    () => false,
  )
}

function SheetPresence() {
  useEffect(() => {
    openSheets += 1
    notifySheets()
    return () => {
      openSheets -= 1
      notifySheets()
    }
  }, [])
  return null
}

/**
 * Le retour du téléphone (CH-832 lot 5, « une page, une vue ») : une feuille ouverte pose une entrée
 * dans l'historique, avec l'état de Next recopié (sans lui, le routeur rechargerait la page). Le
 * retour la consomme : la feuille remonte d'un niveau si elle en a un (`onBack` rend `true`), sinon
 * elle se ferme ; l'adresse ne change pas. Fermée autrement (croix, Échap, voile), elle retire son
 * entrée — sauf si une autre feuille vient d'en poser une (passage d'une feuille à l'autre).
 */
const SHEET_HISTORY_KEY = "__diasporaGaSheet"
let sheetHistorySequence = 0

function sheetMarker(): unknown {
  const state: unknown = window.history.state
  return state !== null && typeof state === "object" ? (state as Record<string, unknown>)[SHEET_HISTORY_KEY] : undefined
}

function pushSheetEntry(marker: number): void {
  const state: unknown = window.history.state
  window.history.pushState({ ...(state !== null && typeof state === "object" ? state : {}), [SHEET_HISTORY_KEY]: marker }, "")
}

function useBackButton(close: () => void, onBack: (() => boolean) | undefined): void {
  const closeRef = useRef(close)
  const backRef = useRef(onBack)
  useEffect(() => {
    closeRef.current = close
    backRef.current = onBack
  })
  useEffect(() => {
    const marker = ++sheetHistorySequence
    pushSheetEntry(marker)
    let consumed = false
    const onPopState = () => {
      // Une feuille posée par-dessus vient de se retirer : la nôtre reste.
      if (sheetMarker() === marker) return
      if (backRef.current?.() === true) {
        pushSheetEntry(marker)
        return
      }
      consumed = true
      closeRef.current()
    }
    window.addEventListener("popstate", onPopState)
    return () => {
      window.removeEventListener("popstate", onPopState)
      if (consumed) return
      window.setTimeout(() => {
        if (sheetMarker() === marker) window.history.back()
      }, 0)
    }
  }, [])
}

/** Ferme la feuille par sa propre croix : Radix garde l'état et rend le focus comme pour un clic. */
function SheetBackButton(props: { readonly onBack?: () => boolean; readonly closeRef: { current: HTMLButtonElement | null } }) {
  useBackButton(() => props.closeRef.current?.click(), props.onBack)
  return null
}

/** La pile des avis (sonner) vit hors de la feuille : un geste dans la pile ne la ferme pas. */
function keepOpenOnNotice(event: Event): void {
  if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault()
}

export function SheetContent(props: {
  title: ReactNode
  description: ReactNode
  /** Masquer visuellement la description (elle reste annoncée). */
  hideDescription?: boolean
  closeLabel: string
  /**
   * Un geste posé AVANT le titre, hors de lui (le « Retour » d'une feuille à niveaux) : le nom de
   * la feuille reste son titre.
   */
  leading?: ReactNode
  /** Identifiant du panneau, pour un déclencheur qui le référence (aria-controls). */
  id?: string
  className?: string
  /** Les classes du corps, ajoutées aux siennes (une feuille dont les volets défilent seuls). */
  bodyClassName?: string
  children: ReactNode
  onOpenAutoFocus?: ComponentProps<typeof DialogPrimitive.Content>["onOpenAutoFocus"]
  /**
   * Le focus à la fermeture. Sans elle, Radix le rend au déclencheur ; une feuille ouverte sans
   * déclencheur (depuis un menu) le rend elle-même, et une feuille qui en ouvre une autre l'en
   * empêche (`preventDefault`).
   */
  onCloseAutoFocus?: ComponentProps<typeof DialogPrimitive.Content>["onCloseAutoFocus"]
  /** Le retour du téléphone : remonter d'un niveau (rendre `true`) avant de fermer (CH-832 lot 5). */
  onBack?: () => boolean
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null)
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-scrim data-[state=open]:animate-fade"
      />
      <DialogPrimitive.Content
        id={props.id}
        data-slot="sheet-content"
        onOpenAutoFocus={props.onOpenAutoFocus}
        onCloseAutoFocus={props.onCloseAutoFocus}
        onInteractOutside={keepOpenOnNotice}
        className={cn(
          "fixed z-50 flex max-h-[min(88dvh,780px)] flex-col overflow-hidden bg-card text-card-foreground shadow-sheet focus:outline-none data-[state=open]:animate-sheet",
          // Téléphone : feuille basse, coins hauts de 12 px, réserve de la zone sûre.
          "inset-x-0 bottom-0 rounded-t-2xl pb-[env(safe-area-inset-bottom)]",
          // Bureau : panneau centré.
          "md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[min(560px,calc(100vw-2rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:pb-0",
          props.className,
        )}
      >
        <SheetPresence />
        <SheetBackButton closeRef={closeRef} {...(props.onBack === undefined ? {} : { onBack: props.onBack })} />
        <div className="flex items-start gap-3 border-b border-border px-5 pb-3 pt-4">
          {props.leading}
          <div className="min-w-0 flex-1">
            {/* Focalisable par le code seulement (`tabIndex` -1) : une feuille à niveaux y pose le
                focus à chaque niveau. Un titre n'est pas un contrôle : pas d'anneau. */}
            <DialogPrimitive.Title
              tabIndex={-1}
              data-slot="sheet-title"
              className="font-display text-xl font-bold leading-tight outline-none focus-visible:shadow-none"
            >
              {props.title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description
              className={cn("mt-1 text-sm text-muted-foreground", props.hideDescription && "sr-only")}
            >
              {props.description}
            </DialogPrimitive.Description>
          </div>
          <DialogPrimitive.Close
            ref={closeRef}
            className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:shadow-focus"
            aria-label={props.closeLabel}
          >
            <XIcon className="size-5" aria-hidden />
          </DialogPrimitive.Close>
        </div>
        <div data-slot="sheet-body" className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4", props.bodyClassName)}>
          {props.children}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}
