"use client"

import {
  CheckIcon,
  ChevronDownIcon,
  Loader2Icon,
  PrinterIcon,
  StoreIcon,
  TruckIcon,
  Undo2Icon,
  Volume2Icon,
  VolumeXIcon,
  WheatIcon,
} from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import { BandeauJours, NB_JOURS_BANDEAU } from "@/components/calendrier/BandeauJours"
import { MenuUtilisateur } from "@/components/layout/MenuUtilisateur"
import { BoutonTheme } from "@/components/ThemeProvider"
import { Button } from "@/components/ui/button"
import {
  aPreparer,
  commandesPretes,
  grouperParDestination,
  planProduction,
  productionParDestination,
  recapProduction,
  type PartDestination,
  type ProductionDestination,
  type ProduitAProduire,
} from "@/lib/fornil"
import { changerStatut, useCommandes } from "@/lib/hooks/useCommandes"
import { useProduction } from "@/lib/hooks/useProduction"
import {
  ajouterJours,
  aujourdhui,
  cn,
  formatDate,
  formatJourMoisCourt,
  formatJourSemaine,
  formatQuantite,
  formatUnite,
  libelleJour,
} from "@/lib/utils"
import {
  type PointDeVente,
  type Role,
  type StatutCommande,
} from "@/types"
import { useSon } from "./son"

interface Props {
  pointsDeVente: Pick<PointDeVente, "id" | "nom">[]
  utilisateur: { nom: string; role: Role }
}

export function VueFornil({ pointsDeVente, utilisateur }: Props) {
  const [jour] = useState(aujourdhui)
  const [jourActif, setJourActif] = useState(jour)
  const son = useSon()

  // La semaine à venir est toujours chargée ; un jour choisi au calendrier élargit la plage.
  const finSemaineAVenir = ajouterJours(jour, NB_JOURS_BANDEAU - 1)
  const dateDebut = jourActif < jour ? jourActif : jour
  const dateFin = jourActif > finSemaineAVenir ? jourActif : finSemaineAVenir

  const { commandes, chargement, erreur, realtime, majLocale, recharger, plageChargee } = useCommandes({
    dateDebut,
    dateFin,
    statuts: ["en_attente", "preparee", "livree"],
  })
  const { pointees, pointer } = useProduction(jourActif)

  useAlerteNouvellesCommandes(commandes, chargement, plageChargee, son.jouer)

  const duJour = useMemo(() => commandes.filter((c) => c.date_livraison === jourActif), [commandes, jourActif])
  const destinations = useMemo(() => grouperParDestination(duJour, pointsDeVente), [duJour, pointsDeVente])
  const production = useMemo(() => productionParDestination(destinations, pointees), [destinations, pointees])
  const lignesProduction = useMemo(() => recapProduction(production), [production])

  const resteProduits = lignesProduction.filter((l) => l.reste > 0)
  const destinationsAPreparer = destinations.filter((d) => aPreparer(d).length > 0)
  const enAttenteParJour = (j: string) =>
    commandes.filter((c) => c.date_livraison === j && c.statut === "en_attente").length

  async function marquer(ids: string[], statut: StatutCommande) {
    ids.forEach((id) => majLocale(id, { statut }))
    const erreurs = (await Promise.all(ids.map((id) => changerStatut(id, statut)))).filter(Boolean)
    if (erreurs.length) {
      toast.error("Mise à jour impossible", { description: erreurs[0]?.message })
      void recharger()
      return false
    }
    return true
  }

  return (
    <div className="flex min-h-dvh flex-col bg-muted/40 print:bg-white">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur print:static print:border-0">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 lg:px-6">
          <WheatIcon className="hidden size-7 sm:block print:hidden" />
          <div className="min-w-0 flex-1 basis-56">
            <h1 className="text-xl font-bold first-letter:uppercase lg:text-2xl">
              <span className="print:hidden">{formatDate(jourActif)}</span>
              <span className="hidden print:inline">Fornil — {formatDate(jourActif)}</span>
            </h1>
            <p className="flex flex-wrap items-center gap-x-2 text-base text-muted-foreground print:hidden">
              <span
                className={cn(
                  "inline-block size-2.5 rounded-full",
                  realtime === "connecte" ? "bg-emerald-500" : realtime === "connexion" ? "bg-amber-400" : "bg-red-500",
                )}
                title={realtime === "connecte" ? "Temps réel actif" : "Temps réel déconnecté"}
              />
              {libelleJour(jourActif, jour)} ·{" "}
              <strong className="text-foreground tabular-nums">{resteProduits.length}</strong> produit
              {resteProduits.length > 1 ? "s" : ""} à faire ·{" "}
              <strong className="text-foreground tabular-nums">{destinationsAPreparer.length}</strong> magasin
              {destinationsAPreparer.length > 1 ? "s" : ""} à servir
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <Button
              variant="outline"
              size="icon-lg"
              className="size-12"
              onClick={son.basculer}
              aria-pressed={son.actif}
              aria-label={son.actif ? "Couper le son" : "Activer le son des nouvelles commandes"}
            >
              {son.actif ? <Volume2Icon className="size-5" /> : <VolumeXIcon className="size-5" />}
            </Button>
            <BoutonTheme className="size-12" />
            <Button variant="outline" className="h-12 px-4 text-base" onClick={() => window.print()}>
              <PrinterIcon className="size-5" /> <span className="hidden sm:inline">Imprimer</span>
            </Button>
            <MenuUtilisateur nom={utilisateur.nom} role={utilisateur.role} />
          </div>
        </div>

        <div className="px-4 pb-3 lg:px-6 print:hidden">
          <BandeauJours grand jour={jourActif} surChoix={setJourActif} enAttente={enAttenteParJour} />
        </div>
      </header>

      <main className="flex-1 px-4 py-6 lg:px-6">
        {erreur && <p className="mb-4 rounded-xl bg-destructive/10 p-4 text-lg text-destructive">{erreur}</p>}

        {chargement ? (
          <div className="flex justify-center py-20">
            <Loader2Icon className="size-10 animate-spin text-muted-foreground" />
          </div>
        ) : duJour.length === 0 ? (
          <p className="py-20 text-center text-2xl text-muted-foreground">Aucune commande pour ce jour.</p>
        ) : (
          <OngletProduire production={production} pointer={pointer} marquer={marquer} />
        )}
      </main>
    </div>
  )
}

