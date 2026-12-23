// Decide whether a request may run: reads are fine; anything else must not be cross-site and must not name another origin (an empty string means the browser sent no such header).
function originAllowed(method: string, origin: string, fetchSite: string, base: string): boolean {
  return origin === "" || origin === base // not finished: what about reads, and the fetchSite header?
}
