"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requireAdmin } from "@/lib/admin-auth"
import {
  findDuplicates,
  loadClientSummaries,
  mergeClients,
  normalizeClientPhones,
} from "@/lib/clients"

const PAGE = "/admin/clientes/duplicados"

async function requireSession(): Promise<void> {
  await requireAdmin(PAGE)
}

/** Merge one group; the first id is the client that stays. */
export async function mergeGroup(form: FormData): Promise<void> {
  await requireSession()
  const ids = String(form.get("ids") ?? "").split(",").filter(Boolean)
  if (ids.length > 1) await mergeClients(prisma, ids[0], ids.slice(1))
  revalidatePath("/admin", "layout")
  redirect(`${PAGE}?juntos=1`)
}

/** Merge every "sure" group (same phone / email) and add 351 to bare numbers. */
export async function mergeAllSure(): Promise<void> {
  await requireSession()
  const { sure } = findDuplicates(await loadClientSummaries(prisma))
  for (const group of sure) {
    await mergeClients(prisma, group.clients[0].id, group.clients.slice(1).map((c) => c.id))
  }
  const fixed = await normalizeClientPhones(prisma)
  revalidatePath("/admin", "layout")
  redirect(`${PAGE}?juntos=${sure.length}&numeros=${fixed}`)
}
