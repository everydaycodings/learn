// Which address is the person at? Believe the header only if the peer is one of our proxies, and read it from the right.
function clientIp(forwarded: string, peer: string, trusted: string[]): string {
  if (!trusted.includes(peer)) return peer
  const hops = forwarded.split(",").map((h) => h.trim()).filter((h) => h !== "")
  return hops[0] ?? peer // not finished: which end of the list did our own proxy write?
}
