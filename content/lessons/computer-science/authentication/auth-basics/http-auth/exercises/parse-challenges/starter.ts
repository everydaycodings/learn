// Read a WWW-Authenticate value into a list of [scheme, params] pairs, one for each challenge. Parameter names are lower case. splitList and unquote are given above.
function parseChallenges(header: string): [string, Record<string, string>][] {
  const out: [string, Record<string, string>][] = []
  for (const piece of splitList(header)) {
    // not finished: is this piece "name=value" for the last challenge, or does it start a new challenge with a scheme word?
  }
  return out
}
