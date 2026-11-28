"use server"

// Server side of the passkey buttons (components/PasskeyButtons.tsx).

import { revalidatePath } from "next/cache"
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from "@simplewebauthn/server"
import { prisma } from "@/lib/prisma"
import { currentClientSession, startClientSession } from "@/lib/client-auth"
import { failedAttemptsLeft, recordAttempt, requestInfo } from "@/lib/admin-auth"
import { authenticationOptions, registerPasskey, registrationOptions, verifyPasskeySignIn } from "@/lib/passkeys"
import { safeNext } from "@/lib/safe-next"

/** Step 1 of setting one up (signed-in, registered clients only). */
export async function passkeySetupOptions() {
  const client = (await currentClientSession())?.client
  return client ? registrationOptions(client) : null
}

/**
 * Step 2: the browser made the passkey; check and keep it. (No revalidation:
 * the card shows "Feito!" in place; "Os meus dados" refreshes its list.)
 */
export async function passkeySetupFinish(response: RegistrationResponseJSON, device: string | null): Promise<boolean> {
  const client = (await currentClientSession())?.client
  if (!client) return false
  return registerPasskey(client, response, device)
}

/** "Entrar com Face ID", step 1. Null when this address is blocked for a while. */
export async function passkeySignInOptions() {
  const { ip } = await requestInfo()
  if ((await failedAttemptsLeft(ip, "client")) === 0) return null
  return authenticationOptions()
}

/** Step 2: signed in → where to go next (registration can't be missing: passkeys belong to clients). */
export async function passkeySignIn(
  response: AuthenticationResponseJSON,
  next: string,
): Promise<{ ok: true; to: string } | { ok: false }> {
  const { ip, userAgent } = await requestInfo()
  if ((await failedAttemptsLeft(ip, "client")) === 0) return { ok: false }
  const client = await verifyPasskeySignIn(response)
  await recordAttempt(ip, "client-passkey", !!client, userAgent)
  if (!client?.email || !(await startClientSession(client.email, client.id))) return { ok: false }
  return { ok: true, to: safeNext(next) }
}

/** Removes one of the signed-in client's passkeys ("Os meus dados"). */
export async function removePasskey(form: FormData): Promise<void> {
  const client = (await currentClientSession())?.client
  if (!client) return
  await prisma.clientPasskey.deleteMany({ where: { id: String(form.get("id") ?? ""), clientId: client.id } })
  revalidatePath("/conta", "layout")
}
