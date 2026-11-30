// @vitest-environment node
import { describe, expect, it } from "vitest"

import {
  RETURN_PATH_KEY,
  RETURN_PATH_TTL_MS,
  entryExit,
  forgetReturnPath,
  liveMember,
  parseReturnPath,
  peekReturnPath,
  rememberReturnPath,
  welcomeExit,
  type EntryMember,
  type TabStorage,
} from "./return-path"
import { ROUTE_FILTER_KEYS, routes } from "./routes"

/**
 * La page demandée avant la connexion (UX-02, MO-03) : la fonction pure qui n'accepte qu'un
 * chemin interne connu de la table, les sorties qui y mènent, la mémoire de l'onglet.
 */

const EVENT = routes.associationEvent("amicale-lyon", "evt-42")
const NOW = Date.UTC(2026, 10, 10, 12)

function memoryStorage(): TabStorage & { readonly items: Map<string, string> } {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
}

describe("parseReturnPath — un chemin interne connu de la table, rien d'autre", () => {
  it("refuse toute adresse externe, double barre, barre inverse et schéma", () => {
    for (const raw of [
      "https://exemple.test/pages/amicale-lyon",
      "//exemple.test/pages/amicale-lyon",
      "/\\exemple.test",
      "\\\\exemple.test",
      "javascript:alert(1)",
      "data:text/html,bonjour",
      "/javascript:alert(1)",
      "pages/amicale-lyon",
      "",
    ]) {
      expect(parseReturnPath(raw), raw).toBeNull()
    }
  })

  it("refuse un chemin inconnu, l'entrée, l'accueil, les pages publiques et ce qui n'est pas une chaîne", () => {
    for (const raw of ["/inconnu", "/pages/amicale-lyon/inconnu", routes.enter(), routes.enterCode(), routes.welcome(), routes.home(), routes.charte(), routes.demo(), "/actus/autre"]) {
      expect(parseReturnPath(raw), raw).toBeNull()
    }
    expect(parseReturnPath(null)).toBeNull()
    expect(parseReturnPath(42)).toBeNull()
    expect(parseReturnPath({ path: EVENT })).toBeNull()
  })

  it("refuse un segment hors charte : blanc, caractère de contrôle, « .. », barre encodée, encodage cassé", () => {
    for (const raw of ["/pages/amicale lyon", "/pages/amicale%0Alyon", "/pages/..", "/pages/amicale%2Flyon", "/pages/%E9", `/pages/${"a".repeat(600)}`]) {
      expect(parseReturnPath(raw), raw).toBeNull()
    }
  })

  it("accepte une page connue avec ses filtres, et retire tout le reste (jeton, code, traceur)", () => {
    expect(parseReturnPath(EVENT)).toEqual({ path: EVENT, needs: "read_network" })
    const filtered = routes.services({ q: "coiffure", country: "FR", city: "Lyon", category: "beaute" })
    expect(parseReturnPath(filtered)).toEqual({ path: filtered, needs: "read_network" })
    expect(parseReturnPath(`${EVENT}?token=secret&code=123456&fbclid=traceur`)?.path).toBe(EVENT)
    expect(parseReturnPath(`${routes.jobs("FR", "Paris")}&jeton=secret`)?.path).toBe(routes.jobs("FR", "Paris"))
  })

  it("FD-06 : le lien partagé d'une publication survit à l'entrée, sans le traceur qu'une messagerie y colle", () => {
    const shared = routes.post("k57d2n4q8w3e")
    expect(parseReturnPath(shared)).toEqual({ path: shared, needs: "read_network" })
    expect(parseReturnPath(`${shared}?fbclid=traceur&utm_source=whatsapp`)?.path).toBe(shared)
    // Un compte en attente lit le réseau : il arrive aussi sur la publication.
    expect(entryExit({ status: "en_attente", country: "FR" }, parseReturnPath(shared))).toBe(shared)
    // Hors adhésion : l'accueil d'abord, jamais la publication.
    expect(entryExit(null, parseReturnPath(shared))).toBe(routes.welcome())
    for (const raw of [`${shared}/autre`, "/publication/..", "/publication/a%2Fb"]) expect(parseReturnPath(raw), raw).toBeNull()
  })

  it("garde une ancre simple et les adresses de la table à segment variable", () => {
    expect(parseReturnPath(routes.pageServices("amicale-lyon"))?.path).toBe(routes.pageServices("amicale-lyon"))
    expect(parseReturnPath(`${EVENT}#<script>`)?.path).toBe(EVENT)
    expect(parseReturnPath(routes.profile("mengue.m%C3%A9"))?.path).toBe(routes.profile("mengue.m%C3%A9"))
    expect(parseReturnPath(routes.album("ada", "album-1"))?.path).toBe(routes.album("ada", "album-1"))
    expect(parseReturnPath(routes.hub("FR"))?.path).toBe(routes.hub("FR"))
    expect(parseReturnPath(routes.contextualConversation("fil-1"))?.path).toBe(routes.contextualConversation("fil-1"))
    expect(parseReturnPath(`${routes.feed()}/`)?.path).toBe(routes.feed())
    // SD-12 : la page d'un mot-dièse, accents encodés, survit à l'entrée.
    expect(parseReturnPath(routes.tag("numérique"))).toEqual({ path: routes.tag("numérique"), needs: "read_network" })
  })

  it("dit ce que la page demande : lire, écrire, l'annuaire, ou seulement une personne connectée", () => {
    expect(parseReturnPath(routes.messages())?.needs).toBe("communicate")
    expect(parseReturnPath(routes.members())?.needs).toBe("view_directory")
    expect(parseReturnPath(routes.newPage("association"))?.needs).toBe("create_page")
    expect(parseReturnPath(routes.newStory())?.needs).toBe("publish")
    expect(parseReturnPath(routes.sponsor())?.needs).toBe("sponsor")
    // La demande de parrainage par lien (EA-10) : même page, son identifiant public survit à l'entrée.
    expect(parseReturnPath(routes.sponsorFor("eloise.ndong"))).toEqual({ path: "/parrainer?pour=eloise.ndong", needs: "sponsor" })
    expect(parseReturnPath(routes.myData())?.needs).toBe("person")
  })

  it("chaque filtre que la table compose est gardé ; l'entrée seule en emploie d'autres", () => {
    const hrefs = [
      routes.feed("diaspora", "Fête", "FR"),
      routes.feedDiscovery(),
      routes.pages({ q: "amicale", ownerKind: "association", associationType: "cultural", country: "FR" }),
      routes.pages({ ownerKind: "company", sector: "food" }),
      routes.pages({ followed: true }),
      routes.services({ q: "x", country: "FR", city: "Lyon", category: "c", delivery: "remote" }),
      routes.profilePreview("ada"),
      routes.profileTab("ada", "albums", true),
      routes.editAlbum("ada", "album-1"),
      routes.newAlbum("ada"),
      routes.relations("received"),
      routes.story("ada"),
      routes.myActivity("offres"),
      routes.newPage("company"),
      routes.pageManage("amicale", "equipe"),
      routes.moderationDesk("pages"),
      routes.mutualAid("FR", "Lyon"),
      // ET-04 : onglet, vue, thème et mots de l'entraide ; mots et rubrique du kit ; domaine, langue et ville des mentors.
      routes.mutualAid("FR", "Lyon", { view: "unanswered", theme: "housing", q: "colocation" }),
      routes.mutualAid("FR", undefined, { tab: "missions", view: "team" }),
      routes.arrivalKit("FR", "Lyon", { q: "banque", category: "banking" }),
      routes.mentoring("FR", { domain: "housing", language: "fan", city: "Lyon" }),
      routes.talents("FR"),
      // IM-04 : le journal d'appels d'iCom, sur sa brique.
      routes.callJournal(),
      routes.sponsorFor("eloise.ndong"),
      // DS-14 : la porte d'une notification poussée, sa seule référence opaque.
      routes.openNotification("delivery_demo"),
    ]
    const keys = new Set(hrefs.flatMap((href) => [...new URLSearchParams(href.split("?")[1] ?? "").keys()]))
    expect([...keys].filter((key) => !(ROUTE_FILTER_KEYS as readonly string[]).includes(key))).toEqual([])
    for (const href of hrefs) expect(parseReturnPath(href)?.path, href).toBe(href)
  })
})

