"use client"

import { useEffect, useState } from "react"
import { TransitionLink } from "@/components/PageTransition"
import { UserRound } from "lucide-react"
import { LogoutButton } from "@/components/LogoutButton"
import { SignupHint, retireSignupHint } from "@/components/SignupHint"

export type HeaderSession = { signedIn: false } | { signedIn: true; name: string }

/** Who's signed in (null while loading); re-checked on every navigation. */
export function useHeaderSession(pathname: string) {
  const [session, setSession] = useState<HeaderSession | null>(null)
  useEffect(() => {
    let live = true
    fetch("/api/conta/sessao", { cache: "no-store" })
      .then((r) => r.json())
      .then((s: HeaderSession) => {
        // Someone who has signed in here doesn't need the sign-up hint again
        if (s.signedIn) retireSignupHint()
        if (live) setSession(s)
      })
      .catch(() => live && setSession({ signedIn: false }))
    return () => {
      live = false
    }
  }, [pathname])
  return [session, setSession] as const
}

/** Header corner: "Login/Registar", or the account link + "Terminar sessão". */
export function HeaderAccount({
  pathname,
  session,
  onLogout,
}: {
  pathname: string
  session: HeaderSession | null
  onLogout: () => void
}) {
  // Reserve the room while loading so the header doesn't jump
  if (!session) return <span className="btn btn-sm invisible" aria-hidden="true">Login/Registar</span>

  if (!session.signedIn) {
    // Already signing in (or answering "És tu?"): no button or bubble for it
    return pathname.startsWith("/conta/entrar") || pathname.startsWith("/conta/google") ? null : (
      <span className="relative">
        <TransitionLink href="/conta/entrar" onClick={retireSignupHint} className="btn btn-sm whitespace-nowrap">
          Login/Registar
        </TransitionLink>
        {/* Booking asks for the account on its last step; the bubble would cover its title */}
        {!pathname.startsWith("/marcar") && <SignupHint />}
      </span>
    )
  }

  return (
    <>
      <TransitionLink
        href="/conta"
        aria-label={`A minha conta (${session.name})`}
        title="A minha conta"
        data-active={pathname.startsWith("/conta")}
        className="nav-link caps flex items-center gap-1.5 text-[0.95rem]"
      >
        <UserRound className="h-5 w-5" aria-hidden="true" />
        <span className="hidden lg:inline">Conta</span>
      </TransitionLink>
      <LogoutButton onLoggedOut={onLogout} name={session.name} className="btn-ghost whitespace-nowrap px-3.5 py-1.5 text-sm">
        Terminar sessão
      </LogoutButton>
    </>
  )
}
