"use client"

import { Loader2Icon } from "lucide-react"
import { useActionState } from "react"
import { definirNouveauMotDePasse, type EtatNouveauMotDePasse } from "@/app/compte/actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe"
import { Label } from "@/components/ui/label"

export function FormNouveauMotDePasse({ email }: { email: string }) {
  const [etat, action, enCours] = useActionState<EtatNouveauMotDePasse, FormData>(definirNouveauMotDePasse, {})

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Compte <span className="font-medium text-foreground">{email}</span>
          </p>
          {/* Aide le gestionnaire de mots de passe du téléphone à enregistrer le bon compte. */}
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <div className="space-y-2">
            <Label htmlFor="mot_de_passe">Nouveau mot de passe (8 caractères minimum)</Label>
            <ChampMotDePasse
              id="mot_de_passe"
              name="mot_de_passe"
              autoComplete="new-password"
              minLength={8}
              required
              autoFocus
              className="h-12 text-base"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmation">Retapez-le</Label>
            <ChampMotDePasse
              id="confirmation"
              name="confirmation"
              autoComplete="new-password"
              minLength={8}
              required
              className="h-12 text-base"
            />
          </div>
          {etat.erreur && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {etat.erreur}
            </p>
          )}
          <Button type="submit" className="h-12 w-full text-base" disabled={enCours}>
            {enCours && <Loader2Icon className="animate-spin" />}
            Enregistrer et entrer
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
