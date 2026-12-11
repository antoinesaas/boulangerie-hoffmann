"use client"

import { Loader2Icon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { changerMonMotDePasse } from "@/app/compte/actions"
import { Button } from "@/components/ui/button"
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

export function DialogMotDePasse({ ouvert, surFermeture }: { ouvert: boolean; surFermeture: () => void }) {
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && surFermeture()}>
      <DialogContent className="sm:max-w-md">{ouvert && <Formulaire surFin={surFermeture} />}</DialogContent>
    </Dialog>
  )
}

function Formulaire({ surFin }: { surFin: () => void }) {
  const [actuel, setActuel] = useState("")
  const [nouveau, setNouveau] = useState("")
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)

  async function soumettre(e: React.FormEvent) {
    e.preventDefault()
    setEnCours(true)
    setErreur(null)
    const r = await changerMonMotDePasse(actuel, nouveau)
    setEnCours(false)
    if (r.ok) {
      toast.success("Mot de passe changé", { description: "Utilisez-le à votre prochaine connexion." })
      surFin()
    } else setErreur(r.erreur ?? "Changement impossible.")
  }

  return (
    <form onSubmit={soumettre} className="space-y-4">
      <DialogHeader>
        <DialogTitle>Changer mon mot de passe</DialogTitle>
        <DialogDescription>Vous restez connecté sur cet appareil.</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="mdp-actuel">Mot de passe actuel</Label>
        <ChampMotDePasse
          id="mdp-actuel"
          value={actuel}
          onChange={(e) => setActuel(e.target.value)}
          autoComplete="current-password"
          required
          autoFocus
          className="h-12 text-base"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="mdp-nouveau">Nouveau mot de passe (8 caractères minimum)</Label>
        <ChampMotDePasse
          id="mdp-nouveau"
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
          className="h-12 text-base"
        />
      </div>
      {erreur && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erreur}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" className="h-11" disabled={enCours || !actuel || nouveau.length < 8}>
          {enCours && <Loader2Icon className="animate-spin" />}
          Enregistrer
        </Button>
      </DialogFooter>
    </form>
  )
}
