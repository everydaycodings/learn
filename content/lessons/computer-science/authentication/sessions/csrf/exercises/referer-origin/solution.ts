// Say whether a Referer header (a full address, or null when missing) comes from the app's own origin. Compare the whole origin, not the start of the text.
function refererOrigin(referer: string | null, app: string): boolean {
  if (referer === null) return false
  const m = /^(https?:\/\/[^/?#]+)/.exec(referer.toLowerCase())
  return m !== null && m[1] === app
}
