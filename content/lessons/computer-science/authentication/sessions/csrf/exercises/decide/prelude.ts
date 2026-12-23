// Given to you: isStateChanging(method) is true for every method except GET, HEAD, OPTIONS and TRACE.
// refererOrigin(referer, app) is true when a Referer address comes from exactly the app's origin.
function isStateChanging(method: string): boolean {
  return !["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)
}
function refererOrigin(referer: string | null, app: string): boolean {
  const m = referer === null ? null : /^(https?:\/\/[^/?#]+)/.exec(referer.toLowerCase())
  return m !== null && m[1] === app
}
