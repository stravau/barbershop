import { lisbonPeriods } from "@/lib/tz"
import { ManualBookingForm } from "@/app/admin/nova/ManualBookingForm"
import { requireAdmin } from "@/lib/admin-auth"
import { prisma } from "@/lib/prisma"
import { loadClientDirectory } from "@/lib/client-directory"

export const dynamic = "force-dynamic"

/** Register a booking arranged outside the site (WhatsApp, phone, walk-in). */
export default async function NovaMarcacaoPage() {
  await requireAdmin("/admin/nova")
  // For suggestions while typing a name or number
  const clients = await loadClientDirectory(prisma)
  return (
    <>
        <h1 className="pr-10 text-2xl sm:text-3xl">Nova marcação</h1>
        <p className="mt-1 mb-5 text-sm text-muted">
          Combinada por WhatsApp, telefone ou ao balcão. Fica confirmada, sem email.
        </p>
        <ManualBookingForm today={lisbonPeriods().today} clients={clients} />
    </>
  )
}
