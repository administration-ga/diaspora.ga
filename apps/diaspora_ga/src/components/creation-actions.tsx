"use client"

import { useDiasporaGaT } from "@diaspora-ga/features/i18n/client"
import { MEMBER_CREATE_ICONS } from "@diaspora-ga/features/navigation"
import { PenSquareIcon } from "lucide-react"
import NextLink from "next/link"
import { DropdownMenu } from "radix-ui"

import type { CreateFormat, CreateFormatId } from "@/lib/create-menu"

interface CreationActionsProps {
  formats: readonly CreateFormat[]
  onPost: (() => void) | null
  onLive: () => void
}

const ITEM_CLASS =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-start text-sm font-semibold outline-none data-[highlighted]:bg-muted focus-visible:shadow-focus"

/** Le libellé court de chaque format dans le menu (le menu partagé porte le libellé long et sa ligne d'aide). */
const SHORT_LABEL_KEYS: Readonly<Record<CreateFormatId, string>> = {
  live: "nav.create.actions.live",
  story: "nav.create.actions.story",
  association: "nav.create.actions.association",
  company: "nav.create.actions.company",
  group: "nav.create.actions.group",
}

/** Les inscriptions d'une organisation : des gestes rares, séparés des gestes de publication. */
const isRegistration = (id: CreateFormatId) => id === "association" || id === "company"

/**
 * Le menu « Créer » (lot N-03 de la vague 1) : la SEULE entrée de tous les gestes de création, au rail
 * du bureau et dans l'en-tête du téléphone. La carte « Quoi de neuf ? » du fil ne les répète plus : elle
 * ouvre la publication, et le live quand il est offert.
 *
 * « Poster » d'abord, puis EXACTEMENT les formats du menu partagé (`createFormats`), dans son ordre : le
 * live, l'actu, puis — séparées — les inscriptions d'une association et d'une entreprise. L'aperçu
 * d'admin.diaspora.ga lit la même règle : il ne peut pas mentir (D-09 du rapport du 29/11/2026).
 */
export function CreationActions({ formats, onPost, onLive }: CreationActionsProps) {
  const { t } = useDiasporaGaT()
  const item = (key: string, labelKey: string, Icon: typeof PenSquareIcon, target: { run: () => void } | { href: string }) => {
    const label = <><Icon aria-hidden className="size-4 shrink-0" /><span>{t(labelKey)}</span></>
    return "href" in target
      ? <DropdownMenu.Item key={key} asChild><NextLink href={target.href} className={ITEM_CLASS}>{label}</NextLink></DropdownMenu.Item>
      : <DropdownMenu.Item key={key} onSelect={target.run} className={ITEM_CLASS}>{label}</DropdownMenu.Item>
  }
  const nodes = (list: readonly CreateFormat[]) =>
    list.flatMap((format) => {
      const Icon = MEMBER_CREATE_ICONS[format.id]
      if (format.id === "live") return [item(format.id, SHORT_LABEL_KEYS.live, Icon, { run: onLive })]
      return format.href === null ? [] : [item(format.id, SHORT_LABEL_KEYS[format.id], Icon, { href: format.href })]
    })
  const gestures = [
    ...(onPost ? [item("post", "nav.create.actions.post", PenSquareIcon, { run: onPost })] : []),
    ...nodes(formats.filter((format) => !isRegistration(format.id))),
  ]
  const registrations = nodes(formats.filter((format) => isRegistration(format.id)))
  return (
    <>
      {gestures}
      {gestures.length > 0 && registrations.length > 0 ? <DropdownMenu.Separator className="mx-2 my-1 h-px bg-border" /> : null}
      {registrations}
    </>
  )
}
