"use server"

import { cookies } from "next/headers"
import { redirect as push, RedirectType } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { normalizeName, normalizePhone } from "@/lib/clients"
import { safeNext } from "@/lib/safe-next"
import { stamps } from "@/lib/loyalty"
import { WELCOME_COOKIE } from "@/lib/welcome"
import {
  currentClientSession,
  normalizeEmail,
  sendClientCode,
  verifyClientCode,
} from "@/lib/client-auth"

/**
 * Every step of signing in replaces the one before in the history (a server
 * action would push): once in, the back button leaves the sign-in behind
 * instead of landing on a step that just sends the visitor on again.
 */
function redirect(url: string): never {
  return push(url, RedirectType.replace)
}

/** "  José Silva" -> "jose" */
const firstName = (name: string) => normalizeName(name).split(" ")[0]

/** "&next=…" for the following step's URL (where to go once signed in). */
const nextParam = (form: FormData) => {
  const next = safeNext(String(form.get("next") ?? ""))
  return next === "/conta" ? "" : `&next=${encodeURIComponent(next)}`
}

/** Step 1: email → a code is sent. */
export async function requestLoginCode(form: FormData): Promise<void> {
  const email = String(form.get("email") ?? "")
  const error = await sendClientCode(email)
  if (error) redirect(`/conta/entrar?erro=${error}&email=${encodeURIComponent(email)}${nextParam(form)}`)
  redirect(`/conta/entrar/codigo?email=${encodeURIComponent(normalizeEmail(email))}${nextParam(form)}`)
}

/** Step 2: the code → signed in (then registration if it's a new email). */
export async function confirmLoginCode(form: FormData): Promise<void> {
  const email = String(form.get("email") ?? "")
  const result = await verifyClientCode(email, String(form.get("code") ?? ""))
  const current = await currentClientSession()
  // Refused, but already signed in with this email: a second tap on "Entrar"
  // after the first one used the code — carry on rather than say "expired"
  if (result !== "ok" && current?.session.email !== normalizeEmail(email)) {
    redirect(`/conta/entrar/codigo?email=${encodeURIComponent(email)}&erro=${result}${nextParam(form)}`)
  }
  redirect(current?.client ? safeNext(String(form.get("next") ?? "")) : `/conta/registo?${nextParam(form).slice(1)}`)
}

/**
 * Step 3 (first time only): name + phone. If someone already booked with
 * that phone, the account is linked to that client (their history comes
 * along) instead of creating a new one.
 */
export async function completeRegistration(form: FormData): Promise<void> {
  const current = await currentClientSession()
  const next = safeNext(String(form.get("next") ?? ""))
  if (!current) redirect("/conta/entrar")
  if (current.client) redirect(next)

  const name = String(form.get("name") ?? "").trim()
  const phone = normalizePhone(String(form.get("phone") ?? ""))
  if (name.length < 2) redirect(`/conta/registo?erro=nome${nextParam(form)}`)
  if (!/^\d{11,15}$/.test(phone)) redirect(`/conta/registo?erro=telefone${nextParam(form)}`)

  const existing = await prisma.client.findUnique({ where: { phone } })
  // Don't take over someone else's record (and see their visits): link only
  // if the email matches, or — for a record without email, e.g. added by the
  // barber — if the first name matches too. Knowing a number isn't enough.
  const claimable =
    !existing ||
    (existing.email
      ? normalizeEmail(existing.email) === current.session.email
      : firstName(existing.name) === firstName(name))
  if (!claimable) {
    redirect(`/conta/registo?erro=telefone-usado${nextParam(form)}`)
  }
  const client = existing
    ? await prisma.client.update({
        where: { id: existing.id },
        data: { email: current.session.email, name },
      })
    : await prisma.client.create({ data: { name, phone, email: current.session.email } })

  await prisma.clientSession.update({
    where: { id: current.session.id },
    data: { clientId: client.id },
  })

  // The welcome (components/WelcomeOverlay.tsx) shows on the next page, with
  // the card: a linked record brings the cuts it already has
  const visits = existing
    ? stamps(
        await prisma.booking.findMany({
          where: { clientId: client.id },
          select: { status: true, startUtc: true, serviceId: true },
        }),
      )
    : 0
  ;(await cookies()).set(WELCOME_COOKIE, `${visits}.${name.split(/\s+/)[0]}`, {
    path: "/",
    maxAge: 600,
    sameSite: "lax",
  })
  redirect(next)
}
