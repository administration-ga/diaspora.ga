// @vitest-environment jsdom
import { useNetwork } from "@antsia/api/network"
import { ConversationHeader } from "@antsia/social-features/messagerie"
import type { Badge } from "@antsia/social-domain/badges"
import type { CountryCode } from "@diaspora-ga/domain"
import { DataSourceProvider, type DiasporaGaDataSource } from "@diaspora-ga/features/data"
import { I18nProvider } from "@diaspora-ga/features/i18n/client"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { IcomNetwork } from "@/lib/icom-state"

import { ConversationCounterpartCountry } from "./conversation-counterpart-country"
import { IcomIsland } from "./icom"

/**
 * IM-09 (lot 3 de la décision « Messages dans la coque » du 30/11/2026) : l'îlot iCom déclare au
 * moteur l'emplacement d'en-tête d'une conversation à deux, rempli par l'étiquette du pays du
 * correspondant ; l'en-tête du moteur, monté tel quel, porte les badges calculés par le serveur
 * puis l'étiquette, lue sous la visibilité par champ (pays masqué : l'étiquette ne se lit pas).
 * Personne fictive.
 */
vi.mock("@antsia/social-features/shell", () => ({ CommunicationShell: () => null }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/messages",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}))

const NETWORK = { networkId: "networks_diaspora-ga", slug: "diaspora-ga", personId: "persons_bea" } as IcomNetwork
/** Le titre du fil : une donnée du test, pas un texte d'interface. */
const TITLE = "Ada MBOUMBA"

/** L'en-tête du moteur, avec l'emplacement que l'îlot déclare — comme la vue d'une conversation le monte. */
function Header(props: { badges: Badge[] }) {
  const { networkId, ConversationCounterpartRenderer: Slot } = useNetwork()
  return (
    <ConversationHeader
      variant="page"
      kind="chat"
      title={TITLE}
      counterpartHandle="ada.fixture"
      onBack={vi.fn()}
      onOpenProfile={vi.fn()}
      badges={props.badges}
      counterpartSlot={Slot ? <Slot networkId={networkId} handle="ada.fixture" /> : undefined}
    />
  )
}

function mount(country: CountryCode | null, badges: Badge[]) {
  const useCountryOf = vi.fn(() => ({ status: "ready" as const, data: country }))
  const source = { kind: "engine", counterpartPlace: { useCountryOf } } as unknown as DiasporaGaDataSource
  const view = render(
    <I18nProvider locale="fr">
      <DataSourceProvider source={source}>
        <IcomIsland network={NETWORK}>
          <Header badges={badges} />
        </IcomIsland>
      </DataSourceProvider>
    </I18nProvider>,
  )
  return { ...view, useCountryOf }
}

/** Ce que le bouton d'identité annonce en description (badges, puis emplacement). */
function identityDescription(): string[] {
  const identity = screen.getByRole("button", { name: /^Ouvrir le profil/ })
  return (identity.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? "")
}

afterEach(cleanup)

describe("IM-09 — le correspondant dans l'en-tête d'une conversation de DIASPORA.GA", () => {
  it("l'îlot déclare l'étiquette du pays comme emplacement d'en-tête du moteur", () => {
    function Declared() {
      return <output data-testid="declared">{String(useNetwork().ConversationCounterpartRenderer === ConversationCounterpartCountry)}</output>
    }
    render(
      <I18nProvider locale="fr">
        <IcomIsland network={NETWORK}>
          <Declared />
        </IcomIsland>
      </I18nProvider>,
    )
    expect(screen.getByTestId("declared")).toHaveTextContent("true")
  })

  it("un membre vérifié au pays visible : le badge, puis l'étiquette du pays, lus par l'identifiant public", () => {
    const { container, useCountryOf } = mount("FR", ["verified"])
    expect(useCountryOf).toHaveBeenCalledWith("ada.fixture")
    expect(container.querySelector(".msg-head-badges [data-badge='verified']")).not.toBeNull()
    const tag = container.querySelector(".msg-head-slot [data-slot='country-tag']")
    expect(tag?.textContent).toContain("France")
    // L'étiquette cède sa largeur avant le nom.
    expect(tag?.className).toContain("shrink")
    expect(tag?.className).not.toContain("shrink-0")
    const [badges, country] = identityDescription()
    expect(badges).toBe("Vérifié")
    expect(country).toContain("France")
  })

  it("un pays masqué par son titulaire : le badge reste, le pays ne se lit nulle part", () => {
    const { container } = mount(null, ["verified"])
    expect(container.querySelector("[data-slot='country-tag']")).toBeNull()
    // L'emplacement reste déclaré mais vide : décrit sans un mot.
    expect(identityDescription()).toEqual(["Vérifié", ""])
    expect(container.textContent).not.toContain("France")
  })
})
