// Should the server let this request through? Missing headers are null. Safe methods pass. Then Sec-Fetch-Site decides when it is there,
// else the Origin must be the app's origin, else the Referer must be. With none of them, refuse.
function decide(method: string, site: string | null, origin: string | null, referer: string | null, app: string): boolean {
  if (!isStateChanging(method)) return true
  if (site !== null) return site === "same-origin" || site === "none"
  if (origin !== null) return origin === app
  return false // not finished: the Referer is the last thing to try
}