/** Toast + son quand une commande arrive (hors changement de jour ou de plage). */
function useAlerteNouvellesCommandes(
  commandes: { id: string; date_livraison: string }[],
  chargement: boolean,
  plage: string,
  jouer: () => void,
) {
  const connues = useRef<Set<string> | null>(null)
  const plageConnue = useRef("")
  useEffect(() => {
    if (chargement) return
    if (connues.current === null || plageConnue.current !== plage) {
      plageConnue.current = plage
      connues.current = new Set(commandes.map((c) => c.id))
      return
    }
    const arrivees = commandes.filter((c) => !connues.current!.has(c.id))
    if (arrivees.length === 0) return
    arrivees.forEach((c) => connues.current!.add(c.id))
    jouer()
    const c = arrivees[0]
    toast.info(
      arrivees.length > 1
        ? `${arrivees.length} nouvelles commandes`
        : `Nouvelle commande pour ${formatJourSemaine(c.date_livraison).toLowerCase()} ${formatJourMoisCourt(c.date_livraison)}`,
    )
  }, [commandes, chargement, plage, jouer])
}

type Pointer = (destination: string, produitId: string, quantite: number) => Promise<unknown>
type Marquer = (ids: string[], statut: StatutCommande) => Promise<boolean>

/** Un changement de pointage : une part (destination × produit) passe à une quantité faite. */
interface Pointage {
  destination: ProductionDestination
  produit_id: string
  quantite: number
}

/**
 * Feuille du fornil. En haut : où ça part (une pastille par magasin / client livré, verte quand tout est prêt).
 * Puis une ligne par produit : combien il en reste à faire et la part de chaque destination.
 * Toucher une part la marque finie ; « Tout fini » valide la ligne entière.
 */
