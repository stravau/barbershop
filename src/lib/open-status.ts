// "Aberto agora" / "Fechado · abre às 9h": whether the barber is working
// right now, in either city, and if not when the next stretch starts.
// Browser-safe (the home page works it out in the browser, so a cached page
// never shows a stale status).

import { LOCATIONS, formatHour, getWorkingHours, type DayOfWeek, type LocationId } from "./schedule"
import { formatLisbon } from "./tz"

export type OpenStatus =
  | { open: true; city: string; until: string }
  | { open: false; city: string; at: string; day: "hoje" | "amanhã" | string }
  | null

const WEEKDAY = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"]
const cityOf = (id: LocationId) => LOCATIONS.find((l) => l.id === id)?.name ?? id
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

export function openStatus(now = new Date()): OpenStatus {
  const dow = Number(formatLisbon(now, "i")) % 7 // ISO 1–7 (Mon–Sun) -> 0–6 (Sun–Sat)
  const nowMin = minutes(formatLisbon(now, "HH:mm"))

  // Working right now somewhere?
  for (const loc of LOCATIONS) {
    for (const r of getWorkingHours(loc.id, dow as DayOfWeek)) {
      if (minutes(r.start) <= nowMin && nowMin < minutes(r.end)) {
        return { open: true, city: cityOf(loc.id), until: formatHour(r.end) }
      }
    }
  }
  // The next start, today or in the coming week (earliest across both cities)
  for (let ahead = 0; ahead < 8; ahead++) {
    const d = ((dow + ahead) % 7) as DayOfWeek
    let best: { start: string; loc: LocationId } | null = null
    for (const loc of LOCATIONS) {
      for (const r of getWorkingHours(loc.id, d)) {
        if (ahead === 0 && minutes(r.start) <= nowMin) continue
        if (!best || minutes(r.start) < minutes(best.start)) best = { start: r.start, loc: loc.id }
      }
    }
    if (best) {
      const day = ahead === 0 ? "hoje" : ahead === 1 ? "amanhã" : WEEKDAY[d]
      return { open: false, city: cityOf(best.loc), at: formatHour(best.start), day }
    }
  }
  return null
}

/** "Aberto agora em Setúbal, até às 20h" / "Fechado · abre amanhã às 9h, em Setúbal". */
export function openStatusText(s: NonNullable<OpenStatus>): string {
  if (s.open) return `Aberto agora em ${s.city}, até às ${s.until}`
  // "na segunda", "no sábado"
  const when =
    s.day === "hoje" || s.day === "amanhã" ? s.day : `${s.day === "sábado" || s.day === "domingo" ? "no" : "na"} ${s.day}`
  return `Fechado · abre ${when} às ${s.at}, em ${s.city}`
}
