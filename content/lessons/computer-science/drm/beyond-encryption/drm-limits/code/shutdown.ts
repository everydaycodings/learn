// A toy store whose license server closes on day 100: which purchases still play on which day. All numbers are made up.
const SHUTDOWN = 100

// @step model
// name, kind, last day the device asked the server (-1 never), days one stored license lasts (0 no end)
type Purchase = [string, string, number, number]
const PURCHASES: Purchase[] = [
  ["stream", "stream", -1, 0], // @note Streamed: the player asks the server for a license on every play.
  ["offline30", "stored", 95, 30], // @note An offline copy whose license lasts 30 days and was last renewed on day 95.
  ["offline-open", "stored", 60, 0], // @note An offline copy whose license has no end date, fetched on day 60.
  ["newphone", "stored", -1, 0], // @note A new phone that never got a license: it first opens the film on day 110.
  ["free", "free", -1, 0], // @note A file with no DRM at all.
]
// @end

// @step end
function firstDarkDay(kind: string, shutdown: number, lastOnline: number, ttl: number): number {
  if (kind === "free") return -1 // @note Nothing to ask a server for: it never stops.
  if (kind === "stream" || lastOnline < 0) return shutdown // @note Either every play needs the server, or the device never got a license: both end the day the server closes.
  if (ttl === 0) return -1 // @note A stored license with no end plays for as long as the device keeps it.
  return Math.max(shutdown, lastOnline + ttl) // @note A stored license plays until its own end. If that came before the shutdown, the player could renew it until the server closed, so the shutdown date wins.
}
// @end

// @step plays
function playsOn(day: number, shutdown: number, end: number): boolean {
  if (day < shutdown) return true // @note While the server answers, every purchase plays: a missing or old license is simply fetched again.
  return end === -1 || day < end // @note After it closes, only what already sits on the device plays, and only until its end day.
}
// @end

// @step table
console.log("store closes its license server on day " + SHUTDOWN)
for (const [name, kind, last, ttl] of PURCHASES) {
  const end = firstDarkDay(kind, SHUTDOWN, last, ttl)
  const days = [99, 100, 124, 125, 130].map((d) => `${d}:${playsOn(d, SHUTDOWN, end) ? "yes" : "no"}`).join(" ") // @note One column for each day we ask about.
  console.log(`${name.padEnd(13)}: stops on day ${end === -1 ? "never" : end}; ${days}`)
}
// @end
