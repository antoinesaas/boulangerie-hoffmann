// Tests du décompte et des envois du fornil, sur une journée réaliste.
// Lancer : npm test
import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  aPreparer,
  cleProduction,
  commandesPretes,
  grouperParDestination,
  planProduction,
  productionParDestination,
  recapProduction,
  sommeProduits,
} from "../lib/fornil.ts"
import type { CommandeDetail, StatutCommande, TypeClient } from "../types/index.ts"

const BOUTIQUES = [
  { id: "pdv-coffret", nom: "Coffret" },
  { id: "pdv-merveille", nom: "Merveille" },
  { id: "pdv-lermberg", nom: "Lermberg" },
]
const PRODUITS = {
  trad: { id: "p-trad", nom: "Baguette tradition", unite: "pièce" as const, categorie: "pain" as const, ordre: 1 },
  campagne: { id: "p-campagne", nom: "Pain de campagne", unite: "pièce" as const, categorie: "pain" as const, ordre: 2 },
  croissant: { id: "p-croissant", nom: "Croissant", unite: "pièce" as const, categorie: "viennoiserie" as const, ordre: 3 },
}

let n = 0
function commande(
  client: { nom: string; type: TypeClient },
  pdv: string,
  lignes: [keyof typeof PRODUITS, number][],
  statut: StatutCommande = "en_attente",
  notes: string | null = null,
  notesLignes: Partial<Record<keyof typeof PRODUITS, string>> = {},
): CommandeDetail {
  n++
  const clientId = `c-${client.nom}`
  return {
    id: `cmd-${n}`,
    client_id: clientId,
    point_de_vente_id: pdv,
    date_livraison: "2026-10-25",
    statut,
    notes,
    cree_par: null,
    cree_le: "2026-10-24T08:00:00Z",
    prepare_le: null,
    total_ht: 0,
    total_ttc: 0,
    recurrente_id: null,
    client: { id: clientId, nom: client.nom, type: client.type, telephone: null },
    point_de_vente: BOUTIQUES.find((b) => b.id === pdv) ?? null,
    lignes: lignes.map(([p, q], i) => ({
      id: `l-${n}-${i}`,
      commande_id: `cmd-${n}`,
      produit_id: PRODUITS[p].id,
      quantite: q,
      prix_unitaire_ht: 1,
      tva: 5.5,
      note: notesLignes[p] ?? null,
      produit: PRODUITS[p],
    })),
  }
}

// Dimanche 25/10 : habituelle de Coffret, M. Bertrand commandé à Coffret, Merveille, et l'Armée en tournée.
function journee() {
  n = 0
  return [
    commande({ nom: "Coffret", type: "point_de_vente" }, "pdv-coffret", [["trad", 90], ["croissant", 40]]),
    commande({ nom: "M. Bertrand", type: "regulier" }, "pdv-coffret", [["trad", 1]], "en_attente", "bien cuite"),
    commande({ nom: "Merveille", type: "point_de_vente" }, "pdv-merveille", [["trad", 30], ["campagne", 5]]),
    commande({ nom: "Armée", type: "tournee" }, "pdv-coffret", [["trad", 20]]),
    commande({ nom: "Mme Annulée", type: "occasionnel" }, "pdv-coffret", [["trad", 3]], "annulee"),
  ]
}

describe("Envois par destination", () => {
  it("regroupe la commande de M. Bertrand avec l'habituelle de Coffret (sans le détail client)", () => {
    const d = grouperParDestination(journee(), BOUTIQUES)
    const coffret = d.find((x) => x.nom === "Coffret")!
    assert.deepEqual(
      sommeProduits(aPreparer(coffret)).map((p) => [p.nom, p.quantite]),
      [
        ["Baguette tradition", 91],
        ["Croissant", 40],
      ],
    )
  })

  it("met les tournées à part, une carte par client livré", () => {
    const d = grouperParDestination(journee(), BOUTIQUES)
    assert.deepEqual(
      d.map((x) => [x.nom, x.livraison]),
      [
        ["Coffret", false],
        ["Merveille", false],
        ["Armée", true],
      ],
    )
  })

  it("ignore les commandes annulées et les boutiques sans commande", () => {
    const d = grouperParDestination(journee(), BOUTIQUES)
    assert.equal(d.find((x) => x.nom === "Lermberg"), undefined)
    assert.ok(d.every((x) => x.commandes.every((c) => c.statut !== "annulee")))
  })

  it("une fois Coffret prêt, plus aucune commande Coffret ne reste en attente (y compris M. Bertrand)", () => {
    const cmds = journee().map((c) => (c.point_de_vente_id === "pdv-coffret" && c.client?.type !== "tournee" ? { ...c, statut: "preparee" as const } : c))
    const coffret = grouperParDestination(cmds, BOUTIQUES).find((x) => x.nom === "Coffret")!
    assert.equal(aPreparer(coffret).length, 0)
  })
})