function OngletProduire({
  production,
  pointer,
  marquer,
}: {
  production: ProductionDestination[]
  pointer: Pointer
  marquer: Marquer
}) {
  const plan = useMemo(() => planProduction(production), [production])
  const aFaire = plan.filter((p) => p.reste > 0)
  const finis = plan.filter((p) => p.reste <= 0)
  const [finisOuverts, setFinisOuverts] = useState(false)

  /**
   * Applique des pointages, puis met à jour les commandes chez la vendeuse :
   * « prête » dès que tous ses produits sont finis, remise « en attente » si on annule une part.
   */
  async function appliquer(pointages: Pointage[], message: string) {
    const avant = pointages.map((x) => ({
      ...x,
      quantite: x.destination.lignes.find((l) => l.produit_id === x.produit_id)?.faite ?? 0,
    }))
    await Promise.all(pointages.map((x) => pointer(x.destination.destination.cle, x.produit_id, x.quantite)))

    const pretes: string[] = []
    const remises: string[] = []
    for (const p of production) {
      const siens = pointages.filter((x) => x.destination === p)
      if (siens.length === 0) continue
      const lignesApres = p.lignes.map((l) => {
        const x = siens.find((y) => y.produit_id === l.produit_id)
        return x ? { ...l, faite: x.quantite, reste: Math.max(0, l.total - x.quantite) } : l
      })
      pretes.push(...commandesPretes(p.destination, lignesApres).map((c) => c.id))
      const annules = new Set(siens.filter((x) => x.quantite === 0).map((x) => x.produit_id))
      remises.push(
        ...p.destination.commandes
          .filter((c) => c.statut === "preparee" && c.lignes.some((l) => annules.has(l.produit_id)))
          .map((c) => c.id),
      )
    }
    if (pretes.length) await marquer(pretes, "preparee")
    if (remises.length) await marquer(remises, "en_attente")

    toast.success(message, {
      description: pretes.length
        ? `${pretes.length} commande${pretes.length > 1 ? "s" : ""} prête${pretes.length > 1 ? "s" : ""} chez la vendeuse`
        : undefined,
      action: {
        label: "Annuler",
        onClick: () => {
          void Promise.all(avant.map((x) => pointer(x.destination.destination.cle, x.produit_id, x.quantite)))
          if (pretes.length) void marquer(pretes, "en_attente")
          if (remises.length) void marquer(remises, "preparee")
        },
      },
    })
  }

  const destinationDe = (cle: string) => production.find((p) => p.destination.cle === cle)!

  function basculerPart(produit: ProduitAProduire, part: PartDestination) {
    const finie = part.reste <= 0
    void appliquer(
      [{ destination: destinationDe(part.cle), produit_id: produit.produit_id, quantite: finie ? 0 : part.total }],
      finie
        ? `${produit.nom} pour ${part.nom} : remis à faire`
        : `${formatQuantite(part.total)} ${produit.nom} pour ${part.nom} : fini`,
    )
  }

  function toutFini(produit: ProduitAProduire) {
    void appliquer(
      produit.parts
        .filter((x) => x.reste > 0)
        .map((x) => ({ destination: destinationDe(x.cle), produit_id: produit.produit_id, quantite: x.total })),
      `${formatQuantite(produit.reste)} ${produit.nom} : fini`,
    )
  }

  function remettre(produit: ProduitAProduire) {
    void appliquer(
      produit.parts.map((x) => ({ destination: destinationDe(x.cle), produit_id: produit.produit_id, quantite: 0 })),
      `${produit.nom} : remis à faire`,
    )
  }

  return (
    <div className="space-y-6">
      <Departs production={production} />

      {aFaire.length === 0 ? (
        <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-50 p-6 text-center text-2xl font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          <CheckIcon className="mx-auto mb-2 size-9" /> Tout est produit pour ce jour.
        </div>
      ) : (
        <section className="section-fornil space-y-3">
          <h2 className="flex items-baseline justify-between gap-3 text-2xl font-bold">
            À produire
            <span className="text-base font-medium text-muted-foreground">
              {aFaire.length} produit{aFaire.length > 1 ? "s" : ""}
            </span>
          </h2>
          <div className="grid gap-3 lg:grid-cols-2 print:block">
            {aFaire.map((p) => (
              <LigneProduction
                key={p.produit_id}
                produit={p}
                surPart={(part) => basculerPart(p, part)}
                surToutFini={() => toutFini(p)}
              />
            ))}
          </div>
        </section>
      )}

      {finis.length > 0 && (
        <section className="print:hidden">
          <button
            onClick={() => setFinisOuverts((o) => !o)}
            className="flex min-h-12 w-full items-center gap-2 rounded-xl border bg-card px-4 text-left text-lg font-semibold"
            aria-expanded={finisOuverts}
          >
            <CheckIcon className="size-5 text-emerald-600" />
            Fini ({finis.length})
            <ChevronDownIcon className={cn("ml-auto size-5 transition-transform", finisOuverts && "rotate-180")} />
          </button>
          {finisOuverts && (
            <ul className="mt-2 divide-y rounded-xl border bg-card">
              {finis.map((p) => (
                <li key={p.produit_id} className="flex items-center gap-3 px-4 py-2">
                  <span className="min-w-14 text-right text-xl font-bold tabular-nums">{formatQuantite(p.total)}</span>
                  <span className="flex-1 text-lg">{p.nom}</span>
                  <Button variant="outline" className="h-11" onClick={() => remettre(p)}>
                    <Undo2Icon /> Remettre
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

/** Où ça part : une pastille par destination, verte quand tout ce qui lui revient est fini. */
function Departs({ production }: { production: ProductionDestination[] }) {
  return (
    <section aria-label="Départs" className="print:hidden">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Départs</h2>
      <ul className="flex flex-wrap gap-2">
        {production.map(({ destination: d, lignes }) => {
          const restants = lignes.filter((l) => l.reste > 0).length
          const pret = restants === 0
          const Icone = d.livraison ? TruckIcon : StoreIcon
          return (
            <li
              key={d.cle}
              className={cn(
                "flex min-h-12 items-center gap-2 rounded-xl border-2 px-3 text-base",
                pret
                  ? "border-emerald-500/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                  : "bg-card",
              )}
            >
              {pret ? <CheckIcon className="size-5 text-emerald-600" /> : <Icone className="size-5 text-muted-foreground" />}
              <span className="font-semibold">{d.nom}</span>
              <span className={cn("text-sm", !pret && "text-muted-foreground")}>
                {pret ? "prêt à partir" : `${restants} produit${restants > 1 ? "s" : ""} à finir`}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Une ligne de la feuille : reste à faire, parts par destination (touchables), notes. */
function LigneProduction({
  produit,
  surPart,
  surToutFini,
}: {
  produit: ProduitAProduire
  surPart: (part: PartDestination) => void
  surToutFini: () => void
}) {
  return (
    <article className="carte-fornil rounded-2xl border-2 bg-card p-4 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="min-w-20 text-right leading-none">
          <div className="text-5xl font-black tabular-nums">{formatQuantite(produit.reste)}</div>
          {produit.faite > 0 && (
            <div className="mt-1 text-sm text-muted-foreground tabular-nums">sur {formatQuantite(produit.total)}</div>
          )}
        </div>
        <h3 className="min-w-0 flex-1 text-2xl font-bold leading-tight">
          {produit.nom}
          {produit.unite !== "pièce" && (
            <span className="text-lg font-medium text-muted-foreground"> ({formatUnite(produit.unite)})</span>
          )}
        </h3>
        <Button
          onClick={surToutFini}
          className="h-14 shrink-0 rounded-xl bg-emerald-600 px-4 text-lg font-bold text-white hover:bg-emerald-700 print:hidden"
          aria-label={`Tout fini : ${produit.nom}`}
        >
          <CheckIcon className="size-6 stroke-[3]" /> <span className="hidden sm:inline">Tout</span> fini
        </Button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-2" aria-label={`Où partent les ${produit.nom}`}>
        {produit.parts.map((part) => {
          const finie = part.reste <= 0
          const Icone = part.livraison ? TruckIcon : StoreIcon
          return (
            <li key={part.cle}>
              <button
                onClick={() => surPart(part)}
                aria-pressed={finie}
                aria-label={`${formatQuantite(part.total)} ${produit.nom} pour ${part.nom}${finie ? ", fini. Remettre à faire" : ". Marquer fini"}`}
                className={cn(
                  "flex min-h-12 items-center gap-2 rounded-xl border-2 px-3 text-lg transition-colors",
                  finie
                    ? "border-emerald-500/50 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
                    : "bg-background hover:bg-muted",
                )}
              >
                {finie ? <CheckIcon className="size-5 text-emerald-600" /> : <Icone className="size-5 text-muted-foreground" />}
                <span className={cn("font-medium", finie && "line-through decoration-2")}>{part.nom}</span>
                <span className="font-black tabular-nums">{formatQuantite(part.total)}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {produit.notes.length > 0 && (
        <ul className="mt-3 space-y-1">
          {produit.notes.map((n) => (
            <li
              key={n.commande_id}
              className="rounded-lg bg-amber-100/80 px-3 py-1.5 text-base text-amber-950 dark:bg-amber-500/15 dark:text-amber-100"
            >
              <strong className="tabular-nums">{formatQuantite(n.quantite)}</strong> <em>{n.note}</em>
              <span className="opacity-75">
                {" "}
                — {n.client ? `${n.client} · ` : ""}
                {n.destination}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
