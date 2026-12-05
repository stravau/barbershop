import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { currentClientSession } from "@/lib/client-auth"
import { safeNext } from "@/lib/safe-next"
import { SubmitButton } from "@/components/SubmitButton"
import { PendingLink } from "@/components/PendingLink"
import { PasskeySignInButton } from "@/components/PasskeyButtons"
import { googleEnabled } from "@/lib/google-auth"
import { AuthCard, FormError } from "../_components/AuthCard"
import { requestLoginCode } from "./actions"

export const metadata: Metadata = { title: "Entrar", robots: "noindex" }
export const dynamic = "force-dynamic"

const ERRORS: Record<string, string> = {
  invalid: "Esse email não parece válido.",
  blocked: "Pediste demasiados códigos. Espera 15 minutos e tenta outra vez.",
  email: "Não foi possível enviar o código. Tenta outra vez daqui a pouco.",
  google: "Não foi possível entrar com o Google. Tenta outra vez ou usa o email.",
  "google-outro":
    "Não juntámos o Google a essa conta. Se o teu email está numa conta que não é tua, fala connosco por WhatsApp para resolvermos.",
}

interface PageProps {
  searchParams: Promise<{ erro?: string; email?: string; next?: string }>
}

/** Client sign-in / sign-up, step 1: email. */
export default async function EntrarPage({ searchParams }: PageProps) {
  const sp = await searchParams
  const next = safeNext(sp.next)
  if ((await currentClientSession())?.client) redirect(next)
  // Sent here from the booking's last step (sending it needs an account)
  const toBook = next.startsWith("/marcar")

  return (
    <AuthCard
      title="Entrar"
      back={{ href: toBook ? next : "/" }}
      intro={
        toBook
          ? "Entra com o teu email para continuar a marcação. Enviamos-te um código e, se ainda não tiveres conta, criamo-la nesse momento."
          : "Não precisas de palavra-passe: entra com um toque ou com o teu email, e enviamos-te um código. Se ainda não tiveres conta, é criada automaticamente."
      }
    >
      {/* One tap for clients who set it up, then Google, then the email code */}
      <div className="space-y-3">
        <PasskeySignInButton next={next} />
        {googleEnabled() && (
          <PendingLink
            href={`/api/conta/google?next=${encodeURIComponent(next)}`}
            icon={<GoogleLogo />}
            className="btn-ghost w-full bg-paper"
          >
            Continuar com Google
          </PendingLink>
        )}
      </div>
      <p className="caps my-5 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-ink/20 after:h-px after:flex-1 after:bg-ink/20">
        ou com o email
      </p>
      <form action={requestLoginCode} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            defaultValue={sp.email ?? ""}
            placeholder="o-teu@email.com"
            className="input"
          />
        </label>
        {sp.erro && ERRORS[sp.erro] && <FormError>{ERRORS[sp.erro]}</FormError>}
        <SubmitButton pendingText="A enviar…" className="btn w-full">
          Enviar código
        </SubmitButton>
      </form>
      <p className="mt-4 text-xs text-muted">
        Usa o mesmo email das tuas marcações para veres o teu histórico.
      </p>
    </AuthCard>
  )
}

/** Google's "G", in its colours (as Google asks for its sign-in buttons). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
