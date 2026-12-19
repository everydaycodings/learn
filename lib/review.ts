// Spaced review, pure: every function takes the state and a `now`. Nothing here touches storage.
//
// Rule: days are local calendar days, so a level finished at 22:00 is due the next morning.
// A question is due 1, 3 and 7 days after `start`, the day its ladder began (the finish, or the last wrong answer).
// A right answer moves to the next rung and is due at start + rung, but never earlier than tomorrow, so a
// late reviewer is not shown the same question twice in a day. After the 7-day rung a right answer retires it.
// A wrong answer restarts the ladder: start = today, due tomorrow.
export type Item = { start: string; step: number; due: string | null } // dates as local "YYYY-MM-DD"; due null = retired
export type ReviewState = Record<string, Item>

export const DAYS = [1, 3, 7]

const pad = (n: number) => String(n).padStart(2, "0")
/** Local calendar day of `now`, shifted by `plus` days. */
export function day(now: Date, plus = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
/** `start` shifted by `plus` days (noon avoids DST edges). */
function shift(start: string, plus: number): string {
  const [y, m, d] = start.split("-").map(Number)
  return day(new Date(y, m - 1, d + plus, 12))
}

const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** Stored JSON to state. Anything malformed gives an empty state; bad items are dropped. */
export function parse(raw: string | null): ReviewState {
  let v: unknown
  try {
    v = JSON.parse(raw ?? "{}")
  } catch {
    return {}
  }
  const out: ReviewState = {}
  if (!v || typeof v !== "object" || Array.isArray(v)) return out
  for (const [id, it] of Object.entries(v)) {
    const { start, step, due } = (it ?? {}) as Partial<Item>
    if (isDay(start) && Number.isInteger(step) && step! >= 0 && step! < DAYS.length && (due === null || isDay(due))) out[id] = { start: start!, step: step!, due: due! }
  }
  return out
}

/** New ids become due tomorrow. An id already present (even retired) is left alone. */
export function schedule(state: ReviewState, ids: string[], now: Date): ReviewState {
  const next = { ...state }
  for (const id of ids) if (!(id in next)) next[id] = { start: day(now), step: 0, due: day(now, 1) }
  return next
}

export function answer(state: ReviewState, id: string, correct: boolean, now: Date): ReviewState {
  const it = state[id]
  if (!it) return state
  const today = day(now)
  if (!correct) return { ...state, [id]: { start: today, step: 0, due: day(now, 1) } }
  if (it.step === DAYS.length - 1) return { ...state, [id]: { ...it, due: null } }
  const step = it.step + 1
  const due = shift(it.start, DAYS[step])
  return { ...state, [id]: { ...it, step, due: due > today ? due : day(now, 1) } }
}

/** Ids due today or earlier, oldest first. */
export function dueIds(state: ReviewState, now: Date): string[] {
  const today = day(now)
  return Object.entries(state)
    .filter(([, it]) => it.due !== null && it.due <= today)
    .sort((a, b) => a[1].due!.localeCompare(b[1].due!))
    .map(([id]) => id)
}

/** The earliest future due day, or null when nothing is waiting. */
export function nextDue(state: ReviewState, now: Date): string | null {
  const today = day(now)
  const future = Object.values(state).flatMap((it) => (it.due !== null && it.due > today ? [it.due] : []))
  return future.sort()[0] ?? null
}
