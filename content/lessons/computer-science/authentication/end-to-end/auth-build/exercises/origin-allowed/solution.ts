// Decide whether a request may run: reads are fine; anything else must not be cross-site and must not name another origin (an empty string means the browser sent no such header).
function originAllowed(method: string, origin: string, fetchSite: string, base: string): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return true
  if (fetchSite !== "" && fetchSite !== "same-origin" && fetchSite !== "none") return false
  return origin === "" || origin === base
}
