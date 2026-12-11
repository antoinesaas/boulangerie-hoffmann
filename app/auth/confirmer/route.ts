import type { EmailOtpType } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"

const SUITES_AUTORISEES = ["/auth/nouveau-mot-de-passe"]

/**
 * Lien reçu par email (mot de passe oublié). Accepte les deux formats Supabase :
 *  - ?code=…                    (modèle d'email par défaut, même navigateur que la demande)
 *  - ?token_hash=…&type=recovery (modèle personnalisé, fonctionne depuis n'importe quel navigateur)
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const suiteDemandee = searchParams.get("suite") ?? ""
  const suite = SUITES_AUTORISEES.includes(suiteDemandee) ? suiteDemandee : "/auth/nouveau-mot-de-passe"
  const code = searchParams.get("code")
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type") as EmailOtpType | null

  const supabase = await createClient()
  let ok = false
  if (tokenHash && type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    ok = !error
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    ok = !error
  }

  return NextResponse.redirect(new URL(ok ? suite : "/login/oublie?lien=expire", origin))
}