function production(cmds: CommandeDetail[], pointees = new Map<string, number>()) {
  const par = productionParDestination(grouperParDestination(cmds, BOUTIQUES), pointees)
  const reste = (dest: string, produit: string) =>
    par.find((p) => p.destination.nom === dest)?.lignes.find((l) => l.nom === produit)?.reste
  const total = (produit: string) => recapProduction(par).find((l) => l.nom === produit)
  return { par, reste, total }
}

describe("Décompte « À produire » par magasin", () => {
  it("chaque magasin a son total, commandes et habituelle confondues (Coffret : 91 trads)", () => {
    const { reste } = production(journee())
    assert.equal(reste("Coffret", "Baguette tradition"), 91)
    assert.equal(reste("Coffret", "Croissant"), 40)
    assert.equal(reste("Merveille", "Baguette tradition"), 30)
    assert.equal(reste("Armée", "Baguette tradition"), 20)
  })

  it("le bandeau total additionne tous les magasins : 141 trads, 40 croissants, 5 campagnes", () => {
    const { total } = production(journee())
    assert.equal(total("Baguette tradition")!.reste, 141)
    assert.equal(total("Croissant")!.reste, 40)
    assert.equal(total("Pain de campagne")!.reste, 5)
  })

  it("valider « 91 baguettes finies » pour Coffret ne touche pas Merveille, et baisse le total", () => {
    const pointees = new Map([[cleProduction("pdv-coffret", "p-trad"), 91]])
    const { reste, total } = production(journee(), pointees)
    assert.equal(reste("Coffret", "Baguette tradition"), 0)
    assert.equal(reste("Merveille", "Baguette tradition"), 30)
    assert.equal(total("Baguette tradition")!.reste, 50)
  })

  it("une commande déjà préparée compte comme produite pour son magasin", () => {
    const cmds = journee().map((c) => (c.client?.nom === "Merveille" ? { ...c, statut: "preparee" as const } : c))
    const { reste } = production(cmds)
    assert.equal(reste("Merveille", "Pain de campagne"), 0)
    assert.equal(reste("Coffret", "Baguette tradition"), 91)
  })

  it("une commande arrivée après la validation ne fait réapparaître que la différence", () => {
    const pointees = new Map([[cleProduction("pdv-coffret", "p-trad"), 91]])
    const plusTard = [...journee(), commande({ nom: "M. Durand", type: "occasionnel" }, "pdv-coffret", [["trad", 2]])]
    assert.equal(production(plusTard, pointees).reste("Coffret", "Baguette tradition"), 2)
  })

  it("ne descend jamais sous zéro", () => {
    const pointees = new Map([[cleProduction("pdv-coffret", "p-trad"), 500]])
    assert.equal(production(journee(), pointees).reste("Coffret", "Baguette tradition"), 0)
  })
})

