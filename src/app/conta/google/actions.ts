"use server"

import { cookies } from "next/headers"
import { redirect, RedirectType } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { startClientSession } from "@/lib/client-auth"
import { GOOGLE_LINK_COOKIE, pendingGoogleLink } from "@/lib/google-auth"

/** "Sim, sou eu": Google joins the account (not asked again) and they're in. */
export async function confirmGoogleLink(): Promise<void> {
  const pending = await pendingGoogleLink()
  ;(await cookies()).delete(GOOGLE_LINK_COOKIE)
  if (!pending) redirect("/conta/entrar?erro=google", RedirectType.replace)
  await prisma.client.update({ where: { id: pending.clientId }, data: { googleLinkedAt: new Date() } })
  if (!(await startClientSession(pending.email, pending.clientId))) {
    redirect("/conta/entrar?erro=google", RedirectType.replace)
  }
  redirect(pending.next, RedirectType.replace)
}

/** "Não sou eu": nothing is joined and nobody is signed in. */
export async function rejectGoogleLink(): Promise<void> {
  ;(await cookies()).delete(GOOGLE_LINK_COOKIE)
  redirect("/conta/entrar?erro=google-outro", RedirectType.replace)
}
