"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Fingerprint, ScanFace, X } from "lucide-react"
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser"
import { passkeySetupFinish, passkeySetupOptions, passkeySignIn, passkeySignInOptions } from "@/app/conta/passkey-actions"
import { cn } from "@/lib/utils"
import { Spinner } from "./Spinner"

/** Long sides (CSS px) of the iPad Pro screens, the only iPads with Face ID. */
const FACE_ID_IPADS = [1194, 1210, 1366, 1376]

/**
 * What the device calls it: Face ID or Touch ID on Apple devices, else the
 * fingerprint. Browsers don't say which one an iPhone has, so it goes by the
 * screen: Face ID iPhones are tall (about 19.5:9), the ones with a home
 * button (Touch ID: SE, 8 and older) are 16:9. Display Zoom keeps the ratio.
 */
function deviceKind(): { label: string; device: string; face: boolean } {
  const ua = navigator.userAgent
  const long = Math.max(screen.width, screen.height)
  const short = Math.min(screen.width, screen.height) || 1
  if (/iPhone/.test(ua)) {
    return long / short > 1.9
      ? { label: "Face ID", device: "iPhone", face: true }
      : { label: "Touch ID", device: "iPhone", face: false }
  }
  // iPads ask for the desktop site by default and then say "Macintosh"
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return FACE_ID_IPADS.includes(long)
      ? { label: "Face ID", device: "iPad", face: true }
      : { label: "Touch ID", device: "iPad", face: false }
  }
  if (/Macintosh/.test(ua)) return { label: "Touch ID", device: "Mac", face: false }
  if (/Android/.test(ua)) return { label: "impressão digital", device: "Android", face: false }
  if (/Windows/.test(ua)) return { label: "Windows Hello", device: "Windows", face: true }
  return { label: "impressão digital", device: "este dispositivo", face: false }
}

/** The user closed the system sheet: not an error worth a message. */
const cancelled = (e: unknown) => e instanceof Error && (e.name === "NotAllowedError" || e.name === "AbortError")

/**
 * "Entrar com Face ID" on the sign-in page (only where the browser can do
 * passkeys). Signs in and goes on to `next`, replacing the sign-in page in
 * the history.
 */
export function PasskeySignInButton({ next, className }: { next: string; className?: string }) {
  const [kind, setKind] = useState<ReturnType<typeof deviceKind> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows
    if (browserSupportsWebAuthn()) setKind(deviceKind())
  }, [])
  if (!kind) return null

  const Icon = kind.face ? ScanFace : Fingerprint
  return (
    <div className={className}>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy}
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            const optionsJSON = await passkeySignInOptions()
            if (!optionsJSON) throw new Error("blocked")
            const response = await startAuthentication({ optionsJSON })
            const result = await passkeySignIn(response, next)
            if (!result.ok) throw new Error("refused")
            window.location.replace(result.to)
            return
          } catch (e) {
            if (!cancelled(e)) {
              setError(
                e instanceof Error && e.message === "blocked"
                  ? "Demasiadas tentativas. Espera 15 minutos ou entra com o email."
                  : `Não encontrámos ${kind.label} ativo para este site. Entra com o email e ativa-o na tua conta.`,
              )
            }
          }
          setBusy(false)
        }}
        className="btn w-full bg-ink text-yellow"
      >
        {busy ? <Spinner className="h-5 w-5" /> : <Icon className="h-5 w-5" aria-hidden="true" />}
        {busy ? "A verificar…" : `Entrar com ${kind.label}`}
      </button>
      {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
    </div>
  )
}

const DISMISS_KEY = "tarzans-passkey-card"
/** Set on the device once it has a passkey for this site */
const HERE_KEY = "tarzans-passkey-here"

/**
 * In the account: "Entra mais depressa com Face ID". Shown on devices that
 * can do it, until it's set up here or dismissed (remembered per device);
 * with `always` ("Os meus dados") it ignores that and can't be dismissed.
 * `skip`: the client has one already — hidden, except to say "Feito!" right
 * after setting it up (the page refreshes under it).
 */
export function PasskeySetupCard({
  className,
  always = false,
  skip = false,
}: {
  className?: string
  always?: boolean
  skip?: boolean
}) {
  const router = useRouter()
  const [kind, setKind] = useState<ReturnType<typeof deviceKind> | null>(null)
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle")
  useEffect(() => {
    let live = true
    try {
      if (localStorage.getItem(HERE_KEY) || (!always && localStorage.getItem(DISMISS_KEY))) return
    } catch {}
    if (!browserSupportsWebAuthn()) return
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
      .then((yes) => live && yes && setKind(deviceKind()))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [always])
  if (!kind || (skip && state !== "done")) return null

  const remember = (here: boolean) => {
    try {
      localStorage.setItem(here ? HERE_KEY : DISMISS_KEY, "1")
    } catch {}
  }
  const Icon = kind.face ? ScanFace : Fingerprint

  return (
    <div
      className={cn(
        "relative flex items-start gap-4 rounded-lg border-2 border-ink p-4 shadow-[4px_4px_0_var(--ink)] sm:p-5",
        state === "done" ? "bg-success/15" : "bg-yellow/30",
        className,
      )}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        {state === "done" ? (
          <>
            <p className="font-display text-lg">Feito!</p>
            <p className="mt-0.5 text-sm">Da próxima vez, entra com {kind.label} neste {kind.device}.</p>
          </>
        ) : (
          <>
            <p className="font-display text-lg">Entra mais depressa</p>
            <p className="mt-0.5 text-sm">
              Ativa {kind.label === "impressão digital" ? "a" : "o"} {kind.label} e da próxima vez entras com um toque, sem código
              por email.
            </p>
            {state === "error" && (
              <p className="mt-1 text-sm font-semibold text-danger">Não foi possível ativar. Tenta outra vez.</p>
            )}
            <button
              type="button"
              disabled={state === "busy"}
              aria-busy={state === "busy"}
              onClick={async () => {
                setState("busy")
                try {
                  const optionsJSON = await passkeySetupOptions()
                  if (!optionsJSON) throw new Error("signed out")
                  const response = await startRegistration({ optionsJSON })
                  if (!(await passkeySetupFinish(response, kind.device))) throw new Error("refused")
                  remember(true)
                  setState("done")
                  // "Os meus dados": the new device joins the list
                  if (always) router.refresh()
                } catch (e) {
                  // Already set up on this device (it refuses a second one): nothing to do
                  if (e instanceof Error && e.name === "InvalidStateError") {
                    remember(true)
                    setState("done")
                  } else setState(cancelled(e) ? "idle" : "error")
                }
              }}
              className="btn btn-sm mt-3"
            >
              {state === "busy" && <Spinner />}
              {state === "busy" ? "A ativar…" : `Ativar ${kind.label}`}
            </button>
          </>
        )}
      </div>
      {state !== "done" && !always && (
        <button
          type="button"
          onClick={() => {
            remember(false)
            setKind(null)
          }}
          aria-label="Agora não"
          title="Agora não"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition hover:bg-ink/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
