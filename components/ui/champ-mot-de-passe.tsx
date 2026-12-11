"use client"

import { EyeIcon, EyeOffIcon } from "lucide-react"
import * as React from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/** Champ mot de passe avec un œil pour afficher / masquer ce qu'on tape. */
export function ChampMotDePasse({
  className,
  visibleParDefaut = false,
  ...props
}: Omit<React.ComponentProps<"input">, "type"> & { visibleParDefaut?: boolean }) {
  const [visible, setVisible] = React.useState(visibleParDefaut)

  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-12", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {visible ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
      </button>
    </div>
  )
}
