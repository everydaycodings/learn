// May a certificate with this CA flag and path length issue another? `below` is how many CA certificates sit between it and the leaf.
// pathLen is the most CAs allowed below it, or null for no limit.
function mayIssue(ca: boolean, pathLen: number | null, below: number): boolean {
  return ca && (pathLen === null || below <= pathLen)
}
