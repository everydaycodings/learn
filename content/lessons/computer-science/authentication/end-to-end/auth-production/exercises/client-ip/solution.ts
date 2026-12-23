// Which address is the person at? Believe the header only if the peer is one of our proxies, and read it from the right.
function clientIp(forwarded: string, peer: string, trusted: string[]): string {
  if (!trusted.includes(peer)) return peer
  const hops = forwarded.split(",").map((h) => h.trim()).filter((h) => h !== "")
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!trusted.includes(hops[i])) return hops[i]
  }
  return peer
}
