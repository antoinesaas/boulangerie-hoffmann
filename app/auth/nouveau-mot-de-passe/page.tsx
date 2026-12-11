import type { Metadata } from "next"
import { WheatIcon } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getSession } from "@/lib/auth"
import { FormNouveauMotDePasse } from "./FormNouveauMotDePasse"

export const metadata: Metadata = { title: "Nouveau mot de passe" }
export const dynamic = "force-dynamic"

export default async function PageNouveauMotDePasse() {
  const session = await getSession()
  const patron = session?.profil.role === "admin" && session.profil.email ? session.profil : null

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <WheatIcon className="size-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Nouveau mot de passe</h1>
        </div>
        {patron ? (
          <FormNouveauMotDePasse email={patron.email!} />
        ) : (
          <Card>
            <CardContent className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                Ce lien n&apos;est plus valable ou a été ouvert dans un autre navigateur.
              </p>
              <Button asChild className="h-12 w-full text-base">
                <Link href="/login/oublie">Recevoir un nouveau lien</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  )
}
