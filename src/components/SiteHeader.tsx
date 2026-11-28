"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu } from "lucide-react"
import { AdminHeaderNav } from "@/components/AdminHeaderNav"
import { ClientMenu } from "@/components/ClientMenu"
import { HeaderAccount, useHeaderSession } from "@/components/HeaderAccount"
import { InstagramIcon } from "@/components/InstagramIcon"
import { Wordmark } from "@/components/Wordmark"
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site"

// Signed-in clients get these from md up; on phones they're in ClientMenu
const NAV = [
  { href: "/servicos", label: "Preços", className: "hidden min-[450px]:inline", signedIn: "inline" },
  { href: "/#horario", label: "Horário", className: "hidden sm:inline", signedIn: "inline" },
] as const

export function SiteHeader() {
  const pathname = usePathname()
  const isAdmin = pathname.startsWith("/admin")
  const [session, setSession] = useHeaderSession(pathname)
  const signedIn = !isAdmin && !!session?.signedIn
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const logoutDone = useCallback(() => setSession({ signedIn: false }), [setSession])

  // A navigation (e.g. the browser's back button) closes the menu
  const [menuPath, setMenuPath] = useState(pathname)
  if (menuPath !== pathname) {
    setMenuPath(pathname)
    setMenuOpen(false)
  }

  return (
    <header className="site-header sticky top-0 z-30 border-b-2 border-ink bg-paper">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 min-[360px]:px-4 sm:gap-3 sm:px-6">
        {/* In the admin the logo goes back to the agenda */}
        <Link
          href={isAdmin ? "/admin" : "/"}
          aria-label={isAdmin ? "Tarzan's Barbershop: ir para a agenda" : "Tarzan's Barbershop: página inicial"}
          // Signed-in client on a phone: menu on the left, logo on the right
          className={`flex shrink-0 items-center px-[0.8rem] ${signedIn ? "max-md:order-last" : ""}`}
        >
          {/* The logo's ribbon only: the illustration is mush at this size and repeated the name */}
          <Wordmark variant="banner" className={isAdmin ? "text-[0.95rem] sm:text-[1.15rem]" : "text-[1.05rem] min-[360px]:text-[1.15rem] sm:text-[1.4rem]"} />
        </Link>

        {isAdmin ? (
          !pathname.startsWith("/admin/login") && <AdminHeaderNav pathname={pathname} />
        ) : (
        <>
        {signedIn && session?.signedIn && (
          <>
            {/* Phones: menu button left, greeting in the middle, logo right.
                The button's box is as wide as the logo so the greeting is centred.
                Not in the account area, whose title already says it. */}
            <p className="font-display min-w-0 flex-1 truncate text-center text-lg md:hidden">
              {!pathname.startsWith("/conta") && `Olá, ${session.name.split(" ")[0]}!`}
            </p>
            <div className="order-first flex w-[51px] shrink-0 justify-start md:hidden">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menu"
                aria-expanded={menuOpen}
                className="grid h-10 w-10 place-items-center rounded-md border-2 border-ink bg-yellow shadow-[2px_2px_0_var(--ink)] transition active:translate-x-px active:translate-y-px active:shadow-none"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
            <ClientMenu
              open={menuOpen}
              onClose={closeMenu}
              name={session.name}
              pathname={pathname}
              onLogout={logoutDone}
            />
          </>
        )}
        <nav className={`items-center gap-3 sm:gap-6 ${signedIn ? "hidden md:flex" : "flex"}`}>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link caps text-[0.95rem] ${signedIn ? item.signedIn : item.className}`}
              data-active={pathname === item.href}
            >
              {item.label}
            </Link>
          ))}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener"
            aria-label={`Instagram @${INSTAGRAM_HANDLE}`}
            title={`Segue no Instagram @${INSTAGRAM_HANDLE}`}
            className="hidden h-9 w-9 place-items-center rounded-md transition hover:bg-paper-dark min-[380px]:grid"
          >
            <InstagramIcon className="h-6 w-6" />
          </a>
          <HeaderAccount
            pathname={pathname}
            session={isAdmin ? null : session}
            onLogout={logoutDone}
          />
        </nav>
        </>
        )}
      </div>
    </header>
  )
}
