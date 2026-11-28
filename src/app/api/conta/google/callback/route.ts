import { NextResponse, type NextRequest } from "next/server"
import { verify } from "@/lib/admin-session"
import { failedAttemptsLeft, recordAttempt, requestInfo } from "@/lib/admin-auth"
import { startClientSession } from "@/lib/client-auth"
import { GOOGLE_COOKIE, googleIdentity } from "@/lib/google-auth"
import { safeNext } from "@/lib/safe-next"

/**
 * Back from Google: checks the state, gets the verified email and signs in
 * like a correct email code would (registration next if the email is new,
 * with the name from Google filled in).
 */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin
  const params = request.nextUrl.searchParams
  const fail = () => {
    const res = NextResponse.redirect(new URL("/conta/entrar?erro=google", origin))
    res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/conta/google" })
    return res
  }

  const saved = await verify("google", request.cookies.get(GOOGLE_COOKIE)?.value)
  const [state, nonce, nextB64] = saved?.split("~") ?? []
  const next = safeNext(nextB64 ? Buffer.from(nextB64, "base64url").toString("utf8") : null)
  // Closed Google's window ("access_denied") or anything else: back to the sign-in page
  if (!state || params.get("state") !== state || !params.get("code")) return fail()

  const { ip, userAgent } = await requestInfo()
  if ((await failedAttemptsLeft(ip, "client")) === 0) return fail()
  const identity = await googleIdentity(origin, params.get("code")!, nonce)
  await recordAttempt(ip, "client-google", !!identity, userAgent)
  const session = identity ? await startClientSession(identity.email) : false
  if (!identity || !session) return fail()

  const to = session.clientId
    ? next
    : `/conta/registo?${new URLSearchParams({ ...(next === "/conta" ? {} : { next }), ...(identity.name ? { nome: identity.name } : {}) })}`
  const res = NextResponse.redirect(new URL(to, origin))
  res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/conta/google" })
  return res
}
