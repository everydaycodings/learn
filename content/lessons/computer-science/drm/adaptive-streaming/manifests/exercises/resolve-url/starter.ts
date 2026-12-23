// Return the full address of ref, a link found inside the playlist at base. Handle complete links, links from the root (/x) and relative links with ./ and ../.
function resolveUrl(base: string, ref: string): string {
  return ref // not finished: where does a relative link start from?
}
