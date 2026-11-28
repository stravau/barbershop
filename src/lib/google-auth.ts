// "Continuar com Google" for client accounts (OpenID Connect, authorization
// code flow). Google only tells us the email (verified by Google); from there
// it's the same as a correct email code: a session, then registration if
// the email is new. Off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set.

import { randomBytes } from "node:crypto"
import { cookies } from "next/headers"
import { verify } from "./admin-session"
import { safeNext } from "./safe-next"

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
export const GOOGLE_COOKIE = "tarzans-google"
export const GOOGLE_TTL_MS = 1000 * 60 * 10
/** Between Google and "És tu?" (app/conta/google): the account it would join */
export const GOOGLE_LINK_COOKIE = "tarzans-google-link"

export function googleEnabled(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
}

export const randomToken = () => randomBytes(18).toString("base64url")

export const callbackUrl = (origin: string) => `${origin}/api/conta/google/callback`

export function googleAuthUrl(origin: string, state: string, nonce: string): string {
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    prompt: "select_account",
  })
  return `${AUTH_URL}?${q}`
}

/**
 * Trades the code for the ID token and reads it. The token comes straight
 * from Google over TLS (not through the browser), so its claims are taken
 * as they are; audience, issuer, expiry and nonce are still checked.
 */
export async function googleIdentity(
  origin: string,
  code: string,
  nonce: string,
): Promise<{ email: string; name: string | null } | null> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: callbackUrl(origin),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  }).catch(() => null)
  if (!res?.ok) return null
  const { id_token } = (await res.json()) as { id_token?: string }
  const payload = id_token?.split(".")[1]
  if (!payload) return null
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    iss?: string
    aud?: string
    exp?: number
    nonce?: string
    email?: string
    email_verified?: boolean
    name?: string
  }
  const ok =
    (claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com") &&
    claims.aud === process.env.GOOGLE_CLIENT_ID &&
    (claims.exp ?? 0) * 1000 > Date.now() &&
    claims.nonce === nonce &&
    claims.email_verified === true &&
    !!claims.email
  return ok ? { email: claims.email!, name: claims.name ?? null } : null
}

/** The account Google would join, from the signed cookie the callback left. */
export async function pendingGoogleLink(): Promise<{ clientId: string; email: string; next: string } | null> {
  const saved = await verify("google-link", (await cookies()).get(GOOGLE_LINK_COOKIE)?.value)
  const [clientId, email64, next64] = saved?.split("~") ?? []
  if (!clientId || !email64) return null
  const decode = (s: string) => Buffer.from(s, "base64url").toString("utf8")
  return { clientId, email: decode(email64), next: safeNext(next64 ? decode(next64) : null) }
}
