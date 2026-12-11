"use server"

import { createClient as createClientSansSession } from "@supabase/supabase-js"
import { getSession } from "@/lib/auth"
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env"
import { createClient } from "@/lib/supabase/server"

export interface ResultatMotDePasse {
  ok: boolean
  erreur?: string
}

/**
 * Le patron change son propre mot de passe depuis le menu du compte.
 * L'ancien mot de passe est redemandé : un téléphone resté ouvert ne suffit pas pour le changer.
 */
export async function changerMonMotDePasse(actuel: string, nouveau: string): Promise<ResultatMotDePasse> {
  const session = await getSession()
  if (!session || session.profil.role !== "admin" || !session.profil.email) {
    return { ok: false, erreur: "Réservé au compte patron." }
  }
  if (nouveau.length < 8) return { ok: false, erreur: "Le nouveau mot de passe doit faire au moins 8 caractères." }
  if (nouveau === actuel) return { ok: false, erreur: "Le nouveau mot de passe doit être différent de l'ancien." }

  // Vérification de l'ancien mot de passe, sans toucher à la session en cours.
  const verif = createClientSansSession(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: errVerif } = await verif.auth.signInWithPassword({ email: session.profil.email, password: actuel })
  if (errVerif) {
    return {
      ok: false,
      erreur:
        errVerif.code === "invalid_credentials"
          ? "Mot de passe actuel incorrect."
          : "Vérification impossible pour le moment. Réessayez.",
    }
  }
  await verif.auth.signOut({ scope: "local" })

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password: nouveau })
  if (error) {
    return {
      ok: false,
      erreur:
        error.code === "weak_password"
          ? "Mot de passe trop simple : allongez-le ou mélangez lettres et chiffres."
          : error.code === "same_password"
            ? "Le nouveau mot de passe doit être différent de l'ancien."
            : "Changement impossible pour le moment. Réessayez.",
    }
  }
  return { ok: true }
}
