// Links straight to a free time, and how it reads on a ticket. Browser-safe.

import { ymdPlusDays } from "./schedule"
import { formatLisbon, lisbonPeriods } from "./tz"

/** The booking at its last step ("Confirmar") with this time already picked. */
export function slotBookingHref(slot: { services: readonly string[]; location: string; startIso: string }): string {
  const q = new URLSearchParams({
    services: slot.services.join(","),
    cidade: slot.location,
    dia: formatLisbon(new Date(slot.startIso), "yyyy-MM-dd"),
    hora: slot.startIso,
    passo: "confirmar",
  })
  return `/marcar?${q}`
}

/** Date for a Google Calendar link (YYYYMMDDTHHmmssZ). */
const gcalDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")

/** "Add to Google Calendar" link for an event. */
export function gcalAddUrl(opts: { title: string; start: Date; end: Date; details: string; location: string }): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: opts.title,
    dates: `${gcalDate(opts.start)}/${gcalDate(opts.end)}`,
    details: opts.details,
    location: opts.location,
  })
  return `https://www.google.com/calendar/render?${q}`
}

/** "hoje", "amanhã" or "ter 14/10" — short enough for a ticket stub. */
export function shortWhen(startIso: string, now = new Date()): string {
  const d = new Date(startIso)
  const ymd = formatLisbon(d, "yyyy-MM-dd")
  const { today } = lisbonPeriods(now)
  if (ymd === today) return "hoje"
  if (ymd === ymdPlusDays(today, 1)) return "amanhã"
  return formatLisbon(d, "EEE dd/MM").toLowerCase()
}
