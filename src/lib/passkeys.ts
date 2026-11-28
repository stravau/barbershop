// Passkeys for client accounts: "Entrar com Face ID" (or fingerprint, or the
// phone's screen lock). A client sets one up from their account; after that
// the sign-in page lets them in with one tap, without an email code.
//
// The challenge for each ceremony travels in a short-lived signed cookie
// (no table for it). The relying party is the host the page was served
// from, so passkeys made on tarzansbarbershop.com work there (and ones made
// on localhost only in development).

import { cookies, headers } from "next/headers"
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server"
import type { Client } from "@/generated/prisma"
import { prisma } from "./prisma"
import { sign, verify } from "./admin-session"

const CHALLENGE_COOKIE = "tarzans-passkey"
const CHALLENGE_TTL_MS = 1000 * 60 * 5
const RP_NAME = "Tarzan's Barbershop"

/** The site as the browser sees it: rpID (host, no port) and origin. */
async function relyingParty(): Promise<{ rpID: string; origin: string }> {
  const h = await headers()
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim()
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() ?? (host.startsWith("localhost") ? "http" : "https")
  return { rpID: host.replace(/:\d+$/, ""), origin: `${proto}://${host}` }
}

async function saveChallenge(challenge: string): Promise<void> {
  const value = await sign("passkey", challenge, CHALLENGE_TTL_MS)
  if (!value) throw new Error("ADMIN_SECRET missing")
  ;(await cookies()).set(CHALLENGE_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: CHALLENGE_TTL_MS / 1000,
  })
}

/** The pending challenge, used once (the cookie is cleared). */
async function takeChallenge(): Promise<string | null> {
  const jar = await cookies()
  const challenge = await verify("passkey", jar.get(CHALLENGE_COOKIE)?.value)
  jar.delete(CHALLENGE_COOKIE)
  return challenge
}

const transportsOf = (s: string | null) => (s ? (s.split(",") as AuthenticatorTransportFuture[]) : undefined)

/** Options to set up a passkey for a signed-in client (not again on a device that has one). */
export async function registrationOptions(client: Client): Promise<PublicKeyCredentialCreationOptionsJSON> {
  const { rpID } = await relyingParty()
  const existing = await prisma.clientPasskey.findMany({ where: { clientId: client.id } })
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userName: client.email ?? client.name,
    userDisplayName: client.name,
    userID: new TextEncoder().encode(client.id),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({ id: p.id, transports: transportsOf(p.transports) })),
    // Kept on the device and found by it at sign-in (no email to type)
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  })
  await saveChallenge(options.challenge)
  return options
}

/** Checks the new passkey and keeps it. */
export async function registerPasskey(client: Client, response: RegistrationResponseJSON, device: string | null): Promise<boolean> {
  const challenge = await takeChallenge()
  if (!challenge) {
    console.error("[passkeys] registration: no challenge cookie")
    return false
  }
  const { rpID, origin } = await relyingParty()
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
  }).catch((e) => {
    console.error("[passkeys] registration refused:", e instanceof Error ? e.message : e)
    return null
  })
  if (!result?.verified) return false
  const { credential } = result.registrationInfo
  await prisma.clientPasskey.create({
    data: {
      id: credential.id,
      clientId: client.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports?.join(",") ?? null,
      device: device?.slice(0, 40) ?? null,
    },
  })
  return true
}

/** Options for "Entrar com Face ID": any passkey of this site on the device. */
export async function authenticationOptions(): Promise<PublicKeyCredentialRequestOptionsJSON> {
  const { rpID } = await relyingParty()
  const options = await generateAuthenticationOptions({ rpID, userVerification: "preferred" })
  await saveChallenge(options.challenge)
  return options
}

/** The client a passkey sign-in proves, or null. */
export async function verifyPasskeySignIn(response: AuthenticationResponseJSON): Promise<Client | null> {
  const challenge = await takeChallenge()
  if (!challenge) return null
  const passkey = await prisma.clientPasskey.findUnique({ where: { id: response.id }, include: { client: true } })
  if (!passkey) return null
  const { rpID, origin } = await relyingParty()
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
    credential: {
      id: passkey.id,
      publicKey: new Uint8Array(passkey.publicKey),
      counter: passkey.counter,
      transports: transportsOf(passkey.transports),
    },
  }).catch((e) => {
    console.error("[passkeys] sign-in refused:", e instanceof Error ? e.message : e)
    return null
  })
  if (!result?.verified) return null
  await prisma.clientPasskey.update({
    where: { id: passkey.id },
    data: { counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() },
  })
  return passkey.client
}
