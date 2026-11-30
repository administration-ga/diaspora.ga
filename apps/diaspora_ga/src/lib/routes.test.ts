import { HOME_COUNTRY } from "@diaspora-ga/domain"
import { moderationDeskPath } from "@diaspora-ga/features/navigation"
import { describe, expect, it } from "vitest"

import { EXPLORE_TAB_SLUGS, exploreTabOfSlug, normalizeFeedTag, routes } from "./routes"

describe("routes du fil — mots-dièse", () => {
  it("préserve les adresses existantes sans filtre", () => {
    expect(routes.feed()).toBe("/fil")
    expect(routes.feed("mon_pays")).toBe("/fil?scope=mon_pays")
  })
  it("encode le jeton canonique sans perdre portée ni pays", () => {
    expect(routes.feed("mon_pays", " ÉTÉ ", "CA")).toBe("/fil?scope=mon_pays&tag=%C3%A9t%C3%A9&country=CA")
    expect(routes.feed("diaspora", "gabon", "CA")).toBe("/fil?scope=diaspora&tag=gabon&country=CA")
    expect(routes.feed("mon_pays", undefined, "CA")).toBe("/fil?scope=mon_pays&country=CA")
  })
  it("ne redécoupe pas un jeton canonique Unicode dont la minuscule s'allonge", () => {
    expect(normalizeFeedTag(" İSTANBUL ")).toBe("i̇stanbul")
    expect(routes.feed(undefined, "i̇stanbul")).toBe("/fil?tag=i%CC%87stanbul")
  })
  it("un jeton ne peut pas injecter de paramètre ou de fragment", () => {
    const href = routes.feed("recents", "gabon&country=GA#fragment", "CA")
    const query = new URL(href, "https://exemple.test").searchParams
    expect(query.get("tag")).toBe("gabon&country=ga#fragment")
    expect(query.get("country")).toBe("CA")
    expect(new URL(href, "https://exemple.test").hash).toBe("")
  })
  it("un filtre vide ne s'invente aucun jeton", () => {
    expect(normalizeFeedTag(null)).toBeUndefined()
    expect(normalizeFeedTag(" \n\t ")).toBeUndefined()
    expect(routes.feed("recents", " ")).toBe("/fil?scope=recents")
  })
})

describe("SD-11 et SD-12 — Explorer par nature et la page d'un mot-dièse", () => {
  it("l'onglet d'Explorer vit dans l'adresse en mots du site ; « Tout » ne s'écrit pas ; les mots cherchés jamais", () => {
    expect(routes.explore()).toBe("/explorer")
    expect(routes.explore("all")).toBe("/explorer")
    expect(routes.explore("tags")).toBe("/explorer?onglet=mots-diese")
    expect(routes.explore("posts")).toBe("/explorer?onglet=publications")
    for (const tab of ["members", "pages", "groups", "posts", "tags"] as const) expect(exploreTabOfSlug(EXPLORE_TAB_SLUGS[tab])).toBe(tab)
    expect(exploreTabOfSlug("inconnu")).toBeNull()
    expect(exploreTabOfSlug(null)).toBeNull()
  })

  it("la page d'un mot-dièse encode le mot une fois", () => {
    expect(routes.tag("recette")).toBe("/tags/recette")
    expect(routes.tag("numérique")).toBe("/tags/num%C3%A9rique")
  })
})

