import { NextResponse, type NextRequest } from "next/server"
import { sign } from "@/lib/admin-session"
import { GOOGLE_COOKIE, GOOGLE_TTL_MS, googleAuthUrl, googleEnabled, randomToken } from "@/lib/google-auth"
import { safeNext } from "@/lib/safe-next"

/** "Continuar com Google": off to Google, with a state and nonce kept in a signed cookie. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin
  const next = safeNext(request.nextUrl.searchParams.get("next"))
  if (!googleEnabled()) return NextResponse.redirect(new URL("/conta/entrar", origin))

  const state = randomToken()
  const nonce = randomToken()
  const value = await sign("google", `${state}~${nonce}~${Buffer.from(next).toString("base64url")}`, GOOGLE_TTL_MS)
  if (!value) return NextResponse.redirect(new URL("/conta/entrar?erro=google", origin))

  const res = NextResponse.redirect(googleAuthUrl(origin, state, nonce))
  res.cookies.set(GOOGLE_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: the cookie must come back on Google's redirect to the callback
    sameSite: "lax",
    path: "/api/conta/google",
    maxAge: GOOGLE_TTL_MS / 1000,
  })
  return res
}
