import { NextResponse, type NextRequest } from "next/server"
import { sign, verify } from "@/lib/admin-session"
import { failedAttemptsLeft, recordAttempt, requestInfo } from "@/lib/admin-auth"
import { findClientByEmail, startClientSession } from "@/lib/client-auth"
import { GOOGLE_COOKIE, GOOGLE_LINK_COOKIE, GOOGLE_TTL_MS, googleIdentity } from "@/lib/google-auth"
import { safeNext } from "@/lib/safe-next"

/**
 * Back from Google: checks the state, gets the verified email and signs in
 * like a correct email code would (registration next if the email is new,
 * with the name from Google filled in). The first time an existing account
 * comes in through Google, it asks "És tu?" first (app/conta/google).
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

  const existing = identity ? await findClientByEmail(identity.email) : null
  if (identity && existing && !existing.googleLinkedAt) {
    const b64 = (s: string) => Buffer.from(s).toString("base64url")
    const value = await sign("google-link", `${existing.id}~${b64(identity.email)}~${b64(next)}`, GOOGLE_TTL_MS)
    if (!value) return fail()
    const res = NextResponse.redirect(new URL("/conta/google", origin))
    res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/conta/google" })
    res.cookies.set(GOOGLE_LINK_COOKIE, value, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: GOOGLE_TTL_MS / 1000,
    })
    return res
  }
  const session = identity ? await startClientSession(identity.email) : false
  if (!identity || !session) return fail()

  const to = session.clientId
    ? next
    : `/conta/registo?${new URLSearchParams({ ...(next === "/conta" ? {} : { next }), ...(identity.name ? { nome: identity.name } : {}) })}`
  const res = NextResponse.redirect(new URL(to, origin))
  res.cookies.delete({ name: GOOGLE_COOKIE, path: "/api/conta/google" })
  return res
}