describe("les sorties — porte, code, IDN, fin de l'accueil", () => {
  const declared: EntryMember = { status: "declaree", country: "FR" }
  const pending: EntryMember = { status: "en_attente", country: "CA" }
  const event = parseReturnPath(EVENT)
  const messages = parseReturnPath(routes.messages())
  const myData = parseReturnPath(routes.myData())

  it("un membre va à la page demandée ; sans page demandée, à son fil", () => {
    expect(entryExit(declared, event)).toBe(EVENT)
    expect(entryExit(declared, null)).toBe(routes.feed())
    expect(entryExit({ status: "suspendue", country: "FR" }, event)).toBe(EVENT)
  })

  it("un compte en attente : la page si elle lui est lisible, sinon son hub", () => {
    expect(entryExit(pending, event)).toBe(EVENT)
    expect(entryExit(pending, messages)).toBe(routes.hub("CA"))
    expect(entryExit(pending, parseReturnPath(routes.members()))).toBe(routes.members())
  })

  it("sans adhésion : l'accueil d'abord, sauf pour « Mes données »", () => {
    expect(entryExit(null, event)).toBe(routes.welcome())
    expect(entryExit(null, null)).toBe(routes.welcome())
    expect(entryExit(null, myData)).toBe(routes.myData())
  })

  it("la fin de l'accueil : la page demandée s'il peut la lire, sinon son hub et l'avis de bienvenue", () => {
    expect(welcomeExit(declared, event)).toBe(EVENT)
    expect(welcomeExit(declared, null)).toBe(routes.hubWelcome("FR"))
    expect(welcomeExit(pending, messages)).toBe(routes.hubWelcome("CA"))
  })

  it("DS-14 : une notification touchée hors session ramène, une fois entré, à sa porte d'ouverture, référence comprise", () => {
    const opening = routes.openNotification("delivery_demo")
    expect(parseReturnPath(opening)).toEqual({ path: opening, needs: "read_network" })
    expect(parseReturnPath(`${opening}&token=secret&fbclid=traceur`)?.path).toBe(opening)
    expect(entryExit(declared, parseReturnPath(opening))).toBe(opening)
    // La page des notifications, repli de la porte, se retient de même.
    expect(entryExit(declared, parseReturnPath(routes.notifications()))).toBe(routes.notifications())
    // Une sous-adresse inventée sous la porte n'est pas une page de la table.
    expect(parseReturnPath(`${routes.openNotification()}/autre`)).toBeNull()
  })

  it("une adhésion partie n'est plus vivante", () => {
    const facet = { countryOfResidence: "FR" as const }
    expect(liveMember({ status: "partie", facet })).toBeNull()
    expect(liveMember(null)).toBeNull()
    expect(liveMember({ status: "en_attente", facet })).toEqual({ status: "en_attente", country: "FR" })
  })
})

