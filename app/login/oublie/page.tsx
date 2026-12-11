import type { Metadata } from "next"
import { WheatIcon } from "lucide-react"
import Link from "next/link"
import { FormOubli } from "./FormOubli"

export const metadata: Metadata = { title: "Mot de passe oublié" }

export default async function PageOubli(props: PageProps<"/login/oublie">) {
  const { lien } = await props.searchParams

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <WheatIcon className="size-7" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Mot de passe oublié</h1>
            <p className="text-sm text-muted-foreground">Compte patron</p>
          </div>
        </div>
        <FormOubli lienExpire={lien === "expire"} />
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/login" className="underline underline-offset-4">
            Retour à la connexion
          </Link>
        </p>
      </div>
    </main>
  )
}
