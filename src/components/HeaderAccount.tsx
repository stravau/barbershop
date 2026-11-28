"use client"

import { useEffect, useState } from "react"
import { TransitionLink } from "@/components/PageTransition"
import { LogOut, UserRound } from "lucide-react"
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

/** Header corner: "Login/Registar", or the account link + the exit sign. */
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
      {/* Just the red exit sign; pointing at it opens the box with the words
          over the page, so nothing else moves. It opens to the right where the
          margin beside the header has room for it (from 1400px); on narrower
          screens that would run off the edge, so it opens to the left there. */}
      <LogoutButton
        onLoggedOut={onLogout}
        name={session.name}
        className="group relative grid h-9 w-9 shrink-0 place-items-center rounded-md text-danger"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        <span className="absolute inset-y-0 right-0 flex items-center gap-2 whitespace-nowrap rounded-md border-2 border-transparent bg-paper pl-3 pr-1.5 text-sm font-bold text-ink transition-[clip-path,border-color] duration-200 ease-out [clip-path:inset(0_0_0_calc(100%-2.25rem))] group-hover:border-ink group-hover:[clip-path:inset(0)] group-focus-visible:border-ink group-focus-visible:[clip-path:inset(0)] motion-reduce:transition-none min-[1400px]:right-auto min-[1400px]:left-0 min-[1400px]:flex-row-reverse min-[1400px]:pl-1.5 min-[1400px]:pr-3 min-[1400px]:[clip-path:inset(0_calc(100%-2.25rem)_0_0)]">
          Terminar sessão
          <LogOut className="h-5 w-5 text-danger" aria-hidden="true" />
        </span>
      </LogoutButton>
    </>
  )
}
