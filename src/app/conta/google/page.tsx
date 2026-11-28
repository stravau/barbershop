import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { SubmitButton } from "@/components/SubmitButton"
import { AuthCard } from "../_components/AuthCard"
import { pendingGoogleLink } from "@/lib/google-auth"
import { confirmGoogleLink, rejectGoogleLink } from "./actions"

export const metadata: Metadata = { title: "És tu?", robots: "noindex" }
export const dynamic = "force-dynamic"

/** "João S." — enough to recognise yourself, not the whole name. */
const shortName = (name: string) => {
  const [first, ...rest] = name.trim().split(/\s+/)
  const last = rest.at(-1)
  return last ? `${first} ${last[0].toUpperCase()}.` : first
}

/**
 * First time an account comes in with Google: "Já tens conta com este email:
 * João S., telemóvel ···678. És tu?" Yes joins them, no stops there.
 */
export default async function GoogleLinkPage() {
  const pending = await pendingGoogleLink()
  const client = pending ? await prisma.client.findUnique({ where: { id: pending.clientId } }) : null
  if (!pending || !client) redirect("/conta/entrar")

  return (
    <AuthCard title="És tu?" back={{ href: "/conta/entrar", fixed: true }}>
      <p className="text-ink/80">
        Já existe uma conta com <strong>{pending.email}</strong>:
      </p>
      <div className="mt-4 rounded-md border-2 border-ink bg-paper px-4 py-3">
        <p className="font-display text-2xl">{shortName(client.name)}</p>
        <p className="mt-0.5 text-sm text-muted tabular-nums">Telemóvel ···{client.phone.slice(-3)}</p>
      </div>
      <p className="mt-4 text-sm text-ink/80">
        Se fores tu, juntamos o Google a esta conta e da próxima vez entras logo, com o teu histórico e o cartão de cliente.
      </p>
      <div className="mt-6 space-y-3">
        <form action={confirmGoogleLink}>
          <SubmitButton pendingText="A entrar…" className="btn w-full">
            Sim, sou eu
          </SubmitButton>
        </form>
        <form action={rejectGoogleLink}>
          <SubmitButton pendingText="…" className="btn-ghost w-full">
            Não sou eu
          </SubmitButton>
        </form>
      </div>
    </AuthCard>
  )
}
