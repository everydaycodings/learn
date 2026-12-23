// Return the first day a purchase no longer plays, or -1 if it never stops. kind is "stream", "stored" or "free"; lastOnline is the last day the device asked the server (-1 never); ttl is the days one stored license lasts (0 no end).
function firstDarkDay(kind: string, shutdown: number, lastOnline: number, ttl: number): number {
  if (kind === "free") return -1
  if (kind === "stream" || lastOnline < 0) return shutdown
  if (ttl === 0) return -1
  return lastOnline + ttl // not finished: what if that day comes before the server even closes?
}