describe("Commandes prêtes chez la vendeuse", () => {
  // Coffret : habituelle 90 trads + 40 croissants, M. Bertrand 1 trad, Antoine 2 trads, Mme Durand 1 trad + 2 croissants
  function coffret(pointees: Map<string, number>) {
    const cmds = [
      ...journee(),
      commande({ nom: "Antoine", type: "occasionnel" }, "pdv-coffret", [["trad", 2]]),
      commande({ nom: "Mme Durand", type: "occasionnel" }, "pdv-coffret", [["trad", 1], ["croissant", 2]]),
    ]
    const p = productionParDestination(grouperParDestination(cmds, BOUTIQUES), pointees).find((x) => x.destination.nom === "Coffret")!
    return commandesPretes(p.destination, p.lignes).map((c) => c.client?.nom)
  }

  it("94 trads finies pour Coffret : Antoine et M. Bertrand passent prêts, pas ceux qui attendent des croissants", () => {
    assert.deepEqual(coffret(new Map([[cleProduction("pdv-coffret", "p-trad"), 94]])), ["M. Bertrand", "Antoine"])
  })

  it("les croissants finis aussi : toutes les commandes Coffret sont prêtes", () => {
    const pointees = new Map([
      [cleProduction("pdv-coffret", "p-trad"), 94],
      [cleProduction("pdv-coffret", "p-croissant"), 42],
    ])
    assert.deepEqual(coffret(pointees), ["Coffret", "M. Bertrand", "Antoine", "Mme Durand"])
  })

  it("une partie seulement des trads : aucune commande n'est marquée prête", () => {
    assert.deepEqual(coffret(new Map([[cleProduction("pdv-coffret", "p-trad"), 50]])), [])
  })

  it("les trads finies pour Merveille ne rendent pas prêtes les commandes de Coffret", () => {
    assert.deepEqual(coffret(new Map([[cleProduction("pdv-merveille", "p-trad"), 30]])), [])
  })
})

describe("Feuille du fornil : quoi produire et où l'envoyer", () => {
  it("une ligne par produit avec le total et la part de chaque destination", () => {
    const { par } = production(journee())
    const trad = planProduction(par).find((p) => p.nom === "Baguette tradition")!
    assert.equal(trad.reste, 141)
    assert.deepEqual(
      trad.parts.map((x) => [x.nom, x.total, x.livraison]),
      [
        ["Coffret", 91, false],
        ["Merveille", 30, false],
        ["Armée", 20, true],
      ],
    )
  })

  it("valider la part de Coffret baisse le reste de la ligne, les autres parts restent à faire", () => {
    const { par } = production(journee(), new Map([[cleProduction("pdv-coffret", "p-trad"), 91]]))
    const trad = planProduction(par).find((p) => p.nom === "Baguette tradition")!
    assert.equal(trad.reste, 50)
    assert.deepEqual(
      trad.parts.filter((x) => x.reste > 0).map((x) => x.nom),
      ["Merveille", "Armée"],
    )
  })

  it("la note « bien cuite » de M. Bertrand est sous la baguette, avec la boutique où elle part", () => {
    const { par } = production(journee())
    const plan = planProduction(par)
    assert.deepEqual(plan.find((p) => p.nom === "Baguette tradition")!.notes, [
      { commande_id: "cmd-2", destination: "Coffret", client: "M. Bertrand", quantite: 1, note: "bien cuite" },
    ])
    assert.equal(plan.find((p) => p.nom === "Croissant")!.notes.length, 0)
  })

  it("une note saisie sur un produit ne s'affiche que sous ce produit", () => {
    const cmds = [
      ...journee(),
      commande({ nom: "Mme Roux", type: "occasionnel" }, "pdv-merveille", [["trad", 2], ["croissant", 3]], "en_attente", null, {
        croissant: "pas trop cuits",
      }),
    ]
    const plan = planProduction(production(cmds).par)
    assert.deepEqual(
      plan.find((p) => p.nom === "Croissant")!.notes.map((x) => [x.destination, x.client, x.quantite, x.note]),
      [["Merveille", "Mme Roux", 3, "pas trop cuits"]],
    )
    assert.ok(!plan.find((p) => p.nom === "Baguette tradition")!.notes.some((x) => x.client === "Mme Roux"))
  })

  it("une tournée n'affiche pas de nom de client en double (la destination suffit)", () => {
    const cmds = [...journee(), commande({ nom: "Relais", type: "tournee" }, "pdv-coffret", [["campagne", 4]], "en_attente", "tranché")]
    const note = planProduction(production(cmds).par).find((p) => p.nom === "Pain de campagne")!.notes[0]
    assert.deepEqual([note.destination, note.client, note.note], ["Relais", null, "tranché"])
  })

  it("la note disparaît une fois la commande prête", () => {
    const cmds = journee().map((c) => (c.client?.nom === "M. Bertrand" ? { ...c, statut: "preparee" as const } : c))
    assert.equal(planProduction(production(cmds).par).find((p) => p.nom === "Baguette tradition")!.notes.length, 0)
  })
})