describe("routes de l'arborescence — cinq destinations et espace personnel (DG-005)", () => {
  it("donne une adresse fixe à chaque destination principale", () => {
    expect([routes.feed(), routes.explore(), routes.services(), routes.communities(), routes.messages()]).toEqual([
      "/fil",
      "/explorer",
      "/services",
      "/communautes",
      "/messages",
    ])
  })

  it("CC-6 : une conversation de mise en relation vit sous la messagerie, son identifiant encodé une fois", () => {
    expect(routes.contextualConversation("fil-1")).toBe("/messages/mise-en-relation/fil-1")
    expect(routes.contextualConversation("fil 2")).toBe("/messages/mise-en-relation/fil%202")
  })

  it("Communautés ne dépend pas du pays de résidence ; le hub d'un pays garde son code en minuscules", () => {
    expect(routes.communities()).toBe("/communautes")
    expect(routes.hub("CA")).toBe("/pays/ca")
  })

  it("Mon agenda possède sa propre route sans modifier Communautés", () => {
    expect(routes.agenda()).toBe("/agenda")
    expect(routes.communities()).toBe("/communautes")
  })

  it("DS-09 : les groupes thématiques ont leur route, la page d'un groupe s'ouvre par l'adresse", () => {
    expect(routes.groups()).toBe("/groupes")
    expect(routes.groups("g 1")).toBe("/groupes?groupe=g%201")
  })

  it("porte les filtres du catalogue dans l'adresse, sans valeur vide ni pays invalide", () => {
    expect(routes.services({})).toBe("/services")
    expect(routes.services({ q: "  coiffure ", country: "FR", city: " Paris ", category: "beaute", delivery: "onsite" })).toBe(
      "/services?q=coiffure&pays=FR&ville=Paris&categorie=beaute&mode=onsite",
    )
    expect(routes.services({ q: "   ", city: "" })).toBe("/services")
    expect(routes.services({ country: HOME_COUNTRY })).toBe("/services?pays=GA")
    // @ts-expect-error Entrée externe hors catalogue, refusée également à l’exécution.
    expect(routes.services({ country: "ZZ" })).toBe("/services")
  })

  it("une recherche ne peut pas injecter de paramètre ou de fragment", () => {
    const href = routes.services({ q: "tresses&pays=GA#ancre", city: "Paris&mode=remote" })
    const url = new URL(href, "https://exemple.test")
    expect(url.searchParams.get("q")).toBe("tresses&pays=GA#ancre")
    expect(url.searchParams.get("ville")).toBe("Paris&mode=remote")
    expect(url.searchParams.get("pays")).toBeNull()
    expect(url.searchParams.get("mode")).toBeNull()
    expect(url.hash).toBe("")
  })

  it("encode les identifiants des offres et des demandes dans un seul segment", () => {
    expect(routes.serviceOffer("offre/1?x")).toBe("/services/offre%2F1%3Fx")
    expect(routes.serviceRequest("demande 7")).toBe("/mes-demandes/demande%207")
    expect(routes.activityRequest("d#2")).toBe("/mon-activite/demandes/d%232")
  })

  it("Mes demandes, Mon activité et ses onglets", () => {
    expect(routes.myServiceRequests()).toBe("/mes-demandes")
    expect(routes.myActivity()).toBe("/mon-activite")
    expect(routes.myActivity("offres")).toBe("/mon-activite?onglet=offres")
    expect(routes.myActivity("demandes")).toBe("/mon-activite?onglet=demandes")
    expect(routes.myActivity("pages")).toBe("/mon-activite?onglet=pages")
  })

  it("pages : création, gestion et revendication", () => {
    expect(routes.newPage()).toBe("/nouvelle-page")
    expect(routes.newPage("association")).toBe("/nouvelle-page?type=association")
    expect(routes.newPage("company")).toBe("/nouvelle-page?type=company")
    expect(routes.pageManage("asso-lyon")).toBe("/pages/asso-lyon/gerer")
    expect(routes.pageManage("asso-lyon", "equipe")).toBe("/pages/asso-lyon/gerer?onglet=equipe")
    expect(routes.pageManage("asso-lyon", "emplois")).toBe("/pages/asso-lyon/gerer?onglet=emplois")
    expect(routes.pageOpenJobs("asso-lyon")).toBe("/pages/asso-lyon#emplois-de-la-page")
    expect(routes.pageDecisions("asso-lyon")).toBe("/pages/asso-lyon/gerer?onglet=decisions")
    expect(routes.pageDecisions("asso-lyon")).toBe(routes.pageManage("asso-lyon", "decisions"))
    expect(routes.pageClaim("asso-lyon")).toBe("/pages/asso-lyon/revendiquer")
  })

  it("les entrées du menu du compte restent des ancres des réglages", () => {
    expect(routes.settings()).toBe("/parametres")
    expect(routes.settingsFeed()).toBe("/parametres#mon-fil")
    expect(routes.settingsData()).toBe("/parametres#mes-donnees")
    expect(routes.settingsReports()).toBe("/parametres#mes-signalements")
    expect(routes.settingsDecisions()).toBe("/parametres#mes-decisions")
    expect(routes.sponsorHelp()).toBe("/parametres#parrainage")
    // EA-10 : la demande de parrainage ne porte que l'identifiant public, encodé ; rien ne s'y injecte.
    expect(routes.sponsorFor("eloise.ndong")).toBe("/parrainer?pour=eloise.ndong")
    const forged = new URL(routes.sponsorFor("x&jeton=secret#ancre"), "https://exemple.test")
    expect([...forged.searchParams.keys()]).toEqual(["pour"])
    expect(forged.searchParams.get("pour")).toBe("x&jeton=secret#ancre")
    expect(forged.hash).toBe("")
    expect(routes.register()).toBe("/entrer?inscription=1")
  })
})