describe("la mémoire de l'onglet", () => {
  it("retient la page où la garde a arrêté la personne, la rend revalidée, l'oublie", () => {
    const storage = memoryStorage()
    rememberReturnPath({ pathname: "/pages/amicale-lyon/evenements/evt-42", search: "?token=secret", hash: "" }, NOW, storage)
    expect(JSON.parse(storage.items.get(RETURN_PATH_KEY) ?? "{}")).toEqual({ path: EVENT, at: NOW })
    expect(peekReturnPath(NOW + 1000, storage)).toEqual({ path: EVENT, needs: "read_network" })
    // Lire ne consomme pas : toutes les sorties mènent au même endroit.
    expect(peekReturnPath(NOW + 2000, storage)?.path).toBe(EVENT)
    forgetReturnPath(storage)
    expect(peekReturnPath(NOW + 3000, storage)).toBeNull()
  })

  it("retient la porte d'une notification poussée telle que la garde l'a arrêtée (DS-14)", () => {
    const storage = memoryStorage()
    const opening = routes.openNotification("delivery_demo")
    rememberReturnPath({ pathname: routes.openNotification(), search: opening.slice(routes.openNotification().length), hash: "" }, NOW, storage)
    expect(peekReturnPath(NOW + 1000, storage)).toEqual({ path: opening, needs: "read_network" })
  })

  it("une page inconnue n'est pas retenue et ne remplace pas la précédente", () => {
    const storage = memoryStorage()
    rememberReturnPath({ pathname: EVENT, search: "", hash: "" }, NOW, storage)
    rememberReturnPath({ pathname: routes.welcome(), search: "", hash: "" }, NOW, storage)
    rememberReturnPath({ pathname: "//exemple.test", search: "", hash: "" }, NOW, storage)
    expect(peekReturnPath(NOW, storage)?.path).toBe(EVENT)
  })

  it("une mémoire échue, datée du futur ou altérée ne mène nulle part", () => {
    const storage = memoryStorage()
    rememberReturnPath({ pathname: EVENT, search: "", hash: "" }, NOW, storage)
    expect(peekReturnPath(NOW + RETURN_PATH_TTL_MS + 1, storage)).toBeNull()
    expect(peekReturnPath(NOW - 1, storage)).toBeNull()
    storage.items.set(RETURN_PATH_KEY, JSON.stringify({ path: "https://exemple.test/", at: NOW }))
    expect(peekReturnPath(NOW, storage)).toBeNull()
    storage.items.set(RETURN_PATH_KEY, "pas du JSON")
    expect(peekReturnPath(NOW, storage)).toBeNull()
  })

  it("un stockage refusé n'empêche ni d'entrer ni de sortir", () => {
    const refused: TabStorage = {
      getItem: () => { throw new Error("refusé") },
      setItem: () => { throw new Error("refusé") },
      removeItem: () => { throw new Error("refusé") },
    }
    expect(() => rememberReturnPath({ pathname: EVENT, search: "", hash: "" }, NOW, refused)).not.toThrow()
    expect(peekReturnPath(NOW, refused)).toBeNull()
    expect(() => forgetReturnPath(refused)).not.toThrow()
    expect(peekReturnPath(NOW, null)).toBeNull()
  })
})

it("reprend uniquement une invitation de groupe valide sur la messagerie après connexion", () => {
  const token = "a-b_c8".repeat(6)
  const path = routes.messages() + "?invitation-groupe=" + token
  const storage = memoryStorage()
  rememberReturnPath({ pathname: routes.messages(), search: "?invitation-groupe=" + token + "&code=123", hash: "" }, NOW, storage)
  expect(peekReturnPath(NOW, storage)?.path).toBe(path)
  expect(parseReturnPath(routes.profile("lina") + "?invitation-groupe=" + token)?.path).toBe(routes.profile("lina"))
  expect(parseReturnPath(path + "&invitation-groupe=" + token)?.path).toBe(routes.messages())
})

it("conserve le groupe, la création et le pays après connexion", () => {
  expect(parseReturnPath(routes.groups("g-12", "CA"))?.path).toBe("/groupes?groupe=g-12&pays=CA")
  expect(parseReturnPath(routes.newGroup("FR"))?.path).toBe("/groupes?creer=1&pays=FR")
  expect(parseReturnPath("/groupes?groupe=a%2Fb&trace=123")?.path).toBe("/groupes")
})
