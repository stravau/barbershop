// How often a client comes, and how long since the last visit, for the
// client area's "Está na hora?" line. Days are Lisbon calendar days.

import { formatLisbon } from "./tz"

const DAY_MS = 24 * 60 * 60 * 1000

/** Calendar days from `a` to `b` in Lisbon (0 = same day). */
export function lisbonDaysBetween(a: Date, b: Date): number {
  const day = (d: Date) => {
    const [y, m, dd] = formatLisbon(d, "yyyy-MM-dd").split("-").map(Number)
    return Date.UTC(y, m - 1, dd)
  }
  return Math.round((day(b) - day(a)) / DAY_MS)
}

export interface Rhythm {
  /** Days since the last visit */
  daysSince: number
  /** Usual days between visits (median of the recent gaps), null with fewer than two visits */
  every: number | null
  /** The usual gap has (nearly) gone by */
  due: boolean
}

/** From the visits that happened (any order). Null without a visit. */
export function visitRhythm(visits: Date[], now = new Date()): Rhythm | null {
  if (visits.length === 0) return null
  const sorted = [...visits].sort((a, b) => a.getTime() - b.getTime())
  const daysSince = lisbonDaysBetween(sorted[sorted.length - 1], now)
  // The last 8 gaps; same-day bookings (e.g. two services) don't count
  const recent = sorted.slice(-9)
  const gaps = recent
    .slice(1)
    .map((d, i) => lisbonDaysBetween(recent[i], d))
    .filter((g) => g > 0)
    .sort((a, b) => a - b)
  const every = gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)] : null
  return { daysSince, every, due: every !== null && daysSince >= every - 2 }
}

/** "de 3 em 3 semanas", "todas as semanas", "de 10 em 10 dias". */
export function everyText(days: number): string {
  const weeks = Math.round(days / 7)
  if (weeks >= 1 && Math.abs(days - weeks * 7) <= (weeks === 1 ? 1 : 3)) {
    return weeks === 1 ? "todas as semanas" : `de ${weeks} em ${weeks} semanas`
  }
  return `de ${days} em ${days} dias`
}

/** "Hoje", "Amanhã", "Daqui a 3 dias", "Daqui a 2 semanas". */
export function untilText(start: Date, now = new Date()): string {
  const days = lisbonDaysBetween(now, start)
  if (days <= 0) return "Hoje"
  if (days === 1) return "Amanhã"
  if (days < 14) return `Daqui a ${days} dias`
  return `Daqui a ${Math.round(days / 7)} semanas`
}
