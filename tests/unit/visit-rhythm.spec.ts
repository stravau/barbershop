import { expect, test } from "@playwright/test"
import { everyText, lisbonDaysBetween, untilText, visitRhythm } from "@/lib/visit-rhythm"

const at = (iso: string) => new Date(iso)

test("days are counted on Lisbon's calendar, not in 24-hour blocks", () => {
  // 23:30 and 00:30 the next day, Lisbon summer time (UTC+1)
  expect(lisbonDaysBetween(at("2026-07-01T22:30:00Z"), at("2026-07-01T23:30:00Z"))).toBe(1)
  expect(lisbonDaysBetween(at("2026-07-01T08:00:00Z"), at("2026-07-01T20:00:00Z"))).toBe(0)
})

test("the rhythm is the median gap between visits, and it's due near the end of it", () => {
  const visits = ["2026-08-01", "2026-08-22", "2026-09-12", "2026-10-10"].map((d) => at(`${d}T10:00:00Z`))
  // gaps 21, 21, 28 -> 21
  expect(visitRhythm(visits, at("2026-10-25T10:00:00Z"))).toEqual({ daysSince: 15, every: 21, due: false })
  expect(visitRhythm(visits, at("2026-10-29T10:00:00Z"))?.due).toBe(true)
  // One visit: no rhythm yet; none: nothing to say
  expect(visitRhythm([visits[0]], at("2026-08-11T10:00:00Z"))).toEqual({ daysSince: 10, every: null, due: false })
  expect(visitRhythm([])).toBeNull()
})

test("the gap and the countdown read naturally", () => {
  expect(everyText(7)).toBe("todas as semanas")
  expect(everyText(20)).toBe("de 3 em 3 semanas")
  expect(everyText(10)).toBe("de 10 em 10 dias")
  const now = at("2026-10-10T09:00:00Z")
  expect(untilText(at("2026-10-10T17:00:00Z"), now)).toBe("Hoje")
  expect(untilText(at("2026-10-11T09:00:00Z"), now)).toBe("Amanhã")
  expect(untilText(at("2026-10-15T09:00:00Z"), now)).toBe("Daqui a 5 dias")
  expect(untilText(at("2026-10-31T09:00:00Z"), now)).toBe("Daqui a 3 semanas")
})
