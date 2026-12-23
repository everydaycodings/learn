// Say whether a Referer header (a full address, or null when missing) comes from the app's own origin. Compare the whole origin, not the start of the text.
function refererOrigin(referer: string | null, app: string): boolean {
  if (referer === null) return false
  return referer.startsWith(app) // not finished: cut the address down to its origin first
}