describe("bureau de modération — adresse partagée avec admin.diaspora.ga (CH-815 A7)", () => {
  it("la file et les pages à vérifier, à l'adresse que l'administration cite depuis son tableau de bord", () => {
    expect(routes.moderationDesk()).toBe("/moderation")
    expect(routes.moderationDesk("file")).toBe("/moderation?onglet=file")
    expect(routes.moderationDesk("pages")).toBe("/moderation?onglet=pages")
    for (const tab of ["file", "pages"] as const) expect(routes.moderationDesk(tab)).toBe(moderationDeskPath(tab))
  })
})

describe("routes de l'entraide, du kit et du mentorat — retrouver (ET-04)", () => {
  it("l'entraide garde son adresse sans filtre ; onglet, vue, thème et mots s'y écrivent, la vue par défaut jamais", () => {
    expect(routes.mutualAid()).toBe("/entraide")
    expect(routes.mutualAid("FR", "Lyon")).toBe("/entraide?pays=FR&ville=Lyon")
    expect(routes.mutualAid("FR", undefined, { view: "open" })).toBe("/entraide?pays=FR")
    expect(routes.mutualAid("FR", "Lyon", { view: "unanswered", theme: "housing", q: " colocation " })).toBe("/entraide?pays=FR&ville=Lyon&vue=sans-reponse&theme=housing&q=colocation")
    expect(routes.mutualAid("FR", undefined, { tab: "missions", view: "mine" })).toBe("/entraide?pays=FR&onglet=missions&vue=mes-inscriptions")
    expect(routes.mutualAid("FR", undefined, { tab: "missions", view: "upcoming", theme: "health" })).toBe("/entraide?pays=FR&onglet=missions&theme=health")
  })

  it("le kit porte ses mots et sa rubrique ; les mentors, leur domaine, leur langue et la ville saisie", () => {
    expect(routes.arrivalKit("FR")).toBe("/kit-arrivee?pays=FR")
    expect(routes.arrivalKit("FR", "Lyon", { q: "banque", category: "banking" })).toBe("/kit-arrivee?pays=FR&ville=Lyon&q=banque&categorie=banking")
    expect(routes.arrivalKit(undefined, undefined, { q: " " })).toBe("/kit-arrivee")
    expect(routes.mentoring("FR")).toBe("/mentorat?pays=FR")
    expect(routes.mentoring("FR", { domain: "housing", language: "fan", city: "Lyon" })).toBe("/mentorat?pays=FR&ville=Lyon&domaine=housing&langue=fan")
    expect(routes.mentoring("FR", { domain: null, language: null, city: "" })).toBe("/mentorat?pays=FR")
  })
})
