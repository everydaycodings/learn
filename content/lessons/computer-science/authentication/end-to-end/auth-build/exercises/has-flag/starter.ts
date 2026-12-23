// Say whether a Set-Cookie line carries a flag such as HttpOnly: the first piece is name=value, the rest are attributes.
function hasFlag(setCookie: string, flag: string): boolean {
  return setCookie.toLowerCase().includes(flag.toLowerCase()) // not finished: should the name and value be searched too?
}
