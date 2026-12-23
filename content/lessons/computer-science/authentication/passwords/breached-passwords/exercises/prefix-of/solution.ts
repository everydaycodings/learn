// The first 5 characters of a SHA-1 hash, in upper case: the only part sent to the service.
function prefixOf(hash: string): string {
  return hash.slice(0, 5).toUpperCase()
}
