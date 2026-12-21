// Does a name in the certificate (the pattern) cover the site the user asked for (the host)?
// A pattern may start with "*." and that star stands for exactly one label. Capital letters do not matter.
function hostMatches(pattern: string, host: string): boolean {
  return false
}
