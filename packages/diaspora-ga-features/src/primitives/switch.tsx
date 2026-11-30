import { Switch as SwitchPrimitive } from "radix-ui"
import type { ComponentProps } from "react"

import { cn } from "../lib/cn"

/**
 * Interrupteur (préférences, consentements dans les paramètres). Allumé, il prend
 * l'aplat d'identité (`--primary-fill`, `#0167A8` dans Sable clair), comme Publier
 * et Créer, et non l'encre `--primary`, réservée au texte, aux liens et au focus.
 * Le curseur (la carte) tient au moins 3:1 sur l'aplat (cliquet de contraste).
 */
export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-input bg-[var(--ink-200)] p-0.5 transition-colors duration-fast ease-charte focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-55 data-[state=checked]:border-primary-fill data-[state=checked]:bg-primary-fill",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-6 rounded-full bg-card shadow-card transition-transform duration-fast ease-charte data-[state=checked]:translate-x-5"
      />
    </SwitchPrimitive.Root>
  )
}
