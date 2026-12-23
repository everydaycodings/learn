// Say whether a Set-Cookie line carries a flag such as HttpOnly: the first piece is name=value, the rest are attributes.
function hasFlag(setCookie: string, flag: string): boolean {
  return setCookie.split(";").slice(1).some((p) => p.trim().toLowerCase() === flag.toLowerCase())
}
