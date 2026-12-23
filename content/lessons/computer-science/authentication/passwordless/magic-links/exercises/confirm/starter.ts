// A row says {used, expires, device}. Answer "ok", or the first reason to refuse, in this order: "used", "expired" (dead from the second expires), "device" (the browser does not match).
function confirm(row: { used: boolean; expires: number; device: string }, device: string, now: number): string {
  return "ok" // not finished: refuse a used link, then an expired one, then another browser
}
