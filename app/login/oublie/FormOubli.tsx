"use client"

import { Loader2Icon, MailCheckIcon } from "lucide-react"
import { useActionState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { demanderReinitialisation, type EtatOubli } from "../actions"

export function FormOubli({ lienExpire }: { lienExpire: boolean }) {
  const [etat, action, enCours] = useActionState<EtatOubli, FormData>(demanderReinitialisation, {})

  if (etat.envoye) {
    return (
      <Card>
        <CardContent className="space-y-3 text-center">
          <MailCheckIcon className="mx-auto size-10 text-primary" />
          <p className="font-medium">Regardez vos emails</p>
          <p className="text-sm text-muted-foreground">
            Si <span className="font-medium text-foreground">{etat.email}</span> est l&apos;email du compte patron, un
            lien pour choisir un nouveau mot de passe vient d&apos;être envoyé. Pensez aux courriers indésirables.
          </p>
          <p className="text-sm text-muted-foreground">
            Ouvrez le lien <span className="font-medium text-foreground">sur cet appareil</span>, dans ce navigateur.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-4">
          {lienExpire && (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              Ce lien n&apos;est plus valable. Demandez-en un nouveau.
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            Entrez l&apos;email du compte patron : vous recevrez un lien pour choisir un nouveau mot de passe.
          </p>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              autoFocus
              defaultValue={etat.email}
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
            Recevoir le lien
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
